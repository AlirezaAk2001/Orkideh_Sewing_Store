import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { MAX_MESSAGE_LENGTH } from "@/lib/assistant/config";
import { invalidateFaqs } from "@/lib/assistant/faq";
import { runRulesTurn } from "@/lib/assistant/rules";

// «امتحان اُرکی» در پنل: جواب موتور خود سایت به یک پرسش، بدون ذخیره در هیچ گفتگو و بدون شمردن استفادهٔ پاسخ آماده (مثل مشتری مهمان، بدون صفحهٔ محصول).
// source می‌گوید جواب از کجا آمد (پاسخ آماده، جواب داخلی، جستجوی محصول یا «متوجه نشد»)
export async function POST(req: Request) {
  try {
    const auth = await requireAdmin(req);
    if (auth.error) return auth.error;
    const body = await req.json().catch(() => ({}));
    const text = typeof body?.text === "string" ? body.text.trim().slice(0, MAX_MESSAGE_LENGTH) : "";
    if (!text) return NextResponse.json({ error: "یک پرسش بنویسید." }, { status: 400 });
    // پاسخ‌های تازه همین حالا دیده شوند
    invalidateFaqs();
    const result = await runRulesTurn({ text, dryRun: true });
    return NextResponse.json({ text: result.text, cards: result.cards, source: result.source, unanswered: result.unanswered });
  } catch (error) {
    console.error("Error testing assistant:", error.message);
    return NextResponse.json({ error: "آزمایش انجام نشد." }, { status: 500 });
  }
}
