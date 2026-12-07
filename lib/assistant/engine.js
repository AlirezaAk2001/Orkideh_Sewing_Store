import { ENGINES } from "@/lib/assistant/config";
import { runRulesTurn } from "@/lib/assistant/rules";

// انتخاب موتور پاسخ اُرکی (فقط سرور). تنظیمات در .env:
//   ASSISTANT_ENGINE    rules (پیش‌فرض) = موتور قاعده‌محور خود سایت (lib/assistant/rules.js)، بی‌هزینه و بدون هیچ سرویس بیرونی
//                       claude = هوش مصنوعی Claude (lib/assistant/llm.js)؛ فقط وقتی ANTHROPIC_API_KEY هم باشد، وگرنه همان rules کار می‌کند
//   ASSISTANT_DISABLED  1 یا true = خاموش کردن اُرکی (پیام‌ها مستقیم برای فروشنده می‌روند)
//   ASSISTANT_MODEL و ASSISTANT_EFFORT فقط برای موتور claude (llm.js)

export const CLAUDE_MODEL = process.env.ASSISTANT_MODEL || "claude-opus-5-5";

const disabled = () => ["1", "true"].includes(String(process.env.ASSISTANT_DISABLED || "").toLowerCase());
const wantsClaude = () => String(process.env.ASSISTANT_ENGINE || "").trim().toLowerCase() === ENGINES.claude;
const hasKey = () => Boolean(process.env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_AUTH_TOKEN);

// موتور فعال: rules، claude یا null (اُرکی خاموش)
export function activeEngine() {
  if (disabled()) return null;
  return wantsClaude() && hasKey() ? ENGINES.claude : ENGINES.rules;
}

export const aiReady = () => activeEngine() !== null;

// وضعیت برای پنل: { enabled, engine, model, note }. note: تنظیمی که اثر نکرده (claude بدون کلید)
export function engineInfo() {
  const engine = activeEngine();
  return {
    enabled: engine !== null,
    engine,
    model: engine === ENGINES.claude ? CLAUDE_MODEL : null,
    note: engine === ENGINES.rules && wantsClaude() ? "ASSISTANT_ENGINE=claude است ولی ANTHROPIC_API_KEY نیست؛ موتور خود سایت جواب می‌دهد" : null,
  };
}

// یک نوبت جواب: { text, cards, unanswered? }. موتور claude فقط وقتی لازم است بار می‌شود (SDK آن در موتور rules اصلاً خوانده نمی‌شود)
export async function runTurn({ chat, text, user, page, send }) {
  if (activeEngine() === ENGINES.claude) {
    const llm = await import("@/lib/assistant/llm");
    return llm.runClaudeTurn({ chat, user, page, send });
  }
  return runRulesTurn({ chatId: chat.id, text, user, page, send });
}

// پیام خطای مناسب مشتری (جزئیات فقط در لاگ سرور)
export async function turnErrorText(error) {
  if (activeEngine() === ENGINES.claude) {
    const llm = await import("@/lib/assistant/llm");
    return llm.errorText(error);
  }
  console.error("اُرکی: خطا در پاسخ‌گویی:", error?.message ?? error);
  return "پاسخ‌دادن با مشکل روبه‌رو شد؛ لطفاً دوباره تلاش کنید.";
}
