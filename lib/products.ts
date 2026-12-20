import { cache } from "react";
import prisma from "@/lib/prisma";
import { toLatinSlug, safeDecode } from "@/lib/slug";
import { getRatingSummaries } from "@/lib/comments";
import { queryProducts } from "@/lib/productQuery";
import { brandOf, listBrands } from "@/lib/brands";
import { brandLogo } from "@/lib/brandLogos";
import { isSoldOut } from "@/lib/stock";
import { PAID_STATUSES } from "@/lib/orderStatus";

// داده‌ی محصول برای صفحه‌های سمت سرور (فهرست محصولات و صفحهٔ محصول).
// شکل خروجی همان پاسخ GET /api/admin/products است تا ProductCard و ProductDetails فرقی حس نکنند؛
// تاریخ‌ها هم مثل پاسخ JSON رشته می‌شوند. cache: متادیتا و خود صفحه در یک درخواست فقط یک بار از دیتابیس می‌خوانند.
// یک تفاوت عمدی با API: listProducts میانگین امتیاز و تعداد رای را هم اضافه می‌کند (API این‌ها را نداشت و ProductCard
// همیشه خالی می‌ماند چون محصول‌ها اصلاً comments نمی‌گرفتند).

const withCategory = { Category: { select: { id: true, name: true, slug: true } } } as const;

type ProductWithCategory = import("@prisma/client").Prisma.ProductGetPayload<{ include: typeof withCategory }>;
export type StoreProduct = Omit<ReturnType<typeof shapeProduct>, "created_at" | "updated_at"> & {
  created_at: string;
  updated_at: string;
};
export type CatalogProduct = StoreProduct & { averageRating: number; totalVotes: number };
export type HomeRails = Record<"newest" | "discounted" | "bestSellers", CatalogProduct[]>;

export function shapeProduct(product: ProductWithCategory) {
  return {
    ...product,
    categoryName: product.Category?.name || null,
    categoryId: product.categoryId || null,
    Category: product.Category || null,
    discount: product.discount != null ? product.discount : null,
    finalPrice:
      product.finalPrice != null
        ? parseFloat(String(product.finalPrice))
        : product.discount != null
        ? parseFloat(String(product.price * (1 - product.discount / 100)))
        : parseFloat(String(product.price)),
    image: product.image ? product.image.replace(/\/$/, "") : null,
    images: Array.isArray(product.images) ? product.images.filter(Boolean) : [],
    weight: product.weight || null,
    voltage: product.voltage || null,
    powerConsumption: product.powerConsumption || null,
    material: product.material || null,
    size: product.size || null,
    color: product.color || null,
    suitableFor: product.suitableFor || null,
    additionalFeatures: product.additionalFeatures || null,
  };
}

// همهٔ محصولات، جدیدترین اول؛ هر کدام با averageRating/totalVotes (بر اساس نظرهای تأییدشده)
export const listProducts = cache(async (): Promise<CatalogProduct[]> => {
  const products = await prisma.product.findMany({ orderBy: { id: "desc" }, include: withCategory });
  const ratings = await getRatingSummaries(products.map((p) => p.id));
  return JSON.parse(
    JSON.stringify(
      products.map((p) => ({
        ...shapeProduct(p),
        averageRating: ratings[p.id]?.averageRating ?? 0,
        totalVotes: ratings[p.id]?.totalVotes ?? 0,
      }))
    )
  );
});

// ردیف‌های محصول صفحهٔ اصلی: جدیدترین، دارای تخفیف (بیشترین تخفیف اول) و پرفروش‌ترین.
// پرفروش فقط از سفارش‌های پرداخت‌شده حساب می‌شود («pending» پرداخت‌نشده و «returned» مرجوعی حساب نمی‌شود)؛ بدون فروش، آن ردیف خالی می‌ماند.
// هر ردیف کوتاه است (RAIL_SIZE تا) تا صفحهٔ اصلی همهٔ محصولات را نخواند.
const RAIL_SIZE = 10;

export const listHomeRails = cache(async (): Promise<HomeRails> => {
  const [newest, discounted, sales] = await Promise.all([
    prisma.product.findMany({ orderBy: { id: "desc" }, take: RAIL_SIZE, include: withCategory }),
    prisma.product.findMany({
      where: { discount: { gt: 0 } },
      orderBy: [{ discount: "desc" }, { id: "desc" }],
      take: RAIL_SIZE,
      include: withCategory,
    }),
    prisma.orderItem.groupBy({
      by: ["productId"],
      where: { Order: { status: { in: PAID_STATUSES } } },
      _sum: { quantity: true },
      orderBy: { _sum: { quantity: "desc" } },
      take: RAIL_SIZE,
    }),
  ]);

  const soldIds = sales.map((row) => row.productId);
  const soldProducts = soldIds.length
    ? await prisma.product.findMany({ where: { id: { in: soldIds } }, include: withCategory })
    : [];
  const soldById = new Map(soldProducts.map((p) => [p.id, p]));
  const bestSellers = soldIds.map((id) => soldById.get(id)).filter(Boolean);

  const ratings = await getRatingSummaries([...new Set([...newest, ...discounted, ...bestSellers].map((p) => p.id))]);
  const shape = (p: ProductWithCategory) => ({
    ...shapeProduct(p),
    averageRating: ratings[p.id]?.averageRating ?? 0,
    totalVotes: ratings[p.id]?.totalVotes ?? 0,
  });

  return JSON.parse(
    JSON.stringify({ newest: newest.map(shape), discounted: discounted.map(shape), bestSellers: bestSellers.map(shape) })
  );
});

