import prisma from "@/lib/prisma";
import { STORE } from "@/lib/contact";
import { brandOf, matchesQuery } from "@/lib/brands";
import { getProductBySlug } from "@/lib/products";
import { ASSISTANT_NAME } from "@/lib/assistant/config";
import { FAQ_STRONG, GENERIC, clean, hasPhrase, stems, understand } from "@/lib/assistant/understand";
import { activeFaqs, bestFaq, recordFaqHit } from "@/lib/assistant/faq";
import {
  SORTERS,
  basePriceOf,
  cardOf,
  categoriesWithCounts,
  clip,
  customerOrders,
  detailsOf,
  discountOf,
  isSoldOut,
  priceOf,
  shippingMethods,
  stockOf,
  storeProducts,
  urlOf,
} from "@/lib/assistant/storeData";

// موتور قاعده‌محور اُرکی (فقط سرور؛ موتور پیش‌فرض، بدون هیچ سرویس بیرونی و بدون هزینه).
// پیام مشتری را understand.ts تحلیل می‌کند و این‌جا بر اساس آن جواب از دادهٔ واقعی فروشگاه ساخته می‌شود، به این ترتیب:
//   ۱) درخواست وصل شدن به فروشنده  ۲) پاسخ آمادهٔ مدیر که با پیام جور باشد (پرسش‌های متداول؛ اولویتش از جواب‌های داخلی بیشتر است)
//   ۳) سفارش‌های مشتری، روش خرید، تخفیف‌ها، ارسال، پرداخت، آدرس و تماس، حساب کاربری، گارانتی و مرجوعی (اگر پاسخ آماده نباشد: «اطلاع ندارم»)، معرفی اُرکی
//   ۴) محصولات: یک محصول (مشخصات، قیمت، موجودی)، فهرست، مقایسه، پیشنهاد با بودجه و کاربرد  ۵) سلام و تشکر  ۶) «متوجه نشدم»
// چیزی که نمی‌داند را از خودش نمی‌سازد؛ پیامی که جوابی برایش نداشت «بی‌جواب» علامت می‌خورد (unanswered) تا در پنل دیده شود و «اتصال به فروشنده» باز شود.
// جواب با همان قالب ساده‌ی ویجت است: **پررنگ**، فهرست «- » و لینک داخلی [متن](/مسیر).

const fa = (n) => Number(n).toLocaleString("fa-IR");
const toman = (n) => (n > 0 ? `${fa(n)} تومان` : "رایگان");
const phones = () => STORE.phones.map((p) => p.display).join(" یا ");
const MAX_LIST = 4;

// مبلغ کوتاه: ۱۵٬۰۰۰٬۰۰۰ → «۱۵ میلیون تومان»
function money(n) {
  if (n >= 1e9) return `${fa(Math.round(n / 1e8) / 10)} میلیارد تومان`;
  if (n >= 1e6) return `${fa(Math.round(n / 1e5) / 10)} میلیون تومان`;
  if (n >= 1e3) return `${fa(Math.round(n / 1e3))} هزار تومان`;
  return `${fa(Math.round(n))} تومان`;
}

function budgetText(b) {
  if (b.near) return `حدود ${money(b.near)}`;
  if (b.min && b.max) return `بین ${money(b.min).replace(" تومان", "")} تا ${money(b.max)}`;
  if (b.max) return `تا ${money(b.max)}`;
  return `از ${money(b.min)} به بالا`;
}
const inBudget = (b) => (p) => !b || ((!b.min || priceOf(p) >= b.min) && (!b.max || priceOf(p) <= b.max));

const GOAL_LABEL = { beginner: "برای شروع خیاطی", pro: "برای کار حرفه‌ای و تولیدی", home: "برای استفادهٔ خانگی", heavy: "برای پارچه‌های ضخیم" };
const SORT_LABEL = { price_asc: "ارزان‌ترین اول", price_desc: "گران‌ترین اول", rating: "پرامتیازترین اول", newest: "جدیدترین اول", discount: "پرتخفیف‌ترین اول" };

// ═════════ فهرست جستجوی محصولات ═════════

// متن یکدست‌شدهٔ هر محصول (برای هر فهرست تازه از storeProducts یک بار ساخته می‌شود)
const indexes = new WeakMap();
function indexOf(products) {
  let idx = indexes.get(products);
  if (!idx) {
    const accessory = clean("لوازم جانبی");
    idx = products.map((p) => ({
      p,
      name: clean(p.name),
      hay: clean(`${p.name} ${p.categoryName ?? ""} ${p.suitableFor ?? ""} ${p.additionalFeatures ?? ""}`),
      brand: brandOf(p.name),
      accessory: clean(p.categoryName ?? "").includes(accessory),
    }));
    indexes.set(products, idx);
  }
  return idx;
}

const isGeneric = (t) => stems(t).some((s) => GENERIC.has(s));
const tokenIn = (text, token) => (/^\d+$/.test(token) ? text.includes(token) : stems(token).some((s) => hasPhrase(text, s)));

