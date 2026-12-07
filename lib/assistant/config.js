// «اُرکی»: دستیار هوشمند فروشگاه ارکیده (ویجت گوشهٔ پایین راست سایت) و پشتیبانی زندهٔ فروشنده.
// ثابت‌ها و منطق خالص مشترک بین سرور و مرورگر (بدون prisma و بدون SDK)؛ نام و شرط اتصال به فروشنده فقط همین‌جا عوض می‌شوند.

export const ASSISTANT_NAME = "اُرکی";
export const ASSISTANT_TITLE = "دستیار هوشمند ارکیده";

// بعد از چند پاسخ دیسلایک‌شده در یک گفتگو گزینهٔ «اتصال به فروشنده» باز می‌شود (همان «پاسخ‌های غیرسازنده» که مدیر خواسته)
export const HANDOFF_AFTER_DISLIKES = 2;
// همین‌طور وقتی اُرکی برای این تعداد پیام پشت‌سرهم جوابی نداشت (موتور قاعده‌محور؛ با اولین جواب درست شمارش صفر می‌شود)
export const HANDOFF_AFTER_MISSES = 1;

// موتور پاسخ اُرکی (ASSISTANT_ENGINE در .env): rules = موتور قاعده‌محور خود سایت بدون هیچ سرویس بیرونی (پیش‌فرض)، claude = هوش مصنوعی Claude (کلید لازم دارد)
export const ENGINES = { rules: "rules", claude: "claude" };

export const MAX_MESSAGE_LENGTH = 1000;

// وضعیت گفتگو (SupportChat.status)
export const STATUS = { ai: "ai", waiting: "waiting", seller: "seller" };

// رویدادهای گفتگو (پیام با role = event؛ content همین کلید است) و متن نمایشی هر کدام
export const EVENTS = {
  handoff: "درخواست اتصال به فروشنده ثبت شد",
  seller_joined: "فروشنده وارد گفتگو شد",
  seller_left: "گفتگو با فروشنده تمام شد؛ اُرکی دوباره در خدمت شماست",
  ai_off: "اُرکی فعلاً در دسترس نیست؛ می‌توانید پیامتان را برای فروشنده بفرستید",
};

// شناسهٔ مهمان: UUID نسخهٔ ۴ (crypto.randomUUID در مرورگر)
export const GUEST_KEY_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

// آیا گزینهٔ «اتصال به فروشنده» برای این گفتگو باز است؟ فقط وقتی اُرکی جواب می‌دهد، و یا پاسخ‌هایش به اندازهٔ کافی دیسلایک گرفته،
// یا جوابی برای پیام مشتری نداشته، یا خودش در دسترس نیست
export function canHandoff(chat, aiReady) {
  if (!chat) return !aiReady;
  return chat.status === STATUS.ai && (!aiReady || chat.dislikes >= HANDOFF_AFTER_DISLIKES || (chat.misses ?? 0) >= HANDOFF_AFTER_MISSES);
}

const normalize = (text) =>
  String(text ?? "")
    .replace(/[يى]/g, "ی")
    .replace(/ك/g, "ک")
    .replace(/‌/g, " ")
    .toLowerCase();

// آیا مشتری در پیامش خواسته به فروشنده (یا یک آدم) وصل شود؟ مثل «من رو به فروشنده وصل کن» یا «می‌خوام با پشتیبان صحبت کنم»
export function wantsSeller(text) {
  const t = normalize(text);
  const verb = /(وصل|متصل|اتصال|ارتباط|صحبت|حرف|گفتگو|گفت و گو|چت|تماس)/.test(t);
  const person = /(فروشنده|مدیر|اپراتور|پشتیبان|کارشناس|انسان|آدم|مسئول|صاحب|ادمین|seller|human|operator|agent)/.test(t);
  return verb && person;
}
