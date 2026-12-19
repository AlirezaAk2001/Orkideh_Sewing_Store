// رفتن به صفحهٔ دیگر پنل با گذار نرم (usePageTransitions.ts در layout پنل اجرایش می‌کند). این فایل فقط رابط مشترک است تا صفحه‌ها و فرم‌ها
// بدون دسترسی به layout از آن استفاده کنند

export const NAVIGATE_EVENT = "admin:navigate";

let holds = 0;

// نگهبان تغییرات ذخیره‌نشده (UnsavedGuard) تا وقتی فعال است کلیک لینک‌ها را خودش می‌گیرد؛ گذار صفحه در این مدت کنار می‌کشد تا پنجرهٔ تأیید نگهبان دیده شود.
// تابعی برمی‌گرداند که نگه‌داشتن را آزاد می‌کند (دوبار صدا زدنش بی‌اثر است)
export function holdNavigation() {
  holds += 1;
  let released = false;
  return () => {
    if (released) return;
    released = true;
    holds -= 1;
  };
}

export const navigationHeld = () => holds > 0;

// رفتن از کد (مثلاً بعد از ذخیرهٔ فرم یا تأیید پنجرهٔ نگهبان) با همان گذار کلیک لینک‌ها
export function navigate(href: string) {
  window.dispatchEvent(new CustomEvent(NAVIGATE_EVENT, { detail: { href } }));
}
