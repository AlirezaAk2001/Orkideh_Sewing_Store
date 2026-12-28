"use client";

import { useId } from "react";

// چهرهٔ «اُرکی»: گل ارکیدهٔ صورتی (سه کاسبرگ، دو گلبرگ پهن و لبهٔ بنفش) با صورتکی سفید وسطش. حرکت‌ها در assistant.css:
// idle = گلبرگ‌ها آرام تاب می‌خورند و چشم‌ها هر چند ثانیه پلک می‌زنند، think = گلبرگ‌ها دور صورت می‌چرخند و نگاه بالا می‌رود (اُرکی در حال فکر کردن)،
// happy = یک جهش کوچک. هر تکه در یک <g> جداست تا transform خود SVG (چرخش هر گلبرگ) با انیمیشن CSS قاطی نشود
export default function OrkiMark({ size = 40, mood = "idle", className = "" }: { size?: number; mood?: string; className?: string }) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, "");
  return (
    <svg viewBox="0 0 64 64" width={size} height={size} className={`oa-mark ${className}`} data-mood={mood} aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id={`${id}s`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fce7f3" />
          <stop offset="1" stopColor="#f472b6" />
        </linearGradient>
        <linearGradient id={`${id}p`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fbcfe8" />
          <stop offset="0.55" stopColor="#f472b6" />
          <stop offset="1" stopColor="#db2777" />
        </linearGradient>
        <linearGradient id={`${id}l`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#d946ef" />
          <stop offset="1" stopColor="#7e22ce" />
        </linearGradient>
        <radialGradient id={`${id}f`} cx="0.42" cy="0.38" r="0.7">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="1" stopColor="#fdf2f8" />
        </radialGradient>
      </defs>
      <g className="oa-mark-petals">
        <g className="oa-mark-sepal">
          <ellipse cx="32" cy="14.5" rx="7.5" ry="12.5" fill={`url(#${id}s)`} />
        </g>
        <g className="oa-mark-sepal" style={{ "--d": "-0.6s" }}>
          <ellipse cx="32" cy="14.5" rx="7" ry="12" fill={`url(#${id}s)`} transform="rotate(128 32 32)" />
        </g>
        <g className="oa-mark-sepal" style={{ "--d": "-1.2s" }}>
          <ellipse cx="32" cy="14.5" rx="7" ry="12" fill={`url(#${id}s)`} transform="rotate(-128 32 32)" />
        </g>
        <g className="oa-mark-petal" data-side="l">
          <ellipse cx="17.5" cy="28.5" rx="12" ry="10.5" fill={`url(#${id}p)`} transform="rotate(-18 17.5 28.5)" />
        </g>
        <g className="oa-mark-petal" data-side="r">
          <ellipse cx="46.5" cy="28.5" rx="12" ry="10.5" fill={`url(#${id}p)`} transform="rotate(18 46.5 28.5)" />
        </g>
        <g className="oa-mark-lip">
          <path d="M25 41.5C25 36.5 39 36.5 39 41.5C39 48 34.5 52.5 32 52.5C29.5 52.5 25 48 25 41.5Z" fill={`url(#${id}l)`} />
        </g>
      </g>
      <g className="oa-mark-face">
        <circle cx="32" cy="32" r="9.2" fill={`url(#${id}f)`} />
        <g className="oa-mark-eyes">
          <ellipse cx="28.7" cy="30.8" rx="1.45" ry="1.95" fill="#4a044e" />
          <ellipse cx="35.3" cy="30.8" rx="1.45" ry="1.95" fill="#4a044e" />
        </g>
        {mood === "lost" && (
          <g className="oa-lost" fill="none" stroke="#4a044e" strokeLinecap="round">
            <path d="M26.6 28.1L29.3 27M34.7 27L37.4 28.1" />
            <path className="oa-frown" d="M30 36.2Q32 34.4 34 36.2" strokeWidth="1.25" />
            <ellipse className="oa-gasp" cx="32" cy="35.5" rx="1.1" ry="1.55" fill="#4a044e" />
          </g>
        )}
        <path className="oa-smile" d="M29.2 34.9Q32 37.5 34.8 34.9" fill="none" stroke="#4a044e" strokeWidth="1.35" strokeLinecap="round" />
        <circle cx="26.4" cy="34.2" r="1.35" fill="#f9a8d4" opacity="0.85" />
        <circle cx="37.6" cy="34.2" r="1.35" fill="#f9a8d4" opacity="0.85" />
      </g>
    </svg>
  );
}
