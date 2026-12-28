"use client";

import { useEffect, useRef, useState } from "react";
import toast from "react-hot-toast";
import axios from "axios";
import Avatar from "@/app/components/Avatar";
import { useAuth } from "@/lib/context";
import { NON_LATIN } from "@/lib/latinInput";
import { evaluatePassword, STRENGTH_LABELS } from "@/lib/passwordStrength";
import AvatarPicker from "./AvatarPicker";
import { Ic } from "./icons";
import { dateFa, fa } from "./format";
import { FL, HeadChip, ViewHead } from "./parts";

const usernameRegex = /^[a-zA-Z0-9_]+$/;
// حرف فارسی/عربی با کیبورد فارسی تایپ نمی‌شود (NON_LATIN در lib/latinInput.ts)؛ مقدار فیلد همان قبلی می‌ماند و زیر باکس خطای قرمز می‌آید
const KEYBOARD_MSG = "کیبورد را روی انگلیسی بگذارید؛ نام کاربری فقط می‌تواند حروف انگلیسی، عدد و خط زیر (_) داشته باشد.";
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
  const [keyboard, setKeyboard] = useState(false); // کاراکتر فارسی/عربی تایپ یا چسبانده شد و پذیرفته نشد
  const ticket = useRef(0);

  // اگر کاربر دیرتر از اولین رندر رسید، نام فعلی را وقتی آمد در فیلد می‌گذاریم
  useEffect(() => {
    setValue((prev) => prev || current);
  }, [current]);

  useEffect(() => () => void (ticket.current += 1), []);

  const onChange = (raw) => {
    // کیبورد فارسی (یا چسباندن متن فارسی): نوشته نمی‌شود و مقدار و وضعیت قبلی فیلد دست‌نخورده می‌ماند، فقط خطا نشان داده می‌شود
    if (NON_LATIN.test(raw)) {
      setKeyboard(true);
      return;
    }
    setKeyboard(false);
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

  const tone = keyboard ? "bad" : state === "ok" ? "ok" : state === "bad" ? "bad" : "";
  const typed = value.trim();
  // شرایط نام تازه، زنده با تایپ (همان تیک‌های قوانین رمز پایین‌تر؛ همان فهرست کارت نام کاربری تنظیمات حساب پنل مدیریت)
  const conditions = [
    { id: "chars", label: "فقط حروف انگلیسی، عدد و خط زیر (_)", ok: Boolean(typed) && usernameRegex.test(typed) },
    { id: "new", label: "با نام کاربری فعلی فرق دارد", ok: Boolean(typed) && typed !== current },
    { id: "free", label: "کس دیگری آن را ندارد", ok: state === "ok" && !keyboard },
  ];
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
            {/* onBeforeInput جلوی درج حرف فارسی را می‌گیرد تا مکان‌نما جابه‌جا نشود؛ onChange برای ورودی‌هایی است که قابل‌گرفتن نیستند (چسباندن، کیبورد گوشی) */}
            <input
              id="un"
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
          <div className={`hint ${tone}`}>{keyboard ? KEYBOARD_MSG : msg}</div>
        </div>
        <div className="rule-box">
          <p>شرایط نام کاربری تازه</p>
          <ul className="rules">
            {conditions.map((c) => (
              <li key={c.id} className={c.ok ? "ok" : ""}>
                <i>
                  <Ic n="check" />
                </i>
                <span>{c.label}</span>
                <span className="sr-only">{c.ok ? "برقرار است" : "برقرار نیست"}</span>
              </li>
            ))}
          </ul>
        </div>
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

// رمز عبور: قوانین و قدرت از همان ارزیاب ثبت‌نام (lib/passwordStrength.ts)؛ دکمه فقط وقتی رمز جدید همهٔ قوانین را دارد، با تکرارش یکی است و رمز فعلی پر شده فعال می‌شود
function PasswordCard() {
  const [cur, setCur] = useState("");
  const [pw, setPw] = useState("");
  const [again, setAgain] = useState("");
  const [show, setShow] = useState(false);
  const [saving, setSaving] = useState(false);

  const { level, rules, valid } = evaluatePassword(pw);
  const same = again.length > 0 && again === pw;
  const canSave = valid && same && cur.length > 0 && !saving;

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

  const type = show ? "text" : "password";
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
          <div className="field fl">
            <div className="inp">
              <Ic n="lock" />
              {/* بدون مثال: placeholder=" " فقط برای اینکه :placeholder-shown «پر بودن» را تشخیص بدهد */}
              <input id="pw0" type="password" value={cur} onChange={(e) => setCur(e.target.value)} placeholder=" " style={ltr} autoComplete="current-password" />
              <FL htmlFor="pw0">رمز عبور فعلی</FL>
            </div>
          </div>
          <div className="row2">
            <div className="field fl">
              <div className="inp">
                <Ic n="lock" />
                <input id="pw1" type={type} value={pw} onChange={(e) => setPw(e.target.value)} placeholder="A@123456" style={ltr} autoComplete="new-password" />
                <button type="button" className="ib-btn" style={{ width: 30, height: 30, boxShadow: "none" }} onClick={() => setShow((v) => !v)} aria-label={show ? "پنهان کردن رمز" : "نمایش رمز"}>
                  <Ic n={show ? "eyeOff" : "eye"} />
                </button>
                <FL htmlFor="pw1">رمز عبور جدید</FL>
              </div>
            </div>
            <div className="field fl">
              <div className={`inp ${again ? (same ? "ok" : "bad") : ""}`}>
                <Ic n="lock" />
                <input id="pw2" type={type} value={again} onChange={(e) => setAgain(e.target.value)} placeholder="A@123456" style={ltr} autoComplete="new-password" />
                <FL htmlFor="pw2">تکرار رمز جدید</FL>
              </div>
            </div>
          </div>
          <div>
            <div className="meter" data-l={level} aria-hidden="true">
              <i />
              <i />
              <i />
              <i />
            </div>
            <div className="hint" style={{ marginTop: 6 }}>
              {STRENGTH_LABELS[level] || "قدرت رمز عبور"}
            </div>
            <p className="rules-title">شرایط رمز عبور تازه</p>
            <ul className="rules">
              {rules.map((r) => (
                <li key={r.id} className={r.ok ? "ok" : ""}>
                  <i>
                    <Ic n="check" />
                  </i>
                  <span>
                    {r.label}
                    {r.symbols && (
                      <>
                        {" "}
                        <bdi dir="ltr">{r.symbols}</bdi>
                      </>
                    )}
                  </span>
                </li>
              ))}
            </ul>
          </div>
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