// فروش هر محصول (جمع تعداد در سفارش‌های پرداخت‌شده)؛ فقط برای مرتب‌سازی «پرفروش‌ترین» فهرست محصولات لازم است
const listSalesCounts = cache(async () => {
  const rows = await prisma.orderItem.groupBy({
    by: ["productId"],
    where: { Order: { status: { in: PAID_STATUSES } } },
    _sum: { quantity: true },
  });
  return Object.fromEntries(rows.map((row) => [row.productId, row._sum.quantity ?? 0]));
});

// یک صفحه از فهرست محصولات با فیلتر و مرتب‌سازی (قاعده‌ها در lib/productQuery.ts)؛ categoryId: فقط محصولات یک دسته
export async function queryProductList(params: ReturnType<typeof import("./productQuery").parseListParams>, { categoryId }: { categoryId?: number } = {}) {
  const [all, sales] = await Promise.all([listProducts(), params.sort === "best" ? listSalesCounts() : {}]);
  const scope = categoryId ? all.filter((product) => product.categoryId === categoryId) : all;
  return queryProducts(scope, params, { sales });
}

// تعداد محصول هر دسته (برای نوار دسته‌ها بالای فهرست): { [categoryId]: n }
export async function countProductsByCategory() {
  const counts: Record<number, number> = {};
  for (const product of await listProducts()) {
    if (product.categoryId != null) counts[product.categoryId] = (counts[product.categoryId] ?? 0) + 1;
  }
  return counts;
}

// بنرها و نوار برندها در یک درخواست صفحهٔ اصلی همین فهرست سبک را به اشتراک می‌گذارند.
export const listProductLinks = cache(async () =>
  prisma.product.findMany({ select: { name: true, slug: true } })
);

// برندهای موجود در فروشگاه برای نوار برندهای صفحهٔ اصلی: [{ name, count, logo }]؛ برند از نام محصول حدس زده می‌شود (lib/brands.ts)
// logo: { src, width, height } از lib/brandLogos.ts یا null (کارت نشان حرف اول را نشان می‌دهد)
export const listBrandSummaries = cache(async () => {
  const brands = listBrands(await listProductLinks());
  return brands.map((brand) => ({ ...brand, logo: brandLogo(brand.name) }));
});

// تعداد همهٔ محصولات فروشگاه (آمار هیرو صفحهٔ اصلی)
export const countProducts = cache(async () => prisma.product.count());

// تعداد محصول هر دسته با یک groupBy سبک (صفحهٔ اصلی نباید همهٔ محصولات را بخواند، پس countProductsByCategory بالا اینجا نیست): { [categoryId]: n }
export const countCategoryProducts = cache(async () => {
  const rows = await prisma.product.groupBy({ by: ["categoryId"], _count: { _all: true } });
  return Object.fromEntries(rows.filter((row) => row.categoryId != null).map((row) => [row.categoryId, row._count._all]));
});

// محصولات مرتبط با یک محصول (برای ردیف پایین صفحهٔ محصول): فقط هم‌دسته‌ها؛ هم‌برندها اول، بعد بقیه، و ناموجودها آخر؛
// در هر گروه جدیدترین اول (listProducts از قبل جدیدترین اول است). بدون دسته یا بدون هم‌دسته: خالی، تا ردیفی نشان داده نشود.
export async function listRelatedProducts(product: StoreProduct, limit = 10) {
  if (product.categoryId == null) return [];
  const brand = brandOf(product.name)?.key;
  const rank = (candidate: CatalogProduct) => (brand && brandOf(candidate.name)?.key === brand ? 0 : 2) + (isSoldOut(candidate) ? 1 : 0);
  return (await listProducts())
    .filter((candidate) => candidate.categoryId === product.categoryId && candidate.id !== product.id)
    .map((candidate, order) => ({ candidate, order, rank: rank(candidate) }))
    .sort((a, b) => a.rank - b.rank || a.order - b.order)
    .slice(0, limit)
    .map(({ candidate }) => candidate);
}

// محصول با slug؛ همان قاعدهٔ /api/admin/products/by-slug (slug فارسی یا بزرگ‌حروف به شکل لاتین درمی‌آید). نبودن محصول: null
export const getProductBySlug = cache(async (rawSlug: string): Promise<StoreProduct | null> => {
  const slug = toLatinSlug(safeDecode(rawSlug));
  if (!slug) return null;
  const product = await prisma.product.findFirst({ where: { slug }, include: withCategory });
  return product ? JSON.parse(JSON.stringify(shapeProduct(product))) : null;
});
