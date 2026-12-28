import prisma from "@/lib/prisma";
import { avatarOf } from "@/lib/avatar";
import { alerts, day, isBlocked, loyalty, type CustomerStatus } from "@/lib/customerStatus";
import { PAID_STATUSES } from "@/lib/orderStatus";

const identity = {
  id: true, username: true, name: true, email: true, created_at: true, is_verified: true,
  profileImageUrl: true, googleImageUrl: true, lastLoginAt: true, blockedAt: true, blockedUntil: true,
  _count: { select: { Order: true } },
} as const;

type Identity = import("@prisma/client").Prisma.UserGetPayload<{ select: typeof identity }>;

type Activity = Pick<import("@prisma/client").CustomerEvent, "action" | "createdAt" | "until" | "note">;
function profile(u: Identity, paid: number, amount: number, events: Activity[], now: Date, unread = 0) {
  const status: CustomerStatus = isBlocked(u, now) ? "blocked" : u.is_verified ? "active" : "pending";
  const flagged = events.some(e => alerts.includes(e.action) && +e.createdAt >= +now - day);
  const reviews = status === "blocked" ? events.filter(e =>
    e.action === "unlockRequest" && e.createdAt >= u.blockedAt && +e.until === +u.blockedUntil
  ).map(e => e.note) : [];
  return {
    reviews, blockedAt: status === "blocked" ? u.blockedAt.toISOString() : null,
    id: u.id, name: u.name, username: u.username, email: u.email, avatar: avatarOf(u),
    joined: u.created_at.toISOString(), lastLogin: u.lastLoginAt?.toISOString() ?? null,
    status, verified: u.is_verified, until: status === "blocked" ? u.blockedUntil?.toISOString() ?? null : null,
    orders: u._count.Order, paid, amount, group: loyalty(paid), flagged, unread,
  };
}

export type Customer = ReturnType<typeof profile>;

export async function customerList(ids?: number[]) {
  const now = new Date();
  const where = { is_admin: false, ...(ids && { id: { in: ids } }) };
  const amounts = prisma.order.groupBy({
    by: ["userId"], where: { ...(ids && { userId: { in: ids } }), status: { in: PAID_STATUSES } },
    _count: { _all: true }, _sum: { totalPrice: true },
  });
  // اعلان‌های خوانده‌نشدهٔ هر مشتری (اختصاصی یا همگانیِ بعد از عضویتش): برای زنگولهٔ جدول
  const unread = prisma.$queryRaw<{ id: number; n: number }[]>`
    SELECT u."id" AS "id", COUNT(n."id")::int AS "n"
    FROM "User" u
    JOIN "Notification" n ON (n."userId" = u."id" OR (n."userId" IS NULL AND n."createdAt" >= u."created_at"))
    LEFT JOIN "NotificationRead" r ON r."userId" = u."id" AND r."notificationId" = n."id"
    WHERE r."userId" IS NULL AND NOT u."is_admin"
    GROUP BY u."id"`;
  const [customers, totals, unreadRows] = await prisma.$transaction([
    prisma.user.findMany({
      where, orderBy: { id: "desc" },
      select: {
        ...identity,
        actionsReceived: {
          where: { OR: [
            { action: { in: alerts }, createdAt: { gte: new Date(+now - day) } },
            { action: "unlockRequest", until: { gt: now } },
          ] },
          select: { action: true, createdAt: true, until: true, note: true }, orderBy: { id: "desc" },
        },
      },
    }),
    amounts,
    unread,
  ]);
  const byId = new Map(totals.map(t => [t.userId, t]));
  const unreadById = new Map(unreadRows.map(r => [r.id, r.n]));
  return customers.map(u => {
    const t = byId.get(u.id);
    return profile(u, t?._count._all ?? 0, t?._sum.totalPrice ?? 0, u.actionsReceived, now, unreadById.get(u.id) ?? 0);
  });
}

export async function customerDetail(id: number) {
  const now = new Date();
  const u = await prisma.user.findFirst({
    where: { id, is_admin: false },
    select: {
      ...identity, signupMethod: true, password_hash: true, blockReason: true,
      _count: { select: { Order: true, Address: { where: { deletedAt: null } } } },
      Order: { orderBy: { createdAt: "desc" }, select: { id: true, createdAt: true, status: true, totalPrice: true } },
      Comment: {
        orderBy: { createdAt: "desc" },
        select: { id: true, createdAt: true, approved: true, rejectedAt: true, rating: true, text: true, Product: { select: { name: true } } },
      },
      sessions: {
        where: { expiresAt: { gt: now } }, orderBy: { createdAt: "desc" },
        select: { id: true, device: true, method: true, createdAt: true, expiresAt: true },
      },
      actionsReceived: {
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        select: { id: true, action: true, createdAt: true, note: true, until: true, operator: { select: { name: true } } },
      },
    },
  });
  if (!u) return null;
  const paid = u.Order.filter(o => PAID_STATUSES.includes(o.status));
  const info = profile(u, paid.length, paid.reduce((sum, o) => sum + o.totalPrice, 0), u.actionsReceived, now);
  // پایان دورهٔ زمان‌دار فقط در صورتی نمایان می‌شود که قبل از موعد رفع مسدودی نشده باشد.
  let unblockedAt = Infinity;
  const history = u.actionsReceived.flatMap(e => {
    if (e.action === "unblock") unblockedAt = +e.createdAt;
    if ((e.action === "block" || e.action === "loginLock") && e.until && e.until <= now && +e.until <= unblockedAt) {
      return [e, { ...e, id: -e.id, action: "expired", createdAt: e.until, operator: null, note: null, until: null }];
    }
    return [e];
  }).sort((a, b) => +b.createdAt - +a.createdAt);
  return {
    ...info,
    // برای حساب‌های قدیمی که روش ثبت‌نام ذخیره نشده از داده‌های موجود حدس زده می‌شود: رمز دارد = ثبت‌نام با رمز، رمز خالی = گوگل
    signupMethod: u.signupMethod ?? (u.password_hash ? "password" : "google"),
    reason: info.status === "blocked" ? u.blockReason : null,
    addresses: u._count.Address, devices: u.sessions,
    purchases: u.Order, comments: u.Comment, history, lastPurchase: paid[0]?.createdAt ?? null,
    cancelled: history.filter(e => e.action === "cancelled").length + u.Order.filter(o => ["cancelled", "canceled"].includes(o.status)).length,
  };
}

type Serialized<T> = T extends Date ? string : T extends object ? { [K in keyof T]: Serialized<T[K]> } : T;
export type CustomerDetail = Serialized<NonNullable<Awaited<ReturnType<typeof customerDetail>>>>;
