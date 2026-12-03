"use client";

import { useState } from "react";
import { BellRing, MailOpen, Send } from "lucide-react";
import Chip from "@/app/admin/_list/Chip";
import ValueBar from "@/app/admin/_ui/ValueBar";
import { useCountUp } from "@/app/admin/_ui/useCountUp";
import { ago, fa } from "./shared";

const TILE = "admin-row-in flex min-h-[5.5rem] items-center gap-3 rounded-2xl bg-white px-4 py-3 shadow-sm ring-1 ring-gray-200/80 transition-shadow hover:shadow-md";
const ICON = "grid h-12 w-12 shrink-0 place-items-center rounded-2xl ring-1";
// مثل نوار آمار سفارش‌ها و نظرها: روی پنجرهٔ خیلی کوتاه (۷۰۰ پیکسل یا کمتر) پنهان می‌شود
const ROW = "mb-4 grid shrink-0 gap-3 @3xl:grid-cols-3 [@media(max-height:43.75rem)]:hidden";

// نوار آمار صفحهٔ اعلان‌ها، همه از دادهٔ واقعی: شمار اعلان‌های فرستاده و زمان آخرینشان، نرخ خواندن (خوانده‌شدن‌ها از کل دریافت‌ها) و کاربرانی که اعلان مرورگر
// را روشن کرده‌اند (روی چند دستگاه). اگر کلیدهای VAPID روی سرور نیست، چیپ هشدار می‌گیرد
export default function NotifyStats({ data }) {
  const [now] = useState(() => Date.now());
  const items = data?.items ?? [];
  const stats = data?.stats;
  const reads = items.reduce((s, n) => s + n.reads, 0);
  const received = items.reduce((s, n) => s + n.audience, 0);
  const rate = received ? Math.round((reads / received) * 100) : 0;
  const sent = useCountUp(items.length, { run: Boolean(data), duration: 800, delay: 150 });
  const pushUsers = useCountUp(stats?.pushUsers ?? 0, { run: Boolean(data), duration: 900, delay: 250 });

  if (!data) {
    return (
      <div className={ROW} aria-hidden="true">
        {[0, 1, 2].map((i) => (
          <div key={i} className="min-h-[5.5rem] animate-pulse rounded-2xl bg-white px-4 py-3 shadow-sm ring-1 ring-gray-200/80">
            <div className="flex items-center gap-3">
              <div className="h-12 w-12 rounded-2xl bg-gray-200" />
              <div className="space-y-2">
                <div className="h-3 w-24 rounded-full bg-gray-100" />
                <div className="h-6 w-28 rounded-full bg-gray-200" />
              </div>
            </div>
          </div>
        ))}
      </div>
    );
  }

  return (
    <section aria-label="آمار اعلان‌ها" className={ROW}>
      <div className={TILE}>
        <span className={`${ICON} bg-brand-50 text-brand-600 ring-brand-100`}>
          <Send className="h-6 w-6 -scale-x-100" aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-xs font-semibold text-gray-500">اعلان‌های ارسال‌شده</p>
          <p className="flex items-baseline gap-x-2 leading-8">
            <span className="text-3xl font-extrabold tabular-nums text-gray-900">{fa(Math.round(sent))}</span>
            <span className="text-xs text-gray-400">اعلان</span>
          </p>
          <p className="text-[11px] leading-5 text-gray-400">{items.length ? `آخرین ارسال: ${ago(items[0].createdAt, now)}` : "هنوز اعلانی نفرستاده‌اید"}</p>
        </div>
      </div>

      <div className={TILE} style={{ animationDelay: "70ms" }}>
        <span className={`${ICON} bg-emerald-50 text-emerald-600 ring-emerald-200`}>
          <MailOpen className="h-6 w-6" aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-xs font-semibold text-gray-500">نرخ خواندن</p>
          {received ? (
            <ValueBar value={rate} color="#059669" plain shine delay={300} label="درصد اعلان‌های دریافت‌شده که خوانده شده‌اند" className="mt-1.5" />
          ) : (
            <ValueBar value={0} text="—" color="#059669" plain label="درصد اعلان‌های دریافت‌شده که خوانده شده‌اند" className="mt-1.5" />
          )}
          <p className="mt-1.5 text-[11px] leading-5 text-gray-400">{received ? `${fa(reads)} بار خوانده شده از ${fa(received)} دریافت` : "هنوز دریافتی ثبت نشده"}</p>
        </div>
      </div>

      <div className={TILE} style={{ animationDelay: "140ms" }}>
        <span className={`${ICON} bg-violet-50 text-violet-600 ring-violet-200`}>
          <BellRing className="h-6 w-6" aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-xs font-semibold text-gray-500">اعلان مرورگر روشن</p>
          <p className="flex flex-wrap items-baseline gap-x-2 leading-8">
            <span className="text-3xl font-extrabold tabular-nums text-gray-900">{fa(Math.round(pushUsers))}</span>
            <span className="text-xs text-gray-400">کاربر از {fa(stats.users)}</span>
            {!stats.pushReady && <Chip tone="amber">کلید سرور تنظیم نشده</Chip>}
          </p>
          <p className="text-[11px] leading-5 text-gray-400">{stats.pushDevices ? `روی ${fa(stats.pushDevices)} دستگاه` : "هنوز دستگاهی اعلان مرورگر را روشن نکرده"}</p>
        </div>
      </div>
    </section>
  );
}
