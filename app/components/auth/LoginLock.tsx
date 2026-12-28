"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight, CheckCheck, ChevronLeft, KeyRound, MessagesSquare } from "lucide-react";
import toast from "react-hot-toast";
import { guestKey } from "../assistant/useAssistant";
import OrkiMark from "../assistant/OrkiMark";
import "./login-lock.css";

type Clock = { until: number; serverNow: number; hours: number };
type Restriction = { ticket: string; lock: Clock; sent?: boolean };
const key = "orki:login-lock";
const reviewEvent = (detail: { open?: boolean; ended?: boolean; send?: (text: string) => Promise<boolean> }) =>
  window.dispatchEvent(new CustomEvent("orki:review", { detail }));

export function rememberLock(ticket?: string) {
  try {
    if (ticket) sessionStorage.setItem(key, ticket);
    else sessionStorage.removeItem(key);
  } catch { /* مرورگر بدون ذخیره‌سازی هم می‌تواند وضعیت فعلی را نشان بدهد */ }
}

async function request(ticket: string, text?: string, signal?: AbortSignal): Promise<Omit<Restriction, "ticket"> | null> {
  const response = await fetch("/api/auth/lockout", {
    method: text ? "POST" : "GET", signal, cache: "no-store",
    headers: { Authorization: "Bearer " + ticket, "x-orki-guest": guestKey(), "Content-Type": "application/json" },
    body: text ? JSON.stringify({ text }) : undefined,
  });
  if (response.status === 410) return null;
  const data = await response.json();
  if (!response.ok) throw new Error(data?.error || "ارتباط با فروشگاه برقرار نشد.");
  return data;
}

export function useLoginLock() {
  const [restriction, setRestriction] = useState<Restriction | null>(null);
  const showLock = (data: Restriction) => {
    rememberLock(data.ticket);
    setRestriction({ ticket: data.ticket, lock: data.lock });
  };
  const dismiss = useCallback((ended = false) => {
    rememberLock();
    setRestriction(null);
    if (ended) {
      reviewEvent({ ended: true });
      toast.success("می‌توانید دوباره برای ورود تلاش کنید.");
    }
  }, []);

  useEffect(() => {
    let ticket: string;
    try { ticket = sessionStorage.getItem(key); } catch { return; }
    if (!ticket) return;
    const controller = new AbortController();
    request(ticket, undefined, controller.signal).then(result => {
      if (controller.signal.aborted || sessionStorage.getItem(key) !== ticket) return;
      if (result) setRestriction({ ...result, ticket });
      else rememberLock();
    }).catch(() => { /* کنترل ورود در هر صورت روی سرور انجام می‌شود */ });
    return () => controller.abort();
  }, []);
  return { restriction, showLock, dismiss };
}

const remaining = (clock: Clock) => Math.max(0, clock.until - clock.serverNow);
const digits = (n: number) => n.toLocaleString("fa-IR", { minimumIntegerDigits: 2 });

