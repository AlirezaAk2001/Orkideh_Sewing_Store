import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
import { FAQ_LIMITS, invalidateFaqs, shapeFaq, validateFaq } from "@/lib/assistant/faq";
import { clean } from "@/lib/assistant/understand";
import { engineInfo } from "@/lib/assistant/engine";

const NO_STORE = { "Cache-Control": "no-store" };
const fail = (error, status) => NextResponse.json({ error }, { status });

// پرسش‌های بی‌جواب اُرکی: پیام‌های مشتری که اُرکی جوابی برایشان نداشت، یکی‌شده بر اساس متن (پرسش تکراری یک ردیف با شمار)، جدیدترین اول
async function unansweredGroups() {
  const rows = await prisma.supportMessage.findMany({
    where: { role: "user", unanswered: true },
    orderBy: { id: "desc" },
    take: 300,
    select: { id: true, content: true, createdAt: true, chatId: true },
  });
  const groups = new Map();
  for (const m of rows) {
    const key = clean(m.content).slice(0, 160) || String(m.id);
    const g = groups.get(key);
    if (g) {
      g.ids.push(m.id);
      g.count++;
    } else {
      groups.set(key, { key, text: m.content.slice(0, 400), ids: [m.id], count: 1, lastAt: m.createdAt, chatId: m.chatId });
    }
  }
  return { items: [...groups.values()].slice(0, 60), total: rows.length };
}

// صفحهٔ «پاسخ‌های آمادهٔ اُرکی» پنل (فقط ادمین): همهٔ پاسخ‌ها (جدیدترین اول)، پرسش‌های بی‌جواب و وضعیت موتور
export async function GET(req: Request) {
  try {
    const auth = await requireAdmin(req);
    if (auth.error) return auth.error;
    const [faqs, unanswered] = await Promise.all([prisma.assistantFaq.findMany({ orderBy: { id: "desc" } }), unansweredGroups()]);
    return NextResponse.json({ items: faqs.map(shapeFaq), unanswered, assistant: engineInfo(), limits: FAQ_LIMITS }, { headers: NO_STORE });
  } catch (error) {
    console.error("Error listing assistant answers:", error.message);
    return fail("دریافت پاسخ‌های آماده انجام نشد. اگر migration تازهٔ اُرکی را اجرا نکرده‌اید، اول آن را اجرا کنید.", 500);
  }
}

// پاسخ تازه. resolveIds: پرسش‌های بی‌جوابی که این پاسخ برایشان نوشته شده (از فهرست «پرسش‌های بی‌جواب» برداشته می‌شوند)
export async function POST(req: Request) {
  try {
    const auth = await requireAdmin(req);
    if (auth.error) return auth.error;
    const body = await req.json().catch(() => ({}));
    const { data, error } = validateFaq(body ?? {});
    if (error) return fail(error, 400);
    if ((await prisma.assistantFaq.count()) >= FAQ_LIMITS.count) return fail(`حداکثر ${FAQ_LIMITS.count.toLocaleString("fa-IR")} پاسخ آماده می‌شود نوشت.`, 400);

    const ids = Array.isArray(body.resolveIds) ? body.resolveIds.filter((n) => Number.isInteger(n)).slice(0, 300) : [];
    const [faq] = await prisma.$transaction([
      prisma.assistantFaq.create({ data }),
      ...(ids.length ? [prisma.supportMessage.updateMany({ where: { id: { in: ids }, role: "user" }, data: { unanswered: false } })] : []),
    ]);
    invalidateFaqs();
    return NextResponse.json({ item: shapeFaq(faq) });
  } catch (error) {
    console.error("Error creating assistant answer:", error.message);
    return fail("ذخیرهٔ پاسخ انجام نشد.", 500);
  }
}
