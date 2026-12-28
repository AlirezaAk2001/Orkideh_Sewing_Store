export const reasons = [
  "فعالیت مشکوک", "ثبت سفارش‌های غیرواقعی", "ارسال نظرات نامناسب",
  "ایجاد مزاحمت در پشتیبانی", "سوءاستفاده از امکانات فروشگاه", "سایر موارد",
];
export const periods = [
  { days: 1, label: "۲۴ ساعت" }, { days: 7, label: "۷ روز" },
  { days: 30, label: "۳۰ روز" }, { days: 0, label: "نامحدود" },
];
export const blockedMessage = "حساب کاربری شما غیرفعال شده است. لطفاً برای بررسی موضوع با پشتیبانی فروشگاه ارکیده تماس بگیرید.";

// پایان مسدودی بدون وابستگی به زمان‌بند سرور و بدون احیای نشست‌های قبلی
export function isBlocked(user: { blockedAt: Date | null; blockedUntil: Date | null }, now = new Date()) {
  return !!user.blockedAt && (!user.blockedUntil || user.blockedUntil > now);
}

export const statuses = { active: "فعال", pending: "در انتظار تأیید", blocked: "مسدود" };
export type CustomerStatus = keyof typeof statuses;
export const groups = { all: "همهٔ مشتریان", new: "بدون خرید", once: "اولین خرید", repeat: "خرید مجدد", loyal: "وفادار", flagged: "نیازمند بررسی" };
export const loyalty = (paid: number) => paid >= 3 ? "loyal" : paid === 2 ? "repeat" : paid === 1 ? "once" : "new";
export const actions = {
  cancelled: "لغو سفارش پرداخت‌نشده",
  block: "مسدودسازی حساب", unblock: "رفع مسدودی", revoke: "خروج از دستگاه", revokeAll: "خروج از همهٔ دستگاه‌ها",
  failedLogins: "تلاش‌های ناموفق برای ورود", manySessions: "نشست‌های هم‌زمان متعدد", expired: "پایان خودکار مسدودی",
  passwordMiss: "رمز عبور اشتباه", loginLock: "مسدودی خودکار ورود", unlockRequest: "درخواست رفع مسدودی با اُرکی",
};
export const alerts = ["failedLogins", "manySessions", "loginLock", "unlockRequest"];
export const day = 86_400_000;