// امتیاز هر محصول: score کل (نام یا برند ۲، بقیهٔ متن ۱)، named شمار کلمه‌های خاص (نه «چرخ» و «خیاطی») در نام، loose همان‌ها در بقیهٔ متن، fit تطابق کاربرد
function rank(idx, tokens, suit) {
  return idx.map((e) => {
    let score = 0;
    let named = 0;
    let loose = 0;
    for (const t of tokens) {
      const generic = isGeneric(t);
      if (tokenIn(e.name, t) || e.brand?.tokens.includes(t)) {
        score += 2;
        if (!generic) named++;
      } else if (tokenIn(e.hay, t)) {
        score += 1;
        if (!generic) loose++;
      }
    }
    let fit = 0;
    for (const t of suit) if (tokenIn(e.hay, t)) fit++;
    return { ...e, score, named, loose, fit };
  });
}

const soldLast = (a, b) => Number(isSoldOut(a.p)) - Number(isSoldOut(b.p));
// ترتیب نتیجه‌ها: مرتبط‌تر، موجود، کاربرد جورتر، مرتب‌سازی خواسته‌شده، امتیاز خریداران
function order(rows, sort) {
  return [...rows].sort(
    (a, b) => b.named - a.named || b.score - a.score || soldLast(a, b) || b.fit - a.fit || (SORTERS[sort]?.(a.p, b.p) ?? 0) || SORTERS.rating(a.p, b.p)
  );
}

// ═════════ تکه‌های متن ═════════

type ReplyOptions = {
  cards?: Awaited<ReturnType<typeof storeProducts>>;
  kind?: string;
  label?: string;
  id?: number;
  unanswered?: boolean;
};

const reply = (text: string, { cards = [], kind = "intent", label, id, unanswered = false }: ReplyOptions = {}) => ({
  text,
  cards: cards.slice(0, 6).map(cardOf),
  source: { kind, label, ...(id ? { id } : null) },
  unanswered,
});

const productLine = (p) => `**${p.name}** — ${toman(priceOf(p))}${discountOf(p) ? ` (${fa(discountOf(p))}٪ تخفیف)` : ""}${isSoldOut(p) ? " · ناموجود" : ""}`;
const priceSentence = (p) => `${toman(priceOf(p))}${discountOf(p) ? ` (با ${fa(discountOf(p))}٪ تخفیف؛ قیمت قبل ${toman(basePriceOf(p))})` : ""}`;
function stockText(p, bold = true) {
  if (isSoldOut(p)) return bold ? "فعلاً **ناموجود** است" : "فعلاً ناموجود";
  const n = stockOf(p);
  if (n !== null && n <= 3) return bold ? `موجود است؛ فقط ${fa(n)} عدد مانده` : `موجود (فقط ${fa(n)} عدد مانده)`;
  return bold ? "موجود است" : "موجود";
}

// جایگزین‌های موجود برای محصول ناموجود: همان دسته، نزدیک‌ترین قیمت
function alternatives(p, products, count = 2) {
  return products
    .filter((x) => x.id !== p.id && !isSoldOut(x) && x.categoryName && x.categoryName === p.categoryName)
    .sort((a, b) => Math.abs(priceOf(a) - priceOf(p)) - Math.abs(priceOf(b) - priceOf(p)))
    .slice(0, count);
}

// لینک «همهٔ نتیجه‌ها» به صفحهٔ محصولات با همان جستجو و فیلترها (/products?q=&min=&max=&discount=1&sort=)
function moreLink({ q, budget, discount, sort }: { q?: string; budget?: { min?: number; max?: number }; discount?: boolean; sort?: string } = {}) {
  const params = new URLSearchParams();
  if (q) params.set("q", q);
  if (budget?.min) params.set("min", String(Math.round(budget.min)));
  if (budget?.max) params.set("max", String(Math.round(budget.max)));
  if (discount) params.set("discount", "1");
  const s = { price_asc: "price-asc", price_desc: "price-desc", discount: "discount", newest: "newest", rating: "rating" }[sort];
  if (s) params.set("sort", s);
  const qs = params.toString();
  return `/products${qs ? `?${qs}` : ""}`;
}

function listText(intro: string, list: Awaited<ReturnType<typeof storeProducts>>, total: number, more?: string) {
  const lines = [intro, ...list.map((p) => `- ${productLine(p)}`)];
  if (total > list.length) lines.push(more ? `${fa(total - list.length)} محصول دیگر هم هست: [همهٔ نتیجه‌ها](${more})` : `${fa(total - list.length)} محصول دیگر هم هست.`);
  if (list.length > 1) lines.push("برای مشخصات هر کدام بنویسید، مثلاً «مشخصات اولی».");
  return lines.join("\n");
}

function detailsText(p) {
  const d = detailsOf(p);
  const lines = [`**${p.name}**`, `- قیمت: ${priceSentence(p)}`, `- وضعیت: ${stockText(p, false)}`];
  if (d.brand) lines.push(`- برند: ${d.brand}`);
  if (d.category) lines.push(`- دسته: ${d.category}`);
  if (d.suitableFor) lines.push(`- مناسب برای: ${clip(d.suitableFor, 160)}`);
  for (const [label, value] of [
    ["جنس", d.material],
    ["اندازه", d.size],
    ["وزن", d.weight],
    ["رنگ", d.color],
    ["ولتاژ", d.voltage],
    ["توان مصرفی", d.powerConsumption],
  ]) {
    if (value) lines.push(`- ${label}: ${clip(value, 60)}`);
  }
  if (d.rating) lines.push(`- امتیاز خریداران: ${fa(d.rating.average)} از ۵ (${fa(d.rating.votes)} رأی)`);
  if (d.features) lines.push(`- ویژگی‌ها: ${clip(d.features, 240)}`);
  lines.push(`مشخصات کامل و عکس‌ها در [صفحهٔ محصول](${urlOf(p)})${d.hasVideo ? "؛ ویدیوی محصول هم آن‌جاست" : ""}.`);
  return lines.join("\n");
}

