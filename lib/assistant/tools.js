import { betaTool } from "@anthropic-ai/sdk/helpers/beta/json-schema";
import { normalizeText } from "@/lib/brands";
import {
  basePriceOf,
  cardOf,
  categoriesWithCounts,
  clip,
  customerOrders,
  detailsOf,
  discountOf,
  isSoldOut,
  priceOf,
  searchProducts,
  shippingMethods,
  stockOf,
  storeProducts,
  urlOf,
} from "@/lib/assistant/storeData";

// ابزارهای اُرکی برای موتور Claude (فقط سرور؛ فقط وقتی ASSISTANT_ENGINE=claude است). همه فقط‌خواندنی‌اند و فقط دادهٔ عمومی فروشگاه، یا سفارش‌های خود همین مشتری را برمی‌گردانند.
// خود داده از storeData.js می‌آید (همان که موتور قاعده‌محور استفاده می‌کند). هر ابزار ورودی را خودش هم بررسی می‌کند، چون با eager_input_streaming سرور ورودی را اعتبارسنجی نمی‌کند.
// خروجی برای مدل JSON فشرده است (قیمت‌ها عدد به تومان)؛ مدل خودش آن‌ها را فارسی و خوانا می‌نویسد.

const MAX_RESULTS = 8;
const MAX_CARDS = 4;

const ORDER_STATUS_TEXT = {
  pending: "منتظر پرداخت (پرداخت انجام نشده؛ از سبد خرید می‌شود پرداختش کرد)",
  processing: "جاری (پرداخت‌شده؛ در حال آماده‌سازی یا ارسال)",
  delivered: "تحویل‌داده‌شده",
  returned: "مرجوع شده",
};

const json = (value) => JSON.stringify(value);
const isNumber = (v) => typeof v === "number" && Number.isFinite(v);

// خلاصهٔ هر محصول برای مدل
function brief(p) {
  const d = detailsOf(p);
  return {
    id: p.id,
    name: p.name,
    brand: d.brand,
    category: d.category,
    price: basePriceOf(p),
    final_price: priceOf(p),
    discount_percent: discountOf(p),
    available: !isSoldOut(p),
    rating: d.rating,
    suitable_for: p.suitableFor ? clip(p.suitableFor, 120) : null,
  };
}

