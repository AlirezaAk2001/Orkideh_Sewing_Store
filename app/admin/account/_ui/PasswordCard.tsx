"use client";

import { useId, useState } from "react";
import toast from "react-hot-toast";
import { CircleAlert, CircleCheck, Eye, EyeOff, KeyRound, LockKeyhole } from "lucide-react";
import { evaluatePassword } from "@/lib/passwordStrength";
import { tip } from "@/lib/tip";
import { FloatLabel } from "@/app/admin/_form/Fields";
import { PasswordGuide } from "@/app/components/auth/AccountRules";
import { KeyboardFeedback, usePasswordInput } from "@/app/components/auth/LatinInput";
import { AccCard, INPUT, SaveButton, useFlash } from "./parts";

type PasswordFieldProps = {
  label: string;
  value: string;
  onChange: (value: string) => void;
  current?: boolean;
  tone?: "bad" | "ok";
  describedBy?: string;
  children?: React.ReactNode;
};

function PasswordField({ label, value, onChange, current = false, tone, describedBy, children }: PasswordFieldProps) {
  const id = useId();
  const { warningId, inputProps, shown, toggle } = usePasswordInput(value, onChange);
  const bad = !!warningId || tone === "bad";
  const border = bad ? "border-red-400" : tone === "ok" ? "border-emerald-400" : "border-gray-300";
  const action = `${shown ? "پنهان کردن" : "نمایش"} ${label}`;

  return (
    <div>
      <div className="ff group relative" style={{ "--ff-start": "2.75rem" }}>
        <input
          id={id}
          type={shown ? "text" : "password"}
          dir="ltr"
          value={value}
          {...inputProps}
          placeholder={current ? " " : "A@123456"}
          autoComplete={current ? "current-password" : "new-password"}
          aria-invalid={bad || undefined}
          aria-describedby={warningId ? undefined : describedBy}
          className={`${INPUT} pl-12 pr-11 text-right ${border}`}
        />
        <LockKeyhole className="pointer-events-none absolute right-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-gray-400 group-focus-within:text-brand-600" aria-hidden="true" />
        {value.length > 0 && (
          <button
            type="button"
            onClick={toggle}
            onMouseDown={(e) => e.preventDefault()}
            aria-controls={id}
            aria-label={action}
            {...tip(shown ? "پنهان کردن رمز" : "نمایش رمز")}
            className="btn-flat absolute left-1.5 top-1/2 grid h-9 w-9 -translate-y-1/2 cursor-pointer place-items-center rounded-lg text-gray-400 transition hover:bg-brand-50 hover:text-brand-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 group-focus-within:text-brand-600"
          >
            {shown ? <EyeOff className="acc-pop h-5 w-5" aria-hidden="true" /> : <Eye className="acc-pop h-5 w-5" aria-hidden="true" />}
          </button>
        )}
        <FloatLabel id={id} label={label} />
      </div>
      <KeyboardFeedback warningId={warningId}>{children}</KeyboardFeedback>
    </div>
  );
}

