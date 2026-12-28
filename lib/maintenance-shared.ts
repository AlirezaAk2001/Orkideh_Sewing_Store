// مقدارها و نوع‌های مشترک حالت به‌روزرسانی؛ این فایل به دیتابیس وابسته نیست تا در کامپوننت‌های کلاینت هم قابل استفاده باشد

// کلید ردیف در جدول Setting؛ مقدار "true" یعنی سایت در حالت به‌روزرسانی است
export const MAINTENANCE_SETTING_KEY = "maintenance_mode";

// مقدارهای نمایش‌داده‌شده در صفحهٔ به‌روزرسانی (زمان تخمینی، وضعیت، درصد) به شکل JSON در Setting.value
export const MAINTENANCE_INFO_KEY = "maintenance_info";

export type MaintenanceInfo = {
  estimate: string;
  status: string;
  percent: number;
};

export const DEFAULT_MAINTENANCE_INFO: MaintenanceInfo = {
  estimate: "۲-۴ ساعت",
  status: "در حال پیشرفت",
  percent: 65,
};

// ورودی نامعتبر را رد می‌کند؛ خروجی null یعنی مقدار مجاز نیست
export function parseMaintenanceInfo(input: unknown): MaintenanceInfo | null {
  if (!input || typeof input !== "object") return null;
  const { estimate, status, percent } = input as Record<string, unknown>;
  if (typeof estimate !== "string" || typeof status !== "string") return null;
  const est = estimate.trim();
  const st = status.trim();
  if (!est || est.length > 40 || !st || st.length > 40) return null;
  if (typeof percent !== "number" || !Number.isFinite(percent)) return null;
  const p = Math.round(percent);
  if (p < 0 || p > 100) return null;
  return { estimate: est, status: st, percent: p };
}
