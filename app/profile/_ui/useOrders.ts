"use client";

import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { isActiveOrder } from "@/lib/orderStatus";
import { useCart } from "@/lib/context";

export type ProfileOrder = Omit<import("@prisma/client").Order, "createdAt" | "updatedAt"> & {
  createdAt: string;
  updatedAt: string;
  userOrderNumber: number;
  Address: import("@/lib/context").SavedAddress | null;
  OrderItems: (import("@prisma/client").OrderItem & {
    Product: Pick<import("@prisma/client").Product, "id" | "name" | "slug" | "image" | "price" | "finalPrice">;
  })[];
};

const auth = () => ({ Authorization: `Bearer ${localStorage.getItem("token")}` });

// سفارش‌های کاربر برای نمای کلی، شمارنده‌های دوک و بخش سفارش‌ها (یک منبع برای همه). با هر عوض‌شدن بخش (refreshKey) دوباره گرفته می‌شود،
// مثلاً بعد از حذف سفارش ناتمام یا برگشت از درگاه. null = هنوز نیامده؛ اگر بار اول خطا بخورد لیست خالی است تا صفحه گیر نکند.
// payOrder و deleteOrder همان منطق صفحهٔ سفارش‌های قبلی‌اند: مبلغ و آدرس برگشت از درگاه را سرور تعیین می‌کند و حذف سفارش ناتمام، سبد را هم خالی می‌کند
export function useOrders(userId: number | undefined, refreshKey: string) {
  const { clearCart } = useCart();
  const [orders, setOrders] = useState<ProfileOrder[] | null>(null);
  const [payingId, setPayingId] = useState<number | null>(null);
  const [deletingId, setDeletingId] = useState<number | null>(null);

  useEffect(() => {
    if (!userId) return undefined;
    let alive = true;
    fetch("/api/orders", { headers: auth() })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => alive && setOrders((prev) => (Array.isArray(data?.orders) ? data.orders : prev ?? [])))
      .catch(() => alive && setOrders((prev) => prev ?? []));
    return () => {
      alive = false;
    };
  }, [userId, refreshKey]);

  // فقط تا وقتی سفارش جاری روی صفحه دیده می‌شود، مرحله‌ها را بدون بارگیری دوبارهٔ جزئیات به‌روز کن.
  const watch = (refreshKey === "overview" || refreshKey === "orders") && orders?.some((o) => isActiveOrder(o.status));
  useEffect(() => {
    if (!userId || !watch) return;
    const controller = new AbortController();
    let busy = false;
    const refresh = async () => {
      if (busy || document.visibilityState !== "visible") return;
      busy = true;
      try {
        const res = await fetch("/api/orders?view=status", { headers: auth(), signal: controller.signal });
        if (!res.ok) return;
        const { orders: rows } = await res.json();
        if (controller.signal.aborted || !Array.isArray(rows)) return;
        const updates = new Map<number, Pick<ProfileOrder, "status" | "updatedAt">>(rows.map((row) => [row.id, row]));
        setOrders((prev) => {
          if (!prev) return prev;
          let changed = false;
          const next = prev.map((order) => {
            const update = updates.get(order.id);
            if (!update || !isActiveOrder(order.status) || update.status === order.status || update.updatedAt < order.updatedAt) return order;
            changed = true;
            return { ...order, status: update.status, updatedAt: update.updatedAt };
          });
          return changed ? next : prev;
        });
      } catch {
        // در قطع موقت ارتباط، وضعیت قبلی تا نوبت بعدی باقی می‌ماند.
      } finally {
        busy = false;
      }
    };
    const timer = window.setInterval(refresh, 15000);
    document.addEventListener("visibilitychange", refresh);
    window.addEventListener("focus", refresh);
    return () => {
      controller.abort();
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
      window.removeEventListener("focus", refresh);
    };
  }, [userId, watch]);

  const payOrder = async (order: ProfileOrder) => {
    setPayingId(order.id);
    try {
      const res = await fetch("/api/payment", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...auth() },
        body: JSON.stringify({ orderId: order.id }),
      });
      const data = await res.json();
      if (res.ok && data.result === 100) {
        window.location.href = data.payUrl;
        return;
      }
      toast.error(data.error || `مشکل در اتصال به درگاه پرداخت (کد: ${data.result})`);
    } catch {
      toast.error("مشکلی پیش آمد. دوباره تلاش کنید.");
    }
    setPayingId(null);
  };

  const deleteOrder = async (order: ProfileOrder) => {
    setDeletingId(order.id);
    try {
      const res = await fetch(`/api/orders/${order.id}`, { method: "DELETE", headers: auth() });
      if (res.ok) {
        setOrders((prev) => (prev ? prev.filter((o) => o.id !== order.id) : prev));
        clearCart();
        toast.success("محصول موردنظر از سفارش های شما و سبد خرید شما حذف شد", { icon: "🗑️" });
      } else {
        const data = await res.json().catch(() => ({}));
        toast.error(data.error || "خطا در حذف سفارش");
      }
    } catch {
      toast.error("مشکلی پیش آمد.");
    }
    setDeletingId(null);
  };

  return { orders, payingId, deletingId, payOrder, deleteOrder };
}
