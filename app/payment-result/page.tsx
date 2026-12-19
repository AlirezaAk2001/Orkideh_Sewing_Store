"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { CircleAlert } from "lucide-react";
import axios from "axios";
import { useCart } from "@/lib/context";
import { authUrl } from "@/lib/redirect";
import PageLoader from "@/app/components/PageLoader";
import { tabHref } from "@/app/profile/_ui/tabs";
import PaymentReceipt from "./PaymentReceipt";
import "./payment.css";

function Verifying() {
  return <PageLoader label="در حال تأیید پرداخت…" className="rounded-3xl bg-white px-14 py-10 shadow-xl shadow-brand-100/60" />;
}

async function verifyPayment(trackId: string) {
  if (!trackId) return { error: "شناسهٔ تراکنش پیدا نشد." };

  const token = localStorage.getItem("token");
  const { data } = await axios.post("/api/payment/verify", { trackId }, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  // فقط سرور پس از تطبیق مبلغ و سفارش، تأیید زیبال را به نتیجهٔ موفق تبدیل می‌کند.
  if (data.result !== 100) return { error: data.error || "پرداخت تأیید نشد." };
  return data;
}

function PaymentResult({ trackId }) {
  const router = useRouter();
  const { refreshCart } = useCart();
  const [result, setResult] = useState(null);
  const request = useRef(null);

  useEffect(() => {
    let active = true;
    // اجرای دوبارهٔ افکت در حالت توسعه همان درخواست در حال انجام را دنبال می‌کند.
    request.current ??= verifyPayment(trackId);
    request.current.then((data) => {
      if (!active) return;
      if (data.receipt) refreshCart();
      setResult(data);
    }).catch((error) => {
      if (active) setResult({ error: error.response?.data?.error || "بررسی تراکنش ممکن نشد. وضعیت سفارش را در حساب خود بررسی کنید." });
    });
    return () => {
      active = false;
    };
  }, [trackId, refreshCart]);

  const fallback = tabHref(trackId ? "orders" : "cart");
  useEffect(() => {
    if (!result?.error) return;
    const timer = setTimeout(() => router.replace(fallback), trackId ? 4000 : 2000);
    return () => clearTimeout(timer);
  }, [result, fallback, router, trackId]);

  if (!result) return <Verifying />;
  if (result.receipt) return <PaymentReceipt receipt={result.receipt} />;

  const failed = Boolean(result.error);
  const login = authUrl(`/payment-result?trackId=${encodeURIComponent(trackId)}`);
  return (
    <section className="w-full max-w-sm rounded-3xl bg-white p-7 text-center shadow-xl shadow-brand-100/60" role="status">
      {failed && <CircleAlert className="mx-auto mb-3 size-10 text-amber-600" aria-hidden="true" />}
      <h1 className="text-xl font-extrabold text-gray-900">{failed ? "پرداخت تأیید نشد" : "پرداخت تأیید شد"}</h1>
      <p className="my-4 text-sm leading-7 text-gray-600">{result.error || "برای دیدن رسید، با حسابی که سفارش را ثبت کرده وارد شوید."}</p>
      <Link replace href={failed ? fallback : login} className="pay-dashboard">
        {failed ? (trackId ? "مشاهدهٔ سفارش‌ها" : "بازگشت به سبد خرید") : "ورود و مشاهدهٔ رسید"}
      </Link>
    </section>
  );
}

function PaymentCallback() {
  const trackId = useSearchParams().get("trackId")?.trim() || "";
  return <PaymentResult key={trackId} trackId={trackId} />;
}

export default function PaymentResultPage() {
  return (
    <div className="pay-page" dir="rtl">
      <Suspense fallback={<Verifying />}>
        <PaymentCallback />
      </Suspense>
    </div>
  );
}
