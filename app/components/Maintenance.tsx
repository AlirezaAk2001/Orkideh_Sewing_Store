"use client";

import { useEffect, useRef, useState, type MouseEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { animate, motion, useReducedMotion, useSpring } from "framer-motion";
import {
  ArrowLeft, ChartNoAxesCombined, CheckCheck, CircleCheckBig, Clock3, Headset, Mail, MailOpen,
  RefreshCw, Scissors, Spool, Timer, Wrench,
} from "lucide-react";
import { BiPhoneCall, BiSolidPhone } from "react-icons/bi";
import { STORE } from "@/lib/contact";
import { parseMaintenanceInfo, type MaintenanceInfo } from "@/lib/maintenance-shared";
import RepairScene from "./RepairScene";
import "./maintenance.css";

type Phase = "working" | "finishing" | "done";
type Props = { initialInfo: MaintenanceInfo; initialOn: boolean };
const POLL_MS = 5000;
const FINISH_MS = 4200;

// درصد صد به تنهایی به معنای پایان تعمیرات نیست. تغییر وضعیت را خود مدیر اعلام می‌کند.
function useMaintenance({ initialInfo, initialOn }: Props) {
  const router = useRouter();
  const [info, setInfo] = useState(initialInfo);
  const [phase, setPhase] = useState<Phase>("working");

  useEffect(() => {
    let active = initialOn;
    let finishing = false;
    let timer: ReturnType<typeof setTimeout>;
    let reveal: ReturnType<typeof setTimeout>;
    const controller = new AbortController();
    const { signal } = controller;

    async function check() {
      let delay = POLL_MS;
      try {
        const response = await fetch("/api/maintenance", { cache: "no-store", signal });
        if (response.ok) {
          const data = await response.json();
          if (signal.aborted) return;
          if (data?.on === true) {
            active = true;
            finishing = false;
            clearTimeout(reveal);
            setPhase("working");
            const next = parseMaintenanceInfo(data.info);
            if (next) setInfo(prev => prev.status === next.status && prev.percent === next.percent &&
              prev.estimate === next.estimate ? prev : next);
          } else if (data?.on === false) {
            // پیش از بازگشت خودکار یک بار دیگر باز بودن فروشگاه را بررسی می‌کنیم.
            if (!active || finishing) {
              router.replace("/");
              return;
            }
            finishing = true;
            setPhase("finishing");
            const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
            reveal = setTimeout(() => setPhase("done"), reduced ? 0 : 850);
            delay = FINISH_MS;
          }
        }
      } catch {
        // در قطع ارتباط، آخرین اطلاعات معتبر روی صفحه می‌ماند.
      }
      if (!signal.aborted) timer = setTimeout(check, delay);
    }

    void check();
    return () => {
      controller.abort();
      clearTimeout(timer);
      clearTimeout(reveal);
    };
  }, [router, initialOn]);

  return { info, phase };
}

const fa = (n: number) => n.toLocaleString("fa-IR");

function Progress({ target, done }: { target: number; done: boolean }) {
  const [percent, setPercent] = useState(0);
  const shown = useRef(0);
  const reduce = useReducedMotion();

  useEffect(() => {
    if (reduce) {
      shown.current = target;
      setPercent(target);
      return;
    }
    const controls = animate(shown.current, target, {
      duration: .8, ease: "easeOut",
      onUpdate: value => {
        shown.current = value;
        setPercent(Math.round(value));
      },
    });
    return () => controls.stop();
  }, [target, reduce]);

  return (
    <div className="mt-progress" style={{ "--filled": percent + "%" }}
      data-range={percent <= 50 ? "start" : percent <= 65 ? "middle" : "end"}
      role="progressbar" aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100}
      aria-label="پیشرفت به‌روزرسانی" aria-valuetext={fa(percent) + " درصد"}>
      <div className="mt-progress-caption">
        <span>{done ? <CheckCheck /> : <ChartNoAxesCombined />}پیشرفت عملیات</span>
        <b dir="ltr">{fa(percent)}٪</b>
      </div>
      <div className="mt-rail" dir="ltr"><div className="mt-fill vbar-stripes" /></div>
    </div>
  );
}

