"use client";

import { useId, useState } from "react";
import toast from "react-hot-toast";
import { CircleAlert, CircleCheck, Eye, EyeOff, KeyRound, Sparkles } from "lucide-react";
import { evaluatePassword } from "@/lib/passwordStrength";
import { tip } from "@/lib/tip";
import { FloatLabel } from "@/app/admin/_form/Fields";
import { AccCard, INPUT, Rule, SaveButton, useFlash } from "./parts";

// فیلد رمز با برچسب شناور؛ دکمهٔ چشم (اگر onToggle باشد) سمت راست است و کلاس ff-eye دارد تا عنوانِ حالت استراحت از زیرش کنار برود (globals.css)
type PasswordFieldProps = {
  label: string;
  value: string;
  onChange: (value: string) => void;
  show: boolean;
  onToggle?: () => void;
  autoComplete: string;
  tone: string;
  describedBy: string;
  placeholder?: string;
};

function PasswordField({ label, value, onChange, show, onToggle, autoComplete, tone, describedBy, placeholder = " " }: PasswordFieldProps) {
  const id = useId();
  const border = tone === "bad" ? "border-red-400" : tone === "ok" ? "border-emerald-400" : "border-gray-300";
  return (
    <div className="ff relative">
      <input
        id={id}
        type={show ? "text" : "password"}
        dir="ltr"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        autoComplete={autoComplete}
        aria-invalid={tone === "bad" || undefined}
        aria-describedby={describedBy}
        className={`${INPUT} text-left ${onToggle ? "pr-12" : ""} ${border}`}
      />
      {onToggle && (
        <button
          type="button"
          onClick={onToggle}
          onMouseDown={(e) => e.preventDefault()} // فوکوس در فیلد می‌ماند
          aria-label={show ? "پنهان کردن رمز" : "نمایش رمز"}
          aria-pressed={show}
          {...tip(show ? "پنهان کردن رمز" : "نمایش رمز")}
          className="ff-eye btn-flat absolute right-1.5 top-1/2 grid h-9 w-9 -translate-y-1/2 cursor-pointer place-items-center rounded-lg text-gray-400 transition hover:bg-gray-100 hover:text-gray-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
        >
          {show ? <EyeOff key="off" className="acc-pop h-5 w-5" aria-hidden="true" /> : <Eye key="on" className="acc-pop h-5 w-5" aria-hidden="true" />}
        </button>
      )}
      <FloatLabel id={id} label={label} />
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
  const [showCur, setShowCur] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [saving, setSaving] = useState(false);
  const [curError, setCurError] = useState("");
  const [shake, setShake] = useState(0);
  const [done, flash] = useFlash();
  const noteId = useId();
  const matchId = useId();

  const { level, label, rules, extras, valid } = evaluatePassword(pw);
  const same = again.length > 0 && again === pw;
  const reused = pw.length > 0 && pw === cur;
  const canSave = valid && same && cur.length > 0 && !reused && !saving;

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
        setShowCur(false);
        setShowNew(false);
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
                show={showCur}
                onToggle={() => setShowCur((v) => !v)}
                autoComplete="current-password"
                tone={curError ? "bad" : undefined}
                describedBy={curError ? `${noteId}-cur` : undefined}
              />
              {curError && (
                <p id={`${noteId}-cur`} role="alert" className="auth-message mt-1.5 flex items-center gap-1.5 text-xs leading-5 text-red-600">
                  <CircleAlert className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  {curError}
                </p>
              )}
            </div>
            <PasswordField label="رمز عبور جدید" value={pw} onChange={setPw} show={showNew} onToggle={() => setShowNew((v) => !v)} autoComplete="new-password" placeholder="A@123456" tone={reused ? "bad" : undefined} describedBy={noteId} />
            <div>
              <PasswordField label="تکرار رمز جدید" value={again} onChange={setAgain} show={showNew} autoComplete="new-password" placeholder="A@123456" tone={match} describedBy={matchId} />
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
            </div>
          </div>

          {/* راهنمای زندهٔ قدرت و قوانین رمز */}
          <div id={noteId} className="acc-panel">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-gray-700">قدرت رمز عبور</span>
              <span key={level} className="acc-level admin-swap" data-l={level}>
                {level ? label : "هنوز چیزی ننوشته‌اید"}
              </span>
            </div>
            <div className="acc-meter mt-2.5" data-l={level} aria-hidden="true">
              <i />
              <i />
              <i />
              <i />
            </div>
            <span className="sr-only" aria-live="polite">
              قدرت رمز عبور: {level ? label : "خالی"}
            </span>

            <p className="mt-4 text-xs font-semibold text-gray-700">شرایط رمز عبور تازه</p>
            <ul className="mt-2.5 grid gap-x-4 gap-y-2 @lg:grid-cols-2">
              {rules.map((r) => (
                <Rule key={r.id} ok={r.ok}>
                  {r.label}
                  {r.symbols && (
                    <>
                      {" "}
                      <bdi dir="ltr" className="font-mono text-[11px] text-gray-400">
                        {r.symbols}
                      </bdi>
                    </>
                  )}
                </Rule>
              ))}
            </ul>
            <p className="mt-4 flex items-center gap-1.5 border-t border-dashed border-gray-200 pt-3 text-[11px] font-semibold text-gray-400">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              برای رمز قوی‌تر
            </p>
            <ul className="mt-2 grid gap-x-4 gap-y-2 @lg:grid-cols-2">
              {extras.map((r) => (
                <Rule key={r.id} ok={r.ok}>
                  {r.label}
                </Rule>
              ))}
            </ul>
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
