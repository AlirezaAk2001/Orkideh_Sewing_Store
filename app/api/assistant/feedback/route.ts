import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { limitByIp, tooManyRequests } from "@/lib/rateLimit";
import { chatIdentity, ownsChat, shapeChat } from "@/lib/assistant/chats";

// بازخورد مشتری به یک پاسخ اُرکی: value = 1 (لایک)، -1 (دیسلایک) یا 0 (برداشتن بازخورد). شمار دیسلایک‌های گفتگو دوباره شمرده می‌شود؛
// با رسیدنش به HANDOFF_AFTER_DISLIKES گزینهٔ «اتصال به فروشنده» در پاسخ (chat.canHandoff) باز می‌شود
export async function POST(req: Request) {
  try {
    const limited = limitByIp(req, "orki-feedback", 60, 600);
    if (limited) return tooManyRequests(limited.retryAfter);
    const identity = await chatIdentity(req);
    if (!identity) return NextResponse.json({ error: "شناسهٔ گفتگو نامعتبر است." }, { status: 400 });

    const body = await req.json().catch(() => ({}));
    const messageId = Number(body?.messageId);
    const value = Number(body?.value);
    if (!Number.isInteger(messageId) || ![1, -1, 0].includes(value)) return NextResponse.json({ error: "درخواست نامعتبر است." }, { status: 400 });

    const message = await prisma.supportMessage.findUnique({ where: { id: messageId }, include: { Chat: true } });
    if (!message || message.role !== "assistant" || !ownsChat(identity, message.Chat)) {
      return NextResponse.json({ error: "این پاسخ پیدا نشد." }, { status: 404 });
    }

    await prisma.supportMessage.update({ where: { id: messageId }, data: { feedback: value || null } });
    // فقط دیسلایک‌های بعد از آخرین «پایان گفتگو با فروشنده» شمرده می‌شوند (بعد از برگشت گفتگو به اُرکی شمارش از نو شروع می‌شود)
    const reset = await prisma.supportMessage.findFirst({ where: { chatId: message.chatId, role: "event", content: "seller_left" }, orderBy: { id: "desc" }, select: { id: true } });
    const dislikes = await prisma.supportMessage.count({
      where: { chatId: message.chatId, role: "assistant", feedback: -1, ...(reset ? { id: { gt: reset.id } } : null) },
    });
    const chat = await prisma.supportChat.update({ where: { id: message.chatId }, data: { dislikes } });
    return NextResponse.json({ feedback: value || null, chat: shapeChat(chat) });
  } catch (error) {
    console.error("اُرکی: ثبت بازخورد انجام نشد:", error.message);
    return NextResponse.json({ error: "ثبت بازخورد انجام نشد." }, { status: 500 });
  }
}
