import { cache } from "react";
import prisma from "@/lib/prisma";
import { listProductLinks } from "@/lib/products";
import { resolveBannerLink } from "@/lib/bannerLinks";

// بنرهای صفحهٔ اصلی، جدیدترین اول؛ همان شکلی که بنر صفحهٔ اصلی (قبلاً BannerSlider، حالا HeroSlider) از GET /api/admin/banners می‌ساخت
export const listBanners = cache(async () => {
  const [banners, products] = await Promise.all([
    prisma.banner.findMany({
      orderBy: { createdAt: "desc" },
      select: { id: true, title: true, desc: true, img: true, link: true },
    }),
    listProductLinks(),
  ]);
  return banners.map((banner) => ({
    ...banner,
    link: resolveBannerLink(banner.title, banner.link, products),
  }));
});
