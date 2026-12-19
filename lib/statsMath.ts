// محاسبهٔ خالص آمار داشبورد ادمین (بدون دیتابیس) تا جداگانه تست شود؛ کوئری‌ها در lib/adminStats.ts هستند.
// روز بر اساس تقویم تهران حساب می‌شود، نه UTC: سفارشی که ساعت ۰۱:۰۰ بامداد تهران ثبت شده در UTC هنوز «دیروز» است.
import { tracksStock } from "@/lib/stock";
import { orderGroup, PAID_STATUSES } from "@/lib/orderStatus";

export const TZ = "Asia/Tehran";

// گروه‌های نمودار سفارش‌ها، شامل آماده‌سازی و ارسال در گروه جاری
// فروش فقط سفارش‌های پرداخت‌شده است (همان تعریف «پرفروش‌ترین‌ها» در lib/products.ts)
export const STATUSES = ["pending", "processing", "delivered", "returned"];
export { PAID_STATUSES };
export const RANGES = [7, 30, 90];
export const LOW_STOCK_THRESHOLD = 5;

const dayFmt = new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" });
const wallFmt = new Intl.DateTimeFormat("en-US", {
  timeZone: TZ,
  hourCycle: "h23",
  year: "numeric",
  month: "numeric",
  day: "numeric",
  hour: "numeric",
  minute: "numeric",
  second: "numeric",
});

// «۲۰۲۶-۱۰-۳۰» برای لحظهٔ داده‌شده، به وقت تهران
export const dayKey = (date: Date) => dayFmt.format(date);

// کلید n روز آخر از قدیم به جدید؛ روزها با حساب تقویمی کم می‌شوند نه با ۲۴ساعت
export function lastDayKeys(n: number, now = new Date()) {
  const [y, m, d] = dayKey(now).split("-").map(Number);
  const base = Date.UTC(y, m - 1, d);
  return Array.from({ length: n }, (_, i) => new Date(base - (n - 1 - i) * 86400000).toISOString().slice(0, 10));
}

// لحظهٔ (UTC) شروع یک روز تهران
export function dayStart(key: string) {
  const [y, m, d] = key.split("-").map(Number);
  const guess = Date.UTC(y, m - 1, d);
  const p = Object.fromEntries(wallFmt.formatToParts(new Date(guess)).map((x) => [x.type, Number(x.value)]));
  const wallAsUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  return new Date(guess - (wallAsUtc - guess));
}

const num = (v: unknown) => (Number.isFinite(Number(v)) ? Number(v) : 0);

// فروش و تعداد سفارش پرداخت‌شدهٔ هر روز؛ روز بی‌فروش هم با صفر در فهرست می‌ماند تا محور زمان بی‌سوراخ بماند
export function bucketDaily(orders: Pick<import("@prisma/client").Order, "status" | "createdAt" | "totalPrice">[], keys: string[]) {
  const map = new Map(keys.map((k) => [k, { date: k, revenue: 0, orders: 0 }]));
  for (const o of orders) {
    if (!PAID_STATUSES.includes(o.status)) continue;
    const b = map.get(dayKey(new Date(o.createdAt)));
    if (!b) continue;
    b.revenue += num(o.totalPrice);
    b.orders += 1;
  }
  return keys.map((k) => map.get(k));
}

// مشتریان جدید (ثبت‌نام‌شده‌های تأییدشده) در هر روز؛ مثل bucketDaily روزِ بدون ثبت‌نام با صفر می‌ماند
export function bucketCustomers(createdAts: Date[], keys: string[]) {
  const map = new Map(keys.map((k) => [k, 0]));
  for (const t of createdAts) {
    const d = new Date(t);
    if (Number.isNaN(d.getTime())) continue;
    const k = dayKey(d);
    if (map.has(k)) map.set(k, map.get(k) + 1);
  }
  return keys.map((k) => map.get(k));
}

// میانگین هر سفارشِ «۷ روز منتهی به هر روز» برای نمودار کوچک. میانگین خودِ آن روز معنی ندارد (روز بی‌سفارش تعریف‌نشده است و روز تک‌سفارشی
// همان یک سفارش) و خط را بی‌دلیل بالا و پایین می‌پرد. rows = فروش روزانه از قدیم به جدید که window-1 روز اولش فقط پیش‌نشینی است
// (خروجی همان‌قدر کوتاه‌تر است)؛ روزی که در پنجره‌اش سفارشی نبوده null می‌شود
export const AOV_WINDOW = 7;
export function trailingAov(rows: { revenue: number; orders: number }[], window = AOV_WINDOW) {
  const out = [];
  for (let i = window - 1; i < rows.length; i++) {
    let revenue = 0;
    let count = 0;
    for (let j = i - window + 1; j <= i; j++) {
      revenue += rows[j].revenue;
      count += rows[j].orders;
    }
    out.push(count ? Math.round(revenue / count) : null);
  }
  return out;
}

// جمع یک بازه [from, to): فروش، تعداد سفارش پرداخت‌شده، میانگین هر سفارش و شمار هر وضعیت
export function summarize(orders: Pick<import("@prisma/client").Order, "createdAt" | "status" | "totalPrice">[], from: Date, to: Date) {
  const statuses = Object.fromEntries(STATUSES.map((s) => [s, 0]));
  let revenue = 0;
  let paid = 0;
  for (const o of orders) {
    const t = new Date(o.createdAt).getTime();
    if (t < from.getTime() || t >= to.getTime()) continue;
    const group = orderGroup(o.status);
    if (group in statuses) statuses[group] += 1;
    if (PAID_STATUSES.includes(o.status)) {
      revenue += num(o.totalPrice);
      paid += 1;
    }
  }
  return { revenue, orders: paid, aov: paid ? Math.round(revenue / paid) : 0, statuses };
}

// تغییر درصدی نسبت به دورهٔ قبل؛ null یعنی «قبلاً صفر بوده و حالا چیزی هست» (درصدش معنی ندارد)
export function pctChange(current: number, previous: number) {
  if (!previous) return current ? null : 0;
  return Math.round(((current - previous) / previous) * 100);
}

// پرفروش‌ترین کالاها: بر اساس تعداد فروش، بعد مبلغ فروش، بعد شناسه (ترتیب ثابت)
export function topProducts(items, names, limit = 5) {
  const byId = new Map();
  for (const it of items) {
    const row = byId.get(it.productId) ?? { id: it.productId, quantity: 0, revenue: 0 };
    row.quantity += num(it.quantity);
    row.revenue += num(it.quantity) * num(it.price);
    byId.set(it.productId, row);
  }
  return [...byId.values()]
    .sort((a, b) => b.quantity - a.quantity || b.revenue - a.revenue || a.id - b.id)
    .slice(0, limit)
    .map((r) => ({ ...r, name: names.get(r.id)?.name ?? "کالای حذف‌شده", image: names.get(r.id)?.image ?? null }));
}

// کالاهای رو به اتمام: فقط کالایی که موجودی‌اش پیگیری می‌شود (قاعدهٔ lib/stock.ts)؛ ناموجودها اول می‌آیند
// products باید Category را هم داشته باشد
export function lowStockProducts(products, threshold = LOW_STOCK_THRESHOLD, limit = 8) {
  return products
    .filter((p) => tracksStock(p) && Number(p.stock) <= threshold)
    .sort((a, b) => Number(a.stock) - Number(b.stock) || String(a.name).localeCompare(String(b.name), "fa"))
    .slice(0, limit)
    .map((p) => ({ id: p.id, name: p.name, stock: Number(p.stock), image: p.image ?? null }));
}
