"use client";

import { useEffect, useState } from "react";
import { ShoppingCart } from "lucide-react";
import { SelectInput } from "@/app/admin/_form/Fields";
import { productHref, resolveBannerLink, type BannerProduct } from "@/lib/bannerLinks";

type Props = {
  title: string;
  value: string;
  onChange: (link: string) => void;
  disabled: boolean;
};

export default function BannerProductSelect({ title, value, onChange, disabled }: Props) {
  const [products, setProducts] = useState<BannerProduct[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/admin/products?view=banner", { signal: controller.signal })
      .then((res) => {
        if (!res.ok) throw new Error();
        return res.json();
      })
      .then((rows) => setProducts(rows))
      .catch(() => {
        if (!controller.signal.aborted) setFailed(true);
      });
    return () => controller.abort();
  }, []);

  const options = (products ?? []).flatMap((p) => p.slug ? [{ label: p.name, value: productHref(p.slug) }] : []);
  const auto = resolveBannerLink(title, "/products", products ?? []);
  const match = options.find((option) => option.value === auto);
  options.unshift({ value: "/products", label: match ? `خودکار — ${match.label}` : "خودکار بر اساس عنوان بنر" });
  if (!options.some((option) => option.value === value)) {
    options.push({ value, label: "پیوند قبلی بنر" });
  }

  return (
    <SelectInput
      label="محصول دکمهٔ خرید"
      icon={ShoppingCart}
      value={value}
      onChange={onChange}
      options={options}
      disabled={disabled || !products}
      error={failed ? "فهرست محصولات دریافت نشد. برای انتخاب محصول صفحه را تازه کنید." : undefined}
      hint={value === "/products" && products && !match
        ? "محصولی انتخاب کنید. اگر عنوان با یک محصول مشخص مطابقت نداشته باشد، فهرست محصولات باز می‌شود."
        : "برای بنرهایی با عنوان تبلیغاتی، محصول را از فهرست انتخاب کنید."}
    />
  );
}
