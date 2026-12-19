import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { limitByIp, tooManyRequests } from "@/lib/rateLimit";
import { chatIdentity, currentChat } from "@/lib/assistant/chats";

// «گفتگوی تازه» ویجت: گفتگوی باز مشتری بایگانی می‌شود (closedAt) و پیام بعدی گفتگوی تازه‌ای می‌سازد. فروشنده گفتگوی بایگانی‌شده را هنوز می‌بیند
export async function POST(req: Request) {
  try {
    const limited = limitByIp(req, "orki-reset", 20, 600);
    if (limited) return tooManyRequests(limited.retryAfter);
    const identity = await chatIdentity(req);
    if (!identity) return NextResponse.json({ error: "شناسهٔ گفتگو نامعتبر است." }, { status: 400 });
    const chat = await currentChat(identity);
    if (chat) await prisma.supportChat.update({ where: { id: chat.id }, data: { closedAt: new Date() } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("اُرکی: شروع گفتگوی تازه انجام نشد:", error.message);
    return NextResponse.json({ error: "شروع گفتگوی تازه انجام نشد." }, { status: 500 });
  }
}
