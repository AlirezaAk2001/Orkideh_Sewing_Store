"use client";

import { useEffect, useRef, useState } from "react";
import toast from "react-hot-toast";
import axios from "axios";
import Avatar from "@/app/components/Avatar";
import { PasswordGuide, RuleBox, usernameRegex, usernameRules } from "@/app/components/auth/AccountRules";
import { useAuth } from "@/lib/context";
import { KeyboardFeedback, useLatinInput, usePasswordInput } from "@/app/components/auth/LatinInput";
import { evaluatePassword } from "@/lib/passwordStrength";
import AvatarPicker from "./AvatarPicker";
import { Ic } from "./icons";
import { dateFa, fa } from "./format";
import { FL, HeadChip, ViewHead } from "./parts";

const CHECK_DELAY = 600;
const ltr: React.CSSProperties = { direction: "ltr", textAlign: "right" };
// نام کاربری از چپ نوشته و نشان داده می‌شود (رمزها همان ltr بالا را می‌گیرند)
const ltrLeft: React.CSSProperties = { direction: "ltr", textAlign: "left" };

// نام کاربری: همان قواعد قبلی (حروف و عدد و _)؛ بعد از ۰٫۶ ثانیه توقف تایپ، آزاد بودنش از سرور پرسیده می‌شود.
// state: idle | same | bad | checking | ok
function UsernameCard() {
  const { currentUser, updateUser } = useAuth();
  const current = currentUser?.username ?? "";
  const [value, setValue] = useState(current);
  const [state, setState] = useState("idle");
  const [msg, setMsg] = useState("");
  const [saving, setSaving] = useState(false);
  const ticket = useRef(0);

  // اگر کاربر دیرتر از اولین رندر رسید، نام فعلی را وقتی آمد در فیلد می‌گذاریم
  useEffect(() => {
    setValue((prev) => prev || current);
  }, [current]);

  useEffect(() => () => void (ticket.current += 1), []);

  const onChange = (raw) => {
    const v = raw.trim();
    setValue(raw);
    const mine = ++ticket.current;
    if (!v) {
      setState("bad");
      setMsg("نام کاربری نمی‌تواند خالی باشد.");
      return;
    }
    if (v === current) {
      setState("same");
      setMsg("این نام کاربری فعلی شماست.");
      return;
    }
    if (!usernameRegex.test(v)) {
      setState("bad");
      setMsg("نام کاربری فقط می‌تواند شامل حروف انگلیسی، اعداد و خط زیر (_) باشد.");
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
          setMsg("این نام کاربری آزاد است");
        }
      } catch {
        if (mine === ticket.current) {
          setState("idle");
          setMsg("");
        }
      }
    }, CHECK_DELAY);
  };

  const save = async (e) => {
    e.preventDefault();
    if (state !== "ok" || saving) return;
    setSaving(true);
    try {
      await updateUser({ username: value.trim() });
      toast.success("نام کاربری با موفقیت تغییر کرد.");
      setState("idle");
      setMsg("");
    } catch (error) {
      const taken = error.message?.includes("نام کاربری قبلاً ثبت شده است") || error.code === "P2002";
      if (taken) {
        setState("bad");
        setMsg("این نام کاربری قبلاً گرفته شده است.");
      } else toast.error(error.message || "تغییر نام کاربری انجام نشد.");
    }
    setSaving(false);
  };

  const { warningId, inputProps } = useLatinInput((e) => onChange(e.currentTarget.value));
  const tone = warningId ? "bad" : state === "ok" ? "ok" : state === "bad" ? "bad" : "";
  const conditions = usernameRules(value, current, state === "ok");
  return (
    <section className="tile scard rise" style={{ "--i": 3 }}>
      <h3>
        <span className="ib">
          <Ic n="user" />
        </span>
        نام کاربری
      </h3>
      <p className="sd">نام کاربری باید یکتا باشد؛ فقط حروف انگلیسی، عدد و _ مجاز است.</p>
      <form onSubmit={save} noValidate>
        {/* برچسب شناور: عنوان داخل باکس است و با فوکوس یا پر بودن روی لبه می‌رود؛ مثال (placeholder) بعد از کلیک دیده می‌شود. برچسب باید بعد از input بیاید (profile.css، کلاس fl) */}
        <div className="field fl">
          <div className={`inp at-in ${tone}`}>
            <Ic n="user" />
            <input
              id="un"
              value={value}
              {...inputProps}
              aria-invalid={tone === "bad" || undefined}
              placeholder="aaa_123"
              style={ltrLeft}
              autoComplete="off"
              spellCheck={false}
            />
            {/* @ پیشوندِ نمایشی است و جزو مقدار نیست؛ با پر بودن فیلد یا فوکوس دیده می‌شود (profile.css، .at) و باید بعد از input بیاید */}
            <span className="at" aria-hidden="true">
              @
            </span>
            <FL htmlFor="un">نام کاربری</FL>
          </div>
          <KeyboardFeedback warningId={warningId}>
            <div className={`hint ${tone}`}>{msg}</div>
          </KeyboardFeedback>
        </div>
        <RuleBox kind="username" rules={conditions} />
        <div className="sfoot">
          <button type="submit" className="btn btn-primary" disabled={state !== "ok" || saving}>
            {saving ? <Ic n="loader" className="spin" /> : <Ic n="check" />}
            {saving ? "در حال ذخیره…" : "ذخیرهٔ نام کاربری"}
          </button>
        </div>
      </form>
    </section>
  );
}

