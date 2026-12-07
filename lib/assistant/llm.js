import Anthropic from "@anthropic-ai/sdk";
import { getProductBySlug } from "@/lib/products";
import { historyForModel } from "@/lib/assistant/chats";
import { CLAUDE_MODEL } from "@/lib/assistant/engine";
import { SYSTEM_PROMPT } from "@/lib/assistant/prompt";
import { TOOL_STATUS, buildTools } from "@/lib/assistant/tools";

// موتور اختیاری اُرکی: هوش مصنوعی Claude (فقط سرور؛ فقط وقتی ASSISTANT_ENGINE=claude و کلید هست، engine.js) با SDK رسمی Anthropic و حلقهٔ ابزارِ خودِ SDK
// (toolRunner) روی همین سرور. موتور پیش‌فرض قاعده‌محور است (rules.js) و این فایل در آن حالت اصلاً بار نمی‌شود.
//
// تنظیمات (در .env؛ کلید را خودتان بگذارید):
//   ASSISTANT_ENGINE    claude
//   ANTHROPIC_API_KEY   کلید API از platform.claude.com
//   ASSISTANT_MODEL     مدل (پیش‌فرض claude-opus-5-5). ارزان‌ترین گزینه: claude-haiku-5-5
//   ASSISTANT_EFFORT    عمق فکر مدل: low (پیش‌فرض؛ مناسب گفتگو)، medium یا high
//
// رد درخواست به‌دلیل سیاست ایمنی (refusal): برای مدل‌هایی که پشتیبانی می‌کنند fallbacks: "default" روشن است تا همان درخواست خودکار روی مدل جایگزین
// تکرار شود. تاریخچهٔ گفتگو فقط متن نوبت‌های قبل است (بلوک‌های thinking ذخیره و دوباره فرستاده نمی‌شوند)، پس کوتاه کردن تاریخچه مشکلی نمی‌سازد.

const MODEL = CLAUDE_MODEL;
const EFFORT = ["low", "medium", "high"].includes(process.env.ASSISTANT_EFFORT) ? process.env.ASSISTANT_EFFORT : "low";
// مدل‌هایی که fallbacks سمت سرور را می‌پذیرند (روی بقیه فرستادنش خطای ۴۰۰ می‌دهد)
const SUPPORTS_FALLBACKS = /^claude-(fable-5|mythos-5|opus-5|sonnet-5-5)/.test(MODEL);

