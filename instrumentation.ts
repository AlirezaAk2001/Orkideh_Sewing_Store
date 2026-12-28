// روی سرور Node اعلان پایان محدودیت حتی در نبود مرورگر باز ثبت می‌شود.
// بررسی وضعیت و ورود نیز همین کار را در صورت خاموش بودن سرور یا توقف زمان‌سنج انجام می‌دهند.
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs" || process.env.NEXT_PHASE === "phase-production-build") return;
  const { deliverExpiredBlocks } = await import("./lib/customers/accessNotices");
  // در توسعه هنگام راه‌اندازی برای مسدودی‌های آزمایشی قدیمی پیام نساز.
  const since = process.env.NODE_ENV === "development" ? new Date() : undefined;
  const check = async () => {
    try { await deliverExpiredBlocks(since); }
    catch (error) { console.error("بررسی پایان مسدودی‌ها انجام نشد", error); }
    finally { setTimeout(check, 30_000).unref(); }
  };
  setTimeout(check, since ? 30_000 : 0).unref();
}
