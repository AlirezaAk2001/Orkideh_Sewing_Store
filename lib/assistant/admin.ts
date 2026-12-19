import prisma from "@/lib/prisma";
import { avatarOf } from "@/lib/avatar";

// شکل گفتگوها برای صفحهٔ «گفتگوی مشتریان» پنل مدیریت (فقط سرور)

export const customerSelect = { id: true, name: true, email: true, profileImageUrl: true, googleImageUrl: true };

export const shapeCustomer = (user) => (user ? { id: user.id, name: user.name, email: user.email, avatar: avatarOf(user) } : null);

export function shapeAdminChat(chat, { unread = 0 } = {}) {
  const last = chat.Messages?.[0];
  return {
    id: chat.id,
    status: chat.status,
    dislikes: chat.dislikes,
    closed: Boolean(chat.closedAt),
    createdAt: chat.createdAt,
    lastMessageAt: chat.lastMessageAt,
    handoffAt: chat.handoffAt,
    customer: shapeCustomer(chat.User),
    messageCount: chat._count?.Messages ?? null,
    preview: last ? { role: last.role, content: last.content.slice(0, 120) } : null,
    unread,
  };
}

// پیام‌های خوانده‌نشدهٔ مشتری در گفتگوهای دست فروشنده: پیام‌های بعد از درخواست اتصال و بعد از آخرین باری که فروشنده گفتگو را باز کرده
// (پیام‌هایی که پیش از آن برای اُرکی نوشته شده‌اند خوانده‌نشده حساب نمی‌شوند): { [chatId]: n }
export async function unreadCounts(chatIds) {
  if (!chatIds.length) return {};
  const rows = await prisma.$queryRaw<{ chatId: number; n: number }[]>`
    SELECT m."chatId" AS "chatId", COUNT(*)::int AS n
    FROM "public"."SupportMessage" m
    JOIN "public"."SupportChat" c ON c."id" = m."chatId"
    WHERE m."chatId" = ANY(${chatIds}) AND m."role" = 'user' AND c."status" IN ('waiting', 'seller')
      AND m."createdAt" > GREATEST(COALESCE(c."sellerSeenAt", 'epoch'::timestamp), COALESCE(c."handoffAt", 'epoch'::timestamp))
    GROUP BY m."chatId"`;
  return Object.fromEntries(rows.map((r) => [r.chatId, r.n]));
}