// تغییر رمز مدیر: قوانین و قدرت از همان ارزیاب ثبت‌نام و پنل کاربری (lib/passwordStrength.ts). نوار قدرت چهار پله‌ای پر می‌شود و هر قانون با رعایت‌شدن تیک می‌خورد؛
// تکرار رمز همان لحظه با رمز تازه سنجیده می‌شود و رمز تازه نباید همان رمز فعلی باشد. دکمه فقط وقتی همه درست است فعال می‌شود. رمز فعلیِ اشتباه زیر همان فیلد می‌آید
// و فیلد می‌لرزد. سرور هم همین قواعد و محدودیت تعداد تلاش را دارد (PUT /api/user/change-password)؛ نشست فعلی باز می‌ماند
export default function PasswordCard({ i, className = "" }) {
  const [cur, setCur] = useState("");
  const [pw, setPw] = useState("");
  const [again, setAgain] = useState("");
  const [saving, setSaving] = useState(false);
  const [curError, setCurError] = useState("");
  const [shake, setShake] = useState(0);
  const [done, flash] = useFlash();
  const noteId = useId();
  const matchId = useId();

  const strength = evaluatePassword(pw);
  const same = again.length > 0 && again === pw;
  const reused = pw.length > 0 && pw === cur;
  const canSave = strength.valid && same && cur.length > 0 && !reused && !saving;

  const save = async (e) => {
    e.preventDefault();
    if (!canSave) return;
    setSaving(true);
    try {
      const res = await fetch("/api/user/change-password", {
        method: "PUT",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${localStorage.getItem("token")}` },
        body: JSON.stringify({ currentPassword: cur, newPassword: pw }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        const message = data.error || "تغییر رمز عبور انجام نشد.";
        if (res.status === 400 && message.includes("فعلی")) {
          setCurError("رمز عبور فعلی درست نیست.");
          setShake((n) => n + 1);
        } else toast.error(message);
      } else {
        setCur("");
        setPw("");
        setAgain("");
        flash();
        toast.success("رمز عبور با موفقیت تغییر کرد.");
      }
    } catch {
      toast.error("ارتباط با سرور برقرار نشد.");
    }
    setSaving(false);
  };

  const match = again ? (same ? "ok" : "bad") : undefined;

  return (
    <AccCard i={i} icon={KeyRound} title="تغییر رمز عبور" desc="رمزی قوی و منحصربه‌فرد برای حساب مدیر انتخاب کنید." className={`@container ${className}`}>
      <form onSubmit={save} noValidate>
        <div className="grid gap-x-4 gap-y-5 @2xl:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
          <div className="space-y-5">
            <div key={shake} className={shake ? "acc-shake" : undefined}>
              <PasswordField
                label="رمز عبور فعلی"
                value={cur}
                onChange={(v) => {
                  setCur(v);
                  setCurError("");
                }}
                current
                tone={curError ? "bad" : undefined}
                describedBy={curError ? `${noteId}-cur` : undefined}
              >
                {curError && (
                  <p id={`${noteId}-cur`} role="alert" className="auth-message mt-1.5 flex items-center gap-1.5 text-xs leading-5 text-red-600">
                    <CircleAlert className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    {curError}
                  </p>
                )}
              </PasswordField>
            </div>
            <PasswordField label="رمز عبور جدید" value={pw} onChange={setPw} tone={reused ? "bad" : undefined} describedBy={noteId} />
            <PasswordField label="تکرار رمز جدید" value={again} onChange={setAgain} tone={match} describedBy={matchId}>
              {/* جای پیام همیشه هست تا فرم با آمدن و رفتن آن نپرد */}
              <p id={matchId} className="mt-1.5 flex min-h-5 items-center gap-1.5 text-xs leading-5">
                {match === "ok" && (
                  <span key="ok" className="admin-swap inline-flex items-center gap-1.5 text-emerald-700">
                    <CircleCheck className="h-3.5 w-3.5" aria-hidden="true" />
                    رمزها یکسان‌اند
                  </span>
                )}
                {match === "bad" && (
                  <span key="bad" className="admin-swap inline-flex items-center gap-1.5 text-red-600">
                    <CircleAlert className="h-3.5 w-3.5" aria-hidden="true" />
                    با رمز جدید یکسان نیست
                  </span>
                )}
              </p>
            </PasswordField>
          </div>

          {/* راهنمای زندهٔ قدرت و قوانین رمز */}
          <div id={noteId} className="min-w-0 self-start">
            <PasswordGuide strength={strength} />
            {reused && (
              <p role="alert" className="auth-message mt-3 flex items-center gap-1.5 text-xs leading-5 text-red-600">
                <CircleAlert className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                رمز جدید باید با رمز فعلی فرق داشته باشد.
              </p>
            )}
          </div>
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-gray-100 pt-4">
          <p className="text-xs leading-5 text-gray-500">بعد از تغییر، ورودهای بعدی با رمز تازه است؛ همین نشست باز می‌ماند.</p>
          <SaveButton busy={saving} done={done} disabled={!canSave} icon={KeyRound} busyText="در حال تغییر…" doneText="رمز تغییر کرد">
            تغییر رمز عبور
          </SaveButton>
        </div>
      </form>
    </AccCard>
  );
}
