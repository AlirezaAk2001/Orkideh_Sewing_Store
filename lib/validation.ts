/**
 * اعتبارسنجی سمت سرور؛ کلاینت‌ها هم همین قوانین را دارند ولی سرور نباید به آن‌ها تکیه کند.
 */

// موبایل ایران: ۰۹ و ۹ رقم دیگر
export const isValidPhone = (value: unknown) => /^09\d{9}$/.test(String(value ?? ""));

// فقط برای ثبت‌نام با ایمیل؛ حساب‌های قبلی با نام کاربری قبلی وارد می‌شوند.
export const isSignupUsername = (value: unknown) =>
  typeof value === "string" && /^[A-Za-z0-9_]+$/.test(value) &&
  /[A-Za-z]/.test(value) && /[0-9]/.test(value) && value.includes("_");

export const SIGNUP_USERNAME_RULE = "فقط حرف انگلیسی، عدد و خط زیر (_) مجاز است و از هر کدام حداقل یکی لازم است";

// حداقل ۸ کاراکتر؛ bcrypt بیشتر از ۷۲ بایت را نادیده می‌گیرد، پس سقف هم می‌گذاریم
export const isAcceptablePassword = (value: unknown) =>
  typeof value === "string" && value.length >= 8 && Buffer.byteLength(value, "utf8") <= 72;

export const PASSWORD_RULE_MESSAGE = "رمز عبور باید حداقل ۸ کاراکتر باشد";
