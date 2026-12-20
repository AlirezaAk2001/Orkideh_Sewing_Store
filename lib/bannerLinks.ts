import { normalizeText } from "@/lib/brands";

export type BannerProduct = { name: string; slug: string | null };
export const productHref = (slug: string) => `/products/${encodeURIComponent(slug)}`;

// بنرهای قدیمی لینک عمومی دارند. فقط یک نام کامل و یکتا می‌تواند مقصد خرید را تعیین کند.
export function resolveBannerLink(title: string, link: string | null, products: BannerProduct[]) {
  const target = link?.trim() || "/products";
  if (target !== "/products") {
    // اگر محصول انتخابی حذف شده باشد، دکمه به صفحهٔ ناموجود نرود.
    if (target.startsWith("/products/")) {
      const path = target.split(/[?#]/)[0].replace(/\/$/, "");
      if (!products.some((p) => p.slug && productHref(p.slug) === path)) return "/products";
    }
    return target;
  }

  const name = normalizeText(title);
  if (!name) return "/products";
  const matches = products.filter((p) => normalizeText(p.name) === name);
  return matches.length === 1 && matches[0].slug ? productHref(matches[0].slug) : "/products";
}
