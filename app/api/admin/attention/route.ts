import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { ACTIVE_ORDER_STATUSES } from "@/lib/orderStatus";
import { requireAdmin } from "@/lib/auth";
import { getTotals } from "@/lib/adminStats";
import { getShippingMethods } from "@/lib/shippingConfig";

// شمارنده‌های سبک سایدبار پنل (فقط ادمین): «منتظر شما» (سفارش‌های جاری و نظرهای تأییدنشده؛ همان شمارش‌های کارت «نیازمند توجه» داشبورد) و تعداد کل هر بخش
// (بنر، دسته‌بندی، محصول، روش ارسال، نظر، سفارش، اعلان؛ همان عددهای کارت‌های میان‌بر داشبورد). همه count ساده‌اند؛ سایدبار هر دقیقه و با رفتن به صفحهٔ دیگر آن را
// می‌پرسد، پس نباید آمار کامل بسازد.
export async function GET(req: Request) {
  try {
    const auth = await requireAdmin(req);
    if (auth.error) return auth.error;

    const [processingOrders, pendingComments, totals, shippingMethods, notifications, waitingChats, chats] = await Promise.all([
      prisma.order.count({ where: { status: { in: ACTIVE_ORDER_STATUSES } } }),
      prisma.comment.count({ where: { approved: false, rejectedAt: null } }),
      getTotals(),
      getShippingMethods(),
      // تا migration جدول اعلان‌ها اجرا نشده، نبودِ جدول بقیهٔ شمارنده‌ها را از کار نیندازد
      prisma.notification.count().catch(() => undefined),
      // گفتگوهای ویجت اُرکی: منتظر فروشنده (نشان رنگی «گفتگوی مشتریان») و تعداد کل؛ تا migration گفتگوها اجرا نشده بی‌اثر
      prisma.supportChat.count({ where: { status: "waiting", closedAt: null } }).catch(() => undefined),
      prisma.supportChat.count().catch(() => undefined),
    ]);
    return NextResponse.json(
      { processingOrders, pendingComments, ...totals, shipping: shippingMethods.length, notifications, waitingChats, chats },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    console.error("Error counting admin attention:", { message: error.message });
    return NextResponse.json({ error: "خطا در دریافت شمارنده‌ها" }, { status: 500 });
  }
}
