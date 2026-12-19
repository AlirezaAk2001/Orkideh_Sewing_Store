import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
import { customerSelect, shapeAdminChat, unreadCounts } from "@/lib/assistant/admin";
import { engineInfo } from "@/lib/assistant/engine";

const LIMIT = 100;

// فیلترهای فهرست: live = منتظر فروشنده یا در گفتگو با فروشنده (باز)، disliked = گفتگوهایی که پاسخ دیسلایک‌شده دارند (برای بهتر کردن اُرکی)، all = همه
const WHERE = {
  live: { status: { in: ["waiting", "seller"] }, closedAt: null },
  disliked: { Messages: { some: { role: "assistant", feedback: -1 } } },
  all: {},
};

// فهرست گفتگوهای ویجت اُرکی برای پنل (فقط ادمین): جدیدترین پیام اول، با آمار بالای صفحه و شمار هر فیلتر
export async function GET(req: Request) {
  try {
    const auth = await requireAdmin(req);
    if (auth.error) return auth.error;
    const filter = WHERE[new URL(req.url).searchParams.get("filter")] ? new URL(req.url).searchParams.get("filter") : "live";

    const dayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const [chats, live, waiting, disliked, all, today, likes, dislikes] = await Promise.all([
      prisma.supportChat.findMany({
        where: WHERE[filter],
        orderBy: { lastMessageAt: "desc" },
        take: LIMIT,
        include: {
          User: { select: customerSelect },
          Messages: { where: { role: { not: "event" } }, orderBy: { id: "desc" }, take: 1 },
          _count: { select: { Messages: true } },
        },
      }),
      prisma.supportChat.count({ where: WHERE.live }),
      prisma.supportChat.count({ where: { status: "waiting", closedAt: null } }),
      prisma.supportChat.count({ where: WHERE.disliked }),
      prisma.supportChat.count(),
      prisma.supportChat.count({ where: { createdAt: { gte: dayAgo } } }),
      prisma.supportMessage.count({ where: { role: "assistant", feedback: 1 } }),
      prisma.supportMessage.count({ where: { role: "assistant", feedback: -1 } }),
    ]);
    const unread = await unreadCounts(chats.map((c) => c.id));
    // پرسش‌های بی‌جواب اُرکی (برای نشان دکمهٔ «پاسخ‌های آماده»)؛ پیش از اجرای migration ستونش نیست و صفر می‌ماند
    const unanswered = await prisma.supportMessage.count({ where: { role: "user", unanswered: true } }).catch(() => 0);

    return NextResponse.json(
      {
        items: chats.map((c) => shapeAdminChat(c, { unread: unread[c.id] ?? 0 })),
        counts: { live, disliked, all },
        stats: { waiting, live, today, all, likes, dislikes, unanswered },
        assistant: engineInfo(),
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    console.error("Error listing support chats:", error.message);
    return NextResponse.json({ error: "دریافت گفتگوها انجام نشد." }, { status: 500 });
  }
}
