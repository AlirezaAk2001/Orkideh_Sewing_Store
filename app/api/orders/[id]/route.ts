// مسیر: app/api/orders/[id]/route.js

import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireUser } from "@/lib/auth";

export async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireUser(req);
  if (auth.error) return auth.error;
  const userId = auth.user.id;

  try {
    const orderId = parseInt((await params).id);

    // بررسی اینکه سفارش متعلق به این کاربر باشه و pending باشه
    const order = await prisma.order.findFirst({
      where: { id: orderId, userId, status: "pending" },
      include: { OrderItems: true },
    });

    if (!order) {
      return NextResponse.json(
        { error: "سفارش یافت نشد یا قابل حذف نیست" },
        { status: 404 }
      );
    }

    await prisma.$transaction([
      prisma.orderItem.deleteMany({ where: { orderId } }),
      prisma.order.delete({ where: { id: orderId, userId, status: "pending" } }),
      prisma.customerEvent.create({ data: { customerId: userId, action: "cancelled", note: `سفارش شمارهٔ ${orderId}` } }),
    ]);

    // سبد خرید را اینجا پاک نمی‌کنیم: حذف یک محصول از سبد هم این مسیر را صدا می‌زند و بقیهٔ محصولات نباید از بین بروند.
    // هر جا خالی شدن سبد لازم است (مثل صفحهٔ سفارش‌ها)، خودش DELETE /api/cart/clear را صدا می‌زند.
    return NextResponse.json({ success: true, message: "سفارش حذف شد" });
  } catch (error) {
    console.error("DELETE Order Error:", error);
    return NextResponse.json({ error: "خطا در حذف سفارش" }, { status: 500 });
  }
}