type PasswordFieldProps = {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  current?: boolean;
  tone?: string;
};

function PasswordField({ id, label, value, onChange, current = false, tone = "" }: PasswordFieldProps) {
  const { warningId, inputProps, shown, toggle } = usePasswordInput(value, onChange);

  return (
    <div className="field fl">
      <div className={`inp ${warningId ? "bad" : tone}`}>
        <Ic n="lock" />
        <input
          id={id}
          type={shown ? "text" : "password"}
          value={value}
          {...inputProps}
          aria-invalid={!!warningId || tone === "bad" || undefined}
          placeholder={current ? " " : "A@123456"}
          style={ltr}
          autoComplete={current ? "current-password" : "new-password"}
        />
        {!current && value.length > 0 && (
          <button
            type="button"
            className="ib-btn"
            style={{ width: 30, height: 30, boxShadow: "none" }}
            onMouseDown={(e) => e.preventDefault()}
            onClick={toggle}
            aria-controls={id}
            aria-label={`${shown ? "پنهان کردن" : "نمایش"} ${label}`}
          >
            <Ic n={shown ? "eyeOff" : "eye"} />
          </button>
        )}
        <FL htmlFor={id}>{label}</FL>
      </div>
      <KeyboardFeedback warningId={warningId} />
    </div>
  );
}

// رمز عبور: قوانین و قدرت از همان ارزیاب ثبت‌نام (lib/passwordStrength.ts)؛ دکمه فقط وقتی رمز جدید همهٔ قوانین را دارد، با تکرارش یکی است و رمز فعلی پر شده فعال می‌شود
function PasswordCard() {
  const [cur, setCur] = useState("");
  const [pw, setPw] = useState("");
  const [again, setAgain] = useState("");
  const [saving, setSaving] = useState(false);

  const strength = evaluatePassword(pw);
  const same = again.length > 0 && again === pw;
  const canSave = strength.valid && same && cur.length > 0 && !saving;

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
      const data = await res.json();
      if (!res.ok) toast.error(data.error || "تغییر رمز عبور انجام نشد.");
      else {
        toast.success("رمز عبور با موفقیت تغییر کرد.");
        setCur("");
        setPw("");
        setAgain("");
      }
    } catch {
      toast.error("خطا در ارتباط با سرور.");
    }
    setSaving(false);
  };

  return (
    <section className="tile scard rise" style={{ "--i": 4 }}>
      <h3>
        <span className="ib">
          <Ic n="keyRound" />
        </span>
        تغییر رمز عبور
      </h3>
      <p className="sd">برای امنیت بیشتر از رمزی قوی و منحصربه‌فرد استفاده کنید.</p>
      <form onSubmit={save} noValidate>
        <div className="form flf">
          <PasswordField id="pw0" label="رمز عبور فعلی" value={cur} onChange={setCur} current />
          <div className="row2 items-start">
            <PasswordField id="pw1" label="رمز عبور جدید" value={pw} onChange={setPw} />
            <PasswordField id="pw2" label="تکرار رمز جدید" value={again} onChange={setAgain} tone={again ? (same ? "ok" : "bad") : ""} />
          </div>
          <PasswordGuide strength={strength} heading="h4" />
        </div>
        <div className="sfoot">
          <button type="submit" className="btn btn-primary" disabled={!canSave}>
            {saving ? <Ic n="loader" className="spin" /> : <Ic n="keyRound" />}
            {saving ? "در حال تغییر…" : "تغییر رمز عبور"}
          </button>
        </div>
      </form>
    </section>
  );
}

