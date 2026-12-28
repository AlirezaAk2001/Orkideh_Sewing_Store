"use client";

import React, { useState, useEffect, useLayoutEffect } from "react";
import Link from "next/link";
import { CheckCircle2, Loader2, LogIn, UserPlus } from "lucide-react";
import toast from "react-hot-toast";
import { useRouter } from "next/navigation";
import { useAuth } from "../../lib/context";
import { markSignupVerified, rememberRedirect, takeSignupVerified } from "../../lib/redirect";
import { NON_LATIN } from "../../lib/latinInput";
import { isSignupUsername, SIGNUP_USERNAME_RULE } from "@/lib/validation";
import { useSegmentSlide } from "@/app/admin/_ui/useSegmentSlide";
import AuthShell from "./auth/AuthShell";
import LoginLock, { rememberLock, useLoginLock } from "./auth/LoginLock";
import { SignupSteps } from "./auth/VerifyParts";
import { useLoginRedirect } from "./auth/useLoginRedirect";
import { AuthCard, AuthTitle, Field, PasswordInput, SubmitButton, TextInput, UsernameInput } from "./auth/AuthUI";

// محدودیت نویسه‌های نام کاربری فقط در راهنمای خود فیلد نمایش داده می‌شود.
const LATIN_ONLY = new Set(["username", "email"]);
const KEYBOARD_MSG = {
  email: "کیبورد را روی انگلیسی بگذارید؛ ایمیل فقط با حروف انگلیسی نوشته می‌شود.",
  identifier: "کیبورد را روی انگلیسی بگذارید؛ ایمیل و نام کاربری فقط با حروف انگلیسی نوشته می‌شوند.",
};

const INVALID_AUTH_RESPONSE = "پاسخ معتبری از سرور دریافت نشد. لطفاً دوباره تلاش کنید.";

function usernameRules(value: string) {
  return [
    { id: "chars", label: SIGNUP_USERNAME_RULE, ok: isSignupUsername(value) },
    { id: "length", label: "حداقل ۳ کاراکتر", ok: value.length >= 3 },
  ];
}

