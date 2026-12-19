"use client";

// اعلان مرورگر سمت کاربر: ثبت service worker (public/sw.js)، گرفتن اجازه، ساختن اشتراک Web Push و فرستادنش به سرور (/api/notifications/subscribe).
// اجازهٔ اعلان را مرورگر فقط بعد از کلیک خود کاربر می‌پرسد، پس enablePush همیشه از رویداد کلیک صدا زده می‌شود

const SW_URL = "/sw.js";
// اجازهٔ مرورگر برای کل سایت است نه برای یک حساب؛ این نشان می‌گوید کدام کاربرِ همین مرورگر خودش اعلان را روشن کرده تا بعد از ورود دوباره، فقط برای همان کاربر خودکار وصل شود
const flag = (userId: number) => `push:on:${userId}`;
const remember = (userId: number, on: boolean) => {
  try {
    if (on) localStorage.setItem(flag(userId), "1");
    else localStorage.removeItem(flag(userId));
  } catch {
    // حالت خصوصی
  }
};
const authHeaders = () => ({ "Content-Type": "application/json", Authorization: `Bearer ${localStorage.getItem("token")}` });

const isIos = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
const isStandalone = () => window.matchMedia?.("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;

// وضعیت اعلان مرورگر روی این دستگاه: unsupported | ios-install (آیفون: اول باید سایت به صفحهٔ اصلی اضافه شود) | denied | default (هنوز پرسیده نشده) | granted
export function pushSupport() {
  if (typeof window === "undefined") return "unsupported";
  const capable = "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
  if (!capable) return isIos() && !isStandalone() ? "ios-install" : "unsupported";
  return Notification.permission;
}

function keyBytes(base64: string) {
  const padded = `${base64}${"=".repeat((4 - (base64.length % 4)) % 4)}`.replace(/-/g, "+").replace(/_/g, "/");
  return Uint8Array.from(atob(padded), (c) => c.charCodeAt(0));
}

let keyPromise = null;
function serverKey() {
  keyPromise ??= fetch("/api/notifications/subscribe")
    .then((res) => res.json())
    .then((data) => (data?.enabled && data.key ? data.key : null))
    .catch(() => {
      keyPromise = null;
      return null;
    });
  return keyPromise;
}

async function registration() {
  const reg = await navigator.serviceWorker.register(SW_URL, { scope: "/" });
  await navigator.serviceWorker.ready;
  return reg;
}

async function subscribeDevice(reg, key) {
  return (await reg.pushManager.getSubscription()) || reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(key) });
}

async function saveSubscription(sub) {
  const res = await fetch("/api/notifications/subscribe", { method: "POST", headers: authHeaders(), body: JSON.stringify(sub.toJSON()) });
  if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || "ثبت اعلان مرورگر انجام نشد.");
}

// روشن کردن: اجازه (اگر هنوز داده نشده)، اشتراک و ثبت در سرور. نتیجه: "granted" | "denied" | "default" (کاربر پنجره را بست) | "unavailable" (کلید سرور نیست)
export async function enablePush(userId: number) {
  const permission = Notification.permission === "granted" ? "granted" : await Notification.requestPermission();
  if (permission !== "granted") return permission;
  const key = await serverKey();
  if (!key) return "unavailable";
  const reg = await registration();
  await saveSubscription(await subscribeDevice(reg, key));
  remember(userId, true);
  return "granted";
}

// خاموش کردن روی همین دستگاه (اجازهٔ مرورگر سر جایش می‌ماند و بعداً بدون پرسش دوباره روشن می‌شود)
export async function disablePush(userId: number) {
  remember(userId, false);
  const reg = await navigator.serviceWorker.getRegistration(SW_URL);
  const sub = await reg?.pushManager.getSubscription();
  if (!sub) return;
  await fetch("/api/notifications/subscribe", { method: "DELETE", headers: authHeaders(), body: JSON.stringify({ endpoint: sub.endpoint }) }).catch(() => {});
  await sub.unsubscribe();
}

// آیا همین دستگاه الان اشتراک دارد؟
export async function hasSubscription() {
  if (pushSupport() !== "granted") return false;
  const reg = await navigator.serviceWorker.getRegistration(SW_URL);
  return Boolean(await reg?.pushManager.getSubscription());
}

// بعد از ورود (و هر بار بالا آمدن سایت): اگر همین کاربر قبلاً روی این مرورگر اعلان را روشن کرده، اشتراک ساخته یا تازه و به حسابش وصل می‌شود
// (بعد از خروج باطل شده بود، یا سرور آن را پاک کرده). بی‌پرسش است چون اجازهٔ مرورگر از قبل داده شده
export async function syncPush(userId: number) {
  try {
    if (pushSupport() !== "granted" || localStorage.getItem(flag(userId)) !== "1") return;
    const key = await serverKey();
    if (!key) return;
    await saveSubscription(await subscribeDevice(await registration(), key));
  } catch {
    // دفعهٔ بعد
  }
}

// خروج از حساب: اشتراک همین مرورگر باطل می‌شود تا اعلان‌های حساب قبلی به آن نرسد (سرور ردیفش را در اولین ارسال بعدی پاک می‌کند)
export async function dropPush() {
  try {
    const reg = await navigator.serviceWorker?.getRegistration(SW_URL);
    const sub = await reg?.pushManager.getSubscription();
    await sub?.unsubscribe();
  } catch {
    // مهم نیست
  }
}
