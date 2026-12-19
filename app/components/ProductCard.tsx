"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import AppImage from "./AppImage";
import ImageSlider from "./ImageSlider";
import FavoriteButton from "./FavoriteButton";
import { productImages } from "@/lib/productImages";
import { brandOf } from "@/lib/brands";
import { useRouter } from "next/navigation";
import { useCart, useAuth } from "@/lib/context";
import { authUrl } from "@/lib/redirect";
import { isSoldOut } from "@/lib/stock";
import { toLatinSlug } from "@/lib/slug";
import { flyToCart } from "@/lib/flyToCart";
import toast from "react-hot-toast";
import { ImageOff, ShoppingCart, Star } from "lucide-react";
import "./product-card.css";

// اندازهٔ نمایش عکس برای انتخاب نسخهٔ بهینه (next/image): فهرست محصولات ۱ ستون زیر ۶۴۰، سپس ۲ و ۳ و ۴ ستون. عمداً حدود ۳۰٪ بزرگ‌تر از عرض واقعی کارت است:
// وگرنه روی نمایشگرهای با تراکم بالا (۱٫۲۵ برابر و بیشتر) یا عکس‌های کم‌عرض‌تر از ۴:۳ که برش می‌خورند، مرورگر نسخهٔ کوچک‌تر از نیاز را می‌گرفت و عکس را کش می‌داد (تار).
// ردیف‌های صفحهٔ اصلی عرض کارتشان کمتر است و sizes خودشان را می‌دهند.
const DEFAULT_SIZES = "(min-width: 1024px) 380px, (min-width: 768px) 44vw, (min-width: 640px) 64vw, 100vw";

type CardProduct = Pick<import("@/lib/products").CatalogProduct,
  "id" | "name" | "price" | "discount" | "slug" | "stock" | "image" | "images"
> & {
  finalPrice?: number;
  categoryName?: string;
  Category?: { name: string };
  averageRating?: number;
  totalVotes?: number;
};

