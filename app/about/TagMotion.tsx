"use client";

import { useEffect, useRef, useState, type PointerEvent, type ReactNode } from "react";
import { useCountUp } from "../admin/_ui/useCountUp";

export default function TagMotion({ children }: { children: ReactNode }) {
  const scene = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const node = scene.current;
    if (!node) return;
    if (!("IntersectionObserver" in window)) {
      node.setAttribute("data-in", "");
      return;
    }
    // انیمیشنِ ورود فقط یک بار اجرا می‌شود. بیرون از دید، حرکات تکراری متوقف می‌شوند.
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.intersectionRatio >= .2) node.setAttribute("data-in", "");
      node.toggleAttribute("data-offscreen", !entry.isIntersecting);
    }, { threshold: [0, .2] });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  function follow(event: PointerEvent<HTMLDivElement>) {
    if (event.pointerType !== "mouse" || !window.matchMedia("(hover: hover) and (prefers-reduced-motion: no-preference)").matches) return;
    const node = event.currentTarget;
    const box = node.getBoundingClientRect();
    node.style.setProperty("--ab-x", String(2 * (event.clientX - box.left) / box.width - 1));
    node.style.setProperty("--ab-y", String(2 * (event.clientY - box.top) / box.height - 1));
  }

  return (
    <div className="ab-art" ref={scene} onPointerMove={follow} onPointerLeave={event => {
      event.currentTarget.style.removeProperty("--ab-x");
      event.currentTarget.style.removeProperty("--ab-y");
    }}>
      {children}
    </div>
  );
}

const numbers = new Intl.NumberFormat("fa-IR");

export function TagStat({ count, label, index, children }: {
  count: number;
  label: string;
  index: number;
  children: ReactNode;
}) {
  const [started, setStarted] = useState(false);
  const number = useCountUp(count, { run: started, duration: 540 });
  const final = numbers.format(count);

  return (
    <div className="ab-stat" style={{ "--i": index }} onAnimationStart={event => {
      if (event.target === event.currentTarget) setStarted(true);
    }}>
      <dt>{children}{label}</dt>
      <dd>
        <span className="sr-only">{final}</span>
        <span aria-hidden="true">{started ? numbers.format(Math.round(number)) : final}</span>
      </dd>
    </div>
  );
}