// ═════════ پاسخ‌ها ═════════

const MISS_HELP = [
  "می‌توانم در این‌ها کمکتان کنم:",
  "- پیدا کردن محصول، قیمت و موجودی (مثلاً «قیمت چرخ ژانومه» یا «چرخ خانگی زیر ۱۵ میلیون»)",
  "- روش‌ها و هزینهٔ ارسال، و روش خرید و پرداخت",
  "- وضعیت سفارش‌هایتان",
].join("\n");

function miss() {
  return reply(`ببخشید، منظورتان را درست متوجه نشدم 🙏\n${MISS_HELP}\nاگر سؤالتان چیز دیگری است، می‌توانم شما را به **فروشنده** وصل کنم.`, { kind: "miss", label: "متوجه نشد", unanswered: true });
}

function smallTalk(ctx) {
  const { u, user } = ctx;
  if (u.bye) return reply("خدانگهدار! 🌸 هر وقت سؤالی داشتید، اُرکی همین گوشهٔ صفحه است.", { kind: "smalltalk", label: "خداحافظی" });
  if (u.thanks || u.ack || u.empty) return reply("خواهش می‌کنم! 🌸 اگر سؤال دیگری داشتید، همین‌جا هستم.", { kind: "smalltalk", label: "تشکر" });
  if (u.howAreYou) return reply(`${u.greeting ? "سلام! " : ""}ممنونم، خوبم! 🌸 بفرمایید، چه کمکی از دستم برمی‌آید؟`, { kind: "smalltalk", label: "احوال‌پرسی" });
  const name = user?.name?.trim().split(/\s+/)[0];
  return reply(
    `سلام${name ? ` ${name}` : ""}! 👋 من ${ASSISTANT_NAME} هستم، دستیار فروشگاه ارکیده.\nدربارهٔ محصولات، قیمت و موجودی، ارسال یا سفارش‌هایتان بپرسید؛ مثلاً «چرخ خانگی زیر ۱۵ میلیون» یا «هزینهٔ ارسال چقدره؟».`,
    { kind: "smalltalk", label: "سلام" }
  );
}

function identity() {
  return reply(
    `من ${ASSISTANT_NAME} هستم، دستیار خودکار فروشگاه ارکیده (اسمم از گل ارکیده آمده) 🌸\nاز روی اطلاعات خود فروشگاه به سؤال‌های محصول، قیمت، موجودی، ارسال و سفارش جواب می‌دهم. اگر جایی نتوانستم کمک کنم، به فروشنده وصلتان می‌کنم.`,
    { label: "معرفی اُرکی" }
  );
}

function sellerInfo() {
  return reply(
    `من خودم الان نمی‌توانم شما را به فروشنده وصل کنم، مگر اینکه جواب سؤالتان را نداشته باشم 🙏\nسؤالتان را بنویسید؛ اگر جوابی نداشتم یا جواب‌هایم کمکی نکرد (👎)، دکمهٔ **اتصال به فروشنده** همین‌جا باز می‌شود.\nتلفن فروشگاه هم: ${phones()}`,
    { label: "درخواست فروشنده" }
  );
}

function faqAnswer(match) {
  return reply(match.faq.answer, { kind: "faq", label: match.faq.question, id: match.faq.id });
}

async function orders(ctx) {
  const { u, user } = ctx;
  if (!user) {
    return reply("برای دیدن سفارش‌هایتان اول [وارد حساب شوید](/auth)؛ بعد همین‌جا وضعیتشان را می‌گویم.\nهمهٔ سفارش‌ها در [سفارش‌های من](/profile?tab=orders) هم هست.", {
      label: "سفارش‌ها (مهمان)",
    });
  }
  ctx.status("orders");
  if (u.orderId) {
    const [one] = await customerOrders(user.id, u.orderId);
    if (one) {
      const lines = [
        `سفارش **#${fa(one.id)}** (${one.date}):`,
        `- وضعیت: **${one.statusText}**${one.statusHint ? ` (${one.statusHint})` : ""}`,
        `- مبلغ: ${toman(one.total)}`,
      ];
      if (one.shipping) lines.push(`- ارسال: ${one.shipping.method} (${toman(one.shipping.cost)})`);
      if (one.items.length) lines.push(`- اقلام: ${one.items.map((i) => `${i.name}${i.quantity > 1 ? ` × ${fa(i.quantity)}` : ""}`).join("، ")}`);
      lines.push(one.status === "pending" ? "پرداختش را از [سبد خرید](/profile?tab=cart) می‌توانید انجام دهید." : "جزئیات کامل در [سفارش‌های من](/profile?tab=orders) است.");
      return reply(lines.join("\n"), { label: "وضعیت یک سفارش" });
    }
  }
  const list = await customerOrders(user.id);
  if (!list.length) return reply("هنوز سفارشی در حساب شما ثبت نشده است. از [همهٔ محصولات](/products) شروع کنید 🌸", { label: "سفارش‌ها" });
  const lines = [];
  if (u.orderId) lines.push(`سفارش شمارهٔ ${fa(u.orderId)} در حساب شما پیدا نشد.`);
  lines.push("سفارش‌های اخیر شما:");
  for (const o of list) lines.push(`- **#${fa(o.id)}** · ${o.date} · **${o.statusText}** · ${toman(o.total)}`);
  if (list.some((o) => o.status === "pending")) lines.push("سفارش «منتظر پرداخت» را از [سبد خرید](/profile?tab=cart) می‌توانید پرداخت کنید.");
  lines.push("جزئیات هر سفارش در [سفارش‌های من](/profile?tab=orders) است.");
  return reply(lines.join("\n"), { label: "سفارش‌ها" });
}

