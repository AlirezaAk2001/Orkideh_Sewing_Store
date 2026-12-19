"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import toast from "react-hot-toast";
import { BellRing, X } from "lucide-react";
import AttentionBell from "@/app/admin/_dashboard/AttentionBell";
import { enablePush, pushSupport } from "@/lib/pushClient";
import "./notify.css";

const SNOOZE_KEY = "push:prompt:snooze";
const SHOW_AFTER_MS = 6000;
const DAY = 24 * 60 * 60 * 1000;

const snoozed = () => {
  try {
    return Number(localStorage.getItem(SNOOZE_KEY) || 0) > Date.now();
  } catch {
    return true;
  }
};
const snooze = (days) => {
  try {
    localStorage.setItem(SNOOZE_KEY, String(Date.now() + days * DAY));
  } catch {
    // حالت خصوصی
  }
};

// پیشنهاد روشن کردن اعلان مرورگر: کارت کوچکی که چند ثانیه بعد از بالا آمدن صفحه از پایین می‌آید، فقط برای کاربر واردشده‌ای که مرورگرش اعلان دارد و هنوز
// پرسیده نشده (و سرور کلید دارد). پنجرهٔ اجازهٔ خود مرورگر فقط با کلیک «فعال‌سازی» باز می‌شود (مرورگرها بی‌کلیک اجازه نمی‌پرسند). «بعداً» یک هفته ساکتش می‌کند؛
// در پنل کاربری نمی‌آید چون بخش اعلان‌ها کارت روشن/خاموش خودش را دارد
export default function PushPrompt({ userId }: { userId: number }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const hidden = !userId || pathname?.startsWith("/profile");

  useEffect(() => {
    if (hidden || pushSupport() !== "default" || snoozed()) return undefined;
    let alive = true;
    const timer = setTimeout(async () => {
      const res = await fetch("/api/notifications/subscribe").catch(() => null);
      const data = await res?.json().catch(() => null);
      if (alive && data?.enabled && pushSupport() === "default" && !snoozed()) setOpen(true);
    }, SHOW_AFTER_MS);
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [hidden]);

  if (!open || hidden) return null;

  const later = () => {
    snooze(7);
    setOpen(false);
  };

  const accept = async () => {
    setBusy(true);
    try {
      const result = await enablePush(userId);
      if (result === "granted") toast.success("اعلان مرورگر روشن شد؛ اعلان‌های تازه را همین‌جا می‌بینید.");
      else if (result === "denied") toast.error("اجازهٔ اعلان داده نشد؛ هر وقت خواستید از تنظیمات مرورگر روشنش کنید.");
      else if (result === "unavailable") toast.error("اعلان مرورگر فعلاً روی سرور فعال نیست.");
      if (result === "default") snooze(3);
      setOpen(false);
    } catch (error) {
      toast.error(error.message || "روشن کردن اعلان مرورگر انجام نشد.");
    }
    setBusy(false);
  };

  return (
    <div className="ntf-prompt" role="dialog" aria-labelledby="ntf-prompt-title" aria-describedby="ntf-prompt-text" dir="rtl">
      <span className="ntf-prompt-ic" aria-hidden="true">
        <AttentionBell className="h-6 w-6" />
      </span>
      <div className="min-w-0 flex-1">
        <p id="ntf-prompt-title" className="text-sm font-extrabold text-gray-900">
          از اعلان‌های تازه باخبر شوید
        </p>
        <p id="ntf-prompt-text" className="mt-0.5 text-xs leading-5 text-gray-500">
          تخفیف‌ها و خبر سفارش‌هایتان را حتی وقتی سایت بسته است در مرورگر ببینید.
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          <button type="button" onClick={accept} disabled={busy} className="ntf-prompt-yes bar-sheen">
            <BellRing className="h-4 w-4" aria-hidden="true" />
            {busy ? "در حال فعال‌سازی…" : "فعال‌سازی"}
          </button>
          <button type="button" onClick={later} disabled={busy} className="ntf-prompt-no">
            <X className="h-4 w-4" aria-hidden="true" />
            بعداً
          </button>
        </div>
      </div>
    </div>
  );
}
