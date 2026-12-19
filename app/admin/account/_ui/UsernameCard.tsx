"use client";

import { useEffect, useId, useRef, useState } from "react";
import axios from "axios";
import toast from "react-hot-toast";
import { ArrowLeft, AtSign, CircleCheck, CircleX, Info, Keyboard, Loader2, Save } from "lucide-react";
import { useAuth } from "@/lib/context";
import { NON_LATIN } from "@/lib/latinInput";
import { FloatLabel } from "@/app/admin/_form/Fields";
import { AccCard, INPUT, Rule, SaveButton, useFlash } from "./parts";

const USERNAME = /^[a-zA-Z0-9_]+$/;
const CHECK_DELAY = 600;
const KEYBOARD_MSG = "کیبورد را روی انگلیسی بگذارید؛ نام کاربری فقط حروف انگلیسی، عدد و خط زیر (_) دارد.";

// پیام زیر فیلد برای هر وضعیت: آیکون و رنگ
const TONE = {
  same: { icon: Info, className: "text-gray-500" },
  checking: { icon: Loader2, className: "text-brand-700", spin: true },
  ok: { icon: CircleCheck, className: "text-emerald-700" },
  bad: { icon: CircleX, className: "text-red-600" },
};

// نام کاربری مدیر: همان قواعد پنل کاربری (حروف انگلیسی، عدد و _، یکتا). ۰٫۶ ثانیه بعد از توقف تایپ آزاد بودنش از سرور پرسیده می‌شود و وضعیت هم داخل فیلد (آیکون)
// و هم زیر آن (پیام) دیده می‌شود؛ نام آزاد یک چیپ «از @قبلی ← @تازه» نشان می‌دهد. کیبورد فارسی چیزی نمی‌نویسد و فقط پیام می‌دهد. ذخیره با PUT /api/user (updateUser)،
// پس کارت هویت و هر جای دیگر نام تازه را همان لحظه نشان می‌دهند
export default function UsernameCard({ i }: { i: number }) {
  const { currentUser, updateUser } = useAuth();
  const current = currentUser?.username ?? "";
  const [value, setValue] = useState(current);
  const [state, setState] = useState("same"); // same | checking | ok | bad
  const [msg, setMsg] = useState("");
  const [keyboard, setKeyboard] = useState(false);
  const [saving, setSaving] = useState(false);
  const [done, flash] = useFlash();
  const ticket = useRef(0);
  const id = useId();

  useEffect(() => () => void (ticket.current += 1), []);

  const onChange = (raw) => {
    if (NON_LATIN.test(raw)) {
      setKeyboard(true);
      return;
    }
    setKeyboard(false);
    setValue(raw);
    const v = raw.trim();
    const mine = ++ticket.current;
    if (!v) {
      setState("bad");
      setMsg("نام کاربری نمی‌تواند خالی باشد.");
      return;
    }
    if (v === current) {
      setState("same");
      setMsg("");
      return;
    }
    if (!USERNAME.test(v)) {
      setState("bad");
      setMsg("فقط حروف انگلیسی، عدد و خط زیر (_) مجاز است.");
      return;
    }
    setState("checking");
    setMsg("در حال بررسی…");
    setTimeout(async () => {
      if (mine !== ticket.current) return;
      try {
        const res = await axios.get(`/api/user/check-username?username=${encodeURIComponent(v)}`);
        if (mine !== ticket.current) return;
        if (res.data.exists) {
          setState("bad");
          setMsg("این نام کاربری قبلاً گرفته شده است.");
        } else {
          setState("ok");
          setMsg("این نام کاربری آزاد است.");
        }
      } catch {
        if (mine !== ticket.current) return;
        setState("bad");
        setMsg("بررسی نام کاربری انجام نشد؛ دوباره امتحان کنید.");
      }
    }, CHECK_DELAY);
  };

  const save = async (e) => {
    e.preventDefault();
    if (state !== "ok" || saving) return;
    setSaving(true);
    try {
      await updateUser({ username: value.trim() });
      ticket.current += 1;
      setValue(value.trim());
      setState("same");
      setMsg("");
      flash();
      toast.success("نام کاربری با موفقیت تغییر کرد.");
    } catch (error) {
      if (error.message?.includes("قبلاً ثبت شده") || error.code === "P2002") {
        setState("bad");
        setMsg("این نام کاربری قبلاً گرفته شده است.");
      } else toast.error(error.message || "تغییر نام کاربری انجام نشد.");
    }
    setSaving(false);
  };

  const shown = keyboard ? "bad" : state;
  const tone = TONE[shown];
  const text = keyboard ? KEYBOARD_MSG : msg || "نام کاربری فعلی شما؛ برای تغییر، نام تازه را بنویسید.";
  const MsgIcon = keyboard ? Keyboard : tone.icon;
  const bad = shown === "bad";
  const typed = value.trim();

  return (
    <AccCard i={i} icon={AtSign} title="نام کاربری" desc="نام کاربری یکتاست و با آن هم می‌توانید وارد شوید.">
      <form onSubmit={save} noValidate className="flex flex-1 flex-col">
        {/* --ff-start: عنوانِ حالت استراحت بعد از آیکون وضعیت (سمت راست فیلد) می‌نشیند */}
        <div className="ff relative" style={{ "--ff-start": "2.75rem" }}>
          <input
            id={id}
            dir="ltr"
            value={value}
            onChange={(e) => onChange(e.target.value)}
            onBeforeInput={(e) => {
              if (e.data && NON_LATIN.test(e.data)) {
                e.preventDefault();
                setKeyboard(true);
              }
            }}
            onBlur={() => setKeyboard(false)}
            placeholder="aaa_123"
            autoComplete="off"
            spellCheck={false}
            aria-invalid={bad || undefined}
            aria-describedby={`${id}-msg`}
            className={`${INPUT} pl-9 pr-11 text-left font-semibold tracking-wide ${bad ? "border-red-400" : shown === "ok" ? "border-emerald-400" : "border-gray-300"}`}
          />
          <span className="acc-at" aria-hidden="true">
            @
          </span>
          <span className="acc-status" aria-hidden="true">
            {shown === "checking" && <Loader2 className="h-[18px] w-[18px] animate-spin text-brand-600" />}
            {shown === "ok" && <CircleCheck key="ok" className="acc-pop h-[18px] w-[18px] text-emerald-600" />}
            {bad && <CircleX key="bad" className="acc-pop h-[18px] w-[18px] text-red-500" />}
          </span>
          <FloatLabel id={id} label="نام کاربری" />
        </div>

        <p key={`${shown}${text}`} id={`${id}-msg`} role={bad ? "alert" : undefined} className={`admin-swap mt-2 flex items-start gap-1.5 text-xs leading-5 ${tone.className}`}>
          <MsgIcon className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${tone.spin && !keyboard ? "animate-spin" : ""}`} aria-hidden="true" />
          {text}
        </p>

        {/* شرایط نام تازه، زنده با تایپ (همان تیک‌های قوانین رمز) */}
        <div className="acc-panel mt-4">
          <p className="text-xs font-semibold text-gray-700">شرایط نام کاربری تازه</p>
          <ul className="mt-2.5 space-y-2">
            <Rule ok={Boolean(typed) && USERNAME.test(typed)}>فقط حروف انگلیسی، عدد و خط زیر (_)</Rule>
            <Rule ok={Boolean(typed) && typed !== current}>با نام کاربری فعلی فرق دارد</Rule>
            <Rule ok={shown === "ok"}>کس دیگری آن را ندارد</Rule>
          </ul>
        </div>

        <div className="mt-auto flex flex-wrap items-center justify-between gap-3 pt-4">
          {shown === "ok" ? (
            <span className="acc-swapchip">
              <bdi dir="ltr">@{current}</bdi>
              <ArrowLeft className="acc-swapchip-arrow h-3.5 w-3.5" aria-label="به" />
              <bdi dir="ltr" className="text-brand-700">
                @{value.trim()}
              </bdi>
            </span>
          ) : (
            <span />
          )}
          <SaveButton busy={saving} done={done} disabled={shown !== "ok"} icon={Save} busyText="در حال ذخیره…">
            ذخیرهٔ نام کاربری
          </SaveButton>
        </div>
      </form>
    </AccCard>
  );
}