function howToBuy() {
  return reply(
    [
      "خرید از سایت این‌طوری است:",
      "۱. اگر حساب ندارید، [ثبت‌نام یا ورود](/auth) کنید.",
      "۲. در صفحهٔ هر محصول، آن را به سبد خرید اضافه کنید.",
      "۳. در [سبد خرید](/profile?tab=cart) آدرس و روش ارسال را انتخاب کنید.",
      "۴. پرداخت را آنلاین با درگاه بانکی انجام دهید.",
      "بعد از پرداخت، وضعیت سفارش در [سفارش‌های من](/profile?tab=orders) دیده می‌شود.",
    ].join("\n"),
    { label: "روش خرید" }
  );
}

async function shipping(ctx) {
  ctx.status("shipping");
  const methods = await shippingMethods();
  if (!methods.length) {
    return reply(`الان روش ارسالی در سایت تعریف نشده است؛ برای ارسال با فروشگاه تماس بگیرید: ${phones()}`, { label: "ارسال" });
  }
  const lines = ["روش‌های ارسال فروشگاه:"];
  for (const m of methods) lines.push(`- **${m.name}**: ${toman(m.cost)}${m.description ? ` · ${m.description}` : ""}`);
  lines.push("روش ارسال را موقع پرداخت در [سبد خرید](/profile?tab=cart) انتخاب می‌کنید.");
  return reply(lines.join("\n"), { label: "ارسال" });
}

function payment(ctx) {
  const lines = ["پرداخت در سایت **آنلاین و با درگاه بانکی** انجام می‌شود: در [سبد خرید](/profile?tab=cart) آدرس و روش ارسال را انتخاب می‌کنید و بعد پرداخت را از درگاه بانک انجام می‌دهید."];
  if (ctx.u.paymentOther) lines.push(`دربارهٔ روش‌های دیگر پرداخت (مثل اقساط، چک یا پرداخت در محل) اطلاع دقیقی ندارم؛ لطفاً با فروشگاه تماس بگیرید: ${phones()}`);
  return reply(lines.join("\n"), { label: "پرداخت", unanswered: ctx.u.paymentOther });
}

function contact(ctx) {
  const lines = ["اطلاعات تماس فروشگاه ارکیده:", `- نشانی: ${STORE.address}`];
  for (const p of STORE.phones) lines.push(`- ${p.label}: ${p.display}`);
  lines.push(`- ایمیل: ${STORE.email}`, `- اینستاگرام: @${STORE.instagramHandle}`);
  if (ctx.u.hours) lines.push("ساعت کاری دقیق فروشگاه را ندارم؛ لطفاً پیش از مراجعه تماس بگیرید.");
  lines.push("نقشه و مسیریابی در صفحهٔ [درباره و تماس با فروشگاه](/about) است.");
  return reply(lines.join("\n"), { label: "نشانی و تماس", unanswered: ctx.u.hours });
}

function account(ctx) {
  if (ctx.u.myAddress) {
    return reply("آدرس‌هایتان را در [آدرس‌های من](/profile?tab=addresses) اضافه یا ویرایش کنید؛ موقع پرداخت هم در سبد خرید یکی از آن‌ها را انتخاب می‌کنید.", { label: "آدرس‌های من" });
  }
  const lines = ["برای ورود یا ثبت‌نام به [صفحهٔ ورود](/auth) بروید. بعد از ورود، سفارش‌ها، سبد خرید، آدرس‌ها و تنظیمات حساب در پنل کاربری است."];
  if (/(?:^| )(?:مشکل|نمیتونم|نمیشه|نمیاد|نمیرسه|خطا|ارور|فراموش)/.test(ctx.u.text)) lines.push(`اگر در ورود به حساب مشکلی دارید، با فروشگاه تماس بگیرید: ${phones()}`);
  return reply(lines.join("\n"), { label: "حساب کاربری" });
}

function policy(ctx) {
  const topic = ctx.u.policyTopic ?? "این موضوع";
  return reply(`دربارهٔ ${topic} اطلاع دقیقی ندارم و نمی‌خواهم چیز نادرستی بگویم 🙏\nلطفاً با فروشگاه تماس بگیرید: ${phones()}\nاگر بخواهید، می‌توانم شما را همین‌جا به **فروشنده** وصل کنم.`, {
    label: topic,
    unanswered: true,
  });
}

