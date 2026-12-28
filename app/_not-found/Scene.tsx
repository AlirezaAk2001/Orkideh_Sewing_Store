"use client";

import type { PointerEvent, ReactNode } from "react";

// حرکت فقط روی تزئینات است. محدودهٔ لینک‌ها با جای ماوس تغییر نمی‌کند.
export default function Scene({ children }: { children: ReactNode }) {
  function follow(event: PointerEvent<HTMLDivElement>) {
    if (event.pointerType !== "mouse" || !window.matchMedia("(prefers-reduced-motion: no-preference) and (hover: hover)").matches) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width - .5) * 32;
    const y = ((event.clientY - rect.top) / rect.height - .5) * 22;
    event.currentTarget.style.setProperty("--dx", x + "px");
    event.currentTarget.style.setProperty("--dy", y + "px");
  }

  return (
    <div className="n4" dir="rtl" onPointerMove={follow} onPointerLeave={event => {
      event.currentTarget.style.removeProperty("--dx");
      event.currentTarget.style.removeProperty("--dy");
    }}>
      {children}
    </div>
  );
}
