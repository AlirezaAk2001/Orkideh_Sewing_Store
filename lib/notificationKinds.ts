// نوع‌های اعلان (مقدار Notification.kind) و سقف طول فیلدها؛ هم سرور (اعتبارسنجی) و هم رابط‌ها (برچسب و رنگ) از همین فایل می‌خوانند.
// آیکون هر نوع را هر رابط خودش می‌گذارد. ترتیب همان ترتیب گزینه‌ها در فرم ارسال پنل است
export const NOTIFICATION_KINDS = {
  info: { label: "اطلاع‌رسانی", color: "#2563eb" },
  offer: { label: "تخفیف و پیشنهاد", color: "#db2777" },
  order: { label: "سفارش", color: "#059669" },
  alert: { label: "مهم", color: "#d97706" },
};

export const KIND_KEYS = Object.keys(NOTIFICATION_KINDS);
export const DEFAULT_KIND = "info";

export const kindOf = (key) => NOTIFICATION_KINDS[key] ?? NOTIFICATION_KINDS[DEFAULT_KIND];

export const LIMITS = { title: 80, body: 300, link: 300 };

// پیوند اعلان فقط مسیری داخل خود سایت است (با / شروع می‌شود، نه // که به سایت دیگری می‌رود). خالی = null، نامعتبر = undefined
export function cleanLink(value) {
  const link = String(value ?? "").trim();
  if (!link) return null;
  if (!link.startsWith("/") || link.startsWith("//") || link.length > LIMITS.link || /\s/.test(link)) return undefined;
  return link;
}

// صفحه‌ای که با کلیک روی اعلان مرورگر (و پیوند «همهٔ اعلان‌ها») باز می‌شود: بخش اعلان‌های پنل کاربری با همان اعلان باز
export const notificationHref = (id?: number) => (id ? `/profile?tab=notifications&n=${id}` : "/profile?tab=notifications");