async function categories(ctx) {
  ctx.status("categories");
  const list = (await categoriesWithCounts(ctx.products)).filter((c) => c.products > 0);
  if (!list.length) return reply("الان محصولی در سایت نیست. به‌زودی برمی‌گردیم 🌸", { label: "دسته‌بندی‌ها" });
  const lines = ["محصولات فروشگاه در این دسته‌هاست:"];
  for (const c of list) lines.push(`- [${c.name}](${c.url}) (${fa(c.products)} محصول)`);
  lines.push("اگر دنبال چیز خاصی هستید، اسمش را بنویسید تا پیدا کنم.");
  return reply(lines.join("\n"), { label: "دسته‌بندی‌ها" });
}

function discounts(ctx) {
  const { u, products } = ctx;
  ctx.status("products");
  const pool = ctx.named.length ? order(ctx.named, u.sort).map((r) => r.p) : products;
  const list = pool
    .filter((p) => discountOf(p) > 0 && inBudget(u.budget)(p))
    .sort((a, b) => Number(isSoldOut(a)) - Number(isSoldOut(b)) || discountOf(b) - discountOf(a));
  const coupon = u.coupon ? `\nدربارهٔ کد تخفیف اطلاعی ندارم؛ برای تخفیف ویژه با فروشگاه تماس بگیرید: ${phones()}` : "";
  const subject = ctx.named.length ? `«${ctx.query}»` : null;
  if (!list.length) {
    return reply(`${subject ? `برای ${subject}` : "الان"} محصول تخفیف‌داری نداریم. تخفیف‌های تازه در [صفحهٔ محصولات](/products) دیده می‌شود.${coupon}`, { label: "تخفیف‌ها" });
  }
  const shown = list.slice(0, MAX_LIST);
  const intro = subject ? `محصولات تخفیف‌دار ${subject}:` : `الان ${fa(list.length)} محصول تخفیف دارد؛ بیشترین تخفیف‌ها:`;
  return reply(listText(intro, shown, list.length, moreLink({ discount: true, sort: "discount", budget: u.budget })) + coupon, { cards: shown, kind: "products", label: "تخفیف‌ها" });
}

// یک محصول: مشخصات، قیمت یا موجودی (و اگر ناموجود است، جایگزین‌های موجود)
function productFocus(ctx, p, focus) {
  const alts = isSoldOut(p) ? alternatives(p, ctx.products) : [];
  let text;
  if (focus === "price") text = `قیمت **${p.name}** الان ${priceSentence(p)} است و ${stockText(p)}.`;
  else if (focus === "stock") text = `**${p.name}** ${stockText(p)}${isSoldOut(p) ? "" : `؛ قیمتش ${priceSentence(p)} است`}.`;
  else text = detailsText(p);
  if (focus !== "details") text += `\nمشخصات کامل در [صفحهٔ محصول](${urlOf(p)}) است.`;
  if (alts.length) text += `\n\nجایگزین‌های موجود:\n${alts.map((a) => `- ${productLine(a)}`).join("\n")}`;
  const label = { details: "مشخصات محصول", price: "قیمت محصول", stock: "موجودی محصول" }[focus];
  return reply(text, { cards: [p, ...alts], kind: "products", label });
}

function compare(list) {
  const lines = ["مقایسهٔ کوتاه:"];
  for (const p of list) {
    const d = detailsOf(p);
    const bits = [`${toman(priceOf(p))}${discountOf(p) ? ` (${fa(discountOf(p))}٪ تخفیف)` : ""}`, stockText(p, false)];
    if (d.suitableFor) bits.push(`مناسب برای ${clip(d.suitableFor, 70)}`);
    if (d.powerConsumption) bits.push(`توان ${clip(d.powerConsumption, 20)}`);
    if (d.weight) bits.push(`وزن ${clip(d.weight, 20)}`);
    if (d.rating) bits.push(`امتیاز ${fa(d.rating.average)} از ۵`);
    lines.push(`- **${p.name}**: ${bits.join(" · ")}`);
  }
  lines.push("برای جزئیات یکی، بنویسید مثلاً «مشخصات اولی»؛ مشخصات کامل هر کدام در صفحهٔ خودش است.");
  return reply(lines.join("\n"), { cards: list, kind: "products", label: "مقایسهٔ محصولات" });
}

function askWhich(fromList) {
  return reply(
    `منظورتان کدام محصول است؟ اسم یا مدلش را بنویسید (مثلاً «قیمت چرخ ژانومه»)${fromList ? "، یا اگر از همین فهرست بالاست بگویید «اولی»، «دومی»…" : "."}`,
    { kind: "products", label: "کدام محصول؟" }
  );
}

function notFound(ctx, words) {
  const what = clip(words.join(" "), 40);
  const where = ctx.u.budget ? ` ${budgetText(ctx.u.budget)}` : "";
  return reply(
    `محصولی برای «${what}»${where} پیدا نکردم 🙏\nمی‌توانید [همهٔ محصولات](/products) را ببینید یا اسم دیگری بنویسید. اگر بخواهید، فروشنده هم می‌تواند راهنمایی‌تان کند.`,
    { kind: "products", label: "محصول پیدا نشد", unanswered: true }
  );
}

