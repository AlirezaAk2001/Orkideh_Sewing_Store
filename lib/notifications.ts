import prisma from "@/lib/prisma";

/**
 * قواعد دیدن اعلان‌ها (فقط سمت سرور). هر کاربر اعلان‌های خودش را می‌بیند و اعلان‌های همگانیِ بعد از عضویتش را (کاربر تازه با انبوه اعلان‌های قدیمی شروع نمی‌کند).
 * خوانده‌شدن هر اعلان برای هر کاربر یک ردیف NotificationRead است.
 */

export const LIST_LIMIT = 60;

type Recipient = Pick<import("@prisma/client").User, "id" | "created_at">;

export const visibleTo = (user: Recipient) => ({
  OR: [{ userId: user.id }, { userId: null, createdAt: { gte: user.created_at } }],
});

export function unreadCount(user: Recipient) {
  return prisma.notification.count({ where: { AND: [visibleTo(user), { Reads: { none: { userId: user.id } } }] } });
}

// اعلان برای مرورگر: فقط آنچه کاربر لازم دارد
export const shapeForUser = (n: Omit<import("@prisma/client").Notification, "userId"> & { Reads: unknown[] }) => ({
  id: n.id,
  title: n.title,
  body: n.body,
  kind: n.kind,
  link: n.link,
  createdAt: n.createdAt,
  read: n.Reads.length > 0,
});
