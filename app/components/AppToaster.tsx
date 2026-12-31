"use client";

import { useLayoutEffect, useRef } from "react";
import { resolveValue, toast, ToastBar, Toaster, type Toast } from "react-hot-toast";

const START_DELAY = 1500;
const END_DELAY = 1800;
const PIXELS_PER_SECOND = 45;

function AppToast({ item }: { item: Toast }) {
  const content = useRef<HTMLDivElement>(null);
  const { id, message, type, duration, visible, createdAt } = item;

  useLayoutEffect(() => {
    if (!visible || !content.current) return;
    // پیام سبد خرید متن و دکمه دارد. فقط قسمت متن حرکت می‌کند.
    const text = content.current.querySelector<HTMLElement>(".toast-text") ?? content.current;
    const mobile = window.matchMedia("(max-width: 40rem), (pointer: coarse)");
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    let timer: ReturnType<typeof setTimeout>;
    let frame = 0;
    let manual = false;

    function stop() {
      clearTimeout(timer);
      cancelAnimationFrame(frame);
    }

    function takeControl() {
      manual = true;
      stop();
    }

    // سه‌نقطه در Chrome بخش انتهایی متن را حتی پس از پیمایش پنهان می‌کند.
    function showOverflow() {
      text.style.textOverflow = text.scrollLeft === 0 ? "ellipsis" : "clip";
    }

    function measure() {
      stop();
      if (manual) return;
      text.scrollLeft = 0;
      showOverflow();
      const distance = text.scrollWidth - text.clientWidth;
      if (!mobile.matches || !text.clientWidth || distance <= 1) return;

      const travel = Math.max(600, Math.ceil(distance * 1000 / PIXELS_PER_SECOND));
      const elapsed = Date.now() - createdAt;
      const required = Math.max(START_DELAY, elapsed) + travel + END_DELAY;
      // تمدید با همان شناسه، تا زمان‌بندی و بستن پیام همچنان با خود کتابخانه باشد.
      if (duration < required) {
        const update = type === "blank" ? toast : toast[type];
        update(message, { id, duration: START_DELAY + travel + END_DELAY });
        return;
      }
      if (reduced.matches) return;

      timer = setTimeout(() => {
        const start = performance.now();
        function scroll(now: number) {
          const progress = Math.min(1, (now - start) / travel);
          // در ظرف راست‌به‌چپ شروع متن صفر و انتهای آن منفی است.
          text.scrollLeft = -distance * progress;
          if (progress < 1) frame = requestAnimationFrame(scroll);
        }
        frame = requestAnimationFrame(scroll);
      }, Math.max(0, START_DELAY - elapsed));
    }

    const observer = new ResizeObserver(measure);
    observer.observe(text);
    mobile.addEventListener("change", measure);
    reduced.addEventListener("change", measure);
    text.addEventListener("scroll", showOverflow, { passive: true });
    text.addEventListener("pointerdown", takeControl);
    text.addEventListener("wheel", takeControl, { passive: true });
    text.addEventListener("keydown", takeControl);
    return () => {
      stop();
      observer.disconnect();
      mobile.removeEventListener("change", measure);
      reduced.removeEventListener("change", measure);
      text.removeEventListener("scroll", showOverflow);
      text.removeEventListener("pointerdown", takeControl);
      text.removeEventListener("wheel", takeControl);
      text.removeEventListener("keydown", takeControl);
    };
  }, [id, message, type, duration, visible, createdAt]);

  const body = <div ref={content} className="toast-text">{resolveValue(message, item)}</div>;
  return <ToastBar toast={{ ...item, message: body }} />;
}

export default function AppToaster() {
  return (
    <Toaster
      position="top-center"
      toastOptions={{
        duration: 2500,
        className: "app-toast",
        style: {
          maxWidth: "100%",
          fontFamily: "Vazirmatn, sans-serif",
          direction: "rtl",
          borderRadius: "10px",
          fontSize: "14px",
        },
        error: { duration: 4000 },
      }}
    >
      {(item) => <AppToast item={item} />}
    </Toaster>
  );
}
