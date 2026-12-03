"use client";

import { useEffect } from "react";
import Link from "next/link";
import AttentionBell from "@/app/admin/_dashboard/AttentionBell";
import { useRiseKey } from "@/lib/motion";
import { notificationHref } from "@/lib/notificationKinds";
import { refreshAll, refreshCount, resetNotifications, useNotifications } from "@/lib/notificationsStore";
import { dropPush, syncPush } from "@/lib/pushClient";
import "./notify.css";

const fa = (n) => Number(n).toLocaleString("fa-IR");
const POLL_MS = 60 * 1000;

// همگام‌سازی اعلان‌ها برای کاربر واردشده (غیر مدیر): شمار خوانده‌نشده‌ها هنگام ورود، هر دقیقه (فقط وقتی تب دیده می‌شود)، با برگشتن به تب و همان لحظهٔ رسیدن
// اعلان مرورگر (پیام service worker) تازه می‌شود؛ اشتراک اعلان مرورگرِ همین کاربر هم دوباره وصل می‌شود (lib/pushClient.js). با خروج از حساب همه پاک می‌شود
export function useNotificationsSync(user) {
  const id = user && !user.is_admin ? user.id : null;

  useEffect(() => {
    if (!id) return undefined;
    refreshCount();
    syncPush(id);
    const onVisible = () => {
      if (document.visibilityState === "visible") refreshCount();
    };
    const timer = setInterval(onVisible, POLL_MS);
    const onMessage = (event) => {
      if (event.data?.type === "notifications:new") refreshAll();
    };
    document.addEventListener("visibilitychange", onVisible);
    navigator.serviceWorker?.addEventListener("message", onMessage);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
      navigator.serviceWorker?.removeEventListener("message", onMessage);
    };
  }, [id]);

  useEffect(() => {
    const onLogout = () => {
      resetNotifications();
      dropPush();
    };
    window.addEventListener("auth:logout", onLogout);
    return () => window.removeEventListener("auth:logout", onLogout);
  }, []);
}

// زنگولهٔ اعلان‌های هدر سایت: شمار خوانده‌نشده‌ها گوشهٔ بالای آن (با هر اعلان تازه می‌پرد) و تا وقتی اعلان خوانده‌نشده هست، هر چند ثانیه مثل زنگولهٔ واقعی
// از بالا تاب می‌خورد (همان AttentionBell داشبورد پنل؛ استایل در globals.css). بی‌اعلان آرام است و موج‌های کنارش پنهان. کلیک = بخش اعلان‌های پنل کاربری
export default function NotificationBell() {
  const { unread } = useNotifications();
  const count = unread ?? 0;
  // با رسیدن اعلان تازه زنگوله از نو شروع می‌شود (اولین تاب ۱٫۸ ثانیه بعد)، نه با بارگذاری اولیه
  const rise = useRiseKey(count, unread != null);

  return (
    <Link
      href={notificationHref()}
      className="ntf-bell relative transition-colors hover:text-pink-600"
      data-unread={count ? "" : undefined}
      aria-label={count ? `اعلان‌ها: ${fa(count)} اعلان خوانده‌نشده` : "اعلان‌ها"}
      data-tooltip-id="notif-tooltip"
      data-tooltip-content={count ? `${fa(count)} اعلان تازه` : "اعلان‌ها"}
    >
      <AttentionBell key={`b${rise}`} ringing={count > 0} className="h-7 w-7 sm:h-6 sm:w-6" aria-hidden="true" />
      {count > 0 && (
        <span key={`c${count}`} className="ntf-count badge-pop" aria-hidden="true">
          {count > 99 ? "۹۹+" : fa(count)}
        </span>
      )}
    </Link>
  );
}
