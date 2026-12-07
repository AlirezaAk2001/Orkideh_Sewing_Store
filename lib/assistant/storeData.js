import prisma from "@/lib/prisma";
import { listProducts } from "@/lib/products";
import { brandOf, normalizeText } from "@/lib/brands";
import { isSoldOut, tracksStock } from "@/lib/stock";
import { toLatinSlug } from "@/lib/slug";
import { getShippingMethods } from "@/lib/shippingConfig";
import { activeMethods } from "@/lib/shipping";

// دادهٔ فروشگاه برای اُرکی (فقط سرور، فقط‌خواندنی): محصولات، مشخصات، دسته‌ها، روش‌های ارسال و سفارش‌های خود مشتری.
// هر دو موتور اُرکی از همین استفاده می‌کنند: موتور قاعده‌محور (rules.js) و ابزارهای Claude (tools.js)

// همهٔ محصولات، با کش کوتاه در حافظه (هر پیام دوباره کل فهرست را از دیتابیس نخواند؛ تغییر قیمت و موجودی حداکثر ۲۰ ثانیه بعد دیده می‌شود)
const TTL_MS = 20_000;
const memo = (globalThis.__orkiProducts ??= { list: null, at: 0, pending: null });
export async function storeProducts() {
  if (memo.list && Date.now() - memo.at < TTL_MS) return memo.list;
  memo.pending ??= listProducts()
    .then((list) => {
      memo.list = list;
      memo.at = Date.now();
      return list;
    })
    .finally(() => {
      memo.pending = null;
    });
  return memo.pending;
}

export const clip = (value, max) => {
  const text = String(value ?? "").replace(/\s+/g, " ").trim();
  return text.length > max ? `${text.slice(0, max)}…` : text;
};
export const priceOf = (p) => Math.round(Number(p.finalPrice ?? p.price) || 0);
export const basePriceOf = (p) => Math.round(Number(p.price) || 0);
export const discountOf = (p) => (Number(p.discount) > 0 ? Number(p.discount) : 0);
export const slugOf = (p) => p.slug || toLatinSlug(p.name);
export const urlOf = (p) => `/products/${slugOf(p)}`;

// موجودی قابل خرید: null یعنی پیگیری نمی‌شود (همیشه موجود)
export const stockOf = (p) => (tracksStock(p) ? Math.max(0, Number(p.stock)) : null);
export { isSoldOut };

// کارت محصول برای نمایش در گفتگو (همان چیزی که در SupportMessage.products ذخیره می‌شود)
export function cardOf(p) {
  return {
    id: p.id,
    name: p.name,
    slug: slugOf(p),
    image: p.image || null,
    price: basePriceOf(p),
    finalPrice: priceOf(p),
    discount: discountOf(p),
    soldOut: isSoldOut(p),
  };
}

// متن قابل جستجوی هر محصول: نام، برند، دسته، «مناسب برای» و ویژگی‌ها
export function haystackOf(p) {
  return normalizeText(`${p.name} ${p.categoryName ?? ""} ${p.suitableFor ?? ""} ${p.additionalFeatures ?? ""}`);
}

// امتیاز تطابق محصول با کلمه‌های جستجو (کلمه‌ها نرمال‌شده): هر کلمه در نام یا برند ۲، در دسته / «مناسب برای» / ویژگی‌ها ۱.
// match(text, token): تابع تطابق کلمه (پیش‌فرض includes؛ موتور قاعده‌محور تطابق با پسوند را می‌دهد)
export function scoreProduct(p, tokens, match = (text, token) => text.includes(token)) {
  const name = normalizeText(p.name);
  const brand = brandOf(p.name);
  const haystack = haystackOf(p);
  let s = 0;
  for (const token of tokens) {
    if (match(name, token) || brand?.tokens.includes(token)) s += 2;
    else if (match(haystack, token)) s += 1;
  }
  return s;
}

export const SORTERS = {
  price_asc: (a, b) => priceOf(a) - priceOf(b),
  price_desc: (a, b) => priceOf(b) - priceOf(a),
  discount: (a, b) => discountOf(b) - discountOf(a),
  newest: (a, b) => b.id - a.id,
  rating: (a, b) => (b.averageRating ?? 0) - (a.averageRating ?? 0) || (b.totalVotes ?? 0) - (a.totalVotes ?? 0),
};

