import prisma from "@/lib/prisma";
import { FAQ_WEAK, compileFaq, parseKeywords, scoreFaq } from "@/lib/assistant/understand";

// پاسخ‌های آمادهٔ اُرکی (جدول AssistantFaq) که مدیر در صفحهٔ «پاسخ‌های آمادهٔ اُرکی» پنل می‌نویسد (فقط سرور).
// پاسخ‌های فعال در حافظه نگه داشته می‌شوند و با هر تغییر از پنل (invalidateFaqs) دوباره خوانده می‌شوند.

export const FAQ_LIMITS = { question: 200, keywords: 800, answer: 2000, count: 300 };

const TTL_MS = 60_000;
const memo = (globalThis.__orkiFaqs ??= { list: null, at: 0 });

// پاسخ‌های فعال، آمادهٔ تطابق. اگر جدول هنوز ساخته نشده باشد (migration اجرا نشده) فهرست خالی است و اُرکی بدون آن‌ها کار می‌کند
export async function activeFaqs() {
  if (memo.list && Date.now() - memo.at < TTL_MS) return memo.list;
  try {
    const rows = await prisma.assistantFaq.findMany({ where: { active: true }, orderBy: { id: "asc" } });
    memo.list = rows.map(compileFaq);
  } catch (error) {
    console.error("اُرکی: خواندن پاسخ‌های آماده انجام نشد (migration اجرا شده؟):", error.message);
    memo.list = [];
  }
  memo.at = Date.now();
  return memo.list;
}

export function invalidateFaqs() {
  memo.list = null;
}

// بهترین پاسخ آماده برای پیام (متن یکدست‌شده): { faq, score } یا null
export function bestFaq(text, faqs) {
  let best = null;
  for (const faq of faqs) {
    const score = scoreFaq(text, faq);
    if (score >= FAQ_WEAK && score > (best?.score ?? 0)) best = { faq, score };
  }
  return best;
}

// شمار استفاده از یک پاسخ (بی‌انتظار؛ خطایش جواب مشتری را خراب نمی‌کند)
export function recordFaqHit(id) {
  prisma.assistantFaq.update({ where: { id }, data: { hits: { increment: 1 }, lastHitAt: new Date() } }).catch(() => {});
}

export const shapeFaq = (f) => ({
  id: f.id,
  question: f.question,
  keywords: f.keywords,
  keywordList: parseKeywords(f.keywords),
  answer: f.answer,
  active: f.active,
  hits: f.hits,
  lastHitAt: f.lastHitAt,
  createdAt: f.createdAt,
  updatedAt: f.updatedAt,
});

const text = (value, max) => (typeof value === "string" ? value.replace(/\r\n?/g, "\n").trim().slice(0, max + 1) : "");

// بررسی ورودی فرم پنل: { data } یا { error }. partial: ویرایش (فیلدهای نیامده دست نمی‌خورند)
type FaqInput = Pick<import("@prisma/client").AssistantFaq, "question" | "keywords" | "answer"> & { active?: boolean };
type FaqValidation<T> = { data: T; error?: never } | { error: string; data?: never };

export function validateFaq(body: Partial<FaqInput>): FaqValidation<FaqInput>;
export function validateFaq(body: Partial<FaqInput>, options: { partial: true }): FaqValidation<Partial<FaqInput>>;
export function validateFaq(body: Partial<FaqInput>, { partial = false } = {}): FaqValidation<Partial<FaqInput>> {
  const data: Partial<FaqInput> = {};
  if (!partial || "question" in body) {
    data.question = text(body.question, FAQ_LIMITS.question);
    if (!data.question) return { error: "پرسش نمونه را بنویسید." };
    if (data.question.length > FAQ_LIMITS.question) return { error: `پرسش حداکثر ${FAQ_LIMITS.question.toLocaleString("fa-IR")} نویسه است.` };
  }
  if (!partial || "keywords" in body) {
    data.keywords = text(body.keywords, FAQ_LIMITS.keywords);
    if (data.keywords.length > FAQ_LIMITS.keywords) return { error: "کلیدواژه‌ها خیلی بلندند." };
    if (!parseKeywords(data.keywords).length) return { error: "دست‌کم یک کلیدواژه بنویسید (مثلاً «گارانتی»)." };
  }
  if (!partial || "answer" in body) {
    data.answer = text(body.answer, FAQ_LIMITS.answer);
    if (!data.answer) return { error: "متن پاسخ را بنویسید." };
    if (data.answer.length > FAQ_LIMITS.answer) return { error: `پاسخ حداکثر ${FAQ_LIMITS.answer.toLocaleString("fa-IR")} نویسه است.` };
  }
  if ("active" in body) data.active = body.active !== false;
  return { data };
}
