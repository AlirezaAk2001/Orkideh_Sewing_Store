import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
import { cleanLink, DEFAULT_KIND, KIND_KEYS, LIMITS, notificationHref } from "@/lib/notificationKinds";
import { pushReady, sendPush } from "@/lib/push";

const HISTORY_LIMIT = 100;
const SELECT = {
  id: true,
  title: true,
  body: true,
  kind: true,
  link: true,
  userId: true,
  createdAt: true,
  User: { select: { id: true, name: true, username: true } },
  _count: { select: { Reads: true } },
};

// شمار گیرندگان اعلان همگانی = کاربرانی که تا لحظهٔ ارسال عضو بوده‌اند (همان قاعدهٔ visibleTo در lib/notifications.ts). joined تاریخ عضویت‌ها به‌ترتیب است
function audienceOf(n, joined) {
  if (n.userId) return 1;
  const t = new Date(n.createdAt).getTime();
  let lo = 0;
  let hi = joined.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (joined[mid] <= t) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

const shape = (n, joined) => ({
  id: n.id,
  title: n.title,
  body: n.body,
  kind: n.kind,
  link: n.link,
  createdAt: n.createdAt,
  target: n.User ? { id: n.User.id, name: n.User.name, username: n.User.username } : null,
  reads: n._count.Reads,
  audience: audienceOf(n, joined),
});

const joinedTimes = async () =>
  (await prisma.user.findMany({ select: { created_at: true }, orderBy: { created_at: "asc" } })).map((u) => new Date(u.created_at).getTime());

// تاریخچهٔ اعلان‌ها با آمار خواندن هر کدام، و آمار کلی (کاربران، دستگاه‌های دارای اعلان مرورگر)
export async function GET(req: Request) {
  const auth = await requireAdmin(req);
  if (auth.error) return auth.error;
  try {
    const [rows, joined, pushDevices, pushUsers] = await Promise.all([
      prisma.notification.findMany({ orderBy: { createdAt: "desc" }, take: HISTORY_LIMIT, select: SELECT }),
      joinedTimes(),
      prisma.pushSubscription.count(),
      prisma.pushSubscription.findMany({ distinct: ["userId"], select: { userId: true } }),
    ]);
    return NextResponse.json(
      {
        items: rows.map((n) => shape(n, joined)),
        stats: { users: joined.length, pushDevices, pushUsers: pushUsers.length, pushReady: pushReady() },
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    console.error("Admin notifications GET error:", error.message);
    return NextResponse.json({ error: "خطا در دریافت اعلان‌ها" }, { status: 500 });
  }
}

// ارسال اعلان: { title, body, kind, link?, userId? } (بدون userId = همهٔ کاربران). بعد از ذخیره، اعلان مرورگر به دستگاه‌های گیرندگان فرستاده می‌شود
// و نتیجه‌اش (چند دستگاه) همراه پاسخ برمی‌گردد
export async function POST(req: Request) {
  const auth = await requireAdmin(req);
  if (auth.error) return auth.error;
  try {
    const body = await req.json().catch(() => ({}));
    const title = String(body?.title ?? "").trim();
    const text = String(body?.body ?? "").trim();
    const kind = KIND_KEYS.includes(body?.kind) ? body.kind : DEFAULT_KIND;
    const link = cleanLink(body?.link);
    const userId = body?.userId == null || body.userId === "" ? null : Number(body.userId);

    if (title.length < 2 || title.length > LIMITS.title) return NextResponse.json({ error: `عنوان باید بین ۲ تا ${LIMITS.title.toLocaleString("fa-IR")} نویسه باشد.` }, { status: 400 });
    if (!text || text.length > LIMITS.body) return NextResponse.json({ error: `متن اعلان باید حداکثر ${LIMITS.body.toLocaleString("fa-IR")} نویسه باشد.` }, { status: 400 });
    if (link === undefined) return NextResponse.json({ error: "پیوند باید نشانی صفحه‌ای از خود سایت باشد و با / شروع شود." }, { status: 400 });
    if (userId !== null) {
      if (!Number.isInteger(userId) || userId <= 0) return NextResponse.json({ error: "کاربر گیرنده معتبر نیست." }, { status: 400 });
      const exists = await prisma.user.findUnique({ where: { id: userId }, select: { id: true } });
      if (!exists) return NextResponse.json({ error: "کاربر گیرنده پیدا نشد." }, { status: 404 });
    }

    const created = await prisma.notification.create({ data: { title, body: text, kind, link, userId }, select: SELECT });
    const push = await sendPush({
      userIds: userId ? [userId] : null,
      payload: { title, body: text, kind, url: notificationHref(created.id), tag: `n-${created.id}` },
    }).catch((error) => {
      console.error("Push send error:", error.message);
      return { sent: 0, failed: 0, removed: 0, disabled: false, error: true };
    });
    const joined = userId ? [] : await joinedTimes();
    return NextResponse.json({ item: shape(created, joined), push }, { status: 201 });
  } catch (error) {
    console.error("Admin notifications POST error:", error.message);
    return NextResponse.json({ error: "خطا در ارسال اعلان" }, { status: 500 });
  }
}

// حذف اعلان (?id=): از فهرست همهٔ گیرندگان هم برداشته می‌شود
export async function DELETE(req: Request) {
  const auth = await requireAdmin(req);
  if (auth.error) return auth.error;
  try {
    const id = Number(new URL(req.url).searchParams.get("id"));
    if (!Number.isInteger(id) || id <= 0) return NextResponse.json({ error: "شناسهٔ اعلان معتبر نیست." }, { status: 400 });
    const { count } = await prisma.notification.deleteMany({ where: { id } });
    if (!count) return NextResponse.json({ error: "اعلان پیدا نشد." }, { status: 404 });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Admin notifications DELETE error:", error.message);
    return NextResponse.json({ error: "خطا در حذف اعلان" }, { status: 500 });
  }
}
