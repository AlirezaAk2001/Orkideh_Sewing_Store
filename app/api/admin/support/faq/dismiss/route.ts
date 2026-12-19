import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";

// «نادیده گرفتن» پرسش‌های بی‌جواب (ids: پیام‌های مشتری)؛ از فهرست صفحهٔ پاسخ‌های آماده برداشته می‌شوند ولی در گفتگو می‌مانند
export async function POST(req: Request) {
  try {
    const auth = await requireAdmin(req);
    if (auth.error) return auth.error;
    const body = await req.json().catch(() => ({}));
    const ids = Array.isArray(body?.ids) ? body.ids.filter((n) => Number.isInteger(n)).slice(0, 300) : [];
    if (!ids.length) return NextResponse.json({ error: "پرسشی انتخاب نشده است." }, { status: 400 });
    const { count } = await prisma.supportMessage.updateMany({ where: { id: { in: ids }, role: "user" }, data: { unanswered: false } });
    return NextResponse.json({ ok: true, count });
  } catch (error) {
    console.error("Error dismissing unanswered questions:", error.message);
    return NextResponse.json({ error: "انجام نشد." }, { status: 500 });
  }
}