function Support() {
  const [phonePressed, setPhonePressed] = useState(false);
  const releasePhone = () => setPhonePressed(false);

  return (
    <section className="mt-support mt-enter" aria-labelledby="mt-support-title">
      <div className="mt-contact-intro">
        <span className="mt-icon"><Headset /></span>
        <div>
          <h2 id="mt-support-title">به پشتیبانی نیاز دارید؟</h2>
          <p>برای پیگیری سفارش یا پرسش فوری با ما تماس بگیرید.</p>
        </div>
      </div>
      <div className="mt-actions">
        <a
          className="mt-phone"
          href="tel:+989024009061"
          data-pressed={phonePressed || undefined}
          onPointerDown={event => {
            if (event.pointerType !== "mouse") setPhonePressed(true);
          }}
          onPointerUp={releasePhone}
          onPointerCancel={releasePhone}
          onLostPointerCapture={releasePhone}
          onBlur={releasePhone}
        >
          <span className="mt-phone-face">
            <BiSolidPhone aria-hidden="true" /><BiPhoneCall aria-hidden="true" />
            تماس تلفنی
          </span>
        </a>
        <a className="mt-email" href={"mailto:" + STORE.email}>
          <span aria-hidden="true"><Mail /><MailOpen /></span>ارسال ایمیل
        </a>
      </div>
    </section>
  );
}

export default function MaintenancePage(props: Props) {
  const { phase, info } = useMaintenance(props);
  return <MaintenanceView phase={phase} info={info} />;
}

// پیش‌نمایش پنل فقط نمای صفحه را استفاده می‌کند و پایش وضعیت و تغییر مسیر ندارد.
export function MaintenanceView({ phase, info }: { phase: Phase; info: MaintenanceInfo }) {
  const done = phase === "done";
  const reduce = useReducedMotion();
  const x = useSpring(0, { stiffness: 65, damping: 20 });
  const y = useSpring(0, { stiffness: 65, damping: 20 });
  const move = (e: MouseEvent<HTMLDivElement>) => {
    if (reduce || done) return;
    const rect = e.currentTarget.getBoundingClientRect();
    x.set(((e.clientX - rect.left) / rect.width - .5) * 24);
    y.set(((e.clientY - rect.top) / rect.height - .5) * 17);
  };

  return (
    <div className="mt-page" data-phase={phase} dir="rtl" onMouseMove={move}
      onMouseLeave={() => { x.set(0); y.set(0); }}>
      <svg className="mt-threads" aria-hidden="true" viewBox="0 0 1440 800" preserveAspectRatio="none" fill="none">
        <path d="M-25 210Q160-85 470 123T1130 74Q1330-50 1500 112" />
        <path d="M-30 655C214 494 350 880 668 708S1050 613 1150 703S1470 780 1510 544" />
      </svg>
      <div className="mt-layout">
        <motion.div className="mt-art" aria-hidden="true" style={{ x, y }}>
          <RepairScene />
        </motion.div>
        <article className="mt-panel" aria-labelledby="mt-title">
          <div className="mt-brand mt-enter"><Spool />{STORE.name}<span /><Scissors /></div>
          <header className="mt-intro mt-enter" aria-live="polite">
            <div className="mt-heading">
              <span className="mt-icon">{done ? <CircleCheckBig /> : <RefreshCw />}</span>
              <h1 id="mt-title">{done ? "به‌روزرسانی با موفقیت انجام شد!" : <>در حال <span>به‌روزرسانی</span> سایت</>}</h1>
            </div>
            <p>{done ? "فروشگاه آماده است. تا چند لحظهٔ دیگر به صفحهٔ اصلی برمی‌گردید." :
              "برای بهبود تجربهٔ خرید در حال به‌روزرسانی فروشگاه هستیم. پس از پایان کار به‌صورت خودکار به فروشگاه برمی‌گردید."}</p>
          </header>
          <section className="mt-status mt-enter" aria-label="وضعیت به‌روزرسانی فروشگاه">
            <div className="mt-details">
              <div>
                <span className="mt-icon">{done ? <CircleCheckBig /> : <Wrench />}</span>
                <dl>
                  <dt>وضعیت فعلی</dt>
                  <dd><span className="mt-pill"><i />{done ? "تکمیل شد" : info.status}</span></dd>
                </dl>
              </div>
              <div>
                <span className="mt-icon">{done ? <Clock3 /> : <Timer />}</span>
                <dl>
                  <dt>زمان تخمینی</dt>
                  <dd>{done ? "پایان یافت" : info.estimate}</dd>
                </dl>
              </div>
            </div>
            <Progress target={phase === "working" ? info.percent : 100} done={done} />
          </section>
          <Support />
          <footer className="mt-thanks mt-enter">
            {done ? <Link href="/" prefetch={false}>ورود به فروشگاه <ArrowLeft /></Link> :
              <>از شکیبایی شما سپاسگزاریم <span>تیم ارکیده</span></>}
          </footer>
        </article>
      </div>
    </div>
  );
}