// اطلاعات این نوبت برای مدل: ورود مشتری و صفحه‌ای که در آن است (اگر صفحهٔ یک محصول باشد، «این محصول» یعنی همان)
async function turnContext(user, page) {
  const lines = [user ? `مشتری وارد حساب شده است؛ نامش «${user.name}» است.` : "مشتری وارد حساب نشده است (مهمان)."];
  const slug = typeof page === "string" ? page.match(/^\/products\/([^/?#]+)/)?.[1] : null;
  if (slug) {
    const product = await getProductBySlug(slug).catch(() => null);
    if (product) lines.push(`مشتری الان در صفحهٔ محصول «${product.name}» (شناسهٔ ${product.id}) است؛ اگر از «این محصول» یا «این چرخ» حرف زد، منظورش همین است.`);
  }
  return lines.join("\n");
}

// یک نوبت با Claude برای گفتگوی ذخیره‌شده (پیام تازهٔ مشتری پیش از این ذخیره شده و آخرین نوبت تاریخچه است)
export async function runClaudeTurn({ chat, user, page, send }) {
  const [history, context] = await Promise.all([historyForModel(chat.id), turnContext(user, page)]);
  return runAssistantTurn({ history, context, user, send });
}

const state = (globalThis.__orkiAssistant ??= { client: null });
const client = () => (state.client ??= new Anthropic({ maxRetries: 2, timeout: 90_000 }));

const REFUSAL_TEXT = "متأسفم، در این مورد نمی‌توانم کمکی کنم. اگر سؤالی دربارهٔ محصولات، خرید یا سفارش‌تان دارید، خوشحال می‌شوم جواب بدهم.";
const EMPTY_TEXT = "متأسفم، این بار نتوانستم جواب کاملی پیدا کنم. لطفاً سؤالتان را کمی دقیق‌تر بپرسید.";

class TruncatedToolInput extends Error {}

// یک نوبت پاسخ اُرکی، جریانی. history: نوبت‌های قبل (آخری پیام همین حالای مشتری)؛ context: اطلاعات این نوبت (ورود مشتری، صفحهٔ فعلی) که به‌صورت پیام system
// بعد از پیام مشتری می‌آید تا دستور سیستم ثابت بماند و کش شود. send(event): رویدادهای ویجت ({ t: "delta" | "status" | "products" | "rewind" }).
// خروجی: { text, cards } برای ذخیره. خطاهای API (کلید نامعتبر، شلوغی، ...) پرتاب می‌شوند؛ پیام مناسب مشتری را errorText می‌سازد
export async function runAssistantTurn({ history, context, user, send }) {
  let cards = [];
  const tools = buildTools({
    user,
    onCards: (items) => {
      for (const card of items) if (cards.length < 6 && !cards.some((c) => c.id === card.id)) cards.push(card);
      send({ t: "products", items: cards });
    },
  });

  const settings = { stream: true, max_iterations: 6, thread: false };
  let runner = client().beta.messages.toolRunner({
    model: MODEL,
    max_tokens: 8000, // سقف هزینه هر پاسخ؛ جواب‌ها کوتاه‌اند و فکر مدل هم جزو همین است
    system: SYSTEM_PROMPT,
    output_config: { effort: EFFORT },
    cache_control: { type: "ephemeral" },
    ...(SUPPORTS_FALLBACKS ? { betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" } : null),
    tools,
    messages: context ? [...history, { role: "system", content: context }] : history,
    ...settings,
  });

  let text = "";
  let refused = false;
  for (let attempt = 0; ; attempt++) {
    let turnStart = text.length;
    try {
      for await (const stream of runner) {
        turnStart = text.length;
        for await (const event of stream) {
          if (event.type === "content_block_start" && event.content_block.type === "tool_use") {
            send({ t: "status", text: TOOL_STATUS[event.content_block.name] ?? "اُرکی در حال بررسی است…" });
          } else if (event.type === "content_block_delta" && event.delta.type === "text_delta") {
            // متن نوبت بعدی (بعد از نتیجهٔ ابزار) با یک خط خالی از متن قبلی جدا می‌شود
            const piece = text.length > turnStart || !text ? event.delta.text : `\n\n${event.delta.text}`;
            text += piece;
            send({ t: "delta", text: piece });
          }
        }
        const message = await stream.finalMessage();
        attempt = 0;
        // رد کامل (بعد از مدل‌های جایگزین هم): متن نیمه‌کاره دور ریخته می‌شود و ابزارهای این نوبت اجرا نمی‌شوند
        if (message.stop_reason === "refusal") {
          refused = true;
          break;
        }
        // ورودی ابزاری که به سقف توکن خورده و بریده شده نباید اجرا شود
        if (message.stop_reason === "max_tokens" && message.content.some((b) => b.type === "tool_use")) throw new TruncatedToolInput("tool input truncated");
      }
      break;
    } catch (error) {
      if (error instanceof Anthropic.APIError || error instanceof TruncatedToolInput || attempt >= 2) throw error;
      // قطع اتصال وسط جریان یا ورودی ابزارِ خراب: همان نوبت دوباره خواسته می‌شود و متن نیمه‌کارهٔ آن از ویجت پاک می‌شود
      text = text.slice(0, turnStart);
      send({ t: "rewind", text });
      runner = client().beta.messages.toolRunner({ ...runner.params, ...settings });
    }
  }

  if (refused) {
    cards = [];
    send({ t: "rewind", text: "" });
    send({ t: "products", items: [] });
    return { text: REFUSAL_TEXT, cards };
  }
  return { text: text.trim() || EMPTY_TEXT, cards };
}

// پیام خطای مناسب مشتری برای خطاهای اتصال به Claude (جزئیات فقط در لاگ سرور)
export function errorText(error) {
  if (error instanceof Anthropic.AuthenticationError || error instanceof Anthropic.PermissionDeniedError) {
    console.error("اُرکی: کلید ANTHROPIC_API_KEY نامعتبر است یا دسترسی ندارد:", error.message);
    return "اُرکی فعلاً در دسترس نیست. می‌توانید با تلفن فروشگاه تماس بگیرید.";
  }
  if (error instanceof Anthropic.RateLimitError || error instanceof Anthropic.OverloadedError || error instanceof Anthropic.ServiceUnavailableError) {
    return "اُرکی الان سرش خیلی شلوغ است؛ لطفاً چند لحظهٔ دیگر دوباره بپرسید.";
  }
  if (error instanceof Anthropic.APIConnectionError) {
    console.error("اُرکی: ارتباط با سرویس Claude برقرار نشد:", error.message);
    return "ارتباط اُرکی با سرویس هوش مصنوعی برقرار نشد؛ لطفاً دوباره تلاش کنید.";
  }
  console.error("اُرکی: خطا در پاسخ‌گویی:", error?.status ?? "", error?.message ?? error);
  return "پاسخ‌دادن با مشکل روبه‌رو شد؛ لطفاً دوباره تلاش کنید.";
}
