"use client";

import { useEffect, useState } from "react";
import { CalendarDays, FlaskConical, LayoutDashboard, TrendingUp } from "lucide-react";
import Icon from "@mdi/react";
import { mdiCalendarMonthOutline, mdiCalendarMultiselectOutline, mdiCalendarWeekBeginOutline } from "@mdi/js";
import { dayFull, fa } from "./format";
import { useSegmentSlide } from "@/app/admin/_ui/useSegmentSlide";

// هر بازه آیکون تقویم خودش را دارد: هفته، ماه، چند ماه
const RANGES = [
  { days: 7, icon: mdiCalendarWeekBeginOutline },
  { days: 30, icon: mdiCalendarMonthOutline },
  { days: 90, icon: mdiCalendarMultiselectOutline },
];

// سربرگ داشبورد: همان گرادیان صورتی و بافت نقطه‌ای صفحه‌های ورود (هویت یک‌دست)، تاریخ امروز، خلاصهٔ یک‌جملهٔ دوره و یک ردیف کنترل (بازهٔ گزارش، داده نمونه).
// کنترل‌ها همهٔ شاخص‌ها و نمودارهای زیرش را محدود می‌کنند
type DashboardHeroProps = {
  summary: React.ReactNode;
  days: number;
  setDays: (days: number) => void;
  loading: boolean;
  preview?: { active: boolean; toggle: (on: boolean) => void };
};

export default function DashboardHero({ summary, days, setDays, loading, preview }: DashboardHeroProps) {
  const rangeRef = useSegmentSlide(days);
  const [today, setToday] = useState(""); // بعد از mount پر می‌شود تا تاریخ سرور و مرورگر هیدراتیشن را به‌هم نزند
  useEffect(() => setToday(dayFull(new Date())), []);

  return (
    // data-vt-head: مقصد گذار نرم وقتی از سایدبار یا لوگو به داشبورد می‌آییم (_shell/usePageTransitions.ts)
    <section
      data-vt-head=""
      className="auth-panel dash-rise relative overflow-hidden rounded-3xl p-5 pb-12 text-white shadow-[0_22px_50px_-22px_rgb(190_24_93/0.6)] sm:p-7 sm:pb-14"
      aria-labelledby="dash-title"
    >
      <LayoutDashboard className="pointer-events-none absolute -left-5 -top-8 h-44 w-44 -rotate-12 text-white/10" strokeWidth={1.25} aria-hidden="true" />
      <svg className="pointer-events-none absolute inset-x-0 bottom-0 h-11 w-full" viewBox="0 0 800 44" preserveAspectRatio="none" fill="none" aria-hidden="true">
        <path className="auth-stitch" d="M-20 30 C 100 14, 220 40, 360 26 S 600 14, 820 28" stroke="#fff" strokeOpacity="0.4" strokeWidth="2.5" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
      </svg>

      <div className="relative z-10 flex flex-wrap items-end justify-between gap-5">
        <div className="min-w-0">
          <p className="flex min-h-5 items-center gap-1.5 text-sm text-white/90">
            <CalendarDays className="h-4 w-4" aria-hidden="true" />
            {today}
          </p>
          <h1 id="dash-title" className="mt-1.5 text-2xl font-extrabold sm:text-3xl">
            داشبورد مدیریت
          </h1>
          {/* خلاصهٔ دوره در چیپ شیشه‌ای، همان چیپ‌های کارت صورتی پروفایل (.pf .hero-meta li: زمینهٔ سفید ۱۵٪، حلقهٔ سفید ۲۵٪، تاری پس‌زمینه، کاشی آیکون ۳۶ پیکسلی).
              min-h-[3.25rem] = ارتفاع چیپ؛ تا داده نرسیده جایش خالی می‌ماند و کارت با آمدن چیپ نمی‌پرد */}
          <div className="mt-3 min-h-[3.25rem]">
            {summary && (
              <p className="inline-flex max-w-xl items-center gap-3 rounded-2xl bg-white/15 py-2 pe-3.5 ps-4 text-sm font-semibold leading-6 text-white ring-1 ring-white/25 backdrop-blur-sm">
                <span aria-hidden="true" className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-white/20">
                  <TrendingUp className="h-[19px] w-[19px]" />
                </span>
                <span className="min-w-0">{summary}</span>
              </p>
            )}
          </div>
        </div>

        <div className="flex flex-col items-start gap-2.5 sm:items-end">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm text-white/90">بازهٔ گزارش:</span>
            <div ref={rangeRef} className="seg inline-flex gap-1 rounded-xl bg-white/15 p-1 ring-1 ring-white/25 backdrop-blur-sm" role="group" aria-label="بازهٔ گزارش">
              {RANGES.map(({ days: r, icon }) => (
                <button
                  key={r}
                  type="button"
                  aria-pressed={days === r}
                  data-on={days === r ? "" : undefined}
                  disabled={loading}
                  onClick={() => setDays(r)}
                  className={`seg-tab inline-flex cursor-pointer flex-col items-center justify-center gap-0.5 whitespace-nowrap rounded-lg px-2 py-1 text-sm font-semibold transition sm:h-8 sm:flex-row sm:gap-1.5 sm:px-3 sm:py-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white disabled:cursor-wait ${days === r ? "text-brand-700" : "text-white/90 hover:bg-white/15"}`}
                >
                  <Icon path={icon} size={0.85} className="shrink-0" aria-hidden="true" />
                  {fa(r)} روز
                </button>
              ))}
            </div>
          </div>

          {process.env.NODE_ENV === "development" && preview && (
            <button
              type="button"
              role="switch"
              aria-checked={preview.active}
              onClick={() => preview.toggle(!preview.active)}
              className="inline-flex cursor-pointer items-center gap-2.5 rounded-xl bg-white/15 px-3 py-1.5 text-sm font-medium ring-1 ring-white/25 backdrop-blur-sm transition hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
            >
              <FlaskConical className="h-4 w-4" aria-hidden="true" />
              داده نمونه
              <span aria-hidden="true" className={`relative h-5 w-9 rounded-full transition-colors ${preview.active ? "bg-white" : "bg-white/30"}`}>
                <span className={`absolute top-0.5 h-4 w-4 rounded-full transition-all duration-200 ${preview.active ? "start-[1.125rem] bg-brand-600" : "start-0.5 bg-white"}`} />
              </span>
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
