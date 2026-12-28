import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
import { MAX_MESSAGE_LENGTH, STATUS } from "@/lib/assistant/config";
import { listMessages, shapeMessage } from "@/lib/assistant/chats";
import { customerSelect, shapeAdminChat } from "@/lib/assistant/admin";
import { adoptReviewChats } from "@/lib/customers/accessNotices";

const NO_STORE = { "Cache-Control": "no-store" };
const fail = (error, status) => NextResponse.json({ error }, { status });

async function loadChat(id) {
  return prisma.supportChat.findUnique({ where: { id }, include: { User: { select: customerSelect } } });
}

// یک گفتگو با پیام‌هایش (?after=<id> فقط پیام‌های تازه). باز کردنش یعنی فروشنده پیام‌ها را دیده (sellerSeenAt)
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const auth = await requireAdmin(req);
    if (auth.error) return auth.error;
    const id = Number((await params).id);
    if (!Number.isInteger(id)) return fail("شناسهٔ گفتگو نامعتبر است.", 400);
    const after = Math.max(0, parseInt(new URL(req.url).searchParams.get("after"), 10) || 0);

    let chat = await loadChat(id);
    if (!chat) return fail("گفتگو پیدا نشد.", 404);
    if (!chat.userId && await adoptReviewChats([chat.id])) chat = await loadChat(id);
    const [messages] = await Promise.all([
      listMessages(id, { after, limit: 300, adminView: true }),
      prisma.supportChat.update({ where: { id }, data: { sellerSeenAt: new Date() } }),
    ]);
    return NextResponse.json({ chat: shapeAdminChat(chat), messages }, { headers: NO_STORE });
  } catch (error) {
    console.error("Error reading support chat:", error.message);
    return fail("دریافت گفتگو انجام نشد.", 500);
  }
}

// پاسخ فروشنده: گفتگو دست فروشنده می‌افتد (اُرکی دیگر جواب نمی‌دهد) و بار اول رویداد «فروشنده وارد گفتگو شد» ثبت می‌شود.
// فروشنده می‌تواند وسط گفتگوی اُرکی هم وارد شود؛ گفتگویی که مشتری بسته (گفتگوی تازه شروع کرده) پاسخ نمی‌گیرد چون دیگر جلوی چشمش نیست
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const auth = await requireAdmin(req);
    if (auth.error) return auth.error;
    const id = Number((await params).id);
    if (!Number.isInteger(id)) return fail("شناسهٔ گفتگو نامعتبر است.", 400);
    const body = await req.json().catch(() => ({}));
    const text = typeof body?.text === "string" ? body.text.replace(/\r\n?/g, "\n").trim() : "";
    if (!text) return fail("پیام خالی است.", 400);
    if (text.length > MAX_MESSAGE_LENGTH * 2) return fail("پیام خیلی بلند است.", 400);

    const chat = await loadChat(id);
    if (!chat) return fail("گفتگو پیدا نشد.", 404);
    if (chat.closedAt) return fail("مشتری این گفتگو را بسته و گفتگوی تازه‌ای شروع کرده است.", 409);

    const now = new Date();
    const ops = [];
    if (chat.status !== STATUS.seller) ops.push(prisma.supportMessage.create({ data: { chatId: id, role: "event", content: "seller_joined" } }));
    ops.push(prisma.supportMessage.create({ data: { chatId: id, role: "seller", content: text } }));
    ops.push(prisma.supportChat.update({ where: { id }, data: { status: STATUS.seller, lastMessageAt: now, sellerSeenAt: now }, include: { User: { select: customerSelect } } }));
    const results = await prisma.$transaction(ops);
    const updated = results.pop();
    return NextResponse.json({ chat: shapeAdminChat(updated), messages: results.map(shapeMessage) });
  } catch (error) {
    console.error("Error replying to support chat:", error.message);
    return fail("فرستادن پاسخ انجام نشد.", 500);
  }
}

// action = end: پایان گفتگو با فروشنده؛ گفتگو به اُرکی برمی‌گردد و شمارش دیسلایک‌ها و پیام‌های بی‌جواب از نو شروع می‌شود
// action = close: بستن گفتگو توسط فروشنده؛ از فهرست گفتگوهای در جریان خارج می‌شود و پیام تازهٔ مشتری گفتگوی تازه می‌سازد
export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const auth = await requireAdmin(req);
    if (auth.error) return auth.error;
    const id = Number((await params).id);
    if (!Number.isInteger(id)) return fail("شناسهٔ گفتگو نامعتبر است.", 400);
    const body = await req.json().catch(() => ({}));
    if (body?.action !== "end" && body?.action !== "close") return fail("درخواست نامعتبر است.", 400);

    const chat = await loadChat(id);
    if (!chat) return fail("گفتگو پیدا نشد.", 404);
    if (body.action === "close") {
      if (chat.closedAt) return NextResponse.json({ chat: shapeAdminChat(chat), messages: [] });
      const updated = await prisma.supportChat.update({
        where: { id },
        data: { closedAt: new Date(), lastMessageAt: new Date() },
        include: { User: { select: customerSelect } },
      });
      return NextResponse.json({ chat: shapeAdminChat(updated), messages: [] });
    }
    if (chat.status === STATUS.ai) return NextResponse.json({ chat: shapeAdminChat(chat), messages: [] });

    const [event, updated] = await prisma.$transaction([
      prisma.supportMessage.create({ data: { chatId: id, role: "event", content: "seller_left" } }),
      prisma.supportChat.update({ where: { id }, data: { status: STATUS.ai, dislikes: 0, misses: 0, lastMessageAt: new Date() }, include: { User: { select: customerSelect } } }),
    ]);
    return NextResponse.json({ chat: shapeAdminChat(updated), messages: [shapeMessage(event)] });
  } catch (error) {
    console.error("Error ending support chat:", error.message);
    return fail("پایان گفتگو انجام نشد.", 500);
  }
}