// جستجو: فیلترها (دسته، بازهٔ قیمت، فقط موجود) و بعد امتیاز کلمه‌ها (اگر کلمه‌ای هست فقط محصولات دارای امتیاز، بیشترین اول) و مرتب‌سازی.
// خروجی همهٔ نتیجه‌هاست به ترتیب؛ برش با صدا زننده
export function searchProducts(list, { tokens = [], category = "", minPrice, maxPrice, availableOnly = false, sort, match } = {}) {
  const cat = category ? normalizeText(category) : "";
  let out = list.filter((p) => {
    if (cat && !normalizeText(p.categoryName ?? "").includes(cat)) return false;
    if (Number.isFinite(minPrice) && priceOf(p) < minPrice) return false;
    if (Number.isFinite(maxPrice) && priceOf(p) > maxPrice) return false;
    if (availableOnly && isSoldOut(p)) return false;
    return true;
  });
  if (tokens.length) {
    out = out
      .map((p) => ({ p, s: scoreProduct(p, tokens, match) }))
      .filter((x) => x.s > 0)
      .sort((a, b) => b.s - a.s)
      .map((x) => x.p);
  }
  if (SORTERS[sort]) out = [...out].sort(SORTERS[sort]);
  return out;
}

// مشخصات یک محصول (فقط فیلدهای پر)
export function detailsOf(p) {
  return {
    brand: brandOf(p.name)?.name ?? null,
    category: p.categoryName ?? null,
    seller: p.seller || null,
    material: p.material || null,
    size: p.size || null,
    weight: p.weight || null,
    color: p.color || null,
    voltage: p.voltage || null,
    powerConsumption: p.powerConsumption || null,
    suitableFor: p.suitableFor || null,
    features: p.additionalFeatures || null,
    hasVideo: Boolean(p.video),
    rating: p.totalVotes ? { average: Number(Number(p.averageRating).toFixed(1)), votes: p.totalVotes } : null,
  };
}

// دسته‌ها با تعداد محصول هر کدام
export async function categoriesWithCounts(products) {
  const counts = new Map();
  for (const p of products) if (p.categoryName) counts.set(p.categoryName, (counts.get(p.categoryName) ?? 0) + 1);
  const categories = await prisma.category.findMany({ orderBy: { id: "asc" }, select: { name: true, slug: true } });
  return categories.map((c) => ({ name: c.name, slug: c.slug, products: counts.get(c.name) ?? 0, url: `/categories/${c.slug}` }));
}

// روش‌های ارسال فعال (هزینه به تومان؛ ۰ یعنی رایگان)
export async function shippingMethods() {
  const methods = activeMethods(await getShippingMethods());
  return methods.map((m) => ({ name: m.label, cost: m.cost, description: m.description || null }));
}

export const ORDER_STATUS_TEXT = {
  pending: "منتظر پرداخت",
  processing: "جاری",
  delivered: "تحویل‌داده‌شده",
  returned: "مرجوع‌شده",
};
// توضیح کوتاه هر وضعیت
export const ORDER_STATUS_HINT = {
  pending: "پرداخت انجام نشده؛ از سبد خرید می‌شود پرداختش کرد",
  processing: "پرداخت‌شده؛ در حال آماده‌سازی یا ارسال",
  delivered: "",
  returned: "",
};

export const persianDate = (time) => new Date(time).toLocaleDateString("fa-IR-u-ca-persian", { year: "numeric", month: "long", day: "numeric" });

// سفارش‌های همین مشتری (جدیدترین اول، حداکثر ۵)؛ orderId: فقط همان سفارش
export async function customerOrders(userId, orderId) {
  const orders = await prisma.order.findMany({
    where: { userId, ...(Number.isInteger(orderId) ? { id: orderId } : null) },
    orderBy: { id: "desc" },
    take: 5,
    include: { OrderItems: { include: { Product: { select: { name: true } } } } },
  });
  return orders.map((o) => ({
    id: o.id,
    date: persianDate(o.createdAt),
    status: o.status,
    statusText: ORDER_STATUS_TEXT[o.status] ?? o.status,
    statusHint: ORDER_STATUS_HINT[o.status] ?? "",
    total: Math.round(o.totalPrice),
    shipping: o.shippingMethod ? { method: o.shippingMethod, cost: Math.round(o.shippingCost) } : null,
    items: o.OrderItems.map((i) => ({ name: i.Product?.name ?? "محصول حذف‌شده", quantity: i.quantity })),
  }));
}
