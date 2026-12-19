"use client";

import { useEffect, useState } from "react";
import { LogIn, LogOut, MonitorSmartphone, RefreshCw, ShieldCheck } from "lucide-react";
import { useShellActions } from "@/app/admin/_shell/ShellActions";
import { AccCard, ago, fa } from "./parts";

const R = 50;
const C = 2 * Math.PI * R;

// ادعاهای توکن ورود (بدون بررسی امضا؛ فقط برای نمایش. اعتبار واقعی را همیشه سرور می‌سنجد). همان خواندنی که تمدید خودکار نشست در lib/context.tsx دارد
function readClaims() {
  try {
    const token = localStorage.getItem("token");
    return token ? JSON.parse(atob(token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/"))) : null;
  } catch {
    return null;
  }
}

// نام مرورگر و سیستم‌عامل همین دستگاه از userAgent
function deviceName(ua) {
  const browser = /Edg\//.test(ua) ? "Edge" : /OPR\//.test(ua) ? "Opera" : /Firefox\//.test(ua) ? "Firefox" : /Chrome\//.test(ua) ? "Chrome" : /Safari\//.test(ua) ? "Safari" : "مرورگر";
  const os = /Windows/.test(ua) ? "Windows" : /Android/.test(ua) ? "Android" : /iPhone|iPad|iPod/.test(ua) ? "iOS" : /Mac OS X/.test(ua) ? "macOS" : /Linux/.test(ua) ? "Linux" : "";
  return os ? `${browser} روی ${os}` : browser;
}

// نشست فعلی مدیر، همه از خود توکن ورود: حلقهٔ اعتبار (چقدر از عمر توکن مانده؛ با هر فعالیت در پنل خودکار تمدید و دوباره پر می‌شود)، زمان ورود، این دستگاه،
// و دکمهٔ خروج (همان پنجرهٔ تأیید سایدبار). هر ۳۰ ثانیه و با برگشتن به تب دوباره خوانده می‌شود تا تمدیدها را نشان دهد
export default function SessionCard({ i }: { i: number }) {
  const { requestLogout } = useShellActions();
  const [claims, setClaims] = useState(null);
  const [now, setNow] = useState(() => Date.now());
  const [device, setDevice] = useState("");

  useEffect(() => {
    const read = () => {
      setClaims(readClaims());
      setNow(Date.now());
    };
    read();
    setDevice(deviceName(navigator.userAgent));
    const timer = setInterval(read, 30 * 1000);
    window.addEventListener("focus", read);
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", read);
    };
  }, []);

  const exp = claims?.exp ? claims.exp * 1000 : null;
  const iat = claims?.iat ? claims.iat * 1000 : null;
  const loginAt = claims?.auth_time ? claims.auth_time * 1000 : iat;
  const left = exp ? Math.max(0, exp - now) : 0;
  const frac = exp && iat && exp > iat ? Math.min(1, left / (exp - iat)) : 0;
  const hours = Math.floor(left / 3600000);
  const minutes = Math.floor((left % 3600000) / 60000);
  const low = exp != null && frac < 0.15;

  const rows = [
    {
      icon: LogIn,
      label: "ورود به حساب",
      value: loginAt ? new Date(loginAt).toLocaleString("fa-IR", { month: "long", day: "numeric", hour: "2-digit", minute: "2-digit" }) : "—",
      chip: loginAt ? ago(now - loginAt) : null,
    },
    { icon: MonitorSmartphone, label: "این دستگاه", value: device ? <bdi>{device}</bdi> : "—" },
    { icon: RefreshCw, label: "تمدید خودکار", value: "فعال؛ با هر کار در پنل", spin: true },
  ];

  return (
    <AccCard i={i} icon={ShieldCheck} title="نشست و امنیت" desc="وضعیت ورود فعلی شما به پنل مدیریت.">
      <div className="mb-5 flex flex-wrap items-center gap-5">
        <div className={`acc-gauge ${low ? "acc-gauge--low" : ""}`} role="img" aria-label={exp ? `اعتبار نشست: ${fa(hours)} ساعت و ${fa(minutes)} دقیقه` : "اعتبار نشست نامشخص"}>
          <svg viewBox="0 0 120 120" aria-hidden="true">
            <defs>
              <linearGradient id="acc-gauge-grad" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0" style={{ stopColor: "var(--color-brand-400)" }} />
                <stop offset="1" style={{ stopColor: "var(--color-brand-700)" }} />
              </linearGradient>
            </defs>
            <circle className="acc-gauge-track" cx="60" cy="60" r={R} />
            {exp && <circle className="acc-gauge-val" cx="60" cy="60" r={R} style={{ "--c": C, strokeDasharray: C, strokeDashoffset: C * (1 - frac) }} />}
          </svg>
          <span className="acc-gauge-text" aria-hidden="true">
            <b>{exp ? fa(hours) : "—"}</b>
            <small>{exp ? `ساعت و ${fa(minutes)} دقیقه` : "نامشخص"}</small>
          </span>
        </div>

        <ul className="min-w-[12rem] flex-1 space-y-2">
          {rows.map(({ icon: RowIcon, label, value, chip, spin }, n) => (
            <li key={label} className="acc-srow" style={{ "--i": n }}>
              <span className="acc-fact-ic" aria-hidden="true">
                <RowIcon className={`h-4 w-4 ${spin ? "acc-spin-slow" : ""}`} />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-[11px] font-medium leading-5 text-gray-500">{label}</p>
                <p className="truncate text-[13px] font-bold leading-6 text-gray-800">{value}</p>
              </div>
              {chip && <span className="acc-days">{chip}</span>}
            </li>
          ))}
        </ul>
      </div>

      <div className="mt-auto flex flex-wrap items-center justify-between gap-3 border-t border-gray-100 pt-4">
        <p className="text-xs leading-5 text-gray-500">{low ? "اعتبار نشست رو به پایان است؛ با هر کار در پنل تمدید می‌شود." : "روی دستگاه مشترک، بعد از کار از حساب خارج شوید."}</p>
        <button
          type="button"
          onClick={requestLogout}
          className="inline-flex h-11 cursor-pointer items-center justify-center gap-2 rounded-xl bg-red-50 px-5 text-sm font-semibold text-red-700 ring-1 ring-inset ring-red-100 transition hover:bg-red-100 hover:ring-red-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-400"
        >
          <LogOut className="h-[18px] w-[18px]" aria-hidden="true" />
          خروج از حساب
        </button>
      </div>
    </AccCard>
  );
}
