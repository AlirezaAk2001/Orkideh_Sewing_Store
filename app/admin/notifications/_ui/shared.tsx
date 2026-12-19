"use client";

import { Info, Package, TicketPercent, TriangleAlert } from "lucide-react";

// تکه‌های مشترک صفحهٔ اعلان‌های پنل (استایل در notifications.css، پیشوند anf-)

export const fa = (n) => Number(n).toLocaleString("fa-IR");

// آیکون هر نوع اعلان (برچسب و رنگ از lib/notificationKinds.ts؛ پنل کاربری همین آیکون‌ها را دارد)
export const KIND_ICONS = { info: Info, offer: TicketPercent, order: Package, alert: TriangleAlert };

// درخواست به API پنل با توکن مدیر؛ پیام خطای سرور را به‌صورت Error برمی‌گرداند
export async function api(path: string, { method = "GET", body }: { method?: string; body?: unknown } = {}) {
  const res = await fetch(path, {
    method,
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${localStorage.getItem("token")}` },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const error: Error & { status?: number } = new Error(data.error || "ارتباط با سرور برقرار نشد.");
    error.status = res.status;
    throw error;
  }
  return data;
}

// زمان نسبی کوتاه
export function ago(time, now) {
  const minutes = Math.floor(Math.max(0, now - new Date(time).getTime()) / 60000);
  if (minutes < 1) return "همین حالا";
  if (minutes < 60) return `${fa(minutes)} دقیقه پیش`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${fa(hours)} ساعت پیش`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${fa(days)} روز پیش`;
  return new Date(time).toLocaleDateString("fa-IR", { day: "numeric", month: "long", year: "numeric" });
}

export const dateTime = (time) => new Date(time).toLocaleString("fa-IR", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" });