// کارت «تغییر آواتار»: انتخاب‌گر آواتار (AvatarPicker). مداد کارت صورتی نمای کلی مستقیم به همین کارت می‌آید (tabIndex برای همین است: بعد از رسیدن، فوکوس روی کارت می‌نشیند)
function AvatarCard() {
  return (
    <section id="avatar-card" className="tile scard rise" style={{ "--i": 2 }} tabIndex={-1} aria-labelledby="avatar-title">
      <h3 id="avatar-title">
        <span className="ib">
          <Ic n="imageUp" />
        </span>
        تغییر آواتار
      </h3>
      {/* توضیح کلی («عکس خودتان یا یکی از طرح‌های فروشگاه؛ …») حالا داخل AvatarPicker است، بالای کارت «عکس شما» */}
      <AvatarPicker />
    </section>
  );
}

// تنظیمات حساب: کارت پروفایل (آواتار با پالس، ایمیل، تاریخ عضویت، تعداد سفارش‌ها و خروج) و کارت‌های آواتار، نام کاربری و رمز عبور
type SettingsViewProps = {
  user: ReturnType<typeof import("@/lib/context").useAuth>["currentUser"];
  placedOrders: number;
  onLogout: () => void;
};

export default function SettingsView({ user, placedOrders, onLogout }: SettingsViewProps) {
  return (
    <>
      {/* هر بخش یک چیپ، با همان آیکون عنوان کارتش پایین‌تر (آواتار: imageUp، نام کاربری: user، رمز عبور: lock) */}
      <ViewHead
        icon="sliders"
        title="تنظیمات حساب"
        sub={
          <>
            <HeadChip icon="imageUp">آواتار</HeadChip>
            <HeadChip icon="user">نام کاربری</HeadChip>
            <HeadChip icon="keyRound">رمز عبور</HeadChip>
          </>
        }
      />
      <div className="sgrid">
        <aside className="tile me-card rise" style={{ "--i": 1 }}>
          <div className="me-av">
            <Avatar value={user?.avatar} name={user?.name} size={100} label={user?.name || "حساب کاربری"} />
          </div>
          <h3>{user?.name}</h3>
          <div className="sub">
            <HeadChip icon="user" soft>
              <bdi dir="ltr">@{user?.username}</bdi>
            </HeadChip>
          </div>
          <div className="facts">
            <div className="fact">
              <Ic n="mail" />
              <span>ایمیل</span>
              <b>{user?.email}</b>
            </div>
            {user?.created_at && (
              <div className="fact">
                <Ic n="cal" />
                <span>عضویت از</span>
                <b style={{ direction: "rtl" }}>{dateFa(user.created_at)}</b>
              </div>
            )}
            {placedOrders != null && (
              <div className="fact">
                <Ic n="bag" />
                <span>سفارش‌های ثبت‌شده</span>
                <b className="fact-n" style={{ direction: "rtl" }}>
                  {fa(placedOrders)}
                </b>
              </div>
            )}
          </div>
          <button type="button" className="btn btn-soft-red" onClick={onLogout}>
            <Ic n="out" />
            خروج از حساب
          </button>
        </aside>
        <div className="scol">
          <AvatarCard />
          <UsernameCard />
          <PasswordCard />
        </div>
      </div>
    </>
  );
}
