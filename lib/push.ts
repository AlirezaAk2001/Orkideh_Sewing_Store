import webpush from "web-push";
import prisma from "@/lib/prisma";
import { getSiteUrl } from "@/lib/seo";

/**
 * اعلان مرورگر (Web Push)، فقط سمت سرور.
 *
 * کلیدهای VAPID در .env: VAPID_PUBLIC_KEY و VAPID_PRIVATE_KEY (ساختن: npx web-push generate-vapid-keys) و VAPID_SUBJECT
 * (mailto:ایمیل یا آدرس https سایت؛ سرویس‌های پوش مرورگرها در صورت مشکل با آن تماس می‌گیرند). بدون کلیدها اعلان‌ها فقط داخل سایت
 * دیده می‌شوند و ارسال مرورگری بی‌صدا کنار گذاشته می‌شود (یک هشدار در لاگ سرور).
 */

let ready; // undefined: هنوز بررسی نشده، true/false: نتیجهٔ تنظیم

export const pushPublicKey = () => process.env.VAPID_PUBLIC_KEY || null;

export function pushReady() {
  if (ready !== undefined) return ready;
  const publicKey = pushPublicKey();
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  if (!publicKey || !privateKey) {
    console.warn("اعلان مرورگر خاموش است: VAPID_PUBLIC_KEY و VAPID_PRIVATE_KEY در .env تنظیم نشده‌اند.");
    ready = false;
    return ready;
  }
  try {
    webpush.setVapidDetails(process.env.VAPID_SUBJECT || getSiteUrl(), publicKey, privateKey);
    ready = true;
  } catch (error) {
    console.error("تنظیم کلیدهای VAPID ناموفق بود:", error.message);
    ready = false;
  }
  return ready;
}

const BATCH = 20;
const TTL_SEC = 24 * 60 * 60; // اعلانی که تا یک روز به دستگاه نرسید (خاموش بود) دیگر فرستاده نمی‌شود؛ داخل سایت که همیشه هست

// payload به سرویس پوش مرورگر می‌رود و service worker (public/sw.js) از آن اعلان می‌سازد. userIds: فهرست کاربران، یا null برای همه.
// اشتراک‌هایی که سرویس پوش دیگر نمی‌شناسد (کاربر اجازه را برداشته، مرورگر پاک شده) پاک می‌شوند
export async function sendPush({ userIds, payload }: {
  userIds: number[] | null;
  payload: { title: string; body: string; kind: string; url: string; tag: string };
}) {
  if (!pushReady()) return { sent: 0, failed: 0, removed: 0, disabled: true };
  const subs = await prisma.pushSubscription.findMany({
    where: userIds ? { userId: { in: userIds } } : {},
    select: { id: true, endpoint: true, p256dh: true, auth: true },
  });
  const body = JSON.stringify(payload);
  let sent = 0;
  let failed = 0;
  const dead = [];
  for (let i = 0; i < subs.length; i += BATCH) {
    const batch = subs.slice(i, i + BATCH);
    const results = await Promise.allSettled(
      batch.map((s) => webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, body, { TTL: TTL_SEC }))
    );
    results.forEach((result, j) => {
      if (result.status === "fulfilled") {
        sent += 1;
        return;
      }
      failed += 1;
      const code = result.reason?.statusCode;
      if (code === 404 || code === 410) dead.push(batch[j].id);
      else console.error("ارسال اعلان مرورگر ناموفق بود:", code ?? result.reason?.message);
    });
  }
  if (dead.length) await prisma.pushSubscription.deleteMany({ where: { id: { in: dead } } });
  return { sent, failed: failed - dead.length, removed: dead.length, disabled: false };
}
