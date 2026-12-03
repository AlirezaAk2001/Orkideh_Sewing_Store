/* Service worker فروشگاه ارکیده: فقط اعلان مرورگر (Web Push). صفحه‌ها را کش نمی‌کند و روی بارگذاری سایت اثری ندارد.
   ثبتش در lib/pushClient.js است و ارسال در lib/push.js. payload: { title, body, kind, url, tag } */

const ICON = "/image/apple-touch-icon.png";
const FALLBACK_URL = "/profile?tab=notifications";

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

self.addEventListener("push", (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = { body: event.data ? event.data.text() : "" };
  }
  const title = data.title || "فروشگاه چرخ خیاطی ارکیده";
  event.waitUntil(
    (async () => {
      await self.registration.showNotification(title, {
        body: data.body || "",
        icon: ICON,
        badge: ICON,
        dir: "rtl",
        lang: "fa",
        tag: data.tag || undefined,
        renotify: Boolean(data.tag),
        data: { url: data.url || FALLBACK_URL },
      });
      // تب‌های باز سایت شمار زنگوله را همان لحظه تازه کنند
      const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      windows.forEach((client) => client.postMessage({ type: "notifications:new" }));
    })()
  );
});

// کلیک روی اعلان: اگر تبی از سایت باز است همان را می‌آورد و به صفحهٔ اعلان می‌برد، وگرنه تب تازه باز می‌کند
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const target = new URL(event.notification.data?.url || FALLBACK_URL, self.location.origin).href;
  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      const same = windows.find((client) => client.url === target);
      if (same) return same.focus();
      const ours = windows.find((client) => new URL(client.url).origin === self.location.origin);
      if (ours && "navigate" in ours) {
        try {
          const moved = await ours.navigate(target); // فقط تبی که زیر همین service worker است جابه‌جا می‌شود
          if (moved) return moved.focus();
        } catch {
          // تب زیر کنترل نیست: تب تازه
        }
      }
      return self.clients.openWindow(target);
    })()
  );
});
