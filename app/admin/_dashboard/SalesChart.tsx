"use client";

import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Banknote, CalendarCheck, Check, ChartLine, ChartNoAxesColumn, Crown, Download, History, Sigma, Table2, TrendingDown, TrendingUp } from "lucide-react";
import { Empty } from "./Panel";
import ScrollArea from "@/app/components/ScrollArea";
import { compactText, dayLong, dayShort, fa, niceScale, rtl } from "./format";
import { useReveal } from "@/app/admin/_ui/useReveal";
import { useSegmentSlide } from "@/app/admin/_ui/useSegmentSlide";
import { usePulseClock } from "@/app/admin/_ui/usePulseClock";
import "./summary.css";

// نمودار فروش روزانه (یک سری → منحنی نرم + ناحیهٔ شیب‌دار به رنگ برند، بدون legend چون عنوان پنل همین را می‌گوید).
// جهت نمودار به خواست مالک چپ‌به‌راست است (جهت استاندارد نمودار): قدیمی‌ترین روز سمت چپ و امروز سمت راست، و محور عمودی با مبدأ پایین-چپ کنار چپ. نوشتهٔ برچسب‌ها فارسی و راست‌به‌چپ می‌ماند.
// بالای نمودار نوار خلاصه (مجموع، میانگین روزانه که خط‌چین آن هم روی نمودار است، و بهترین روز) و روی نمودار نشانگر اوج با حلقهٔ ضربان‌دار است.
// هر مقدار از سه راه در دسترس است: tooltip با موس/لمس (با تغییر نسبت به روز قبل)، همان tooltip با کلیدهای جهت‌دار، و نمای جدول با نوار داده.
// حرکت (کشیده‌شدن خط، باز شدن ناحیه) وقتی شروع می‌شود که نمودار به صفحه برسد. ارتفاع: روی صفحهٔ پهن کمی بلندتر، روی گوشی کوتاه‌تر (قبلاً ۳۶۴ بود؛ به خواست مالک کوتاه‌تر شد تا ردیف پنل‌ها در قاب داشبورد کم‌ارتفاع‌تر باشد)
const H_WIDE = 300;
const H_NARROW = 240;
const TABLE_MAX = 336; // بلندترین ارتفاع جدول (۲۱rem)؛ روی قاب کوتاه‌تر جدول کوتاه می‌شود (useTableFit)
const TABLE_MIN = 180; // کوتاه‌تر از این نمی‌شود: سرستون و دو سه ردیف
const PAD = { top: 18, right: 10, bottom: 30, left: 54 };
const TIP_W = 192;
const TIP_H = 112;
const TIP_PREV_H = 26; // ردیف اضافهٔ «هم‌روز دورهٔ قبل» وقتی لایهٔ مقایسه روشن است

// منحنی یکنوای مکعبی (Fritsch–Carlson): بدون فرو رفتن زیر صفر یا بالاتر از اوج واقعی. نقطه‌ها به ترتیب رسم‌شدن‌اند (x یکنوا، اینجا نزولی)
function smoothPath(pts) {
  const n = pts.length;
  const f = (v) => v.toFixed(1);
  if (n < 2) return `M${f(pts[0][0])} ${f(pts[0][1])}`;
  const dx = [];
  const m = [];
  for (let k = 0; k < n - 1; k++) {
    dx[k] = pts[k + 1][0] - pts[k][0];
    m[k] = (pts[k + 1][1] - pts[k][1]) / dx[k];
  }
  const t = new Array(n);
  t[0] = m[0];
  t[n - 1] = m[n - 2];
  for (let k = 1; k < n - 1; k++) t[k] = m[k - 1] * m[k] <= 0 ? 0 : (m[k - 1] + m[k]) / 2;
  for (let k = 0; k < n - 1; k++) {
    if (m[k] === 0) {
      t[k] = 0;
      t[k + 1] = 0;
      continue;
    }
    const a = t[k] / m[k];
    const b = t[k + 1] / m[k];
    const s = a * a + b * b;
    if (s > 9) {
      const tau = 3 / Math.sqrt(s);
      t[k] = tau * a * m[k];
      t[k + 1] = tau * b * m[k];
    }
  }
  let d = `M${f(pts[0][0])} ${f(pts[0][1])}`;
  for (let k = 0; k < n - 1; k++) {
    const [x0, y0] = pts[k];
    const [x1, y1] = pts[k + 1];
    d += ` C${f(x0 + dx[k] / 3)} ${f(y0 + (t[k] * dx[k]) / 3)} ${f(x1 - dx[k] / 3)} ${f(y1 - (t[k + 1] * dx[k]) / 3)} ${f(x1)} ${f(y1)}`;
  }
  return d;
}

