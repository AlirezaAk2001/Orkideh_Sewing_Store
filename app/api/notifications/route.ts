import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { LIST_LIMIT, shapeForUser, unreadCount, visibleTo } from "@/lib/notifications";

const NO_STORE = { headers: { "Cache-Control": "no-store" } };

// اعلان‌های کاربر واردشده (بخش «اعلان‌ها»ی پنل کاربری)، جدیدترین اول، با شمار خوانده‌نشده‌ها.
// ?count=1 فقط شمار خوانده‌نشده‌ها را می‌دهد (زنگولهٔ هدر هر دقیقه همین را می‌پرسد، پس سبک است)
export async function GET(req: Request) {
  const auth = await requireUser(req);
  if (auth.error) return auth.error;
  const user = auth.user;

  try {
    if (new URL(req.url).searchParams.get("count") === "1") {
      return NextResponse.json({ unread: await unreadCount(user) }, NO_STORE);
    }
    const [rows, unread] = await Promise.all([
      prisma.notification.findMany({
        where: visibleTo(user),
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        take: LIST_LIMIT,
        select: {
          id: true,
          title: true,
          body: true,
          kind: true,
          link: true,
          createdAt: true,
          Reads: { where: { userId: user.id }, select: { readAt: true } },
        },
      }),
      unreadCount(user),
    ]);
    return NextResponse.json({ items: rows.map(shapeForUser), unread }, NO_STORE);
  } catch (error) {
    console.error("Notifications GET error:", error.message);
    return NextResponse.json({ error: "خطا در دریافت اعلان‌ها" }, { status: 500 });
  }
}
