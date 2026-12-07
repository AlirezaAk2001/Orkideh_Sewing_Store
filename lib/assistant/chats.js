import prisma from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { GUEST_KEY_PATTERN, STATUS, canHandoff } from "@/lib/assistant/config";
import { aiReady } from "@/lib/assistant/engine";
import { notifySeller } from "@/lib/assistant/notifySeller";

// گفتگوهای ویجت اُرکی (فقط سرور): شناسایی مشتری، گفتگوی جاری، و شکل پیام‌ها برای مرورگر.

// پیام‌هایی که مرورگر هر بار می‌گیرد؛ گفتگوهای خیلی بلند فقط از انتها نشان داده می‌شوند
export const HISTORY_LIMIT = 80;

// مشتری: کاربر واردشده (توکن در Authorization)، وگرنه مهمان با شناسهٔ تصادفی خودش (هدر x-orki-guest). توکن منقضی مثل مهمان رفتار می‌کند.
// هیچ‌کدام: null
export async function chatIdentity(req) {
  let user = null;
  if (req.headers.get("authorization")?.startsWith("Bearer ")) {
    const auth = await requireUser(req);
    if (!auth.error) user = auth.user;
  }
  const raw = req.headers.get("x-orki-guest")?.trim().toLowerCase() || "";
  const guestKey = GUEST_KEY_PATTERN.test(raw) ? raw : null;
  if (!user && !guestKey) return null;
  return { user, guestKey };
}

const ownerWhere = (identity) => (identity.user ? { userId: identity.user.id } : { guestKey: identity.guestKey, userId: null });

// گفتگوی باز مشتری (جدیدترین). مهمانی که وارد حساب شد و خودش گفتگوی بازی ندارد، گفتگوی مهمانی‌اش به حسابش منتقل می‌شود.
// create: اگر گفتگویی نیست بساز
export async function currentChat(identity, { create = false } = {}) {
  let chat = await prisma.supportChat.findFirst({ where: { ...ownerWhere(identity), closedAt: null }, orderBy: { id: "desc" } });
  if (!chat && identity.user && identity.guestKey) {
    const guestChat = await prisma.supportChat.findFirst({ where: { guestKey: identity.guestKey, userId: null, closedAt: null }, orderBy: { id: "desc" } });
    if (guestChat) chat = await prisma.supportChat.update({ where: { id: guestChat.id }, data: { userId: identity.user.id, guestKey: null } });
  }
  if (!chat && create) {
    chat = await prisma.supportChat.create({ data: identity.user ? { userId: identity.user.id } : { guestKey: identity.guestKey } });
  }
  return chat;
}

// آیا این گفتگو مال همین مشتری است؟ (برای بازخورد به پیام با شناسه)
export function ownsChat(identity, chat) {
  if (!chat) return false;
  if (identity.user) return chat.userId === identity.user.id;
  return chat.userId === null && chat.guestKey === identity.guestKey;
}

export const shapeChat = (chat) =>
  chat ? { id: chat.id, status: chat.status, dislikes: chat.dislikes, canHandoff: canHandoff(chat, aiReady()) } : null;

export const shapeMessage = (m) => ({
  id: m.id,
  role: m.role,
  content: m.content,
  products: Array.isArray(m.products) ? m.products : null,
  feedback: m.feedback ?? null,
  ...(m.unanswered ? { unanswered: true } : null),
  at: m.createdAt,
});

// نتیجهٔ جواب موتور قاعده‌محور: پیامی که اُرکی جوابی برایش نداشت «بی‌جواب» علامت می‌خورد (برای صفحهٔ پاسخ‌های آمادهٔ پنل) و شمار پیام‌های بی‌جواب
// پشت‌سرهم گفتگو یکی بیشتر می‌شود («اتصال به فروشنده» باز می‌شود)؛ جواب درست آن شمار را صفر می‌کند. گفتگوی تازه را برمی‌گرداند.
// اگر ستون‌های تازه هنوز در دیتابیس نیستند (migration اجرا نشده) بی‌صدا همان گفتگوی قبلی برمی‌گردد
export async function recordOutcome(chat, userMessageId, unanswered) {
  try {
    if (unanswered) {
      const [, updated] = await prisma.$transaction([
        prisma.supportMessage.update({ where: { id: userMessageId }, data: { unanswered: true } }),
        prisma.supportChat.update({ where: { id: chat.id }, data: { misses: { increment: 1 } } }),
      ]);
      return updated;
    }
    if (chat.misses) return await prisma.supportChat.update({ where: { id: chat.id }, data: { misses: 0 } });
  } catch (error) {
    console.error("اُرکی: ثبت پیام بی‌جواب انجام نشد (migration اجرا شده؟):", error.message);
  }
  return chat;
}

// پیام‌های گفتگو به ترتیب زمان؛ after: فقط پیام‌های بعد از این شناسه (برای سرزدن‌های دوره‌ای)
export async function listMessages(chatId, { after = 0, limit = HISTORY_LIMIT } = {}) {
  const rows = await prisma.supportMessage.findMany({
    where: { chatId, ...(after ? { id: { gt: after } } : null) },
    orderBy: { id: "desc" },
    take: limit,
  });
  return rows.reverse().map(shapeMessage);
}

// یک پیام تازه و به‌روز کردن زمان آخرین پیام گفتگو
export async function addMessage(chatId, data) {
  const [message] = await prisma.$transaction([
    prisma.supportMessage.create({ data: { chatId, ...data } }),
    prisma.supportChat.update({ where: { id: chatId }, data: { lastMessageAt: new Date() } }),
  ]);
  return message;
}

// تاریخچهٔ گفتگو برای مدل: آخرین پیام‌های متنی، به شکل نوبت‌های user / assistant. پیام فروشنده (وقتی گفتگو به اُرکی برگشته) با برچسب در نوبت assistant
// می‌آید و رویدادها حذف می‌شوند. فقط متن فرستاده می‌شود (نه بلوک‌های thinking نوبت‌های قبل)، پس کوتاه کردن تاریخچه از ابتدا مشکلی نمی‌سازد
export async function historyForModel(chatId, limit = 24) {
  const rows = await prisma.supportMessage.findMany({
    where: { chatId, role: { in: ["user", "assistant", "seller"] } },
    orderBy: { id: "desc" },
    take: limit,
  });
  const messages = rows.reverse().map((m) => ({
    role: m.role === "user" ? "user" : "assistant",
    content: m.role === "seller" ? `[پیام فروشنده] ${m.content}` : m.content,
  }));
  while (messages.length && messages[0].role !== "user") messages.shift();
  return messages;
}

// درخواست «اتصال به فروشنده»: گفتگو منتظر فروشنده می‌شود (اُرکی دیگر جواب نمی‌دهد)، رویدادش ثبت می‌شود و به فروشنده خبر داده می‌شود (notifySeller؛ بی‌انتظار)
export async function startHandoff(chat, identity) {
  const now = new Date();
  const [updated, event] = await prisma.$transaction([
    prisma.supportChat.update({ where: { id: chat.id }, data: { status: STATUS.waiting, handoffAt: now, lastMessageAt: now } }),
    prisma.supportMessage.create({ data: { chatId: chat.id, role: "event", content: "handoff" } }),
  ]);
  notifySeller(updated, { customer: identity.user?.name }).catch((error) => console.error("اُرکی: خبر دادن به فروشنده انجام نشد:", error?.message ?? error));
  return { chat: updated, event };
}

export { STATUS };
