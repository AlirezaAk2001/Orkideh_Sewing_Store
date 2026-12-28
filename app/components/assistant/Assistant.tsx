"use client";

import { useEffect, useId, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { usePathname } from "next/navigation";
import { Sparkles, X } from "lucide-react";
import { useAuth } from "@/lib/context";
import { tip } from "@/lib/tip";
import { ASSISTANT_NAME } from "@/lib/assistant/config";
import OrkiMark from "./OrkiMark";
import { useAssistant } from "./useAssistant";
import "./assistant.css";

// ویجت «اُرکی»، دستیار هوشمند فروشگاه: دکمهٔ گرد گوشهٔ پایین سمت راست همهٔ صفحه‌های فروشگاه (ConditionalLayout) و پنل گفتگو که با اولین باز شدن بار می‌شود.
// برای مدیر و صفحهٔ تعمیرات نمایش داده نمی‌شود. نوارهای چسبیده به پایین صفحه (نوار خرید صفحهٔ محصول و داک موبایل پروفایل) ویژگی data-bottom-bar دارند و
// دکمه و پنل به اندازهٔ ارتفاع آن‌ها بالا می‌روند تا رویشان ننشینند (--oa-lift).

const ChatPanel = dynamic(() => import("./ChatPanel"), { ssr: false });
const preload = () => import("./ChatPanel");

const GREETED_KEY = "orki:greeted"; // پیام خوش‌آمد کنار دکمه در هر نشست فقط یک بار
const GREET_AFTER_MS = 6000;
const GREET_FOR_MS = 12000;

const fa = (n) => Number(n).toLocaleString("fa-IR");
const isPhone = () => window.matchMedia("(max-width: 40rem)").matches;

export default function Assistant({ children }: React.PropsWithChildren) {
  const pathname = usePathname();
  const { currentUser, loading } = useAuth();
  const hidden = pathname === "/maintenance" || Boolean(currentUser?.is_admin);
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [greet, setGreet] = useState(false);
  const launchRef = useRef(null);
  const panelId = useId();
  const titleId = useId();
  const bot = useAssistant({ open, userId: currentUser?.id ?? null, active: !loading && !hidden });
  const lift = useBottomLift(pathname, hidden);
  useEffect(() => {
    if (hidden) return;
    const review = (event: CustomEvent) => {
      if (event.detail?.open) {
        setGreet(false);
        setMounted(true);
        setOpen(true);
      }
    };
    window.addEventListener("orki:review", review);
    return () => window.removeEventListener("orki:review", review);
  }, [hidden]);

  const show = () => {
    setGreet(false);
    setMounted(true);
    setOpen(true);
    try {
      sessionStorage.setItem(GREETED_KEY, "1");
    } catch {
      // حالت خصوصی مرورگر
    }
  };

  // بستن از داخل پنل (دکمهٔ بستن یا Esc): فوکوس به دکمهٔ ویجت برمی‌گردد (روی گوشی دکمه زیر پنل پنهان بود و فوکوس لازم نیست)
  const close = () => {
    setOpen(false);
    if (!isPhone()) launchRef.current?.focus({ preventScroll: true });
  };

  // پیام خوش‌آمد: چند ثانیه بعد از ورود به سایت، فقط یک بار در هر نشست و فقط اگر مشتری هنوز اُرکی را باز نکرده است
  useEffect(() => {
    if (hidden || loading) return undefined;
    try {
      if (sessionStorage.getItem(GREETED_KEY)) return undefined;
    } catch {
      return undefined;
    }
    const on = setTimeout(() => {
      setGreet(true);
      try {
        sessionStorage.setItem(GREETED_KEY, "1");
      } catch {
        // حالت خصوصی مرورگر
      }
    }, GREET_AFTER_MS);
    return () => clearTimeout(on);
  }, [hidden, loading]);

  useEffect(() => {
    if (!greet) return undefined;
    const off = setTimeout(() => setGreet(false), GREET_FOR_MS);
    return () => clearTimeout(off);
  }, [greet]);

  // روی گوشی پنل تمام‌صفحه است: صفحهٔ زیرش اسکرول نمی‌شود
  useEffect(() => {
    if (!open || !isPhone()) return undefined;
    const root = document.documentElement;
    const before = root.style.overflow;
    root.style.overflow = "hidden";
    return () => {
      root.style.overflow = before;
    };
  }, [open]);

  // رفتن به صفحهٔ مدیریت یا تعمیرات: پنل بسته می‌شود
  useEffect(() => {
    if (hidden) setOpen(false);
  }, [hidden]);

  if (hidden) return children ?? null;

  const unread = open ? 0 : bot.unread;
  const label = open ? `بستن گفتگو با ${ASSISTANT_NAME}` : unread ? `${fa(unread)} پیام تازه در گفت‌وگو با ${ASSISTANT_NAME}` : `گفتگو با ${ASSISTANT_NAME}، دستیار هوشمند فروشگاه`;

  return (
    <div className="oa-root" dir="rtl" data-open={open || undefined} style={{ "--oa-lift": `${lift}px` }}>
      {mounted && <ChatPanel id={panelId} titleId={titleId} open={open} onClose={close} bot={bot} />}

      {greet && !open && (
        <div className="oa-greet" role="status">
          <button type="button" className="oa-greet-body btn-flat" onClick={show}>
            <b>
              <Sparkles aria-hidden="true" />
              سلام! من {ASSISTANT_NAME} هستم
            </b>
            <span>سؤالی دربارهٔ چرخ خیاطی، قیمت یا ارسال دارید؟ از من بپرسید.</span>
          </button>
          <button type="button" className="oa-greet-x btn-flat" onClick={() => setGreet(false)} aria-label="بستن پیام خوش‌آمد">
            <X aria-hidden="true" />
          </button>
        </div>
      )}

      <button
        ref={launchRef}
        type="button"
        className="oa-launch btn-flat"
        aria-label={label}
        aria-expanded={open}
        aria-controls={mounted ? panelId : undefined}
        {...tip(open ? undefined : unread ? label : `گفتگو با ${ASSISTANT_NAME}`, "left", 14)}
        onPointerEnter={preload}
        onFocus={preload}
        onClick={() => (open ? close() : show())}
      >
        <span className="oa-launch-ring" aria-hidden="true" />
        <span className="oa-launch-stitch" aria-hidden="true" />
        <span className="oa-launch-face" aria-hidden="true">
          <span className="oa-launch-mark">
            <OrkiMark size={44} mood={unread ? "happy" : "idle"} />
          </span>
          <span className="oa-launch-x">
            <X />
          </span>
        </span>
        {unread > 0 && (
          <span className="oa-badge" aria-hidden="true" />
        )}
      </button>
      {children}
    </div>
  );
}

// ارتفاع نوارهای چسبیده به پایین صفحه ([data-bottom-bar]) که دیده می‌شوند. نواری که پنهان است (display: none، aria-hidden، یا بیرون از صفحه با translate)
// یا به لبهٔ پایین نچسبیده (مثلاً داک پروفایل وقتی هنوز به جای چسبیدنش نرسیده) حساب نمی‌شود. با اسکرول، تغییر اندازه و عوض شدن ویژگی‌های نوار دوباره سنجیده می‌شود
// (یک بار در همان فریم و یک بار بعد از پایان گذار نوار)؛ نوارهایی که بعد از بارگذاری صفحه ساخته می‌شوند با دو بار جستجوی دوباره پیدا می‌شوند
function useBottomLift(pathname, hidden) {
  const [lift, setLift] = useState(0);
  useEffect(() => {
    if (hidden) return undefined;
    let bars = [];
    let frame = 0;
    let settle = 0;
    const measure = () => {
      frame = 0;
      const vh = window.innerHeight;
      let h = 0;
      for (const el of bars) {
        if (!el.isConnected || el.getAttribute("aria-hidden") === "true") continue;
        const r = el.getBoundingClientRect();
        if (!r.height || r.top >= vh || r.bottom < vh - 40) continue;
        h = Math.max(h, vh - r.top);
      }
      setLift(Math.round(h));
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(measure);
      clearTimeout(settle);
      settle = window.setTimeout(measure, 350);
    };
    const observer = new MutationObserver(schedule);
    const collect = () => {
      bars = [...document.querySelectorAll("[data-bottom-bar]")];
      observer.disconnect();
      for (const el of bars) observer.observe(el, { attributes: true, attributeFilter: ["class", "style", "aria-hidden", "hidden"] });
      schedule();
    };
    collect();
    const again = [setTimeout(collect, 600), setTimeout(collect, 2000)];
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(settle);
      again.forEach(clearTimeout);
      observer.disconnect();
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };
  }, [pathname, hidden]);
  return hidden ? 0 : lift;
}
