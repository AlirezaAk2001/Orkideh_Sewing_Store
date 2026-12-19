import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { unreadCount, visibleTo } from "@/lib/notifications";

const MAX_IDS = 100;

// خواندن اعلان‌ها: { ids: [..] } همان‌ها را خوانده می‌کند و { all: true } همهٔ اعلان‌های کاربر را. فقط اعلان‌هایی که کاربر واقعاً می‌بیند پذیرفته می‌شوند
// و تکرار بی‌اثر است. پاسخ شمار تازهٔ خوانده‌نشده‌هاست
export async function POST(req: Request) {
  const auth = await requireUser(req);
  if (auth.error) return auth.error;
  const user = auth.user;

  try {
    const body = await req.json().catch(() => ({}));
    const all = body?.all === true;
    const ids = Array.isArray(body?.ids) ? [...new Set<number>(body.ids.filter((id) => Number.isInteger(id) && id > 0))].slice(0, MAX_IDS) : [];
    if (!all && !ids.length) return NextResponse.json({ error: "اعلانی مشخص نشده است." }, { status: 400 });

    const targets = await prisma.notification.findMany({
      where: { AND: [visibleTo(user), all ? {} : { id: { in: ids } }, { Reads: { none: { userId: user.id } } }] },
      select: { id: true },
    });
    if (targets.length) {
      await prisma.notificationRead.createMany({
        data: targets.map((n) => ({ userId: user.id, notificationId: n.id })),
        skipDuplicates: true,
      });
    }
    return NextResponse.json({ unread: await unreadCount(user) }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Notifications read error:", error.message);
    return NextResponse.json({ error: "خطا در ثبت خوانده‌شدن اعلان" }, { status: 500 });
  }
}
