"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowUpToLine } from "lucide-react";
import { scrollBehavior } from "@/lib/motion";
import { tip } from "@/lib/tip";
import "./back-to-top.css";

const LABEL = "بازگشت به بالای صفحه";
const REVEAL_AFTER_PX = 120;

export default function BackToTop({ mainRef }: { mainRef: React.RefObject<HTMLElement> }) {
  const ringRef = useRef(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const ring = ringRef.current;
    const root = document.scrollingElement;
    let frame = 0;

    function update() {
      frame = 0;
      const top = window.scrollY;
      const height = root.scrollHeight - root.clientHeight;
      const progress = height > 0 ? Math.min(1, Math.max(0, top / height)) : 0;

      ring.style.setProperty("--back-to-top-progress", `${progress * 100}%`);
      setVisible(top >= REVEAL_AFTER_PX);
    }

    function scheduleUpdate() {
      if (!frame) frame = requestAnimationFrame(update);
    }

    const observer = new ResizeObserver(scheduleUpdate);
    observer.observe(document.body);
    window.addEventListener("scroll", scheduleUpdate, { passive: true });
    window.addEventListener("resize", scheduleUpdate);
    scheduleUpdate();

    return () => {
      observer.disconnect();
      window.removeEventListener("scroll", scheduleUpdate);
      window.removeEventListener("resize", scheduleUpdate);
      cancelAnimationFrame(frame);
    };
  }, []);

  function goToTop() {
    mainRef.current?.focus({ preventScroll: true });
    window.scrollTo({ top: 0, behavior: scrollBehavior() });
  }

  return (
    <button
      type="button"
      className="back-to-top btn-flat"
      aria-label={LABEL}
      {...tip(LABEL, "left")}
      inert={!visible}
      data-visible={visible || undefined}
      onClick={goToTop}
    >
      <span ref={ringRef} className="back-to-top__ring" aria-hidden="true">
        <span className="back-to-top__icon">
          <ArrowUpToLine size={17} strokeWidth={2.25} />
        </span>
      </span>
    </button>
  );
}