export default function ProductCard({ product, priority = false, sizes = DEFAULT_SIZES }: {
  product: CardProduct; priority?: boolean; sizes?: string;
}) {
  const router = useRouter();
  const { currentUser } = useAuth();
  const { addToCart } = useCart();
  const rafRef = useRef(0);
  useEffect(() => () => cancelAnimationFrame(rafRef.current), []);

  // نور دنبال‌کنندهٔ موس روی بدنهٔ کارت (استایلش در product-card.css): فقط موس (روی لمسی هاور نیست). فقط متغیر CSS عوض می‌شود، نه state،
  // و در هر فریم نهایتاً یک بار
  const handlePointerMove = (event) => {
    if (event.pointerType !== "mouse") return;
    const card = event.currentTarget;
    const { clientX, clientY } = event;
    cancelAnimationFrame(rafRef.current);
    rafRef.current = requestAnimationFrame(() => {
      const box = card.getBoundingClientRect();
      card.style.setProperty("--mx", `${clientX - box.left}px`);
      card.style.setProperty("--my", `${clientY - box.top}px`);
    });
  };
  // میانگین امتیاز و تعداد رای را صفحهٔ سروری حساب کرده (lib/products.ts یا lib/categories.ts + lib/comments.ts)
  const brand = brandOf(product.name);
  const averageRating = product.averageRating ?? 0;
  const totalVotes = product.totalVotes ?? 0;

  const price = parseFloat(String(product.price)) || 0;
  const discount = parseFloat(String(product.discount)) || 0;
  const hasDiscount = discount > 0;
  const finalPrice = product.finalPrice != null
    ? parseFloat(String(product.finalPrice))
    : hasDiscount
    ? Math.round(price - (price * discount) / 100)
    : price;

  // همان قاعدهٔ سرور (lib/stock.ts): موجودی خالی (null) یعنی پیگیری نمی‌شود، نه ناموجود
  const isOutOfStock = isSoldOut(product);

  const slug = product.slug || toLatinSlug(product.name);
  const photos = productImages(product);
  const imageClass = `object-cover transition duration-500 group-hover:scale-105 ${isOutOfStock ? "opacity-50 grayscale" : ""}`;
  const imageSizes = sizes;

  const handleAddToCart = (event) => {
    // رویداد را همین‌جا می‌خوانیم: currentTarget بعد از پایان کنترل‌کننده دیگر در دسترس نیست
    const button = event.currentTarget;
    if (!currentUser) {
      toast("برای افزودن به سبد خرید، لطفاً ابتدا وارد حساب کاربری خود شوید.", { icon: "⚠️" });
      setTimeout(() => router.push(authUrl(window.location.pathname)), 2000);
      return;
    }

    if (isOutOfStock) {
      toast("این محصول در حال حاضر ناموجود است!", { icon: "⚠️" });
      return;
    }

    addToCart({
      id: product.id,
      name: product.name,
      price: finalPrice,
      quantity: 1,
      image: product.image,
    });
    // پیام موفقیت (یا خطا) را خود addToCart بعد از پاسخ سرور نشان می‌دهد
    // تصویر کارت به آیکون سبد هدر می‌پرد (تزئینی؛ با «کاهش حرکت» هیچ کاری نمی‌کند)
    flyToCart(button.closest("article"), button);
  };

  return (
    // کل کارت قابل کلیک است: لینک روی نام محصول با ::after تمام کارت را می‌پوشاند و دکمهٔ سبد (z-10) بالاتر از آن می‌ماند
    <article
      onPointerMove={handlePointerMove}
      className="pk group relative isolate flex h-full flex-col overflow-hidden rounded-2xl border border-gray-200 bg-white transition duration-300 hover:-translate-y-1 hover:border-brand-200 hover:shadow-xl has-[a:focus-visible]:ring-2 has-[a:focus-visible]:ring-brand-500"
    >
      <div className="relative aspect-[4/3] overflow-hidden bg-gradient-to-b from-gray-50 to-white">
        {photos.length > 1 ? (
          // چند تصویر: اسلایدر (خودکار عوض نمی‌شود). از کل کارت-لینک بالاتر است (z-10) تا کشیدن و فلش‌ها کار کنند و خود تصویر هم همان لینک محصول است
          <ImageSlider
            variant="card"
            images={photos}
            label={product.name}
            className="absolute inset-0 z-10"
            dotsClassName={isOutOfStock ? "bottom-8!" : ""}
            renderSlide={(src, index, { load }) => (
              <Link href={`/products/${slug}`} tabIndex={-1} aria-hidden="true" className="block h-full w-full">
                {load && (
                  <AppImage
                    src={src}
                    alt={index === 0 ? product.name : `${product.name} (تصویر ${(index + 1).toLocaleString("fa-IR")})`}
                    fill
                    priority={priority && index === 0}
                    sizes={imageSizes}
                    className={imageClass}
                  />
                )}
              </Link>
            )}
          />
        ) : photos.length === 1 ? (
          <AppImage src={photos[0]} alt={product.name} fill priority={priority} sizes={imageSizes} className={imageClass} />
        ) : (
          <div className="flex h-full flex-col items-center justify-center gap-1 text-gray-400">
            <ImageOff className="h-8 w-8" aria-hidden="true" />
            <span className="text-xs">بدون تصویر</span>
          </div>
        )}
        {/* برق جدای هاور روی عکس (استایل در product-card.css): زیر چیپ تخفیف و قلب، بالای عکس */}
        <i aria-hidden="true" className="pk-shine" />
        {/* قلب علاقه‌مندی گوشهٔ بالا-چپ (z-20: بالاتر از لینک تمام‌کارت و اسلایدر)؛ سکهٔ تخفیف برای جا دادن به آن به گوشهٔ بالا-راست رفته است */}
        <FavoriteButton
          product={{ id: product.id, name: product.name, slug, image: product.image, price, discount, finalPrice }}
          className="absolute left-2 top-2 z-20"
        />
        {hasDiscount && (
          <div className="discount-chip discount-chip--card right-2 top-2">
            <span className="discount-chip__value">{discount.toLocaleString("fa-IR")}٪</span>
            <span className="discount-chip__label">تخفیف</span>
          </div>
        )}
        {isOutOfStock && (
          <span className="pointer-events-none absolute inset-x-0 bottom-0 z-20 bg-gray-900/70 py-1 text-center text-xs font-medium text-white">
            ناموجود
          </span>
        )}
      </div>

      <div className="flex flex-1 flex-col gap-2 p-3 sm:p-4">
        {/* برند (از نام محصول، lib/brands.ts) و دستهٔ محصول؛ هر کدام که نبود نمی‌آید */}
        {(brand || product.categoryName) && (
          <p className="pk-meta">
            {brand && <span className="pk-brand">{brand.name}</span>}
            {product.categoryName && <span className="pk-cat">{product.categoryName}</span>}
          </p>
        )}

        <h2 className="text-sm font-semibold leading-6 text-gray-800 sm:text-base">
          <Link
            href={`/products/${slug}`}
            className="line-clamp-2 outline-none after:absolute after:inset-0"
          >
            {product.name}
          </Link>
        </h2>

        {/* بدون رای هم ردیف امتیاز می‌ماند (کم‌رنگ)، تا کارت‌ها در یک ردیف هم‌قد و بی‌شکاف باشند */}
        {totalVotes > 0 ? (
          <div className="flex items-center gap-1 text-xs text-gray-500">
            <Star className="h-4 w-4 fill-amber-400 text-amber-400" aria-hidden="true" />
            <span className="font-medium text-gray-700">{averageRating.toLocaleString("fa-IR")}</span>
            <span>({totalVotes.toLocaleString("fa-IR")} رای)</span>
          </div>
        ) : (
          <div className="flex items-center gap-1 text-xs text-gray-400">
            <Star className="h-4 w-4 text-gray-300" aria-hidden="true" />
            <span>بدون نظر</span>
          </div>
        )}

        <div className="mt-auto pt-1">
          {/* قیمت قبل از تخفیف؛ بدون تخفیف هم جایش می‌ماند تا قیمت‌ها در یک ردیف هم‌تراز باشند */}
          <div className="h-4 text-xs text-gray-400 line-through">
            {hasDiscount ? `${price.toLocaleString("fa-IR")} تومان` : ""}
          </div>
          <div className="flex items-baseline gap-1 text-brand-700">
            <span className="text-base font-extrabold sm:text-lg">{finalPrice.toLocaleString("fa-IR")}</span>
            <span className="text-xs">تومان</span>
          </div>
        </div>

        <button
          type="button"
          onClick={handleAddToCart}
          disabled={isOutOfStock}
          className={`relative z-10 mt-1 flex w-full items-center justify-center gap-2 rounded-xl py-2 text-sm font-medium transition ${
            isOutOfStock
              ? "cursor-not-allowed bg-gray-200 text-gray-500"
              : "bar-sheen cursor-pointer bg-brand-600 text-white hover:bg-brand-700 active:scale-[0.98]"
          }`}
        >
          <ShoppingCart className="h-4 w-4" aria-hidden="true" />
          <span>{isOutOfStock ? "ناموجود" : "افزودن به سبد خرید"}</span>
        </button>
      </div>
    </article>
  );
}