export default function AuthPage() {
  const { login } = useAuth();
  const { restriction, showLock, dismiss } = useLoginLock();
  const { signupComplete, redirectAfterLogin } = useLoginRedirect();
  const [isLogin, setIsLogin] = useState(true);
  const [fromVerification, setFromVerification] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [leaving, setLeaving] = useState(false); // ثبت‌نام موفق: تا باز شدن صفحهٔ تأیید ایمیل دکمه در حال بارگذاری می‌ماند
  const [formData, setFormData] = useState({
    firstName: "",
    lastName: "",
    fullName: "",
    email: "",
    username: "",
    password: "",
    confirmPassword: "",
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [touched, setTouched] = useState<Record<string, boolean>>({}); // برای tracking فیلدهای لمس شده
  const [usernameCheck, setUsernameCheck] = useState<{
    username: string;
    status: "taken" | "available" | "failed";
  } | null>(null);
  const [shakeFields, setShakeFields] = useState<Record<string, boolean>>({}); // برای افکت لرزش
  const [keyboardField, setKeyboardField] = useState(null); // فیلدی که حرف فارسی در آن تایپ یا چسبانده شد و پذیرفته نشد
  const router = useRouter();
  // زبانهٔ ورود/ثبت‌نام همان تب‌های قطعه‌ای پنل مدیریت است (قرص سفید خود تب فعال است و بین دو تب می‌لغزد)
  const switchRef = useSegmentSlide(isLogin ? "login" : "register");

  const handleGoogleLogin = () => {
    const clientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;
    const redirectUri = "http://localhost:3000/auth/google/callback";
    const scope = "openid email profile";
    const responseType = "code";

    const url = `https://accounts.google.com/o/oauth2/v2/auth?client_id=${clientId}&redirect_uri=${encodeURIComponent(redirectUri)}&response_type=${responseType}&scope=${encodeURIComponent(scope)}`;

    if (fromVerification) markSignupVerified("google");
    window.location.href = url;
  };

  // مقصد بعد از ورود (?redirect=) را نگه می‌داریم تا ورود با گوگل و مسیر ثبت‌نام ← تأیید ایمیل هم آن را از دست ندهند
  useEffect(() => {
    rememberRedirect();
  }, []);

  useLayoutEffect(() => {
    if (takeSignupVerified()) setFromVerification(true);
  }, []);

  const persianRegex = /^[؀-ۿ\s]+$/;
  const rules = usernameRules(formData.username);
  const validUsername = rules.every(rule => rule.ok);
  const toCheck = !isLogin && validUsername ? formData.username : "";
  const usernameStatus = !toCheck ? "idle" : usernameCheck?.username === toCheck ? usernameCheck.status : "checking";
  const passwordRegex = /^(?=.*[A-Za-z])(?=.*\d)(?=.*[@$!%*#?&_])[A-Za-z\d@$!%*#?&_]{8,}$/;

  // تابع ایجاد لرزش برای فیلدهای خطادار
  const triggerShake = (fieldNames) => {
    const shakeEffects: Record<string, boolean> = {};
    fieldNames.forEach(field => {
      shakeEffects[field] = true;
    });
    setShakeFields(shakeEffects);
    setTimeout(() => {
      setShakeFields({});
    }, 500);
  };

  // زبانهٔ ورود/ثبت‌نام؛ پیام‌های خطای حالت قبلی را با خود نمی‌برد
  const switchMode = (toLogin) => {
    if (toLogin === isLogin) return;
    setFromVerification(false);
    setIsLogin(toLogin);
    setErrors({});
    setTouched({});
    setShakeFields({});
  };

  // onBeforeInput: جلوی درج حرف فارسی را می‌گیرد تا مکان‌نما جابه‌جا نشود؛ handleChange برای ورودی‌های غیرقابل‌گرفتن (چسباندن، کیبورد گوشی) است
  const blockNonLatin = (name) => (e) => {
    if (e.data && NON_LATIN.test(e.data)) {
      e.preventDefault();
      if (name === "email") setKeyboardField(name);
    }
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    if (LATIN_ONLY.has(name)) {
      // حرف فارسی: مقدار و خطاهای قبلی فیلد دست‌نخورده می‌ماند، فقط خطای کیبورد نشان داده می‌شود
      if (NON_LATIN.test(value)) {
        if (name === "email") setKeyboardField(name);
        return;
      }
      setKeyboardField((cur) => (cur === name ? null : cur));
    }
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (name === "fullName") {
      const parts = value.trim().split(/\s+/);
      const first = parts[0] || "";
      const last = parts.slice(1).join(" ") || "";
      setFormData((prev) => ({ ...prev, fullName: value, firstName: first, lastName: last }));
      setTouched((prev) => ({ ...prev, fullName: true }));
      validateField("firstName", first);
      validateField("lastName", last);
      return;
    }
    setTouched((prev) => ({ ...prev, [name]: true }));
    validateField(name, value);
    if (!isLogin && name === "password" && touched.confirmPassword) {
      validateField("confirmPassword", formData.confirmPassword, value);
    }
  };

  const handleBlur = (e) => {
    const { name, value } = e.target;
    setKeyboardField((cur) => (cur === name ? null : cur));
    setTouched((prev) => ({ ...prev, [name]: true }));
    validateField(name, value);
  };

  useEffect(() => {
    setUsernameCheck(null);
    if (!toCheck) return;
    const controller = new AbortController();
    const { signal } = controller;
    const timeout = setTimeout(async () => {
      try {
        const res = await fetch(`/api/user/check-username?username=${encodeURIComponent(toCheck)}`, { signal });
        if (!res.ok) throw new Error(INVALID_AUTH_RESPONSE);
        const data = await res.json();
        if (signal.aborted) return;
        if (typeof data?.exists !== "boolean") throw new Error(INVALID_AUTH_RESPONSE);
        setUsernameCheck({ username: toCheck, status: data.exists ? "taken" : "available" });
        if (data.exists) triggerShake(["username"]);
      } catch {
        if (!signal.aborted) setUsernameCheck({ username: toCheck, status: "failed" });
      }
    }, 600);
    return () => {
      clearTimeout(timeout);
      controller.abort();
    };
  }, [toCheck]);

  const validateField = (name, value, password = formData.password) => {
    let error = "";
    switch (name) {
      case "firstName":
        if (!value.trim()) error = "نام نمی‌تواند خالی باشد";
        else if (!persianRegex.test(value)) error = "نام باید به فارسی باشد";
        break;
      case "lastName":
        if (!value.trim()) error = "نام خانوادگی نمی‌تواند خالی باشد";
        else if (!persianRegex.test(value)) error = "نام خانوادگی باید به فارسی باشد";
        break;
      case "email":
        if (!isLogin) {
          // ولیدیشن سخت‌گیرانه فقط برای حالت ثبت‌نام
          if (!value.trim()) error = "ایمیل نمی‌تواند خالی باشد";
          else if (!/\S+@\S+\.\S+/.test(value)) error = "ایمیل معتبر وارد کنید";
        } else {
          // ولیدیشن ساده برای حالت ورود (ایمیل یا نام کاربری)
          if (!value.trim()) error = "ایمیل یا نام کاربری نمی‌تواند خالی باشد";
        }
        break;
      case "username":
        if (!value.trim()) error = "نام کاربری نمی‌تواند خالی باشد";
        break;
      case "password":
        if (!value.trim() && !isLogin) error = "رمز عبور نمی‌تواند خالی باشد";
        else if (isLogin && !value.trim()) error = "رمز عبور نمی‌تواند خالی باشد";
        else if (!isLogin && !passwordRegex.test(value))
          error = "رمز عبور باید حداقل ۸ کاراکتر، شامل عدد، حرف و یک کاراکتر خاص باشد";
        break;
      case "confirmPassword":
        if (!value.trim()) error = "تأیید رمز عبور نمی‌تواند خالی باشد";
        else if (value !== password) error = "تأیید رمز عبور با رمز عبور مطابقت ندارد";
        break;
      default:
        break;
    }
    setErrors((prev) => ({ ...prev, [name]: error }));
    return error;
  };

  const validateForm = () => {
    const { firstName, lastName, email, username, password, confirmPassword } = formData;
    const newErrors: Record<string, string> = {};
    const fieldsToValidate = [];

    if (!isLogin) {
      if (!firstName.trim()) {
        newErrors.firstName = "نام نمی‌تواند خالی باشد";
        fieldsToValidate.push("firstName");
      } else if (!persianRegex.test(firstName)) {
        newErrors.firstName = "نام باید به فارسی باشد";
        fieldsToValidate.push("firstName");
      }

      if (!lastName.trim()) {
        newErrors.lastName = "نام خانوادگی نمی‌تواند خالی باشد";
        fieldsToValidate.push("lastName");
      } else if (!persianRegex.test(lastName)) {
        newErrors.lastName = "نام خانوادگی باید به فارسی باشد";
        fieldsToValidate.push("lastName");
      }

      if (!email.trim()) {
        newErrors.email = "ایمیل نمی‌تواند خالی باشد";
        fieldsToValidate.push("email");
      } else if (!/\S+@\S+\.\S+/.test(email)) {
        newErrors.email = "ایمیل معتبر وارد کنید";
        fieldsToValidate.push("email");
      }

      if (!username.trim()) {
        newErrors.username = "نام کاربری نمی‌تواند خالی باشد";
        fieldsToValidate.push("username");
      } else if (!validUsername) {
        fieldsToValidate.push("username");
        document.getElementById("auth-username")?.focus();
      }

      if (!password.trim()) {
        newErrors.password = "رمز عبور نمی‌تواند خالی باشد";
        fieldsToValidate.push("password");
      } else if (!passwordRegex.test(password)) {
        newErrors.password = "رمز عبور باید حداقل ۸ کاراکتر، شامل عدد، حرف و یک کاراکتر خاص باشد";
        fieldsToValidate.push("password");
      }

      if (!confirmPassword.trim()) {
        newErrors.confirmPassword = "تأیید رمز عبور نمی‌تواند خالی باشد";
        fieldsToValidate.push("confirmPassword");
      } else if (confirmPassword !== password) {
        newErrors.confirmPassword = "تأیید رمز عبور با رمز عبور مطابقت ندارد";
        fieldsToValidate.push("confirmPassword");
      }
    } else {
      // ولیدیشن حالت ورود
      if (!email.trim()) {
        newErrors.email = "ایمیل یا نام کاربری نمی‌تواند خالی باشد";
        fieldsToValidate.push("email");
      }

      if (!password.trim()) {
        newErrors.password = "رمز عبور نمی‌تواند خالی باشد";
        fieldsToValidate.push("password");
      }
    }

    setErrors(newErrors);
    // پیام فقط برای فیلد «لمس‌شده» نشان داده می‌شود؛ با زدن دکمه همهٔ فیلدهای ناقص لمس‌شده حساب می‌شوند تا پیامشان دیده شود
    setTouched((prev) => ({ ...prev, ...Object.fromEntries(Object.keys(newErrors).map((k) => [k, true])) }));

    // ایجاد لرزش برای فیلدهای خطادار
    if (fieldsToValidate.length > 0) {
      triggerShake(fieldsToValidate);
    }

    return fieldsToValidate.length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isSubmitting || leaving || signupComplete || !validateForm()) return;

    setIsSubmitting(true);

    try {
      if (isLogin) {
        const resp = await fetch("/api/auth/login", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ identifier: formData.email, password: formData.password }),
        });
        const data = await resp.json().catch(() => null);
        if (!resp.ok) {
          if (data?.code === "LOGIN_LOCKED" && data.ticket && data.lock) {
            setFormData(prev => ({ ...prev, password: "", email: "" }));
            setTouched({});
            setErrors({});
            showLock(data);
            return;
          }
          // رمز درست است ولی ایمیل تأیید نشده: به صفحهٔ تأیید می‌رویم و یک کد تازه فرستاده می‌شود
          if (data?.code === "EMAIL_NOT_VERIFIED") {
            localStorage.setItem("signupEmail", data.email || formData.email);
            toast.error(data.error);
            setTimeout(() => router.push("/verify?resend=1"), 1500);
            return;
          }
          throw new Error(data?.error || "ورود انجام نشد. لطفاً دوباره تلاش کنید.");
        }

        if (!data?.user?.id || typeof data.token !== "string" || !data.token) throw new Error(INVALID_AUTH_RESPONSE);
        rememberLock();
        login(data.user, data.token);
        const userName = data.user.name || data.user.firstName + " " + data.user.lastName || "کاربر";
        redirectAfterLogin(userName, data.user.role, { fromVerification, firstLogin: data.firstLogin });
      }
      else {
        const resp = await fetch("/api/auth/signup", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            firstName: formData.firstName,
            lastName: formData.lastName,
            email: formData.email,
            username: formData.username,
            password: formData.password,
          }),
        });
        const data = await resp.json().catch(() => null);
        if (!resp.ok) throw new Error(data?.error || "ثبت‌نام انجام نشد. لطفاً دوباره تلاش کنید.");
        if (!data?.email) throw new Error(INVALID_AUTH_RESPONSE);

        localStorage.setItem("signupEmail", data.email);
        setLeaving(true);
        router.push("/verify");
      }
    } catch (error) {
      toast.error(error.message || "عملیات شکست خورد");
    }
    finally {
      setIsSubmitting(false);
    }
  };

  // دکمهٔ ورود / ثبت‌نام تا پر شدن کامل همهٔ فیلدهای همان حالت غیرفعال است؛ درستیِ مقدارها (قالب ایمیل، رمز قوی، ...) هنوز هنگام زدن دکمه و هنگام تایپ سنجیده می‌شود
  const filled = (v) => v.trim() !== "";
  const formComplete = isLogin
    ? filled(formData.email) && filled(formData.password)
    : filled(formData.firstName) && filled(formData.lastName) && filled(formData.username) && filled(formData.email) && filled(formData.password) && filled(formData.confirmPassword);

  const shown = (name) => !!(errors[name] && touched[name]);
  let nameError = shown("firstName") ? errors.firstName : shown("lastName") ? errors.lastName : "";
  if (nameError && !formData.fullName.trim()) nameError = "نام و نام خانوادگی نمی‌تواند خالی باشد";

  let usernameHint = null;
  if (usernameStatus === "checking") {
    usernameHint = (
      <span className="auth-message inline-flex items-center gap-1.5">
        <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
        در حال بررسی نام کاربری...
      </span>
    );
  } else if (usernameStatus === "taken") {
    usernameHint = <span className="auth-message text-red-600">نام کاربری انتخاب شده تکراری است</span>;
  } else if (usernameStatus === "failed") {
    usernameHint = <span className="auth-message text-red-600">بررسی نام کاربری انجام نشد. دوباره تلاش کنید.</span>;
  } else if (usernameStatus === "available") {
    usernameHint = (
      <span className="auth-message inline-flex items-center gap-1.5 text-emerald-600">
        <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
        نام کاربری انتخاب شده مورد قبول است
      </span>
    );
  }

  if (restriction) return (
    <AuthShell heading="حفاظت از حساب شما" lead="اُرکی برای پیگیری و بررسی ورود کنارتان است.">
      <AuthCard className="ll-card mb-14 sm:mb-0"><LoginLock restriction={restriction} dismiss={dismiss}/></AuthCard>
    </AuthShell>
  );

  return (
    <AuthShell
      heading={isLogin ? "به فروشگاه ارکیده خوش آمدید" : "عضو خانوادهٔ ارکیده شوید"}
      lead={
        isLogin
          ? "برای ثبت سفارش، پیگیری خرید و ذخیرهٔ علاقه‌مندی‌ها وارد حساب خود شوید."
          : "با ساخت حساب، سفارش‌ها، آدرس‌ها و علاقه‌مندی‌هایتان همیشه در دسترس است."
      }
    >
      <AuthCard wide={!isLogin}>
        {(!isLogin || fromVerification) && <SignupSteps current={signupComplete ? "complete" : isLogin ? "login" : "signup"} />}
        <AuthTitle
          title={isLogin ? "ورود به حساب کاربری" : "ساخت حساب کاربری"}
          text={signupComplete ? (
            <span role="status" className="text-emerald-700">با موفقیت وارد شدید. در حال انتقال…</span>
          ) : isLogin ? "برای ادامه، اطلاعات حساب خود را وارد کنید." : "چند ثانیه وقت بگذارید و عضو ارکیده شوید."}
        />

        {/* زبانهٔ ورود/ثبت‌نام: همان تب‌های قطعه‌ای پنل مدیریت (.seg و .seg-tab در globals.css): قرص سفید خود تب فعال است و هنگام هاور همراه تب بالا می‌آید */}
        <div ref={switchRef} role="group" aria-label="ورود یا ثبت‌نام" className="seg mb-5 grid grid-cols-2 gap-1 rounded-xl bg-gray-100 p-1">
          {[
            { toLogin: true, label: "ورود", Icon: LogIn },
            { toLogin: false, label: "ثبت‌نام", Icon: UserPlus },
          ].map(({ toLogin, label, Icon }) => {
            const on = isLogin === toLogin;
            return (
              <button
                key={label}
                type="button"
                disabled={isSubmitting || leaving || signupComplete}
                aria-pressed={on}
                data-on={on ? "" : undefined}
                onClick={() => switchMode(toLogin)}
                className={`seg-tab inline-flex h-10 cursor-pointer items-center justify-center gap-2 rounded-lg text-sm font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-300 ${
                  on ? "text-brand-700" : "text-gray-600 hover:bg-white/60 hover:text-gray-900"
                }`}
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
                {label}
              </button>
            );
          })}
        </div>

        <form key={isLogin ? "login" : "register"} inert={signupComplete} onSubmit={handleSubmit} noValidate className="space-y-5">
          {!isLogin && (
            <div className="grid items-start gap-x-4 gap-y-5 sm:grid-cols-2">
              <Field index={0} id="auth-fullName" label="نام و نام خانوادگی" error={nameError} shake={shakeFields.firstName || shakeFields.lastName}>
                <TextInput
                  id="auth-fullName"
                  type="text"
                  name="fullName"
                  autoComplete="name"
                  placeholder="مثال: محسن عزیزی"
                  value={formData.fullName}
                  onChange={handleChange}
                  onBlur={(e) => {
                    const parts = e.target.value.trim().split(/\s+/);
                    const first = parts[0] || "";
                    const last = parts.slice(1).join(" ") || "";

                    if (!first && !last) {
                      setErrors((prev) => ({ ...prev, firstName: "نام و نام خانوادگی نمی‌تواند خالی باشد" }));
                      setTouched((prev) => ({ ...prev, firstName: true }));
                    } else if (first && !last) {
                      setErrors((prev) => ({ ...prev, lastName: "نام خانوادگی نمی‌تواند خالی باشد" }));
                      setTouched((prev) => ({ ...prev, lastName: true }));
                    } else if (!first && last) {
                      setErrors((prev) => ({ ...prev, firstName: "نام نمی‌تواند خالی باشد" }));
                      setTouched((prev) => ({ ...prev, firstName: true }));
                    }
                  }}
                  invalid={!!nameError}
                />
              </Field>

              <Field
                index={1}
                id="auth-username"
                label="نام کاربری"
                error={shown("username") ? errors.username : ""}
                hint={usernameHint}
                shake={shakeFields.username}
              >
                <UsernameInput
                  id="auth-username"
                  rules={[...rules, { id: "free", label: "کس دیگری آن را ندارد", ok: usernameStatus === "available" }]}
                  ltr
                  type="text"
                  name="username"
                  autoComplete="username"
                  placeholder="aaa_123"
                  value={formData.username}
                  onChange={handleChange}
                  onBeforeInput={blockNonLatin("username")}
                  onBlur={handleBlur}
                  invalid={(touched.username && !validUsername) || usernameStatus === "taken"}
                />
              </Field>
            </div>
          )}

          <Field
            index={isLogin ? 0 : 2}
            id="auth-email"
            label={isLogin ? "ایمیل یا نام کاربری" : "ایمیل"}
            error={keyboardField === "email" ? (isLogin ? KEYBOARD_MSG.identifier : KEYBOARD_MSG.email) : shown("email") ? errors.email : ""}
            shake={shakeFields.email}
          >
            <TextInput
              id="auth-email"
              ltr
              type={isLogin ? "text" : "email"}
              name="email"
              autoComplete={isLogin ? "username" : "email"}
              placeholder={isLogin ? "example@gmail.com یا aaa_123" : "example@gmail.com"}
              value={formData.email}
              onChange={handleChange}
              onBeforeInput={blockNonLatin("email")}
              onBlur={handleBlur}
              invalid={keyboardField === "email" || shown("email")}
            />
          </Field>

          {isLogin ? (
            <div>
              <Field
                index={1}
                id="auth-password"
                label="رمز عبور"
                error={shown("password") ? errors.password : ""}
                shake={shakeFields.password}
              >
                <PasswordInput
                  id="auth-password"
                  name="password"
                  autoComplete="current-password"
                  placeholder="••••••••"
                  value={formData.password}
                  onChange={handleChange}
                  onBlur={handleBlur}
                  invalid={shown("password")}
                />
              </Field>
              <div className="mt-1.5">
                <Link
                  href="/auth/forgot-password"
                  className="inline-block rounded-md py-1 text-sm font-medium text-brand-700 transition hover:text-brand-600 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
                >
                  آیا رمز عبور خود را فراموش کرده‌اید؟
                </Link>
              </div>
            </div>
          ) : (
            <div>
              <div className="grid items-start gap-x-4 gap-y-5 sm:grid-cols-2">
                <Field
                  index={3}
                  id="auth-password"
                  label="رمز عبور"
                  error={shown("password") ? errors.password : ""}
                  shake={shakeFields.password}
                >
                  <PasswordInput
                    id="auth-password"
                    name="password"
                    autoComplete="new-password"
                    placeholder="A@123456"
                    meter="onFocus"
                    value={formData.password}
                    onChange={handleChange}
                    onBlur={handleBlur}
                    invalid={shown("password")}
                  />
                </Field>
                <Field
                  index={4}
                  id="auth-confirmPassword"
                  label="تأیید رمز عبور"
                  error={shown("confirmPassword") ? errors.confirmPassword : ""}
                  shake={shakeFields.confirmPassword}
                >
                  <PasswordInput
                    id="auth-confirmPassword"
                    name="confirmPassword"
                    autoComplete="new-password"
                    placeholder="A@123456"
                    value={formData.confirmPassword}
                    onChange={handleChange}
                    onBlur={handleBlur}
                    invalid={shown("confirmPassword")}
                  />
                </Field>
              </div>
            </div>
          )}

          <SubmitButton
            loading={isSubmitting || leaving}
            disabled={!formComplete}
            loadingText={isLogin ? "در حال ورود..." : "در حال ثبت‌نام..."}
            icon={signupComplete ? CheckCircle2 : isLogin ? LogIn : UserPlus}
          >
            {signupComplete ? "ورود موفق" : isLogin ? "ورود" : "ثبت‌نام"}
          </SubmitButton>

          {isLogin && (
            <>
              <div className="flex items-center gap-3" aria-hidden="true">
                <div className="h-px flex-1 bg-gray-200" />
                <span className="text-xs text-gray-400">یا</span>
                <div className="h-px flex-1 bg-gray-200" />
              </div>
              <button
                type="button"
                onClick={handleGoogleLogin}
                disabled={isSubmitting || signupComplete}
                className="flex h-12 w-full cursor-pointer items-center justify-center gap-2.5 rounded-xl border border-gray-300 bg-white text-sm font-medium text-gray-700 shadow-sm transition hover:border-gray-400 hover:bg-gray-50 active:scale-[0.985] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-gray-200"
              >
                <svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true">
                  <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
                  <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
                  <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
                  <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.18 1.48-4.97 2.31-8.16 2.31-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
                </svg>
                ورود با گوگل
              </button>
            </>
          )}
        </form>
      </AuthCard>
    </AuthShell>
  );
}
