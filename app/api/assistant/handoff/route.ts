import { NextResponse } from "next/server";
import { limitByIp, tooManyRequests } from "@/lib/rateLimit";
import { STATUS, canHandoff } from "@/lib/assistant/config";
import { chatIdentity, currentChat, shapeChat, shapeMessage, startHandoff } from "@/lib/assistant/chats";
import { aiReady } from "@/lib/assistant/engine";

// دکمهٔ «اتصال به فروشنده» ویجت. فقط وقتی مجاز است که پاسخ‌های اُرکی در همین گفتگو به اندازهٔ کافی دیسلایک گرفته باشند، اُرکی جوابی برای پیام مشتری
// نداشته باشد یا اُرکی خاموش باشد (canHandoff).
// گفتگویی که از قبل دست فروشنده است همان را برمی‌گرداند
export async function POST(req: Request) {
  try {
    const limited = limitByIp(req, "orki-handoff", 10, 600);
    if (limited) return tooManyRequests(limited.retryAfter);
    const identity = await chatIdentity(req);
    if (!identity) return NextResponse.json({ error: "شناسهٔ گفتگو نامعتبر است." }, { status: 400 });

    const ready = aiReady();
    // اُرکی خاموش و هنوز گفتگویی نیست: گفتگو همین‌جا ساخته می‌شود تا مشتری بتواند برای فروشنده بنویسد
    const chat = await currentChat(identity, { create: !ready });
    if (!chat) return NextResponse.json({ error: "گفتگویی برای اتصال نیست." }, { status: 404 });
    if (chat.status !== STATUS.ai) return NextResponse.json({ chat: shapeChat(chat), message: null });
    if (!canHandoff(chat, ready)) {
      return NextResponse.json({ error: "اتصال به فروشنده بعد از امتحان پاسخ‌های اُرکی فعال می‌شود." }, { status: 403 });
    }
    const handoff = await startHandoff(chat, identity);
    return NextResponse.json({ chat: shapeChat(handoff.chat), message: shapeMessage(handoff.event) });
  } catch (error) {
    console.error("اُرکی: اتصال به فروشنده انجام نشد:", error.message);
    return NextResponse.json({ error: "اتصال به فروشنده انجام نشد." }, { status: 500 });
  }
}
