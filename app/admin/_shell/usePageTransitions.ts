"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { prefersReducedMotion } from "@/lib/motion";
import { NAVIGATE_EVENT, navigationHeld } from "./pageTransition";
import "./transition.css";

// اگر صفحهٔ مقصد تا این مدت آماده نشد (بار اول هر صفحه در npm run dev کامپایل می‌شود)، انیمیشن کنار گذاشته می‌شود تا صفحه یخ‌زده نماند؛
// صفحه بعداً با ورود معمولی خودش (admin-page-in) می‌آید
const WAIT_MS = 1200;

// چیزی که کلیک شد (کارت، دکمه یا ردیف سایدبار) به سربرگ صفحهٔ مقصد تبدیل می‌شود؛ آیکون‌های کوچک (مداد ویرایش، سایدبار جمع‌شده) این کار را نمی‌کنند،
// چون عکس ریزشان در کادر بزرگ سربرگ معنایی ندارد، و چیزی که بیرون از دید است هم همین‌طور
function morphSource(anchor) {
  const el = anchor.closest("[data-vt-card]") || anchor;
  const r = el.getBoundingClientRect();
  if (r.width < 96 || r.height < 36 || r.bottom < 0 || r.top > window.innerHeight) return null;
  return el;
}

const supported = () => typeof document.startViewTransition === "function" && !prefersReducedMotion();

// گذار نرم میان صفحه‌های پنل با View Transitions مرورگر، عیناً همان گذار بخش‌های پنل کاربری (استایل در transition.css): صفحهٔ فعلی کمی بالا می‌رود و محو می‌شود
// و صفحهٔ تازه نرم از پایین می‌آید و کارت‌هایش یکی‌یکی با کمی تاری وارد می‌شوند؛ سایدبار ثابت می‌ماند و کارت یا ردیفی که کلیک شد به سربرگ صفحهٔ مقصد تبدیل می‌شود.
// همهٔ لینک‌های داخلی پنل (سایدبار، کارت‌ها، دکمه‌ها) را خودش می‌گیرد، پس صفحه‌ها کاری لازم ندارند؛ رفتن از کد با navigate() در pageTransition.ts است.
// با «کاهش حرکت» یا مرورگر بی‌پشتیبانی رفتن معمولی انجام می‌شود. کلیک با Ctrl/Shift، تب جدید، لینک بیرونی و همان صفحه دست‌نخورده می‌ماند
export default function usePageTransitions(pathname) {
  const router = useRouter();
  const pending = useRef(null); // { resolve, morph }: گذاری که منتظر رسیدن صفحهٔ تازه است
  const current = useRef(0); // شمارهٔ آخرین گذار؛ کارهای گذار قبلیِ قطع‌شده به گذار تازه دست نمی‌زنند

  // صفحهٔ تازه در DOM نشست: سربرگش مقصد تبدیل می‌شود و مرورگر حالت تازه را می‌گیرد و انیمیشن را شروع می‌کند
  useEffect(() => {
    const p = pending.current;
    if (!p) return;
    pending.current = null;
    if (p.morph) {
      const head = document.querySelector<HTMLElement>("[data-vt-head]");
      if (head) head.style.viewTransitionName = "adm-morph";
    }
    p.resolve();
  }, [pathname]);

  useEffect(() => {
    const root = document.documentElement;
    const clear = () => {
      root.classList.remove("adm-vt");
      document.querySelectorAll<HTMLElement>("[data-vt-head], [data-vt-named]").forEach((el) => {
        el.style.viewTransitionName = "";
        el.removeAttribute("data-vt-named");
      });
    };

    const go = (href, anchor) => {
      if (!supported()) {
        router.push(href);
        return;
      }
      const id = ++current.current;
      clear(); // باقی‌ماندهٔ گذار قطع‌شدهٔ قبلی
      const morph = anchor ? morphSource(anchor) : null;
      root.classList.add("adm-vt");
      if (morph) {
        morph.style.viewTransitionName = "adm-morph";
        morph.setAttribute("data-vt-named", "");
      }

      const vt = document.startViewTransition(() => {
        if (morph) morph.style.viewTransitionName = "";
        return new Promise((resolve) => {
          pending.current = { resolve, morph: Boolean(morph) };
          router.push(href);
        });
      });

      const timer = setTimeout(() => {
        if (id !== current.current) return;
        vt.skipTransition();
        pending.current?.resolve();
        pending.current = null;
        clear();
      }, WAIT_MS);

      vt.updateCallbackDone.then(
        () => clearTimeout(timer),
        () => clearTimeout(timer)
      );
      vt.ready.catch(() => {});
      vt.finished
        .catch(() => {})
        .then(() => {
          if (id === current.current) clear();
        });
    };

    // فاز capture: پیش از کنترل‌کنندهٔ Link نکست، پس رفتن را همین‌جا با گذار انجام می‌دهیم و نکست دوباره نمی‌رود (defaultPrevented)
    const onClick = (event) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      if (navigationHeld() || !supported()) return;
      const anchor = event.target instanceof Element ? event.target.closest("a[href]") : null;
      if (!anchor || (anchor.target && anchor.target !== "_self") || anchor.hasAttribute("download") || anchor.getAttribute("aria-disabled") === "true") return;
      if (!anchor.closest(".admin-canvas")) return;
      const url = new URL(anchor.href, window.location.href);
      if (url.origin !== window.location.origin || !url.pathname.startsWith("/admin")) return;
      if (url.pathname === window.location.pathname && url.search === window.location.search) return;
      event.preventDefault();
      go(`${url.pathname}${url.search}${url.hash}`, anchor);
    };

    const onNavigate = (event) => {
      const href = event.detail?.href;
      if (typeof href === "string" && href) go(href, null);
    };

    document.addEventListener("click", onClick, true);
    window.addEventListener(NAVIGATE_EVENT, onNavigate);
    return () => {
      document.removeEventListener("click", onClick, true);
      window.removeEventListener(NAVIGATE_EVENT, onNavigate);
    };
  }, [router]);
}
