"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Check, Loader2 } from "lucide-react";

// تکه‌های مشترک صفحهٔ تنظیمات حساب پنل (استایل در account.css، پیشوند acc-)

export const fa = (n) => Number(n).toLocaleString("fa-IR");

// همان ظاهر فیلدهای فرم‌های پنل (_form/Fields.tsx) با برچسب شناور (.ff)؛ حلقهٔ فوکوس را قاعدهٔ .ff در globals.css به سایهٔ زیر باکس تبدیل می‌کند
export const INPUT =
  "block h-12 w-full rounded-xl border bg-white px-3.5 text-sm text-gray-900 transition placeholder:text-gray-400 hover:border-gray-400 focus:border-brand-500 focus:outline-none focus:ring-4 focus:ring-brand-100";

// کارت هر بخش: کاشی آیکون، عنوان و یک خط توضیح، و محتوا. ورودش نرم و پلکانی است، مثل کارت‌های پنل کاربری (--i)، با هاور برق نرم رفت‌وبرگشتی و خط برند بالای کارت کامل می‌شود.
// ستونی (flex) است و محتوا بقیهٔ قد را می‌گیرد: دو کارت کنار هم هم‌قد می‌شوند و ردیف دکمهٔ پایین هر کارت (mt-auto) ته کارت می‌نشیند
type AccCardProps = {
  i?: number;
  icon: import("lucide-react").LucideIcon;
  title: React.ReactNode;
  desc: React.ReactNode;
  aside?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
};

export function AccCard({ i = 0, icon: Icon, title, desc, aside, className = "", children }: AccCardProps) {
  const titleId = useId();
  return (
    <section className={`acc-card acc-rise flex flex-col ${className}`} style={{ "--i": i }} aria-labelledby={titleId}>
      <div className="flex items-start gap-3">
        <span className="acc-tile" aria-hidden="true">
          <Icon className="h-5 w-5" />
        </span>
        <div className="min-w-0 flex-1">
          <h2 id={titleId} className="text-base font-extrabold leading-7 text-gray-900">
            {title}
          </h2>
          {desc && <p className="text-xs leading-6 text-gray-500">{desc}</p>}
        </div>
        {aside}
      </div>
      <div className="mt-4 flex flex-1 flex-col">{children}</div>
    </section>
  );
}

// تیک دایره‌ای یک شرط (قوانین رمز و نام کاربری): با برقرار شدن سبز می‌شود، می‌پرد و تیکش کشیده می‌شود
export function Rule({ ok, children }) {
  return (
    <li className="acc-rule" data-ok={ok || undefined}>
      <span className="acc-check" aria-hidden="true">
        <svg viewBox="0 0 12 12" fill="none">
          <path d="M2.6 6.3 5 8.6l4.4-5" pathLength="1" />
        </svg>
      </span>
      <span>{children}</span>
      <span className="sr-only">{ok ? "برقرار است" : "برقرار نیست"}</span>
    </li>
  );
}

// حالت «ذخیره شد» دکمه برای مدتی کوتاه بعد از موفقیت؛ flash آن را روشن می‌کند و خودش خاموش می‌شود
export function useFlash(ms = 1800) {
  const [on, setOn] = useState(false);
  const timer = useRef(null);
  useEffect(() => () => clearTimeout(timer.current), []);
  const flash = () => {
    setOn(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setOn(false), ms);
  };
  return [on, flash] as const;
}

// دکمهٔ ذخیرهٔ هر کارت: برند با برق هاور (bar-sheen)؛ در حال ارسال چرخان، و بعد از موفقیت چند لحظه سبز با تیک «ذخیره شد». تا کامل شدن فرم خاکستری و غیرفعال است
export function SaveButton({ busy = false, done = false, disabled = false, icon: Icon, busyText, doneText = "ذخیره شد", children }) {
  const look = done
    ? "bg-emerald-600 text-white shadow-lg shadow-emerald-600/25"
    : "bg-brand-600 text-white shadow-lg shadow-brand-600/25 enabled:hover:bg-brand-700 enabled:hover:shadow-xl enabled:hover:shadow-brand-600/30 enabled:active:scale-[0.98] disabled:bg-gray-200 disabled:text-gray-400 disabled:shadow-none";
  return (
    <button
      type="submit"
      disabled={disabled || busy || done}
      className={`acc-save bar-sheen inline-flex h-11 cursor-pointer items-center justify-center gap-2 rounded-xl px-5 text-sm font-semibold transition focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-200 disabled:cursor-default ${look}`}
    >
      {busy ? (
        <Loader2 className="h-[18px] w-[18px] animate-spin" aria-hidden="true" />
      ) : done ? (
        <Check key="done" className="acc-pop h-[18px] w-[18px]" strokeWidth={3} aria-hidden="true" />
      ) : (
        <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
      )}
      {busy ? busyText : done ? doneText : children}
    </button>
  );
}

// زمان نسبی کوتاه: «همین حالا»، «۵ دقیقه پیش»، «۲ ساعت پیش»، «۳ روز پیش»
export function ago(ms) {
  const minutes = Math.floor(Math.max(0, ms) / 60000);
  if (minutes < 1) return "همین حالا";
  if (minutes < 60) return `${fa(minutes)} دقیقه پیش`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${fa(hours)} ساعت پیش`;
  return `${fa(Math.floor(hours / 24))} روز پیش`;
}