function useWidth() {
  const ref = useRef(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    setWidth(Math.round(el.clientWidth));
    const ro = new ResizeObserver(([entry]) => setWidth(Math.round(entry.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, width] as const;
}

export function ViewToggle({ view, setView }) {
  const ref = useSegmentSlide(view);
  const base = "seg-tab inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-md px-2.5 text-xs font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500";
  return (
    <div ref={ref} className="seg inline-flex gap-1 rounded-lg bg-gray-100 p-0.5" role="group" aria-label="نوع نمایش">
      {[
        { id: "chart", label: "نمودار", icon: ChartLine },
        { id: "table", label: "جدول", icon: Table2 },
      ].map(({ id, label, icon: Icon }) => (
        <button
          key={id}
          type="button"
          aria-pressed={view === id}
          data-on={view === id ? "" : undefined}
          aria-label={label}
          onClick={() => setView(id)}
          className={`${base} ${view === id ? "text-gray-900" : "text-gray-500 hover:bg-white/60 hover:text-gray-800"}`}
        >
          <Icon className="h-3.5 w-3.5" aria-hidden="true" />
          <span className="hidden sm:inline">{label}</span>
        </button>
      ))}
    </div>
  );
}

// سه عدد مهم دوره، بالای نمودار: مجموع، میانگین هر روز و بهترین روز. در نمای نمودار هر کارت یک دکمهٔ روشن/خاموش است که لایهٔ خودش را روی نمودار نشان می‌دهد
// یا پنهان می‌کند (مجموع = منحنی فروش روزانه که جمعش همین عدد است، میانگین = خط‌چین بنفش، بهترین روز = نشانگر و خط نقطه‌چین کهربایی). رنگ و شکل خط هر لایه
// روی کارتش هم هست (نمونه‌خط کنار عنوان و دایرهٔ تیک)، پس رنگ تنها معنی نمی‌رساند. در نمای جدول کارت‌ها فقط نمایش‌اند (layers خالی)
const TONES = {
  total: { tile: "bg-brand-50 text-brand-600 ring-brand-100", on: "ring-2 ring-brand-500/45", check: "bg-brand-600", stroke: "var(--viz-series)" },
  avg: { tile: "bg-violet-50 text-violet-600 ring-violet-100", on: "ring-2 ring-violet-300", check: "bg-violet-600", stroke: "var(--viz-avg)" },
  best: { tile: "bg-amber-50 text-amber-600 ring-amber-100", on: "ring-2 ring-amber-300", check: "bg-amber-600", stroke: "var(--viz-best)" },
  // مقایسه با دورهٔ قبل (خط خاکستری) و خروجی CSV: رنگ خنثی، نه هشدار
  prev: { tile: "bg-gray-100 text-gray-600 ring-gray-200", on: "ring-2 ring-gray-300", check: "bg-gray-600", stroke: "var(--viz-ink-3)" },
};

// نمونهٔ خط هر لایه همان‌طور که روی نمودار کشیده می‌شود: منحنی پیوسته، خط‌چین، نقطه‌چین با نشانگر
function Swatch({ kind, on }) {
  const c = on ? TONES[kind].stroke : "var(--color-gray-300)";
  return (
    <svg width="26" height="8" viewBox="0 0 26 8" aria-hidden="true" className="scs-sw shrink-0">
      {kind === "total" && <path d="M1 6.2 C 6 6.2, 8 2, 13 3.2 S 20 1.8, 25 1.8" fill="none" stroke={c} strokeWidth="2.2" strokeLinecap="round" />}
      {kind === "prev" && <path d="M1 6.2 C 6 6.2, 8 2, 13 3.2 S 20 1.8, 25 1.8" fill="none" stroke={c} strokeWidth="1.8" strokeLinecap="round" />}
      {kind === "avg" && <line x1="1" x2="25" y1="4" y2="4" stroke={c} strokeWidth="1.8" strokeDasharray="5 3.5" strokeLinecap="round" />}
      {kind === "best" && (
        <>
          <line x1="1" x2="19" y1="4" y2="4" stroke={c} strokeWidth="1.8" strokeDasharray="0.1 4.2" strokeLinecap="round" />
          <circle cx="22.5" cy="4" r="2.6" fill={c} />
        </>
      )}
    </svg>
  );
}

// کارت چهارم (اگر باشد): در نمای نمودار «مقایسه با دورهٔ قبل» (prev = فروش دورهٔ قبل، و کلیدش مثل سه کارت دیگر لایه را روشن/خاموش می‌کند) و
// در نمای جدول «خروجی CSV» (action) که جای همان کارت می‌نشیند تا در بالای پنل و بدون اسکرول در دسترس باشد
type SummaryStripProps = {
  stats: { peak: number; total: number; avg: number; max: number };
  daily: { date: string }[];
  layers?: Record<string, boolean>;
  onToggle?: (id: string) => void;
  prev?: { total: number };
  action?: { label: string; days: number; onClick: () => void };
};

function SummaryStrip({ stats, daily, layers = null, onToggle, prev = null, action = null }: SummaryStripProps) {
  const best = stats.peak >= 0 ? daily[stats.peak] : null;
  const cards = [
    { id: "total", label: "مجموع فروش", value: stats.total, icon: Sigma },
    { id: "avg", label: "میانگین هر روز", value: stats.avg, icon: TrendingUp },
    { id: "best", label: `بهترین روز${best ? `: ${dayShort(best.date)}` : ""}`, value: stats.max, icon: Crown },
  ];
  if (prev) cards.push({ id: "prev", label: "مقایسه با دورهٔ قبل", value: prev.total, icon: History });
  const count = cards.length + (action ? 1 : 0);
  const card = "scs-card btn-flat flex h-full w-full min-w-0 items-center gap-3 rounded-xl bg-gradient-to-l from-gray-50 to-white px-3 py-2.5 text-start";
  const badge = "scs-badge grid h-9 w-9 shrink-0 place-items-center rounded-xl ring-1 transition";
  return (
    <div className="scs-wrap mb-4">
    <ul className={`scs-grid grid grid-cols-1 gap-3 ${count === 3 ? "sm:grid-cols-3" : ""}`} data-n={count} aria-label="خلاصهٔ فروش دوره">
      {cards.map(({ id, label, value, icon: Icon }) => {
        const t = TONES[id];
        const on = !layers || layers[id];
        const body = (
          <>
            <span className={`${badge} ${t.tile} ${on ? "" : "opacity-50 grayscale"}`}>
              <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
            </span>
            <span className={`min-w-0 flex-1 transition-opacity ${on ? "" : "opacity-55"}`}>
              <span className="scs-lbl flex flex-wrap items-center gap-x-1.5 text-xs text-gray-500">
                {label}
                {layers && <Swatch kind={id} on={on} />}
              </span>
              <span className="scs-val block truncate text-sm font-extrabold text-gray-900">
                {fa(Math.round(value))} <span className="text-xs font-medium text-gray-500">تومان</span>
              </span>
            </span>
            {layers && (
              <span
                aria-hidden="true"
                className={`scs-check grid h-[18px] w-[18px] shrink-0 place-items-center rounded-full transition-colors ${on ? `${t.check} text-white` : "bg-white text-transparent ring-1 ring-inset ring-gray-300"}`}
              >
                <Check className="h-3 w-3" strokeWidth={3.2} />
              </span>
            )}
          </>
        );
        return (
          <li key={id}>
            {layers ? (
              <button
                type="button"
                aria-pressed={on}
                onClick={() => onToggle(id)}
                style={{ "--sc": t.stroke }}
                className={`${card} cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 ${on ? t.on : "ring-1 ring-gray-200"}`}
              >
                {body}
              </button>
            ) : (
              <div style={{ "--sc": t.stroke }} className={`${card} ring-1 ring-gray-100`}>
                {body}
              </div>
            )}
          </li>
        );
      })}
      {action && (
        <li>
          <button
            type="button"
            onClick={action.onClick}
            style={{ "--sc": TONES.prev.stroke }}
            className={`${card} cursor-pointer ring-1 ring-gray-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500`}
          >
            <span className={`${badge} ${TONES.prev.tile}`}>
              <Download className="h-[18px] w-[18px]" aria-hidden="true" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="scs-lbl block text-xs text-gray-500">{action.label}</span>
              <span className="scs-val block truncate text-sm font-extrabold text-gray-900">
                {fa(action.days)} روز <span className="text-xs font-medium text-gray-500">فروش و سفارش</span>
              </span>
            </span>
          </button>
        </li>
      )}
    </ul>
    </div>
  );
}

// جمعه تعطیل است: کلید روز تهران ("2026-11-20") ظهر UTC می‌شود تا اختلاف ساعت روز را عوض نکند (مثل format.js)
const isFriday = (key) => new Date(`${key}T12:00:00Z`).getUTCDay() === 5;

// خروجی CSV نمای جدول (همان روزها و ترتیب جدول: جدیدترین اول). BOM اول فایل می‌آید تا اکسل فارسی را درست بخواند؛ عددها لاتین و بدون جداکننده‌اند تا اکسل عدد حسابشان کند.
// همهٔ مقدارها را خود سیستم ساخته (تاریخ و عدد)، پس نیازی به پاک‌سازی علامت‌های فرمول نیست
function downloadCsv(daily) {
  const rows = [...daily].reverse();
  const lines = [["تاریخ شمسی", "تاریخ میلادی", "فروش (تومان)", "تعداد سفارش"].join(",")];
  for (const d of rows) lines.push([`"${dayLong(d.date)}"`, d.date, Math.round(d.revenue), d.orders].join(","));
  const blob = new Blob([`\uFEFF${lines.join("\r\n")}`], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `sales-${daily[0].date}_${daily[daily.length - 1].date}.csv`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// نمای جدول: هر روز یک ردیف؛ زیر عدد فروش یک نوار داده (به نسبت بهترین روز) که با دیده‌شدن جدول از راست باز می‌شود، و بهترین روز تاج دارد.
// جمعه‌ها زمینهٔ زرد خیلی کم‌رنگ دارند و روز بدون فروش کم‌رنگ می‌شود. راهنمایشان بالای جدول است (نه زیر آن) تا برای دیدنش لازم نباشد صفحه اسکرول شود؛
// دکمهٔ «خروجی CSV» هم کارت چهارم نوار خلاصهٔ بالاست.
// ارتفاع جدول با قاب اسکرول داشبورد هماهنگ می‌شود (useTableFit): وقتی بالای پنل را به بالای قاب می‌آورند، پایین جدول هم دیده می‌شود و بقیه‌اش را اسکرول خود جدول نشان می‌دهد
function useTableFit(scrollerRef) {
  const [maxH, setMaxH] = useState(TABLE_MAX);
  useLayoutEffect(() => {
    const outer = scrollerRef.current?.parentElement; // لفاف بیرونی ScrollArea
    const panel = outer?.closest("section");
    const frame = outer?.closest(".sb-hide"); // اسکرولر صفحهٔ داشبورد (نزدیک‌ترین بالادستی؛ اسکرولر خود جدول زیرمجموعهٔ outer است)
    if (!outer || !panel || !frame) return undefined;
    // فضای لازم بالای جدول (سرتیتر پنل، کارت‌ها، راهنما) و پایین آن (padding پنل) از اختلاف مستطیل‌ها می‌آید، نه از ارتفاع خود پنل
    // (پنل ممکن است هم‌قد پنل کناری کشیده شده باشد و آن وقت ارتفاعش به جدول بستگی ندارد). ۸ پیکسل = padding بالا و پایین اسکرولر داشبورد
    const fit = () => {
      const above = outer.getBoundingClientRect().top - panel.getBoundingClientRect().top;
      const below = parseFloat(getComputedStyle(panel).paddingBottom) || 0;
      setMaxH(Math.round(Math.min(TABLE_MAX, Math.max(TABLE_MIN, frame.clientHeight - 8 - above - below))));
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(frame);
    ro.observe(panel);
    panel.querySelectorAll(".scs-wrap").forEach((el) => ro.observe(el)); // کارت‌ها وقتی عرض عوض شود و ردیفشان دو سطر شود
    const legend = outer.parentElement.previousElementSibling; // راهنمای جمعه و روز بدون فروش
    if (legend) ro.observe(legend);
    return () => ro.disconnect();
  }, [scrollerRef]);
  return maxH;
}

function SalesTable({ daily, stats }) {
  const scrollerRef = useRef(null);
  const maxH = useTableFit(scrollerRef);
  return (
    <>
    <p className="mb-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-gray-500">
      <span className="inline-flex items-center gap-1.5">
        <span aria-hidden="true" className="h-3 w-3 rounded bg-amber-100 ring-1 ring-amber-200" />
        جمعه
      </span>
      <span className="inline-flex items-center gap-1.5">
        <span aria-hidden="true" className="h-3 w-3 rounded bg-gray-100 opacity-60 ring-1 ring-gray-200" />
        روز بدون فروش
      </span>
    </p>
    <div style={{ "--tbl-max": `${maxH}px` }}>
    <ScrollArea innerRef={scrollerRef} className="max-h-[var(--tbl-max)] overflow-hidden rounded-xl ring-1 ring-gray-200" innerClassName="overflow-x-auto" topSelector="thead" lane capClassName="bg-gradient-to-b from-gray-50 to-gray-100/80">
      <table className="w-full text-sm">
        <caption className="sr-only">فروش و تعداد سفارش پرداخت‌شدهٔ هر روز</caption>
        <thead className="sticky top-0 z-10 bg-gradient-to-b from-gray-50 to-gray-100/80 text-xs text-gray-500 backdrop-blur">
          <tr>
            <th scope="col" className="w-[34%] px-3 py-2.5 text-start font-semibold">تاریخ</th>
            <th scope="col" className="w-[46%] px-3 py-2.5 text-start font-semibold">فروش (تومان)</th>
            <th scope="col" className="px-3 py-2.5 text-center font-semibold">سفارش</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-100 text-gray-800">
          {[...daily].reverse().map((d, i) => {
            const share = stats.max > 0 ? (d.revenue / stats.max) * 100 : 0;
            const best = stats.peak >= 0 && d.date === daily[stats.peak].date;
            const friday = isFriday(d.date);
            const idle = d.revenue === 0 && d.orders === 0;
            return (
              <tr key={d.date} className={`transition-colors hover:bg-brand-50/50 ${friday ? "bg-amber-50/50" : ""} ${idle ? "opacity-55" : ""}`}>
                <th scope="row" className="whitespace-nowrap px-3 py-2 text-start font-normal text-gray-600">
                  <span className="inline-flex items-center gap-1.5">
                    {dayLong(d.date)}
                    {best && <Crown className="h-3.5 w-3.5 text-amber-500" aria-label="بهترین روز" />}
                  </span>
                </th>
                <td className="relative px-3 py-2 tabular-nums">
                  <span
                    aria-hidden="true"
                    className="tbl-bar absolute inset-y-1.5 start-1.5 rounded-md bg-gradient-to-l from-brand-200/80 to-brand-50"
                    style={{ width: `calc((100% - 0.75rem) * ${share / 100})`, "--i": Math.min(i, 14) }}
                  />
                  <span className="relative font-semibold">{fa(d.revenue)}</span>
                </td>
                <td className="px-3 py-2 text-center tabular-nums">
                  <span className="inline-flex min-w-7 justify-center rounded-full bg-gray-100 px-2 py-0.5 text-xs font-bold text-gray-700">{fa(d.orders)}</span>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </ScrollArea>
    </div>
    </>
  );
}

export default function SalesChart({ daily, previousDaily, view }) {
  const [wrapRef, width] = useWidth();
  const [revealRef, shown] = useReveal();
  const H = width < 480 ? H_NARROW : H_WIDE;
  const [active, setActive] = useState(null);
  // لایه‌های نمودار که کارت‌های بالا روشن/خاموششان می‌کنند؛ plays با هر روشن‌شدنِ دوباره بالا می‌رود تا ورود لایه (کشیده‌شدن) از نو اجرا شود
  // prev (خط مقایسه با دورهٔ قبل) به‌طور پیش‌فرض خاموش است تا نمودار همان شکل همیشگی را داشته باشد
  const [layers, setLayers] = useState({ total: true, avg: true, best: true, prev: false });
  const [plays, setPlays] = useState({ total: 0, avg: 0, best: 0, prev: 0 });
  const svgRef = useRef(null);
  const descId = useId();
  const gid = `sc${useId().replace(/:/g, "")}`;

  const n = daily.length;
  const stats = useMemo(() => {
    const revenues = daily.map((d) => d.revenue);
    const max = Math.max(0, ...revenues);
    const total = revenues.reduce((a, b) => a + b, 0);
    const orders = daily.reduce((a, d) => a + d.orders, 0);
    return { max, total, orders, avg: n ? total / n : 0, peak: max > 0 ? revenues.indexOf(max) : -1, scale: niceScale(max) };
  }, [daily, n]);
  // دورهٔ قبل: فقط وقتی هم‌طول این دوره و دست‌کم یک روز فروش‌دار باشد مقایسه معنی دارد. سقف محور فقط وقتی خط روشن است به آن هم نگاه می‌کند
  // (خاموش، نمودار دقیقاً همان مقیاس همیشگی را دارد)
  const prevStats = useMemo(() => {
    const revenues = (previousDaily ?? []).map((d) => d.revenue);
    return { total: revenues.reduce((a, b) => a + b, 0), max: Math.max(0, ...revenues) };
  }, [previousDaily]);
  const hasPrev = Array.isArray(previousDaily) && previousDaily.length === n && prevStats.total > 0;
  const showPrev = hasPrev && layers.prev;
  const scale = useMemo(() => niceScale(showPrev ? Math.max(stats.max, prevStats.max) : stats.max), [showPrev, stats.max, prevStats.max]);
  usePulseClock(stats.peak >= 0 && view === "chart" && layers.best); // حلقهٔ نشانگر اوج هر چند ثانیه یک‌بار می‌زند
  const toggle = (id) => {
    if (!layers[id]) setPlays((p) => ({ ...p, [id]: p[id] + 1 }));
    if (id === "total" && layers.total) setActive(null); // بدون منحنی، tooltip روز معنی ندارد
    setLayers((l) => ({ ...l, [id]: !l[id] }));
  };
  const nothing = !layers.total && !layers.avg && !layers.best && !showPrev;

  if (stats.total === 0) {
    return (
      <div ref={wrapRef}>
        <Empty icon={ChartNoAxesColumn}>در این بازه فروشی ثبت نشده است.</Empty>
      </div>
    );
  }

  if (view === "table") {
    return (
      <div ref={wrapRef}>
        <SummaryStrip stats={stats} daily={daily} action={{ label: "خروجی اکسل", days: n, onClick: () => downloadCsv(daily) }} />
        <div ref={revealRef} data-in={shown ? "" : undefined}>
          <SalesTable daily={daily} stats={stats} />
        </div>
      </div>
    );
  }

  const plotW = Math.max(0, width - PAD.left - PAD.right);
  const plotH = H - PAD.top - PAD.bottom;
  const stepX = n > 1 ? plotW / (n - 1) : 0;
  const x = (i) => PAD.left + i * stepX;
  const y = (v) => PAD.top + plotH - (v / scale.max) * plotH;
  const ticks = Array.from({ length: Math.round(scale.max / scale.step) + 1 }, (_, k) => k * scale.step);
  const line = smoothPath(daily.map((d, i) => [x(i), y(d.revenue)]));
  // خط مقایسه: فروش روزانهٔ دورهٔ قبل، روز i روی همان x روز i این دوره (همان منحنی یکنوا)
  const prevLine = hasPrev ? smoothPath(previousDaily.map((d, i) => [x(i), y(d.revenue)])) : null;
  const prevChange = hasPrev ? Math.round(((stats.total - prevStats.total) / prevStats.total) * 100) : null;
  const area = `${line} L${x(n - 1).toFixed(1)} ${y(0).toFixed(1)} L${x(0).toFixed(1)} ${y(0).toFixed(1)} Z`;

  const every = Math.max(1, Math.round((n - 1) / 5));
  const labelIdx = [];
  for (let i = n - 1; i >= 0; i -= every) labelIdx.push(i); // امروز همیشه برچسب دارد؛ بقیه به فاصلهٔ ثابت

  const at = (clientX) => {
    const rect = svgRef.current.getBoundingClientRect();
    const i = Math.round((clientX - rect.left - PAD.left) / (stepX || 1));
    return Math.min(n - 1, Math.max(0, i));
  };

  const onKeyDown = (e) => {
    const cur = active ?? n - 1;
    // ArrowRight به سمت امروز (راست) می‌رود و ArrowLeft به سمت روزهای قدیمی (چپ)
    const next = { ArrowRight: cur + 1, ArrowLeft: cur - 1, Home: 0, End: n - 1 }[e.key];
    if (e.key === "Escape") return setActive(null);
    if (next === undefined || !layers.total) return;
    e.preventDefault();
    setActive(Math.min(n - 1, Math.max(0, next)));
  };

  const a = active === null ? null : daily[active];
  // تغییر نسبت به روز قبل از آن (قدیمی‌تر = اندیس بعدی)؛ بدون روز قبل یا با فروش صفر روز قبل، درصدی معنی ندارد
  const prev = active !== null && active + 1 < n ? daily[active + 1] : null;
  const dayChange = a && prev && prev.revenue > 0 ? Math.round(((a.revenue - prev.revenue) / prev.revenue) * 100) : null;
  // هم‌روز دورهٔ قبل برای tooltip (فقط وقتی خط مقایسه روشن است)
  const pa = a && showPrev ? previousDaily[active] : null;
  const tipH = TIP_H + (pa ? TIP_PREV_H : 0);
  const tipX = a ? Math.min(width - TIP_W / 2, Math.max(TIP_W / 2, x(active))) : 0;
  // tooltip بالای نقطه می‌نشیند و اگر جا نبود زیر آن، تا خط را نپوشاند
  const tipTop = a ? (y(a.revenue) - tipH - 14 < 0 ? y(a.revenue) + 16 : y(a.revenue) - tipH - 14) : 0;

  const peakX = stats.peak >= 0 ? x(stats.peak) : 0;
  const peakY = stats.peak >= 0 ? y(stats.max) : 0;
  const peakText = fa(Math.round(stats.max)); // مبلغ کامل با جداکننده، مثل بقیهٔ پنل (نه «۵۳٫۵ میلیون»)
  const pillW = Math.max(40, peakText.length * 7.6 + 22);
  const pillX = Math.min(PAD.left + plotW - pillW / 2, Math.max(PAD.left + pillW / 2, peakX));
  const pillY = peakY - 34 < 0 ? peakY + 12 : peakY - 34;

  return (
    <div ref={wrapRef}>
      <SummaryStrip stats={stats} daily={daily} layers={layers} onToggle={toggle} prev={hasPrev ? { total: prevStats.total } : null} />
      {/* وقتی خط مقایسه روشن است، زیر کارت‌ها تغییر مجموع فروش نسبت به دورهٔ قبل با درصد می‌آید. ردیف با گذار ارتفاع (grid-rows) باز و بسته می‌شود تا نمودار نپرد */}
      {hasPrev && (
        <div className={`grid transition-[grid-template-rows,opacity] duration-300 ${showPrev ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"}`} aria-live="polite">
          <div className="min-h-0 overflow-hidden">
            <p className="flex flex-wrap items-center gap-x-2 gap-y-1 pb-3 text-xs text-gray-500">
              {showPrev && prevChange !== null && prevChange !== 0 && (
                <span
                  className="inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[11px] font-bold"
                  style={
                    prevChange > 0
                      ? { background: "color-mix(in srgb, var(--viz-st-delivered) 14%, white)", color: "var(--viz-good-text)" }
                      : { background: "color-mix(in srgb, var(--viz-st-returned) 12%, white)", color: "color-mix(in srgb, var(--viz-bad-text) 82%, black)" }
                  }
                >
                  {prevChange > 0 ? <TrendingUp className="h-3 w-3" aria-hidden="true" /> : <TrendingDown className="h-3 w-3" aria-hidden="true" />}
                  {fa(Math.abs(prevChange))}٪ {prevChange > 0 ? "بیشتر" : "کمتر"} از دورهٔ قبل
                </span>
              )}
              {showPrev && prevChange === 0 && <span className="font-semibold text-gray-600">بدون تغییر نسبت به دورهٔ قبل</span>}
              {showPrev && <span>مقایسهٔ {fa(n)} روز اخیر با {fa(n)} روز پیش از آن</span>}
            </p>
          </div>
        </div>
      )}
      <div
        ref={revealRef}
        data-in={shown ? "" : undefined}
        className="relative rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
        tabIndex={0}
        role="group"
        aria-label={`نمودار فروش روزانه؛ با کلیدهای چپ و راست روی روزها بروید`}
        aria-describedby={descId}
        onKeyDown={onKeyDown}
        onFocus={() => layers.total && setActive((v) => v ?? n - 1)}
        onBlur={() => setActive(null)}
      >
        <span id={descId} className="sr-only" aria-live="polite">
          {a
            ? `${dayLong(a.date)}: ${fa(a.revenue)} تومان فروش، ${fa(a.orders)} سفارش${pa ? `؛ هم‌روز دورهٔ قبل ${fa(pa.revenue)} تومان` : ""}`
            : `مجموع ${fa(stats.total)} تومان در ${fa(stats.orders)} سفارش`}
        </span>
        {width > 0 && (
          <svg
            ref={svgRef}
            width={width}
            height={H}
            viewBox={`0 0 ${width} ${H}`}
            style={{ direction: "ltr", display: "block", touchAction: "pan-y" }}
            aria-hidden="true"
            onPointerMove={(e) => layers.total && setActive(at(e.clientX))}
            onPointerDown={(e) => layers.total && setActive(at(e.clientX))}
            onPointerLeave={(e) => e.pointerType === "mouse" && setActive(null)}
          >
            <defs>
              <linearGradient id={`${gid}a`} x1="0" x2="0" y1="0" y2="1">
                <stop offset="0" stopColor="var(--viz-series)" stopOpacity="0.32" />
                <stop offset="0.65" stopColor="var(--viz-series)" stopOpacity="0.08" />
                <stop offset="1" stopColor="var(--viz-series)" stopOpacity="0" />
              </linearGradient>
              <linearGradient id={`${gid}b`} x1="0" x2="0" y1="0" y2="1">
                <stop offset="0" stopColor="var(--viz-series)" stopOpacity="0.16" />
                <stop offset="1" stopColor="var(--viz-series)" stopOpacity="0" />
              </linearGradient>
            </defs>

            {ticks.map((t) => (
              <g key={t}>
                <line
                  x1={PAD.left}
                  x2={PAD.left + plotW}
                  y1={y(t)}
                  y2={y(t)}
                  stroke={t === 0 ? "var(--viz-axis)" : "var(--viz-grid)"}
                  strokeWidth="1"
                  strokeDasharray={t === 0 ? undefined : "3 5"}
                />
                <text x={PAD.left - 8} y={y(t)} dy="0.32em" textAnchor="end" fontSize="11" fill="var(--viz-ink-3)">{t === 0 ? fa(0) : rtl(compactText(t))}</text>
              </g>
            ))}
            {labelIdx.map((i) => {
              const px = x(i);
              const anchor = px < PAD.left + 34 ? "start" : px > PAD.left + plotW - 34 ? "end" : "middle";
              return (
                <text key={i} x={px} y={H - 8} textAnchor={anchor} fontSize="11" fill="var(--viz-ink-3)">{rtl(dayShort(daily[i].date))}</text>
              );
            })}

            {/* هر لایه در یک <g> با key جداست: خاموش شدن محو می‌شود و روشن‌شدن دوباره آن را از نو (کشیده‌شدن از چپ) می‌سازد. rect بی‌رنگ کادر لایه را
                به اندازهٔ ناحیهٔ نمودار می‌کند تا افکت پاک‌شده‌وار (clip-path) روی خط‌های بی‌ارتفاع هم درست کار کند */}
            {n > 1 && (
              <g
                key={`avg${plays.avg}`}
                className="chart-layer chart-wipe"
                data-layer="avg"
                data-off={layers.avg ? undefined : ""}
                style={{ "--wipe-delay": plays.avg ? "0s" : "0.9s" }}
                pointerEvents="none"
              >
                <rect x={PAD.left} y={PAD.top} width={plotW} height={plotH} fill="none" />
                <line x1={PAD.left} x2={PAD.left + plotW} y1={y(stats.avg)} y2={y(stats.avg)} stroke="var(--viz-avg)" strokeOpacity="0.9" strokeWidth="1.5" strokeDasharray="5 4" />
                <rect x={PAD.left + plotW - 50} y={y(stats.avg) - 8} width="46" height="16" rx="8" fill="var(--viz-avg)" />
                <text x={PAD.left + plotW - 27} y={y(stats.avg)} dy="0.35em" textAnchor="middle" fontSize="10" fontWeight="700" fill="#fff">
                  {rtl("میانگین")}
                </text>
              </g>
            )}

            {stats.peak >= 0 && (
              <g
                key={`bestline${plays.best}`}
                className="chart-layer chart-wipe"
                data-layer="best-line"
                data-off={layers.best ? undefined : ""}
                style={{ "--wipe-delay": plays.best ? "0s" : "0.9s" }}
                pointerEvents="none"
              >
                <rect x={PAD.left} y={PAD.top} width={plotW} height={plotH} fill="none" />
                <line x1={PAD.left} x2={PAD.left + plotW} y1={peakY} y2={peakY} stroke="var(--viz-best)" strokeOpacity="0.75" strokeWidth="1.5" strokeDasharray="1.5 5" strokeLinecap="round" />
                <line x1={peakX} x2={peakX} y1={peakY} y2={y(0)} stroke="var(--viz-best)" strokeOpacity="0.5" strokeWidth="1.5" strokeDasharray="1.5 5" strokeLinecap="round" />
              </g>
            )}

            {/* خط مقایسه با دورهٔ قبل: منحنی نازک خاکستری زیر منحنی اصلی (شکل منحنی با خط‌چین‌های میانگین و بهترین روز فرق دارد و رنگ خنثی است، نه هشدار) */}
            {hasPrev && (
              <g
                key={`prev${plays.prev}`}
                className="chart-layer chart-wipe"
                data-layer="prev"
                data-off={layers.prev ? undefined : ""}
                style={{ "--wipe-delay": "0s" }}
                pointerEvents="none"
              >
                <rect x={PAD.left} y={PAD.top} width={plotW} height={plotH} fill="none" />
                <path d={prevLine} fill="none" stroke="var(--viz-ink-3)" strokeOpacity="0.85" strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round" />
              </g>
            )}

            <g key={`total${plays.total}`} className="chart-layer" data-layer="total" data-off={layers.total ? undefined : ""}>
              <path className="dash-area" d={area} fill={`url(#${gid}a)`} />
              <path
                className="dash-line"
                d={line}
                pathLength="1"
                fill="none"
                stroke="var(--viz-series)"
                strokeWidth="2.5"
                strokeLinejoin="round"
                strokeLinecap="round"
                style={{ filter: "drop-shadow(0 4px 5px color-mix(in srgb, var(--viz-series) 38%, transparent))" }}
              />
            </g>

            {stats.peak >= 0 && active !== stats.peak && (
              <g key={`best${plays.best}`} className="chart-layer" data-layer="best" data-off={layers.best ? undefined : ""} pointerEvents="none">
                <g className="dash-peak" style={{ "--peak-delay": plays.best ? "0s" : "1s" }}>
                  {/* دو حلقهٔ توخالی با لبهٔ پررنگ که پشت‌سرهم از نشانگر بیرون می‌روند و محو می‌شوند (قبلاً یک دایرهٔ کم‌رنگ بود که دیده نمی‌شد) */}
                  <circle className="dash-ping" cx={peakX} cy={peakY} r="5" fill="var(--viz-best)" fillOpacity="0.28" stroke="var(--viz-best)" strokeWidth="2" vectorEffect="non-scaling-stroke" />
                  <circle className="dash-ping dash-ping--late" cx={peakX} cy={peakY} r="5" fill="var(--viz-best)" fillOpacity="0.28" stroke="var(--viz-best)" strokeWidth="2" vectorEffect="non-scaling-stroke" />
                  <circle cx={peakX} cy={peakY} r="5" fill="var(--viz-best)" stroke="var(--viz-surface)" strokeWidth="2.5" />
                  <rect x={pillX - pillW / 2} y={pillY} width={pillW} height="22" rx="11" fill="var(--viz-ink)" />
                  <text x={pillX} y={pillY + 11} dy="0.35em" textAnchor="middle" fontSize="11" fontWeight="700" fill="#fff">
                    {rtl(peakText)}
                  </text>
                </g>
              </g>
            )}

            {nothing && (
              <text x={PAD.left + plotW / 2} y={PAD.top + plotH / 2} textAnchor="middle" fontSize="12" fill="var(--viz-ink-3)">
                {rtl("یکی از کارت‌های بالا را روشن کنید تا روی نمودار دیده شود")}
              </text>
            )}

            {a && (
              <g pointerEvents="none">
                <rect
                  x={Math.max(PAD.left, x(active) - stepX / 2)}
                  y={PAD.top}
                  width={Math.max(2, Math.min(stepX, PAD.left + plotW - Math.max(PAD.left, x(active) - stepX / 2)))}
                  height={plotH}
                  fill={`url(#${gid}b)`}
                />
                <line x1={x(active)} x2={x(active)} y1={PAD.top} y2={y(0)} stroke="var(--viz-ink-3)" strokeWidth="1" strokeDasharray="3 3" />
                {pa && <circle cx={x(active)} cy={y(pa.revenue)} r="4" fill="var(--viz-ink-3)" stroke="var(--viz-surface)" strokeWidth="2" />}
                <circle cx={x(active)} cy={y(a.revenue)} r="9" fill="var(--viz-series)" fillOpacity="0.18" />
                <circle cx={x(active)} cy={y(a.revenue)} r="5" fill="var(--viz-series)" stroke="var(--viz-surface)" strokeWidth="2.5" />
              </g>
            )}
          </svg>
        )}

        {a && (
          <div
            className="dash-tip pointer-events-none absolute z-10 rounded-xl bg-white p-3 text-xs shadow-xl ring-1 ring-gray-200"
            style={{ width: TIP_W, left: tipX - TIP_W / 2, top: tipTop }}
            role="presentation"
          >
            <p className="flex items-center gap-1.5 font-medium text-gray-500">
              <CalendarCheck className="h-3.5 w-3.5" aria-hidden="true" />
              {dayLong(a.date)}
            </p>
            <p className="mt-2 flex items-center gap-1.5">
              {/* همان آیکون پول و کاشی کارت «فروش N روز اخیر» (StatTile) به‌جای خط رنگی قدیمی */}
              <span aria-hidden="true" className="grid h-6 w-6 shrink-0 place-items-center rounded-lg bg-brand-50 text-brand-600 ring-1 ring-brand-100">
                <Banknote className="h-3.5 w-3.5" />
              </span>
              <span className="text-base font-extrabold tabular-nums text-gray-900">{fa(a.revenue)}</span>
              <span className="text-gray-500">تومان</span>
            </p>
            {pa && (
              <p className="mt-1.5 flex items-center justify-between gap-2 text-[11px] text-gray-500">
                <span className="inline-flex items-center gap-1.5">
                  <span aria-hidden="true" className="h-2 w-2 rounded-full bg-gray-500" />
                  دورهٔ قبل · {dayShort(pa.date)}
                </span>
                <b className="font-bold tabular-nums text-gray-700">{fa(pa.revenue)}</b>
              </p>
            )}
            <div className="mt-2 flex items-center justify-between gap-2 border-t border-gray-100 pt-2 text-gray-500">
              <span>
                سفارش‌ها: <span className="inline-block min-w-6 rounded-full bg-gray-100 px-2 py-0.5 text-center align-middle text-[11px] font-bold tabular-nums text-gray-700 ring-1 ring-inset ring-gray-200">{fa(a.orders)}</span>
              </span>
              {dayChange !== null && dayChange !== 0 && (
                <span
                  className="inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[11px] font-bold"
                  style={
                    dayChange > 0
                      ? { background: "color-mix(in srgb, var(--viz-st-delivered) 14%, white)", color: "var(--viz-good-text)" }
                      : { background: "color-mix(in srgb, var(--viz-st-returned) 12%, white)", color: "color-mix(in srgb, var(--viz-bad-text) 82%, black)" }
                  }
                >
                  {dayChange > 0 ? <TrendingUp className="h-3 w-3" aria-hidden="true" /> : <TrendingDown className="h-3 w-3" aria-hidden="true" />}
                  {fa(Math.abs(dayChange))}٪ {dayChange > 0 ? "بیشتر" : "کمتر"}
                </span>
              )}
            </div>
            {dayChange !== null && <p className="mt-1 text-[11px] text-gray-400">نسبت به روز قبل</p>}
          </div>
        )}
      </div>
    </div>
  );
}