// ابزارهای یک نوبت گفتگو. user: مشتری واردشده یا null؛ onCards: کارت‌های محصولی که مدل خواسته نشان داده شوند
export function buildTools({ user, onCards }) {
  const searchTool = betaTool({
    name: "search_products",
    description:
      "جستجو در محصولات فروشگاه (چرخ خیاطی، سردوز، لوازم جانبی و ...). هر بار که مشتری دربارهٔ محصول، قیمت، موجودی، برند، تخفیف یا پیشنهاد خرید سؤال کرد، " +
      "قبل از جواب این را صدا بزن. حداکثر ۸ محصول برمی‌گرداند؛ قیمت‌ها به تومان‌اند. query خالی یعنی همهٔ محصولات (با فیلترها و مرتب‌سازی).",
    inputSchema: {
      type: "object",
      properties: {
        query: { type: "string", description: "کلمه‌های جستجو به فارسی، مثل «ژانومه» یا «چرخ خیاطی صنعتی» یا «سردوز»" },
        category: { type: "string", description: "نام دسته (اختیاری؛ از list_categories)" },
        min_price: { type: "number", description: "کمترین قیمت به تومان (اختیاری)" },
        max_price: { type: "number", description: "بیشترین قیمت به تومان (اختیاری)" },
        available_only: { type: "boolean", description: "فقط محصولات موجود" },
        sort: { type: "string", enum: ["relevance", "price_asc", "price_desc", "discount", "newest", "rating"], description: "ترتیب نتیجه‌ها" },
      },
      additionalProperties: false,
    },
    eager_input_streaming: true,
    run: async (input) => {
      const q = typeof input?.query === "string" ? input.query.slice(0, 120) : "";
      const list = searchProducts(await storeProducts(), {
        tokens: normalizeText(q).split(" ").filter((t) => t.length > 1),
        category: typeof input?.category === "string" ? input.category : "",
        minPrice: isNumber(input?.min_price) ? input.min_price : undefined,
        maxPrice: isNumber(input?.max_price) ? input.max_price : undefined,
        availableOnly: input?.available_only === true,
        sort: input?.sort,
      });
      return json({ total_matches: list.length, products: list.slice(0, MAX_RESULTS).map(brief) });
    },
  });

  const productDetails = betaTool({
    name: "get_product_details",
    description:
      "مشخصات کامل یک محصول با شناسه‌اش (از search_products): قیمت، تخفیف، موجودی، جنس، اندازه، وزن، ولتاژ، توان، کاربرد و ویژگی‌ها. " +
      "وقتی مشتری جزئیات یا مقایسهٔ محصول خاصی را خواست صدا بزن.",
    inputSchema: {
      type: "object",
      properties: { product_id: { type: "integer", description: "شناسهٔ محصول" } },
      required: ["product_id"],
      additionalProperties: false,
    },
    eager_input_streaming: true,
    run: async (input) => {
      const id = Number(input?.product_id);
      if (!Number.isInteger(id)) return json({ error: "product_id نامعتبر است" });
      const p = (await storeProducts()).find((x) => x.id === id);
      if (!p) return json({ error: "محصولی با این شناسه نیست" });
      const d = detailsOf(p);
      const stock = stockOf(p);
      return json({
        ...brief(p),
        stock: stock === null ? "پیگیری نمی‌شود (موجود)" : stock,
        seller: d.seller,
        material: d.material,
        size: d.size,
        weight: d.weight,
        color: d.color,
        voltage: d.voltage,
        power_consumption: d.powerConsumption,
        suitable_for: d.suitableFor ? clip(d.suitableFor, 400) : null,
        features: d.features ? clip(d.features, 900) : null,
        has_video: d.hasVideo,
        url: urlOf(p),
      });
    },
  });

  const showProducts = betaTool({
    name: "show_products",
    description:
      "کارت محصول (تصویر، نام، قیمت و لینک) را زیر پاسخت در گفتگو نشان می‌دهد. هر وقت محصول مشخصی را پیشنهاد یا معرفی کردی صدا بزن (حداکثر ۴ شناسه، " +
      "به ترتیب اهمیت). در متن پاسخ لینک و قیمت کامل را تکرار نکن؛ کارت‌ها نشانشان می‌دهند.",
    inputSchema: {
      type: "object",
      properties: { product_ids: { type: "array", items: { type: "integer" }, description: "شناسهٔ محصولات" } },
      required: ["product_ids"],
      additionalProperties: false,
    },
    eager_input_streaming: true,
    run: async (input) => {
      const ids = Array.isArray(input?.product_ids) ? input.product_ids.filter((n) => Number.isInteger(n)).slice(0, MAX_CARDS) : [];
      if (!ids.length) return json({ error: "product_ids خالی یا نامعتبر است" });
      const list = await storeProducts();
      const cards = ids.map((id) => list.find((p) => p.id === id)).filter(Boolean).map(cardOf);
      if (!cards.length) return json({ error: "هیچ‌کدام از این شناسه‌ها محصول نیست" });
      onCards(cards);
      return json({ shown: cards.length });
    },
  });

  const listCategoriesTool = betaTool({
    name: "list_categories",
    description: "دسته‌بندی‌های فروشگاه با تعداد محصول هر کدام. وقتی مشتری پرسید چه چیزهایی می‌فروشید یا دنبال نوع خاصی از محصول است صدا بزن.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
    eager_input_streaming: true,
    run: async () => {
      const categories = await categoriesWithCounts(await storeProducts());
      return json(categories.map((c) => ({ name: c.name, products: c.products, url: c.url })));
    },
  });

  const shipping = betaTool({
    name: "get_shipping_methods",
    description: "روش‌های ارسال فعال فروشگاه با هزینه (تومان؛ ۰ یعنی رایگان) و توضیح زمان تحویل. برای هر سؤال دربارهٔ ارسال، هزینه یا زمان رسیدن سفارش صدا بزن.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
    eager_input_streaming: true,
    run: async () => json(await shippingMethods()),
  });

  const myOrders = betaTool({
    name: "get_my_orders",
    description:
      "سفارش‌های همین مشتری (فقط اگر وارد حساب شده باشد): شماره، تاریخ، وضعیت، مبلغ، روش ارسال و اقلام. وقتی مشتری دربارهٔ سفارش خودش پرسید صدا بزن؛ " +
      "order_id اختیاری است (یک سفارش خاص). اگر وارد نشده باشد خطای not_logged_in برمی‌گردد.",
    inputSchema: {
      type: "object",
      properties: { order_id: { type: "integer", description: "شمارهٔ سفارش (اختیاری)" } },
      additionalProperties: false,
    },
    eager_input_streaming: true,
    run: async (input) => {
      if (!user) return json({ error: "not_logged_in" });
      const orderId = Number(input?.order_id);
      const orders = await customerOrders(user.id, Number.isInteger(orderId) ? orderId : undefined);
      if (!orders.length) return json({ orders: [], note: Number.isInteger(orderId) ? "این سفارش برای این مشتری نیست" : "مشتری هنوز سفارشی ندارد" });
      return json({
        orders: orders.map((o) => ({ id: o.id, date: o.date, status: ORDER_STATUS_TEXT[o.status] ?? o.status, total: o.total, shipping: o.shipping, items: o.items })),
        orders_page: "/profile?tab=orders",
      });
    },
  });

  // ترتیب ثابت است تا پیشوند درخواست (ابزارها و دستور سیستم) کش شود
  return [searchTool, productDetails, showProducts, listCategoriesTool, shipping, myOrders];
}

// برچسب کاری که اُرکی در حال انجامش است (زیر نشانگر تایپ در ویجت)
export const TOOL_STATUS = {
  search_products: "در حال گشتن در محصولات…",
  get_product_details: "در حال خواندن مشخصات محصول…",
  show_products: "در حال آماده‌کردن کارت محصولات…",
  list_categories: "در حال مرور دسته‌بندی‌ها…",
  get_shipping_methods: "در حال بررسی روش‌های ارسال…",
  get_my_orders: "در حال بررسی سفارش‌های شما…",
};
