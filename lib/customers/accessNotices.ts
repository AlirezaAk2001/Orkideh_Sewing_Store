import type { Prisma, User } from "@prisma/client";
import prisma from "@/lib/prisma";
import { isBlocked } from "@/lib/customerStatus";

type Restriction = Pick<User, "blockedAt" | "blockedUntil">;
const management = "مدیریت فروشگاه چرخ خیاطی ارکیده";
const REVIEW_MARKER = "login_review:";
const REVIEW_DONE = "login_review_done:";

export const reviewMarker = (userId: number, eventId: number) => REVIEW_MARKER + userId + ":" + eventId;

export function welcome(tx: Prisma.TransactionClient, userId: number) {
  return tx.notification.create({ data: {
    userId, kind: "info", title: "به فروشگاه ارکیده خوش آمدید!",
    body: "خوشحالیم که همراه ما هستید. اگر برای انتخاب کالا یا پیگیری سفارش کمکی لازم دارید، از اُرکی بپرسید.\n" + management,
  } });
}

// گفتگوی مهمانِ درخواست بررسی به حساب کاربر منتقل می‌شود و رویدادش «رسیدگی‌شده» علامت می‌خورد
async function resolveReviewChat(tx: Prisma.TransactionClient, chatId: number, userId: number, eventId: number) {
  await tx.supportChat.updateMany({ where: { id: chatId, userId: null }, data: { userId, guestKey: null } });
  await tx.supportMessage.updateMany({
    where: { chatId, role: "event", content: reviewMarker(userId, eventId) },
    data: { content: REVIEW_DONE + userId + ":" + eventId },
  });
}

// فقط در تراکنشی که همان مسدودی را برمی‌دارد. پیام مهمان هیچ مشخصات حسابی ندارد.
export async function announceRelease(tx: Prisma.TransactionClient, userId: number, block: Restriction, automatic: boolean) {
  await tx.notification.create({ data: {
    userId, kind: "info", title: "مسدودی حساب شما رفع شد",
    body: (automatic ? "مدت مسدودی حساب شما به پایان رسید." : "مدیر فروشگاه محدودیت حساب شما را برداشت.") +
      " دسترسی به حساب دوباره برقرار است. اگر تلاش‌های ورود از طرف شما نبوده، رمز عبورتان را تغییر دهید.\n" + management,
  } });

  const event = block.blockedUntil && await tx.customerEvent.findFirst({
    where: { customerId: userId, action: "loginLock", createdAt: block.blockedAt, until: block.blockedUntil },
    select: { id: true },
  });
  if (!event) return;
  // گفتگوی درخواستر بررسی به حساب کاربر می‌رسد تا در پنل به نام خودش دیده شود؛ پیامی از طرف اُرکی فرستاده نمی‌شود.
  const chats = await tx.supportChat.findMany({
    where: { userId: null, closedAt: null, Messages: { some: { role: "event", content: reviewMarker(userId, event.id) } } },
    select: { id: true },
  });
  for (const chat of chats) await resolveReviewChat(tx, chat.id, userId, event.id);
}

// گفتگوی مهمانی که درخواست بررسی مسدودی داده و حسابش دیگر مسدود نیست به حساب مالک منتقل می‌شود
// (برای درخواست‌هایی که پیش از رفع مسدودی به روش قدیم رسیدگی شده‌اند هم نتیجه درست دیده شود).
export async function adoptReviewChats(chatIds: number[]) {
  if (!chatIds.length) return false;
  const rows = await prisma.supportMessage.findMany({
    where: { chatId: { in: chatIds }, role: "event", content: { startsWith: REVIEW_MARKER } },
    select: { chatId: true, content: true },
  });
  const markers: { chatId: number; userId: number; eventId: number }[] = [];
  for (const row of rows) {
    const match = /^login_review:(\d+):(\d+)$/.exec(row.content);
    if (match) markers.push({ chatId: row.chatId, userId: Number(match[1]), eventId: Number(match[2]) });
  }
  if (!markers.length) return false;
  const users = await prisma.user.findMany({
    where: { id: { in: [...new Set(markers.map((m) => m.userId))] } },
    select: { id: true, blockedAt: true, blockedUntil: true },
  });
  const now = new Date();
  const unblocked = new Set(users.filter((u) => !isBlocked(u, now)).map((u) => u.id));
  const ready = markers.filter((m) => unblocked.has(m.userId));
  if (!ready.length) return false;
  await prisma.$transaction(async (tx) => {
    for (const marker of ready) await resolveReviewChat(tx, marker.chatId, marker.userId, marker.eventId);
  });
  return true;
}

// شرط زمان شروع و پایان تضمین می‌کند بین تایمر، ورود و چند سرور فقط یک بار پیام ساخته شود.
// پایان طبیعی رویداد unblock نمی‌سازد تا مرحلهٔ بعدی مسدودی حفظ شود.
export async function expireBlock(tx: Prisma.TransactionClient, userId: number, block: Restriction) {
  const { blockedAt, blockedUntil } = block;
  if (!blockedAt || !blockedUntil || +blockedUntil > Date.now()) return;
  const changed = await tx.user.updateMany({
    where: { id: userId, is_admin: false, blockedAt, blockedUntil },
    data: { blockedAt: null, blockedUntil: null, blockReason: null },
  });
  if (changed.count) await announceRelease(tx, userId, block, true);
}

export async function deliverExpiredBlocks(since?: Date) {
  const users = await prisma.user.findMany({
    where: { is_admin: false, blockedAt: { not: null }, blockedUntil: { gte: since, lte: new Date() } },
    select: { id: true, blockedAt: true, blockedUntil: true }, take: 100,
  });
  for (const user of users) await prisma.$transaction(tx => expireBlock(tx, user.id, user));
}
