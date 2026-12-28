import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
import { avatarOf } from "@/lib/avatar";

// جست‌وجوی کاربر گیرندهٔ اعلان (فرم ارسال پنل): نام، نام کاربری یا ایمیل، حداکثر ۸ نتیجه؛ با نشان «اعلان مرورگر روشن»
export async function GET(req: Request) {
  const auth = await requireAdmin(req);
  if (auth.error) return auth.error;
  try {
    const q = (new URL(req.url).searchParams.get("q") || "").trim().replace(/^@/, "").slice(0, 60);
    const id = Number(new URL(req.url).searchParams.get("id"));
    if (!q && (!Number.isInteger(id) || id < 1 || id > 2147483647)) return NextResponse.json({ users: [] });
    const rows = await prisma.user.findMany({
      where: !q ? { id, is_admin: false } : {
        OR: [
          { name: { contains: q, mode: "insensitive" } },
          { username: { contains: q, mode: "insensitive" } },
          { email: { contains: q, mode: "insensitive" } },
        ],
      },
      orderBy: { created_at: "desc" },
      take: 8,
      select: {
        id: true,
        name: true,
        username: true,
        email: true,
        is_admin: true,
        profileImageUrl: true,
        googleImageUrl: true,
        _count: { select: { PushSubscription: true } },
      },
    });
    const users = rows.map((u) => ({
      id: u.id,
      name: u.name,
      username: u.username,
      email: u.email,
      admin: u.is_admin,
      avatar: avatarOf(u),
      push: u._count.PushSubscription > 0,
    }));
    return NextResponse.json({ users }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Admin notification users error:", error.message);
    return NextResponse.json({ error: "خطا در جست‌وجوی کاربران" }, { status: 500 });
  }
}
