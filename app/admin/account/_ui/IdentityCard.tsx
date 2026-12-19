"use client";

import { useState } from "react";
import Icon from "@mdi/react";
import { mdiAccountTie } from "@mdi/js";
import { BadgeCheck, CalendarDays, Fingerprint, Mail, MailWarning, Ruler, Scissors, ShieldCheck, Spool } from "lucide-react";
import { useCountUp } from "@/app/admin/_ui/useCountUp";
import { fa } from "./parts";

const DAY = 24 * 60 * 60 * 1000;

// ابزارهای خیاطی شناور روی نوار صورتی بالای کارت (همان auth-float صفحه‌های ورود و سربرگ‌های پنل؛ --r زاویه، --dur مدت، --delay تأخیر)
const TOOLS = [
  { icon: Spool, className: "right-[9%] top-4 h-9 w-9", style: { "--r": "-10deg", "--dur": "9s" } },
  { icon: Scissors, className: "left-[10%] top-6 h-8 w-8", style: { "--r": "14deg", "--dur": "11s", "--delay": "-3s" } },
  { icon: Ruler, className: "left-[38%] top-2 h-7 w-7", style: { "--r": "-20deg", "--dur": "10s", "--delay": "-6s" } },
];

// کارت هویت مدیر: نوار صورتی با بافت پارچه و بخیهٔ روان، نشان مدیر (همان آدمک کراوات‌دار هدر سایت) با حلقهٔ رنگی چرخان و موج تپنده، نام، نام کاربری و نقش،
// و فهرست ایمیل، وضعیت تأیید، تاریخ عضویت (با شمار روزها) و شناسهٔ حساب. همه از دادهٔ واقعی حساب (currentUser)
export default function IdentityCard({ user }: { user: ReturnType<typeof import("@/lib/context").useAuth>["currentUser"] }) {
  const [now] = useState(() => Date.now());
  const joined = user?.created_at ? new Date(user.created_at) : null;
  const days = joined ? Math.max(0, Math.floor((now - joined.getTime()) / DAY)) : null;
  const shownDays = useCountUp(days ?? 0, { run: days != null, duration: 1300, delay: 650 });

  const facts = [
    {
      icon: Mail,
      label: "ایمیل",
      value: (
        <bdi dir="ltr" className="block truncate">
          {user?.email}
        </bdi>
      ),
    },
    {
      icon: user?.is_verified ? BadgeCheck : MailWarning,
      label: "وضعیت ایمیل",
      value: user?.is_verified ? (
        <span className="text-emerald-700">تأییدشده</span>
      ) : (
        <span className="text-amber-700">تأییدنشده</span>
      ),
    },
    joined && {
      icon: CalendarDays,
      label: "عضویت از",
      value: joined.toLocaleDateString("fa-IR", { year: "numeric", month: "long", day: "numeric" }),
      action: (
        <span className="acc-days" aria-label={`${fa(days)} روز`}>
          {fa(Math.round(shownDays))} روز
        </span>
      ),
    },
    user?.id != null && { icon: Fingerprint, label: "شناسهٔ حساب", value: `#${fa(user.id)}` },
  ].filter(Boolean);

  return (
    <section className="acc-id acc-rise" style={{ "--i": 0 }} aria-labelledby="acc-name">
      <div className="acc-band auth-panel" aria-hidden="true">
        {TOOLS.map(({ icon: Tool, className, style }) => (
          <Tool key={className} className={`auth-float absolute text-white/25 ${className}`} style={style} strokeWidth={1.25} />
        ))}
        <svg className="absolute inset-x-0 bottom-0 h-8 w-full" viewBox="0 0 400 32" preserveAspectRatio="none" fill="none">
          <path className="auth-stitch" d="M-10 22 C 70 8, 150 30, 230 18 S 350 8, 410 20" stroke="#fff" strokeOpacity="0.45" strokeWidth="2" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
        </svg>
      </div>

      <div className="acc-emblem" aria-hidden="true">
        <span className="acc-halo" />
        <span className="acc-halo acc-halo--late" />
        <span className="acc-ring" />
        <span className="acc-core">
          <Icon path={mdiAccountTie} />
        </span>
        <span className="acc-badge">
          <ShieldCheck className="h-3.5 w-3.5" strokeWidth={2.6} />
        </span>
      </div>

      <div className="px-5 pb-5 text-center">
        <h2 id="acc-name" className="acc-name mt-3 text-xl font-extrabold leading-8 text-gray-900">
          {user?.name}
        </h2>
        <div className="mt-2 flex flex-wrap items-center justify-center gap-1.5">
          {/* key: با عوض شدن نام کاربری (کارت نام کاربری) چیپ دوباره با حرکت کوچک وارد می‌شود */}
          <span key={user?.username} className="admin-swap inline-flex items-center rounded-full bg-brand-50 px-3 py-0.5 text-sm font-bold text-brand-700 ring-1 ring-brand-100">
            <bdi dir="ltr">@{user?.username}</bdi>
          </span>
          <span className="acc-role">
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
            مدیر فروشگاه
          </span>
        </div>

        <dl className="acc-facts">
          {facts.map(({ icon: FactIcon, label, value, action }, i) => (
            <div key={label} className="acc-fact" style={{ "--i": i }}>
              <span className="acc-fact-ic" aria-hidden="true">
                <FactIcon className="h-4 w-4" />
              </span>
              <div className="min-w-0 flex-1">
                <dt className="text-[11px] font-medium leading-5 text-gray-500">{label}</dt>
                <dd className="truncate text-[13px] font-bold leading-6 text-gray-800">{value}</dd>
              </div>
              {action}
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}
