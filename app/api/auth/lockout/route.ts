import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { lockInfo, matchesLock, readTicket } from "@/lib/customers/loginLock";
import { GUEST_KEY_PATTERN, MAX_MESSAGE_LENGTH, REVIEW_INTRO, REVIEW_MIN_LENGTH, REVIEW_REPLY, STATUS } from "@/lib/assistant/config";
import { expireBlock } from "@/lib/customers/accessNotices";
import { notifySeller } from "@/lib/assistant/notifySeller";
import { limitByIp, tooManyRequests } from "@/lib/rateLimit";

const headers = { "Cache-Control": "private, no-store" };
const gone = () => NextResponse.json({ error: "این محدودیت دیگر فعال نیست." }, { status: 410, headers });
const accountFields = { id: true, is_admin: true, blockedAt: true, blockedUntil: true } as const;

async function current(req: Request) {
  const id = readTicket(req);
  if (!id) return null;
  const event = await prisma.customerEvent.findUnique({
    where: { id }, include: { customer: { select: accountFields } },
  });
  if (event?.action !== "loginLock") return null;
  if (!matchesLock(event.customer, event)) {
    if (event.until && +event.until <= Date.now() && +event.customer.blockedAt === +event.createdAt) {
      await prisma.$transaction(tx => expireBlock(tx, event.customerId, event.customer));
    }
    return null;
  }
  const guestKey = req.headers.get("x-orki-guest")?.toLowerCase() || "";
  const marker = "login_review:" + event.customerId + ":" + id;
  const receipt = { role: "event", content: marker, Chat: { guestKey, userId: null } };
  return { event, guestKey, marker, receipt };
}

export async function GET(req: Request) {
  const limit = limitByIp(req, "lock-status", 400, 600);
  if (limit) return tooManyRequests(limit.retryAfter);
  const state = await current(req);
  if (!state) return gone();
  const sent = GUEST_KEY_PATTERN.test(state.guestKey) && !!await prisma.supportMessage.findFirst({
    where: state.receipt, select: { id: true },
  });
  return NextResponse.json({ lock: lockInfo(state.event), sent }, { headers });
}

export async function POST(req: Request) {
  const limit = limitByIp(req, "login-review", 12, 15 * 60);
  if (limit) return tooManyRequests(limit.retryAfter);
  const state = await current(req);
  if (!state) return gone();
  const { event, marker, receipt, guestKey } = state;
  const body = await req.json().catch(() => null);
  const text = typeof body?.text === "string" ? body.text.trim() : "";
  if (!GUEST_KEY_PATTERN.test(guestKey) || text.length < REVIEW_MIN_LENGTH || text.length > MAX_MESSAGE_LENGTH || text.includes("\0")) {
    return NextResponse.json({ error: "لطفاً توضیح خود را در ۱۵ تا ۱۰۰۰ نویسه بنویسید." }, { status: 400, headers });
  }

  const customerId = event.customerId;
  const result = await prisma.$transaction(async tx => {
    // بررسی دوباره زیر همان قفلِ ورود و رفع مسدودی، پیش از ثبت هر دو نسخهٔ پیام
    const [account] = await tx.$queryRaw<(typeof event.customer)[]>`
      SELECT id, is_admin, "blockedAt", "blockedUntil" FROM "User" WHERE id = ${customerId} FOR UPDATE`;
    const now = new Date();
    if (!account || !matchesLock(account, event, now)) return "expired";
    if (await tx.supportMessage.findFirst({ where: receipt, select: { id: true } })) return "sent";
    const count = await tx.customerEvent.count({
      where: { customerId, action: "unlockRequest", createdAt: { gte: event.createdAt }, until: event.until },
    });
    if (count >= 5) return "limited";

    // ارتباط فقط با گفتگوی همین مهمان است. هیچ‌گاه به تاریخچهٔ خصوصی صاحب حساب دسترسی ندارد.
    const where = { guestKey, userId: null, closedAt: null };
    const chat = await tx.supportChat.findFirst({ where, orderBy: { id: "desc" } });
    const lastMessageAt = new Date(+now + 1);
    const data = {
      lastMessageAt,
      ...(chat?.status === STATUS.seller ? {} : { status: STATUS.waiting, handoffAt: now }),
    };
    const { id: chatId } = chat
      ? await tx.supportChat.update({ where: { id: chat.id, ...where }, data })
      : await tx.supportChat.create({ data: { guestKey, ...data } });
    const hours = lockInfo(event).hours.toLocaleString("fa-IR");
    await tx.supportMessage.createMany({ data: [
      { chatId, role: "event", content: marker, createdAt: now },
      { chatId, role: "assistant", content: REVIEW_INTRO, createdAt: now },
      { chatId, role: "user", content: text, createdAt: lastMessageAt },
      { chatId, role: "assistant", createdAt: lastMessageAt,
        content: `${REVIEW_REPLY} ${hours} ساعته (۳ بار ورود رمز اشتباه) برای مدیر فرستادم. مدیر پس از بررسی هویت شما تصمیم می‌گیرد. به محض رفع مسدودی همین‌جا خبرتان می‌کنم.` },
    ] });
    await tx.customerEvent.create({
      data: { customerId, action: "unlockRequest", note: text, until: event.until, createdAt: now },
    });
    return chatId;
  });
  if (result === "expired") return gone();
  if (result === "limited") {
    return NextResponse.json({ error: "ظرفیت درخواست‌های این دوره تکمیل شده است. از بخش گفت‌وگو با پشتیبانی پیگیری کنید." }, { status: 429, headers });
  }
  if (typeof result === "number") void notifySeller({ id: result }).catch(() => console.error("خطا در اعلان درخواست رفع مسدودی"));
  return NextResponse.json({ sent: true, lock: lockInfo(event) }, { headers });
}
