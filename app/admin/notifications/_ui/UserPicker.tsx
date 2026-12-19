"use client";

import { useEffect, useId, useRef, useState } from "react";
import { BellRing, Loader2, Search, ShieldCheck, X } from "lucide-react";
import Avatar from "@/app/components/Avatar";
import { tip } from "@/lib/tip";
import { api } from "./shared";

const DELAY = 300;

// برچسب «اعلان مرورگر»: آیا این کاربر روی دستگاهی اعلان مرورگر را روشن کرده
function PushBadge({ on }) {
  return on ? (
    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 text-[11px] font-semibold leading-5 text-emerald-700 ring-1 ring-emerald-200">
      <BellRing className="h-3 w-3" aria-hidden="true" />
      اعلان مرورگر
    </span>
  ) : (
    <span className="inline-flex items-center rounded-full bg-gray-100 px-2 text-[11px] font-medium leading-5 text-gray-500">فقط داخل سایت</span>
  );
}

// انتخاب یک کاربر گیرنده: جست‌وجو (نام، نام کاربری یا ایمیل؛ ۰٫۳ ثانیه بعد از توقف تایپ) و فهرست نتایج با آواتار؛ کاربر انتخاب‌شده کارتی با دکمهٔ برداشتن می‌شود.
// ↓ و ↑ میان نتایج می‌روند و Enter انتخاب می‌کند
export default function UserPicker({ value, onChange, invalid }) {
  const [q, setQ] = useState("");
  const [results, setResults] = useState(null);
  const [busy, setBusy] = useState(false);
  const [active, setActive] = useState(0);
  const ticket = useRef(0);
  const inputRef = useRef(null);
  const id = useId();

  useEffect(() => () => void (ticket.current += 1), []);

  const search = (text) => {
    setQ(text);
    setActive(0);
    const mine = ++ticket.current;
    const term = text.trim();
    if (!term) {
      setResults(null);
      setBusy(false);
      return;
    }
    setBusy(true);
    setTimeout(async () => {
      if (mine !== ticket.current) return;
      try {
        const data = await api(`/api/admin/notifications/users?q=${encodeURIComponent(term)}`);
        if (mine === ticket.current) setResults(data.users ?? []);
      } catch {
        if (mine === ticket.current) setResults([]);
      }
      if (mine === ticket.current) setBusy(false);
    }, DELAY);
  };

  const pick = (user) => {
    onChange(user);
    setQ("");
    setResults(null);
  };

  if (value) {
    return (
      <div className="anf-picked admin-swap">
        <Avatar value={value.avatar} name={value.name} size={42} />
        <div className="min-w-0 flex-1">
          <p className="flex flex-wrap items-center gap-1.5 text-sm font-bold text-gray-900">
            <span className="truncate">{value.name}</span>
            {value.admin && <ShieldCheck className="h-4 w-4 text-brand-600" aria-label="مدیر" />}
          </p>
          <p className="flex flex-wrap items-center gap-2 text-xs text-gray-500">
            <bdi dir="ltr">@{value.username}</bdi>
            <PushBadge on={value.push} />
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            onChange(null);
            requestAnimationFrame(() => inputRef.current?.focus());
          }}
          aria-label="برداشتن کاربر"
          {...tip("انتخاب کاربر دیگر")}
          className="btn-flat grid h-9 w-9 shrink-0 cursor-pointer place-items-center rounded-xl text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-300"
        >
          <X className="h-[18px] w-[18px]" aria-hidden="true" />
        </button>
      </div>
    );
  }

  const list = results ?? [];
  const onKeyDown = (e) => {
    if (!list.length) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((i) => (i + 1) % list.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((i) => (i - 1 + list.length) % list.length);
    } else if (e.key === "Enter") {
      e.preventDefault();
      pick(list[active]);
    }
  };

  return (
    <div>
      <div className="ff relative" style={{ "--ff-start": "2.75rem" }}>
        <input
          ref={inputRef}
          id={id}
          value={q}
          onChange={(e) => search(e.target.value)}
          onKeyDown={onKeyDown}
          placeholder="نام، نام کاربری یا ایمیل"
          autoComplete="off"
          role="combobox"
          aria-expanded={Boolean(results)}
          aria-controls={`${id}-list`}
          aria-activedescendant={list.length ? `${id}-o${active}` : undefined}
          aria-invalid={invalid || undefined}
          className={`block h-12 w-full rounded-xl border bg-white pl-3.5 pr-11 text-sm text-gray-900 transition placeholder:text-gray-400 hover:border-gray-400 focus:border-brand-500 focus:outline-none ${invalid ? "border-red-400" : "border-gray-300"}`}
        />
        <span className="pointer-events-none absolute right-3.5 top-1/2 grid -translate-y-1/2 place-items-center text-gray-400">
          {busy ? <Loader2 className="h-[18px] w-[18px] animate-spin text-brand-600" aria-hidden="true" /> : <Search className="h-[18px] w-[18px]" aria-hidden="true" />}
        </span>
        <label htmlFor={id} className="ff-label" onMouseDown={(e) => e.preventDefault()}>
          جست‌وجوی کاربر
        </label>
      </div>

      {results && (
        <ul id={`${id}-list`} role="listbox" aria-label="کاربران" className="anf-results">
          {list.length ? (
            list.map((u, i) => (
              <li key={u.id} id={`${id}-o${i}`} role="option" aria-selected={i === active}>
                <button type="button" onClick={() => pick(u)} onMouseEnter={() => setActive(i)} className="anf-result btn-flat" data-active={i === active || undefined} style={{ "--i": i }}>
                  <Avatar value={u.avatar} name={u.name} size={34} />
                  <span className="min-w-0 flex-1 text-start">
                    <span className="flex items-center gap-1.5 text-sm font-semibold text-gray-900">
                      <span className="truncate">{u.name}</span>
                      {u.admin && <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-brand-600" aria-label="مدیر" />}
                    </span>
                    <span className="block truncate text-xs text-gray-500">
                      <bdi dir="ltr">@{u.username}</bdi> · <bdi dir="ltr">{u.email}</bdi>
                    </span>
                  </span>
                  {u.push && <BellRing className="h-4 w-4 shrink-0 text-emerald-600" aria-label="اعلان مرورگر روشن" />}
                </button>
              </li>
            ))
          ) : (
            <li className="px-4 py-5 text-center text-sm text-gray-500" role="presentation">
              کاربری با «{q.trim()}» پیدا نشد.
            </li>
          )}
        </ul>
      )}
    </div>
  );
}
