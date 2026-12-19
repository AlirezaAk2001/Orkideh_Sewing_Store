import { Archive, Bot, Headset, Store } from "lucide-react";

// تکه‌های مشترک صفحهٔ «گفتگوی مشتریان» پنل (استایل در support.css، پیشوند asp-). درخواست، عدد و زمان همان کمک‌های صفحهٔ اعلان‌هاست
export { api, fa, ago, dateTime } from "@/app/admin/notifications/_ui/shared";

// وضعیت گفتگو از دید فروشنده (گفتگویی که مشتری بسته، هر وضعیتی داشته باشد «بسته‌شده» است)
export const STATUS_META = {
  ai: { label: "اُرکی پاسخ می‌دهد", icon: Bot },
  waiting: { label: "منتظر پاسخ شما", icon: Headset },
  seller: { label: "در گفتگو با شما", icon: Store },
  closed: { label: "بسته‌شده", icon: Archive },
};
export const statusOf = (chat: { closed: boolean; status: string }) => (chat.closed ? "closed" : chat.status);

export const customerName = (chat: { customer?: { name?: string; email?: string } }) => chat.customer?.name || chat.customer?.email || "مهمان";

// یک خط پیش‌نمایش آخرین پیام در فهرست
export function previewOf(preview: { role: string; content: string } | null) {
  if (!preview) return "هنوز پیامی نیست";
  if (preview.role === "assistant") return `اُرکی: ${preview.content}`;
  if (preview.role === "seller") return `شما: ${preview.content}`;
  return preview.content;
}

export const timeOf = (time: string) => new Date(time).toLocaleTimeString("fa-IR", { hour: "2-digit", minute: "2-digit" });

// پیام‌های تازه بدون تکرار (با شناسه، به ترتیب)
export function mergeMessages<T extends { id: number }>(list: T[], incoming: T[]) {
  if (!incoming?.length) return list;
  const ids = new Set(list.map((m) => m.id));
  const fresh = incoming.filter((m) => !ids.has(m.id));
  return fresh.length ? [...list, ...fresh].sort((a, b) => a.id - b.id) : list;
}
