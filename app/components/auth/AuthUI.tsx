"use client";

import { useId, useLayoutEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import { Check, Eye, EyeOff, Loader2 } from "lucide-react";
import { evaluatePassword } from "@/lib/passwordStrength";
import { PasswordGuide } from "./AccountRules";
import { KeyboardFeedback } from "./LatinInput";

// فیلدهای فرم‌های ورود: برچسب شناور داخل باکس (مثال‌های placeholder بعد از کلیک دیده می‌شوند)، حلقهٔ فوکوس به رنگ برند و پیام خطا زیر فیلد
const INPUT =
  "h-11 w-full rounded-xl border bg-white px-3.5 text-sm text-gray-900 shadow-sm transition placeholder:text-gray-400 focus:outline-none focus:ring-4 disabled:bg-gray-50";
const OK = "border-gray-300 focus:border-brand-500 focus:ring-brand-100";
const BAD = "border-red-400 focus:border-red-500 focus:ring-red-100";

const SHAKE = { x: [0, -10, 10, -8, 8, -5, 5, 0], transition: { duration: 0.4 } };

// ایمیل، نام کاربری، رمز و کد را چپ‌به‌راست (ltr) می‌نویسیم تا نویسه‌های لاتین و نمادها جابه‌جا نشوند
export function TextInput({ invalid = false, ltr = false, className = "", ...props }: React.ComponentProps<"input"> & { invalid?: boolean; ltr?: boolean }) {
  return (
    <input
      dir={ltr ? "ltr" : undefined}
      aria-invalid={invalid || undefined}
      className={`${INPUT} ${ltr ? "text-left" : ""} ${invalid ? BAD : OK} ${className}`}
      {...props}
    />
  );
}

function Mark({ ok }) {
  return (
    <span
      aria-hidden="true"
      className={`grid h-4 w-4 shrink-0 place-items-center rounded-full transition-colors duration-200 ${ok ? "bg-emerald-500 text-white" : "bg-white text-transparent ring-1 ring-inset ring-gray-300"}`}
    >
      <Check className="h-3 w-3" strokeWidth={3.5} />
    </span>
  );
}

type Rule = { id: string; label: string; ok: boolean; symbols?: string };

function ruleRow(r: Rule) {
  return (
    <li key={r.id} className={`flex items-center gap-2 text-xs leading-5 transition-colors duration-200 ${r.ok ? "text-gray-800" : "text-gray-500"}`}>
      <Mark ok={r.ok} />
      <span>
        {r.label}
        {r.symbols && (
          <>
            {" "}
            <bdi dir="ltr" className="font-mono text-[11px] text-gray-500">{r.symbols}</bdi>
          </>
        )}
      </span>
      <span className="sr-only">{r.ok ? "رعایت شده" : "رعایت نشده"}</span>
    </li>
  );
}

function InputTips({ id, placement = "top", alignEnd = false, wide = false, children }: {
  id: string;
  placement?: string;
  alignEnd?: boolean;
  wide?: boolean;
  children: React.ReactNode;
}) {
  const above = placement === "top";
  const popup = useRef<HTMLDivElement>(null);

  // در نمایشگر کوتاه یا هنگام باز بودن کیبورد، راهنما در فضای قابل دید کنار فیلد بماند.
  useLayoutEffect(() => {
    const box = popup.current;
    const field = box?.parentElement;
    if (!wide || !box || !field) return;
    const viewport = window.visualViewport;
    const fit = () => {
      const { top, bottom } = field.getBoundingClientRect();
      const start = viewport?.offsetTop ?? 0;
      const end = start + (viewport?.height ?? window.innerHeight);
      const space = above ? top - start : end - bottom;
      box.style.setProperty("--tips-height", `${Math.max(100, space - 24)}px`);
    };
    fit();
    window.addEventListener("scroll", fit);
    window.addEventListener("resize", fit);
    viewport?.addEventListener("resize", fit);
    viewport?.addEventListener("scroll", fit);
    return () => {
      window.removeEventListener("scroll", fit);
      window.removeEventListener("resize", fit);
      viewport?.removeEventListener("resize", fit);
      viewport?.removeEventListener("scroll", fit);
    };
  }, [wide, above]);

  return (
    <div
      ref={popup}
      id={id}
      role="tooltip"
      className={`auth-pop ${above ? "auth-pop--up bottom-full mb-3" : "auth-pop--down top-full mt-3"} ${alignEnd ? "end-0" : "start-0"} absolute z-30 ${wide ? "w-[calc(100cqw+2rem)] -mx-4 sm:mx-0 sm:w-[100cqw]" : "w-72"} max-w-[calc(100vw-3rem)] rounded-2xl bg-white shadow-[0_18px_40px_-12px_rgb(0_0_0/0.3)] ring-1 ring-gray-200`}
    >
      <span
        aria-hidden="true"
        className={`absolute ${alignEnd ? "end-6" : "start-6"} h-3 w-3 rotate-45 bg-white ${above ? "-bottom-1.5 border-b border-r border-gray-200" : "-top-1.5 border-l border-t border-gray-200"}`}
      />
      <div className="relative max-h-[var(--tips-height)] overflow-y-auto rounded-2xl p-4">{children}</div>
    </div>
  );
}

// نام کاربری در ستون چپ فرم است؛ راهنما هم از همان لبه به داخل فرم باز می‌شود.
type UsernameInputProps = React.ComponentProps<typeof TextInput> & { rules: Rule[] };

export function UsernameInput({ rules, onBlur, onChange, className = "", ...props }: UsernameInputProps) {
  const [open, setOpen] = useState(false);
  const tipsId = useId();
  return (
    <div className="relative">
      <TextInput
        {...props}
        className={`peer pl-8 ${className}`}
        aria-describedby={open ? tipsId : undefined}
        onFocus={() => setOpen(true)}
        onClick={() => setOpen(true)}
        onBlur={(e) => {
          setOpen(false);
          onBlur?.(e);
        }}
        onKeyDown={(e) => {
          if (e.key === "Escape") setOpen(false);
        }}
        onChange={(e) => {
          if (e.currentTarget === document.activeElement) setOpen(true);
          onChange?.(e);
        }}
      />
      <span
        aria-hidden="true"
        dir="ltr"
        className="pointer-events-none absolute inset-y-0 left-3.5 flex items-center text-sm font-semibold text-gray-500 select-none transition-[color,opacity,translate] duration-200 peer-focus:text-brand-600 peer-[:placeholder-shown:not(:focus)]:-translate-x-1 peer-[:placeholder-shown:not(:focus)]:opacity-0"
      >
        @
      </span>
      {open && (
        <InputTips id={tipsId} alignEnd>
          <p className="text-xs font-semibold text-gray-700">شرایط نام کاربری</p>
          <ul className="mt-2.5 space-y-1.5" aria-live="polite">{rules.map(ruleRow)}</ul>
        </InputTips>
      )}
    </div>
  );
}

// در ثبت‌نام، راهنمای رمز با فوکوس و در بازنشانی رمز با شروع تایپ باز می‌شود.
type PasswordInputProps = React.ComponentProps<"input"> & { invalid?: boolean; meter?: boolean | "onFocus"; tipsPlacement?: string };

export function PasswordInput({ invalid = false, className = "", meter = false, tipsPlacement = "top", onFocus, onClick, onBlur, onKeyDown, ...props }: PasswordInputProps) {
  const [shown, setShown] = useState(false);
  const [focused, setFocused] = useState(false);
  const [dismissedFor, setDismissedFor] = useState(null);
  const tipsId = useId();
  const value = typeof props.value === "string" ? props.value : "";
  const open = meter && focused && (meter === "onFocus" || value !== "") && dismissedFor !== value;

  return (
    <div
      className="relative"
      onFocus={() => {
        setFocused(true);
        setDismissedFor(null);
      }}
      onBlur={(e) => {
        // فوکوس به دکمهٔ چشم یا خود فیلد می‌رود؛ فقط با خروج از کل مجموعه راهنما بسته شود
        if (!e.currentTarget.contains(e.relatedTarget)) setFocused(false);
      }}
    >
      <TextInput
        ltr
        invalid={invalid}
        type={shown ? "text" : "password"}
        className={`pr-11 ${className}`}
        aria-describedby={open ? tipsId : undefined}
        onFocus={onFocus}
        onClick={(e) => {
          setDismissedFor(null);
          onClick?.(e);
        }}
        onBlur={onBlur}
        onKeyDown={(e) => {
          if (e.key === "Escape" && open) setDismissedFor(value);
          onKeyDown?.(e);
        }}
        {...props}
      />
      <button
        type="button"
        onClick={() => setShown((v) => !v)}
        onMouseDown={(e) => e.preventDefault()} // فوکوس در فیلد می‌ماند و راهنما نمی‌پرد
        aria-label={shown ? "پنهان کردن رمز" : "نمایش رمز"}
        aria-pressed={shown}
        className="ff-eye btn-flat absolute right-1.5 top-1/2 grid h-8 w-8 -translate-y-1/2 cursor-pointer place-items-center rounded-lg text-gray-400 transition hover:bg-gray-100 hover:text-gray-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
      >
        {shown ? <EyeOff className="h-5 w-5" aria-hidden="true" /> : <Eye className="h-5 w-5" aria-hidden="true" />}
      </button>
      {open && (
        <InputTips id={tipsId} placement={tipsPlacement} wide>
          <PasswordGuide strength={evaluatePassword(value)} />
        </InputTips>
      )}
    </div>
  );
}

// فیلد + برچسب شناور + پیام (خطا یا راهنما)؛ shake فیلد را هنگام خطا می‌لرزاند؛ index ترتیب ظاهر شدن تدریجی فیلدهاست.
// برچسب داخل باکس است و با فوکوس یا پر بودن روی لبهٔ باکس می‌رود (استایل در globals.css، کلاس‌های ff و ff-label)؛ باید بعد از فیلد بیاید و فیلد باید placeholder داشته باشد (برای تشخیص «پر بودن»).
// فیلدی که فوکوس دارد بالاتر از همسایه‌ها می‌نشیند تا راهنمای بازشونده‌اش زیر فیلد بعدی نرود
type FieldProps = {
  id: string;
  label: React.ReactNode;
  error?: React.ReactNode;
  warningId?: string;
  hint?: React.ReactNode;
  shake?: boolean;
  index?: number;
  className?: string;
  children: React.ReactNode;
};

export function Field({ id, label, error, warningId, hint, shake = false, index = 0, className = "", children }: FieldProps) {
  return (
    <div className={`auth-rise relative focus-within:z-20 ${className}`} style={{ "--i": index }}>
      <motion.div animate={shake ? SHAKE : {}} className="ff">
        {children}
        {/* mousedown را می‌گیریم تا کلیک روی عنوانِ فیلدِ فوکوس‌دار آن را بلور نکند (جزئیات در FL، app/profile/_ui/parts.tsx) */}
        <label htmlFor={id} className="ff-label" onMouseDown={(e) => e.preventDefault()}>
          {label}
        </label>
      </motion.div>
      <KeyboardFeedback warningId={warningId}>
        {error ? (
          <p role="alert" className="auth-message mt-1.5 text-xs leading-5 text-red-600">
            {error}
          </p>
        ) : (
          hint && <div className="mt-1.5 text-xs leading-5 text-gray-500">{hint}</div>
        )}
      </KeyboardFeedback>
    </div>
  );
}

// دکمهٔ اصلی فرم‌ها؛ در حال ارسال قفل می‌شود و چرخان نشان می‌دهد. برق روی hover همان برق نوارهای نمودار داشبورد است (.bar-sheen در globals.css).
// disabled: دکمه تا کامل شدن فرم خاکستری و غیرفعال است (بدون برق و بدون ارسال با Enter)؛ با رسیدن فرم به حالت کامل نرم به رنگ برند درمی‌آید. loading جدا از آن است: رنگ برند می‌ماند و فقط کم‌رنگ می‌شود
type SubmitButtonProps = React.ComponentProps<"button"> & { loading?: boolean; loadingText: string; icon: import("lucide-react").LucideIcon };

export function SubmitButton({ loading = false, disabled = false, loadingText, icon: Icon, children, ...props }: SubmitButtonProps) {
  return (
    <button
      type="submit"
      disabled={loading || disabled}
      className={`bar-sheen inline-flex h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-xl text-base font-semibold transition focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-200 ${
        loading
          ? "bg-brand-600 text-white shadow-lg shadow-brand-600/25 disabled:cursor-wait disabled:opacity-75"
          : "bg-brand-600 text-white shadow-lg shadow-brand-600/25 enabled:hover:bg-brand-700 enabled:hover:shadow-xl enabled:hover:shadow-brand-600/30 enabled:active:scale-[0.985] disabled:cursor-not-allowed disabled:bg-gray-200 disabled:text-gray-400 disabled:shadow-none"
      }`}
      {...props}
    >
      {loading ? (
        <>
          <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
          {loadingText}
        </>
      ) : (
        <>
          {Icon && <Icon className="h-5 w-5" aria-hidden="true" />}
          {children}
        </>
      )}
    </button>
  );
}

// کارت سفید فرم‌ها؛ wide برای ثبت‌نام است که فیلدهایش دوتا‌دوتا کنار هم می‌نشینند تا کارت در صفحه جا شود و اسکرول نشود
export function AuthCard({ children, wide = false, className = "" }) {
  return (
    <div
      className={`auth-rise @container mx-auto w-full rounded-3xl bg-white p-6 shadow-[0_24px_60px_-24px_rgb(190_24_93/0.3)] ring-1 ring-gray-100 transition-[max-width] duration-300 ease-out sm:px-8 sm:py-7 ${wide ? "max-w-xl" : "max-w-md"} ${className}`}
    >
      {children}
    </div>
  );
}

type AuthTitleProps = {
  title: React.ReactNode;
  text: React.ReactNode;
  icon?: import("lucide-react").LucideIcon;
};

export function AuthTitle({ title, text, icon: Icon }: AuthTitleProps) {
  return (
    <div className="mb-5 text-center">
      {Icon && (
        <span className="mx-auto mb-4 grid h-14 w-14 place-items-center rounded-2xl bg-brand-50 text-brand-600 ring-1 ring-brand-100">
          <Icon className="h-7 w-7" aria-hidden="true" />
        </span>
      )}
      <h1 className="text-2xl font-extrabold text-gray-900">{title}</h1>
      {text && <p className="mt-2 text-balance text-sm leading-7 text-gray-500">{text}</p>}
    </div>
  );
}

export const LINK_BUTTON =
  "inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-2 py-1 text-sm font-medium text-brand-700 transition hover:bg-brand-50 hover:text-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500";
