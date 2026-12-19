import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { pushPublicKey, pushReady } from "@/lib/push";
import { limitByIp, tooManyRequests } from "@/lib/rateLimit";

// کلید عمومی VAPID برای ساختن اشتراک در مرورگر (عمومی است، ورود لازم ندارد). enabled=false یعنی کلیدها روی سرور تنظیم نشده‌اند
export async function GET() {
  return NextResponse.json({ key: pushPublicKey(), enabled: pushReady() });
}

// اشتراک مرورگر را به کاربر واردشده وصل می‌کند (همان مرورگر با کاربر دیگری = اشتراک به کاربر تازه منتقل می‌شود)
export async function POST(req: Request) {
  const limited = limitByIp(req, "push-subscribe", 30, 60 * 60);
  if (limited) return tooManyRequests(limited.retryAfter, "تعداد درخواست‌های فعال‌سازی اعلان زیاد است.");
  const auth = await requireUser(req);
  if (auth.error) return auth.error;

  try {
    const body = await req.json().catch(() => ({}));
    const endpoint = typeof body?.endpoint === "string" ? body.endpoint.trim() : "";
    const p256dh = typeof body?.keys?.p256dh === "string" ? body.keys.p256dh : "";
    const key = typeof body?.keys?.auth === "string" ? body.keys.auth : "";
    let url = null;
    try {
      url = new URL(endpoint);
    } catch {
      // نشانی نامعتبر
    }
    if (!url || url.protocol !== "https:" || endpoint.length > 1000 || !p256dh || p256dh.length > 200 || !key || key.length > 100) {
      return NextResponse.json({ error: "اشتراک اعلان معتبر نیست." }, { status: 400 });
    }

    await prisma.pushSubscription.upsert({
      where: { endpoint },
      create: { endpoint, p256dh, auth: key, userId: auth.user.id },
      update: { p256dh, auth: key, userId: auth.user.id },
    });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Push subscribe error:", error.message);
    return NextResponse.json({ error: "ثبت اشتراک اعلان ناموفق بود" }, { status: 500 });
  }
}

// خاموش کردن اعلان مرورگر روی همین دستگاه
export async function DELETE(req: Request) {
  const auth = await requireUser(req);
  if (auth.error) return auth.error;
  try {
    const body = await req.json().catch(() => ({}));
    const endpoint = typeof body?.endpoint === "string" ? body.endpoint.trim() : "";
    if (endpoint) await prisma.pushSubscription.deleteMany({ where: { endpoint, userId: auth.user.id } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Push unsubscribe error:", error.message);
    return NextResponse.json({ error: "حذف اشتراک اعلان ناموفق بود" }, { status: 500 });
  }
}