// محصول اشاره‌شده («این»، «اولی»، «همین محصول»): از کارت‌های پاسخ قبلی اُرکی یا صفحه‌ای که مشتری در آن است
async function contextProduct(ctx) {
  const { u } = ctx;
  const byId = (id) => ctx.products.find((p) => p.id === id);
  let cards = [];
  if (ctx.chatId) {
    const last = await prisma.supportMessage.findFirst({ where: { chatId: ctx.chatId, role: "assistant" }, orderBy: { id: "desc" }, select: { products: true } });
    cards = Array.isArray(last?.products) ? last.products : [];
  }
  if (u.ordinal !== null && cards.length) {
    const card = u.ordinal === -1 ? cards[cards.length - 1] : cards[u.ordinal];
    const p = card && byId(card.id);
    if (p) return { product: p };
  }
  const slug = typeof ctx.page === "string" ? ctx.page.match(/^\/products\/([^/?#]+)/)?.[1] : null;
  let page = null;
  if (slug) {
    const found = await getProductBySlug(slug).catch(() => null);
    page = found ? (byId(found.id) ?? found) : null;
  }
  if (u.thisPage && page) return { product: page };
  if (cards.length === 1 && byId(cards[0].id)) return { product: byId(cards[0].id) };
  if (page) return { product: page };
  if (cards.length > 1) return { ambiguous: true };
  return null;
}

// پیشنهاد و مرور: بودجه، کاربرد (مبتدی، حرفه‌ای، خانگی، پارچهٔ ضخیم) و مرتب‌سازی
function browse(ctx) {
  const { u } = ctx;
  const rows0 = rank(ctx.idx, u.tokens, u.suit);
  const hit = rows0.filter((r) => r.score > 0);
  let rows = hit.length ? hit : rows0;
  // پیشنهاد چرخ: لوازم جانبی (مثل «روغن چرخ خیاطی») کنار می‌روند، مگر مشتری خودش اسم لوازم را آورده باشد
  if (!rows.some((r) => r.accessory && (r.named || r.loose))) {
    const machines = rows.filter((r) => !r.accessory);
    if (machines.length) rows = machines;
  }
  const fits = rows.some((r) => r.fit > 0);
  if (fits) rows = rows.filter((r) => r.fit > 0);

  const hasConstraint = Boolean(u.budget || u.goals.length || u.sort || hit.some((r) => r.named || r.loose));
  if (!hasConstraint) {
    const top = order(rows.filter((r) => !isSoldOut(r.p)), "rating").slice(0, 3).map((r) => r.p);
    const lines = [
      "برای این‌که دقیق پیشنهاد بدهم، بگویید:",
      "- برای چه کاری می‌خواهید؟ (شروع خیاطی، استفادهٔ خانگی، کار حرفه‌ای، پارچهٔ ضخیم)",
      "- بودجه‌تان حدوداً چقدر است؟",
      "مثلاً بنویسید «چرخ خانگی برای مبتدی تا ۱۵ میلیون».",
    ];
    if (top.length) lines.push("فعلاً چند پیشنهاد پرطرفدار:", ...top.map((p) => `- ${productLine(p)}`));
    return reply(lines.join("\n"), { cards: top, kind: "products", label: "پیشنهاد خرید" });
  }

  const sorted = order(rows, u.sort);
  if (!sorted.length) return notFound(ctx, u.tokens.length ? u.tokens : ["این جستجو"]);
  const matching = u.budget ? sorted.filter((r) => inBudget(u.budget)(r.p)) : sorted;
  const goal = u.goals.map((g) => GOAL_LABEL[g]).join(" و ");
  if (!matching.length) {
    // در بودجه چیزی نیست: نزدیک‌ترین قیمت‌ها
    const target = u.budget.near ?? u.budget.max ?? u.budget.min;
    const near = [...sorted].sort((a, b) => soldLast(a, b) || Math.abs(priceOf(a.p) - target) - Math.abs(priceOf(b.p) - target)).slice(0, 3).map((r) => r.p);
    if (!near.length) return notFound(ctx, u.tokens.length ? u.tokens : ["این جستجو"]);
    return reply(listText(`${goal ? `${goal} ` : ""}${budgetText(u.budget)} محصولی پیدا نکردم؛ نزدیک‌ترین‌ها از نظر قیمت:`, near, near.length), {
      cards: near,
      kind: "products",
      label: "پیشنهاد خرید",
    });
  }

  const shown = matching.slice(0, MAX_LIST).map((r) => r.p);
  const bits = [goal, u.budget ? budgetText(u.budget) : ""].filter(Boolean).join("، ");
  let intro = u.recommend || goal ? `پیشنهاد من${bits ? ` ${bits}` : ""}` : `محصولات${bits ? ` ${bits}` : ""}`;
  if (u.sort && SORT_LABEL[u.sort]) intro += `، ${SORT_LABEL[u.sort]}`;
  intro += ":";
  if (u.goals.includes("beginner") && !fits) intro = `برای شروع معمولاً یک چرخ **خانگی** ساده با دوخت‌های پایه (راسته، زیگزاگ و جادکمه) کافی است. چند چرخ موجود${u.budget ? ` ${budgetText(u.budget)}` : ""}:`;
  else if (goal && !fits) intro = `محصولی که مشخصاً ${goal} معرفی شده باشد پیدا نکردم؛ این‌ها نزدیک‌ترین‌ها هستند:`;
  return reply(listText(intro, shown, matching.length, moreLink({ budget: u.budget, sort: u.sort })), { cards: shown, kind: "products", label: "پیشنهاد خرید" });
}

async function productsRoute(ctx) {
  const { u } = ctx;
  const focus = u.detailsAsk ? "details" : u.priceAsk && !u.budget ? "price" : u.stockAsk ? "stock" : null;
  ctx.status(focus === "details" ? "details" : "products");

  // محصول با اسم: یکی (مشخصات / قیمت / موجودی)، مقایسه، یا فهرست
  if (ctx.named.length) {
    const all = order(ctx.named, u.sort);
    const rows = u.budget ? all.filter((r) => inBudget(u.budget)(r.p)) : all;
    if (!rows.length) {
      return reply(listText(`برای «${ctx.query}» ${budgetText(u.budget)} محصولی پیدا نکردم؛ این‌ها همان جستجو بدون محدودیت قیمت‌اند:`, all.slice(0, 3).map((r) => r.p), all.length), {
        cards: all.slice(0, 3).map((r) => r.p),
        kind: "products",
        label: "جستجوی محصول",
      });
    }
    if (u.compare && rows.length >= 2) return compare(rows.slice(0, 3).map((r) => r.p));
    // یک محصول مشخص: تنها نتیجه، یا اسمش از بقیه کامل‌تر در پیام آمده («ژانومه ۶۲۵» در برابر بقیهٔ ژانومه‌ها)
    const [top, second] = rows;
    const single = !second || top.named > second.named || (focus && top.score > second.score);
    if (single) return productFocus(ctx, top.p, focus ?? "details");
    const shown = rows.slice(0, MAX_LIST).map((r) => r.p);
    const q = ctx.query;
    const linkQ = rows.every((r) => matchesQuery(r.p, q)) ? q : null;
    const where = u.budget ? ` ${budgetText(u.budget)}` : "";
    const available = rows.filter((r) => !isSoldOut(r.p)).length;
    const intro = `برای «${q}»${where} ${fa(rows.length)} محصول پیدا کردم${u.stockAsk ? ` (${fa(available)} تا موجود)` : ""}${rows.length > shown.length ? "؛ چند تای اول:" : ":"}`;
    return reply(listText(intro, shown, rows.length, linkQ || u.budget ? moreLink({ q: linkQ, budget: u.budget, sort: u.sort }) : null), {
      cards: shown,
      kind: "products",
      label: "جستجوی محصول",
    });
  }

  // اشاره به محصول («این»، «اولی»، «همین محصول») یا سؤال قیمت/مشخصات بدون اسم: محصول پاسخ قبلی یا صفحهٔ فعلی
  const meaningful = u.tokens.filter((t) => !isGeneric(t));
  if (u.thisPage || u.ordinal !== null || u.referent || (focus && !meaningful.length)) {
    const found = await contextProduct(ctx);
    if (found?.product) return productFocus(ctx, found.product, focus ?? "details");
    if (found?.ambiguous) return askWhich(true);
    if (!meaningful.length && !u.budget && !u.goals.length && !u.sort && !u.recommend) return askWhich(false);
  }

  // کلمه‌ای که به هیچ محصولی نخورد
  const anyHit = rank(ctx.idx, meaningful, []).some((r) => r.score > 0);
  if (meaningful.length && !anyHit && !u.budget && !u.goals.length) return notFound(ctx, meaningful);
  return browse(ctx);
}

// تصمیم: کدام جواب (ترتیب در توضیح بالای فایل)
async function decide(ctx) {
  const { u } = ctx;
  if (u.empty) return smallTalk(ctx);
  if (u.seller) return sellerInfo();
  if (ctx.faq && (!ctx.named.length || ctx.faq.score >= FAQ_STRONG)) return faqAnswer(ctx.faq);
  if (u.orders) return orders(ctx);
  if (u.howToBuy) return howToBuy();
  if (u.discounts || u.coupon) return discounts(ctx);
  if (u.shipping) return shipping(ctx);
  if (u.payment) return payment(ctx);
  if (u.myAddress) return account(ctx);
  if (u.contact) return contact(ctx);
  if (u.account) return account(ctx);
  if (u.policy) return policy(ctx);
  if (u.identity) return identity();
  if (u.categories && !ctx.named.length) return categories(ctx);
  if (ctx.named.length || u.productWord || u.budget || u.recommend || u.compare || u.priceAsk || u.stockAsk || u.detailsAsk || u.referent || u.thisPage || u.sort || u.goals.length) {
    return productsRoute(ctx);
  }
  if (u.smallTalk || u.greeting || u.thanks || u.bye || u.howAreYou) return smallTalk(ctx);
  return miss();
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, Math.max(0, ms)));
// کمی بی‌نظمی در مکث‌ها (۸۵ تا ۱۱۵ درصد) تا ریتم جواب ماشینی به نظر نرسد
const jitter = (ms) => Math.round(ms * (0.85 + Math.random() * 0.3));

// مرحله‌های «فکر کردن» اُرکی که در ویجت پله‌پله دیده می‌شوند: text = در حال انجام، done = بعد از تمام شدن (با تیک)، ms = مکث تقریبی همان مرحله.
// موتور جواب را در چند میلی‌ثانیه پیدا می‌کند؛ این مکث‌ها عمدی‌اند تا جواب با حوصله و سنجیده به نظر برسد (برای تندتر یا کندتر شدن همین عددها را عوض کنید)
const STEPS = {
  read: { text: "در حال خواندن پیام شما…", done: "پیامتان را خواندم" },
  orders: { text: "در حال بررسی سفارش‌های شما…", done: "سفارش‌هایتان را بررسی کردم", ms: 1100 },
  shipping: { text: "در حال بررسی روش‌های ارسال…", done: "روش‌های ارسال را بررسی کردم", ms: 900 },
  categories: { text: "در حال مرور دسته‌بندی‌ها…", done: "دسته‌بندی‌ها را مرور کردم", ms: 850 },
  products: { text: "در حال گشتن در محصولات…", done: "محصولات را گشتم", ms: 1200 },
  details: { text: "در حال خواندن مشخصات محصول…", done: "مشخصات محصول را خواندم", ms: 1000 },
  faq: { text: "در حال پیدا کردن بهترین جواب…", done: "جواب را پیدا کردم", ms: 800 },
  answer: { text: "در حال آماده کردن جواب…", done: "جواب آماده شد", ms: 650 },
};
const stepEvent = (key) => ({ t: "status", text: STEPS[key].text, done: STEPS[key].done });
// خواندن پیام: پیام بلندتر کمی بیشتر (۰٫۶ تا ۱٫۲ ثانیه)
const readMs = (text) => 600 + Math.min(text.length, 200) * 3;

// متن جواب تکه‌تکه (یکی دو کلمه) با سرعت تایپ فرستاده می‌شود: کل نوشتن بین ۰٫۷ تا ۳٫۲ ثانیه (جواب بلندتر تکه‌های بزرگ‌تر)،
// با مکث کوتاه بعد از پایان هر جمله. pace = false (آزمایش پنل): یک‌جا و بی‌مکث
async function streamText(send, text, pace) {
  if (!pace) {
    send({ t: "delta", text });
    return;
  }
  const parts = text.split(/(\s+)/);
  const words = parts.filter((part) => /\S/.test(part)).length;
  const total = Math.min(3200, Math.max(700, words * 42));
  const step = Math.max(1, Math.ceil(words / (total / 55)));
  let chunk = "";
  let count = 0;
  for (const part of parts) {
    chunk += part;
    if (/\S/.test(part) && ++count % step === 0) {
      send({ t: "delta", text: chunk });
      chunk = "";
      await sleep(jitter(55) + (/[.!?؟:]$/.test(part) ? 150 : 0));
    }
  }
  if (chunk) send({ t: "delta", text: chunk });
}

// یک نوبت جواب اُرکی. chatId: گفتگو (برای «اولی» و «این» از کارت‌های پاسخ قبلی)، page: صفحه‌ای که مشتری در آن است، user: مشتری واردشده یا null.
// send: رویدادهای ویجت (status، delta، products). dryRun: آزمایش از پنل (بدون ثبت شمار استفادهٔ پاسخ آماده).
// خروجی: { text, cards, unanswered, source } — source: از کجا جواب داده شد (برای پنل)
type TurnOptions = {
  chatId?: number;
  text: string;
  user?: { id: number; name: string };
  page?: string;
  send?: (event: { t: string; text?: string; done?: string; items?: ReturnType<typeof cardOf>[] }) => void;
  dryRun?: boolean;
};

export async function runRulesTurn({ chatId = null, text, user = null, page = null, send = () => {}, dryRun = false }: TurnOptions) {
  // مکث‌های «فکر کردن» فقط برای مشتری؛ آزمایش پنل بی‌درنگ جواب می‌گیرد
  const pace = !dryRun;
  const started = Date.now();
  if (pace) send(stepEvent("read"));
  const u = understand(text);
  const [faqs, products] = await Promise.all([activeFaqs(), storeProducts()]);
  const idx = indexOf(products);
  const named = rank(idx, u.tokens, u.suit).filter((r) => r.named > 0);
  // کلمه‌هایی از پیام که اسم محصول بودند (برای «برای «ژانومه» ... پیدا کردم» و لینک جستجو)
  const query = u.tokens.filter((t) => !isGeneric(t) && named.some((r) => tokenIn(r.name, t) || r.brand?.tokens.includes(t))).join(" ");

  // کاری که جواب لازم داشت (کلید STEPS؛ اولین مورد) تا بعد از خواندن پیام به‌عنوان مرحلهٔ دوم نشان داده شود
  let topic = null;
  const ctx = {
    u,
    user,
    page,
    chatId,
    products,
    idx,
    named,
    query,
    faq: bestFaq(u.text, faqs),
    status: (key) => {
      topic ??= key;
    },
  };

  const result = await decide(ctx);
  // سلام اول پیام: جواب با سلام شروع می‌شود
  if (u.greeting && result.source.kind !== "smalltalk") {
    const name = user?.name?.trim().split(/\s+/)[0];
    result.text = `سلام${name ? ` ${name}` : ""}! ${result.text}`;
  }
  if (!dryRun && result.source.kind === "faq") recordFaqHit(result.source.id);

  if (pace) {
    await sleep(jitter(readMs(text)) - (Date.now() - started));
    // گپ کوتاه (سلام، ممنون، خداحافظ) فقط خواندن؛ بقیه یک مرحلهٔ دوم هم دارند
    const second = topic ?? (result.source.kind === "faq" ? "faq" : result.source.kind === "smalltalk" ? null : "answer");
    if (second) {
      send(stepEvent(second));
      await sleep(jitter(STEPS[second].ms));
    }
  }

  await streamText(send, result.text, pace);
  if (result.cards.length) send({ t: "products", items: result.cards });
  return result;
}
