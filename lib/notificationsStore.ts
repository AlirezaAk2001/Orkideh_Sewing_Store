"use client";

import { useSyncExternalStore } from "react";

// وضعیت مشترک اعلان‌های کاربر در مرورگر: زنگولهٔ هدر (شمار خوانده‌نشده‌ها) و بخش «اعلان‌ها»ی پنل کاربری (فهرست) از یک جا می‌خوانند،
// پس خواندن یک اعلان در پنل همان لحظه عدد زنگوله را هم کم می‌کند. unread و items تا پاسخ اول null هستند.

type NotificationItem = Pick<import("@prisma/client").Notification, "id" | "title" | "body" | "kind" | "link"> & {
  createdAt: string;
  read: boolean;
};
type NotificationsState = { unread: number | null; items: NotificationItem[] | null; loading: boolean; error: boolean };

const EMPTY: NotificationsState = { unread: null, items: null, loading: false, error: false };
let snapshot = EMPTY;
const listeners = new Set<() => void>();

function set(patch: Partial<NotificationsState>) {
  snapshot = { ...snapshot, ...patch };
  listeners.forEach((listener) => listener());
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

const token = () => (typeof window === "undefined" ? null : localStorage.getItem("token"));
const headers = () => ({ "Content-Type": "application/json", Authorization: `Bearer ${token()}` });

export function useNotifications() {
  return useSyncExternalStore(subscribe, () => snapshot, () => EMPTY);
}

// فقط شمار خوانده‌نشده‌ها (سبک؛ زنگوله هر دقیقه و با برگشتن به تب می‌پرسد)
export async function refreshCount() {
  if (!token()) return;
  try {
    const res = await fetch("/api/notifications?count=1", { headers: headers() });
    if (!res.ok) return;
    const data = await res.json();
    if (typeof data.unread === "number" && data.unread !== snapshot.unread) set({ unread: data.unread });
  } catch {
    // دفعهٔ بعد
  }
}

export async function loadNotifications() {
  if (!token()) return;
  set({ loading: true, error: false });
  try {
    const res = await fetch("/api/notifications", { headers: headers() });
    if (!res.ok) throw new Error(String(res.status));
    const data = await res.json();
    set({ items: data.items ?? [], unread: data.unread ?? 0, loading: false });
  } catch {
    set({ loading: false, error: true });
  }
}

async function postRead(body: { ids: number[] } | { all: true }) {
  try {
    const res = await fetch("/api/notifications/read", { method: "POST", headers: headers(), body: JSON.stringify(body) });
    if (!res.ok) return;
    const data = await res.json();
    if (typeof data.unread === "number") set({ unread: data.unread });
  } catch {
    // حالت خوانده‌شده در همین صفحه می‌ماند؛ بار بعد سرور دوباره می‌گوید
  }
}

// خواندن یک یا چند اعلان: فوراً در صفحه خوانده دیده می‌شود (پیش از پاسخ سرور)
export function markRead(ids: number[]) {
  const fresh = (snapshot.items ?? []).filter((n) => ids.includes(n.id) && !n.read).map((n) => n.id);
  if (!fresh.length) return;
  set({
    items: snapshot.items.map((n) => (fresh.includes(n.id) ? { ...n, read: true } : n)),
    unread: Math.max(0, (snapshot.unread ?? fresh.length) - fresh.length),
  });
  postRead({ ids: fresh });
}

export function markAllRead() {
  set({ items: (snapshot.items ?? []).map((n) => (n.read ? n : { ...n, read: true })), unread: 0 });
  postRead({ all: true });
}

// اعلان تازه رسید (پیام service worker): اگر فهرست باز شده همان تازه می‌شود، وگرنه فقط شمار زنگوله
export function refreshAll() {
  if (snapshot.items) loadNotifications();
  else refreshCount();
}

// خروج از حساب: چیزی از حساب قبلی نمی‌ماند
export function resetNotifications() {
  snapshot = EMPTY;
  listeners.forEach((listener) => listener());
}