export default function LoginLock({ restriction, dismiss }: {
  restriction: Restriction; dismiss: (ended?: boolean) => void;
}) {
  const { ticket, lock } = restriction;
  const [left, setLeft] = useState(() => Math.ceil(remaining(lock) / 1000));
  const [sent, setSent] = useState(!!restriction.sent);
  const [sending, setSending] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const submission = useRef<AbortController | null>(null);

  useEffect(() => {
    heading.current?.focus();
    const controller = new AbortController();
    let deadline = performance.now() + remaining(lock);
    let checking = false;
    const tick = () => {
      const seconds = Math.max(0, Math.ceil((deadline - performance.now()) / 1000));
      setLeft(seconds);
      if (!seconds && !checking) void sync();
    };
    const sync = async () => {
      if (document.hidden || checking) return;
      checking = true;
      try {
        const data = await request(ticket, undefined, controller.signal);
        if (controller.signal.aborted) return;
        if (!data || !remaining(data.lock)) return dismiss(true);
        deadline = performance.now() + remaining(data.lock);
        if (data.sent) {
          setSent(true);
          reviewEvent({});
        }
        tick();
      } catch {
        // در قطع اتصال از ارسال درخواست در هر ثانیه پس از رسیدن شمارنده به صفر جلوگیری شود.
        if (!controller.signal.aborted && performance.now() >= deadline) dismiss();
      }
      finally { checking = false; }
    };
    const timer = setInterval(tick, 1000);
    const poll = setInterval(sync, 15000);
    document.addEventListener("visibilitychange", sync);
    window.addEventListener("online", sync);
    return () => {
      controller.abort();
      submission.current?.abort();
      reviewEvent({});
      clearInterval(timer);
      clearInterval(poll);
      document.removeEventListener("visibilitychange", sync);
      window.removeEventListener("online", sync);
    };
  }, [ticket, lock, dismiss]);

  const send = async (text: string) => {
    if (submission.current) return false;
    setSending(true);
    const controller = new AbortController();
    submission.current = controller;
    try {
      const result = await request(ticket, text.trim(), controller.signal);
      if (controller.signal.aborted) return false;
      if (!result) {
        dismiss(true);
        return false;
      }
      setSent(true);
      return true;
    } catch (err) {
      if (!controller.signal.aborted) toast.error(err instanceof TypeError ? "اتصال برقرار نشد. دوباره تلاش کنید." : err.message);
      return false;
    } finally {
      submission.current = null;
      setSending(false);
    }
  };

  const values = [Math.floor(left / 3600), Math.floor(left / 60) % 60, left % 60];
  const duration = lock.hours.toLocaleString("fa-IR");
  return <section className="login-lock" dir="rtl" aria-labelledby="lock-heading">
    <div className="ll-emblem" aria-hidden="true">
      <svg viewBox="0 0 40 40" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
        <path className="ll-shackle" d="M13 18v-4a7 7 0 0 1 14 0v4" />
        <rect x="8" y="18" width="24" height="16" rx="4" fill="white" fillOpacity=".1" />
        <circle cx="20" cy="25" r="2.3" fill="currentColor" stroke="none" />
        <path d="M20 26v2.5" strokeWidth="2" />
        <path className="ll-click" d="M30 13l1-3m2 5 3-2m-2 5h3" strokeWidth="1.6" />
      </svg>
    </div>
    <h1 id="lock-heading" ref={heading} tabIndex={-1}>ورود موقتاً مسدود شد</h1>
    <p className="ll-reason">رمز عبور این حساب ۳ بار پیاپی اشتباه وارد شده است. برای محافظت از حساب، ورود به مدت <b>{duration} ساعت</b> مسدود شد.</p>

    <div className="ll-clock">
      <p>زمان باقی‌مانده تا رفع خودکار مسدودی</p>
      <div className="ll-time" dir="ltr" role="timer" aria-live="off">
        {values.map((n, i) => <div key={i}><strong>{digits(n)}</strong><small>{["ساعت", "دقیقه", "ثانیه"][i]}</small></div>)}
      </div>
      <div className="ll-track" aria-hidden="true"><span style={{ transform: "scaleX(" + Math.min(1, left / (lock.hours * 3600)) + ")" }}/></div>
    </div>

    <div className="ll-orki">
      <div className="flex items-center gap-2">
        <OrkiMark size={39} mood={sent ? "happy" : sending ? "think" : "idle"}/>
        <h2>{sent ? "درخواست به مدیر رسید" : "زودتر به حسابتان نیاز دارید؟"}</h2>
      </div>
      {sent ? <>
        <p role="status">پیام شما و دلیل مسدودی برای مدیر ارسال شد. پس از تأیید مدیر می‌توانید دوباره وارد شوید.</p>
        <button type="button" className="ll-action" onClick={() => reviewEvent({ open: true })}><CheckCheck size={18}/> پیگیری در گفت‌وگو با اُرکی</button>
      </> : <>
        <p>ماجرا را برای اُرکی توضیح دهید. رفع مسدودی پیش از پایان این زمان فقط با تأیید مدیر امکان‌پذیر است.</p>
        <button type="button" className="ll-action" onClick={() => reviewEvent({ open: true, send })}><MessagesSquare size={18}/>گفت‌وگو با اُرکی<ChevronLeft size={17}/></button>
      </>}
    </div>
    <div className="ll-foot">
      <button type="button" disabled={sending} onClick={() => dismiss()}><ArrowRight size={15}/> ورود با حساب دیگر</button>
      <Link href="/auth/forgot-password"><KeyRound size={15}/> بازیابی رمز عبور</Link>
    </div>
  </section>;
}
