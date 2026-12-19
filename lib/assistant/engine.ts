import { runRulesTurn } from "@/lib/assistant/rules";

// با ASSISTANT_DISABLED پیام‌ها مستقیم برای فروشنده می‌روند.
export const aiReady = () => !["1", "true"].includes(String(process.env.ASSISTANT_DISABLED || "").toLowerCase());

export const activeEngine = () => (aiReady() ? "rules" : null);

export function engineInfo() {
  const engine = activeEngine();
  // ساختار پاسخ پنل مدیریت را برای مصرف‌کنندگان قبلی حفظ می‌کنیم.
  return { enabled: engine !== null, engine, model: null, note: null };
}

export function runTurn({ chat, text, user, page, send }) {
  return runRulesTurn({ chatId: chat.id, text, user, page, send });
}

export function turnErrorText(error: { message?: string }) {
  console.error("اُرکی: خطا در پاسخ‌گویی:", error?.message ?? error);
  return "پاسخ‌دادن با مشکل روبه‌رو شد؛ لطفاً دوباره تلاش کنید.";
}
