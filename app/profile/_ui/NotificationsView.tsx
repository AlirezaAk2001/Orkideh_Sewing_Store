"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { CalendarDays } from "lucide-react";
import Link from "next/link";
import toast from "react-hot-toast";
import { useSegmentSlide } from "@/app/admin/_ui/useSegmentSlide";
import { scrollBehavior } from "@/lib/motion";
import { kindOf } from "@/lib/notificationKinds";
import { loadNotifications, markAllRead, markRead, useNotifications } from "@/lib/notificationsStore";
import { disablePush, enablePush, hasSubscription, pushSupport } from "@/lib/pushClient";
import { Ic } from "./icons";
import { fa } from "./format";
import { Empty, HeadChip, Tick, ViewHead } from "./parts";
import "./notifications.css";
import ScrollArea from "@/app/components/ScrollArea";

const KIND_ICON = { info: "info", offer: "percent", order: "pack", alert: "alert" };
const DAY = 24 * 60 * 60 * 1000;

const startOfDay = (t) => {
  const d = new Date(t);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
};

// برچسب روز گروه: امروز، دیروز، یا نام روز و تاریخ
function dayLabel(time, now) {
  const diff = Math.round((startOfDay(now) - startOfDay(time)) / DAY);
  if (diff <= 0) return "امروز";
  if (diff === 1) return "دیروز";
  return new Date(time).toLocaleDateString("fa-IR", { weekday: "long", day: "numeric", month: "long" });
}

// زمان نسبی کوتاه کنار هر اعلان
function ago(time, now) {
  const minutes = Math.floor(Math.max(0, now - time) / 60000);
  if (minutes < 1) return "همین حالا";
  if (minutes < 60) return `${fa(minutes)} دقیقه پیش`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${fa(hours)} ساعت پیش`;
  return new Date(time).toLocaleTimeString("fa-IR", { hour: "2-digit", minute: "2-digit" });
}

function groupByDay(items, now) {
  const groups = [];
  for (const n of items) {
    const t = new Date(n.createdAt).getTime();
    const label = dayLabel(t, now);
    const last = groups[groups.length - 1];
    if (last?.label === label) last.items.push(n);
    else groups.push({ label, items: [n] });
  }
  return groups;
}

// متن هر حالت کارت اعلان مرورگر
const PUSH_TEXT = {
  on: { title: "اعلان مرورگر روشن است", text: "اعلان‌های تازه حتی وقتی سایت بسته است روی همین دستگاه نشان داده می‌شوند.", icon: "bellRing" },
  off: { title: "اعلان مرورگر", text: "تخفیف‌ها و خبر سفارش‌هایتان را بی‌آنکه سایت باز باشد، در مرورگر همین دستگاه ببینید.", icon: "bell" },
  denied: { title: "اعلان مرورگر بسته است", text: "اجازهٔ اعلان برای این سایت در تنظیمات مرورگر بسته شده. از نماد قفل کنار نشانی سایت، «اعلان‌ها» را روی «اجازه» بگذارید و صفحه را تازه کنید.", icon: "bellOff" },
  "ios-install": { title: "اعلان مرورگر در آیفون", text: "در سافاری دکمهٔ اشتراک‌گذاری را بزنید، «افزودن به صفحهٔ اصلی» را انتخاب کنید و سایت را از همان آیکون باز کنید؛ بعد اینجا اعلان را روشن کنید.", icon: "addHome" },
  unsupported: { title: "اعلان مرورگر", text: "این مرورگر اعلان سایت‌ها را پشتیبانی نمی‌کند؛ اعلان‌ها همچنان همین‌جا و در زنگولهٔ بالای سایت دیده می‌شوند.", icon: "bellOff" },
  unavailable: { title: "اعلان مرورگر", text: "اعلان مرورگر هنوز روی فروشگاه فعال نشده است؛ اعلان‌ها همین‌جا و در زنگولهٔ بالای سایت دیده می‌شوند.", icon: "bellOff" },
};

// کارت اعلان مرورگر: وضعیت همین دستگاه و کلید روشن/خاموش (یا راهنما وقتی روشن کردن ممکن نیست)
function PushCard({ userId }: { userId: number }) {
  const [state, setState] = useState(null); // null تا بررسی تمام شود
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let alive = true;
    (async () => {
      const support = pushSupport();
      if (support === "unsupported" || support === "ios-install" || support === "denied") {
        if (alive) setState(support);
        return;
      }
      const res = await fetch("/api/notifications/subscribe").catch(() => null);
      const data = await res?.json().catch(() => null);
      if (!data?.enabled) {
        if (alive) setState("unavailable");
        return;
      }
      const on = await hasSubscription().catch(() => false);
      if (alive) setState(on ? "on" : "off");
    })();
    return () => {
      alive = false;
    };
  }, []);

  const toggle = async () => {
    if (busy) return;
    setBusy(true);
    try {
      if (state === "on") {
        await disablePush(userId);
        setState("off");
        toast.success("اعلان مرورگر روی این دستگاه خاموش شد.");
      } else {
        const result = await enablePush(userId);
        if (result === "granted") {
          setState("on");
          toast.success("اعلان مرورگر روشن شد.");
        } else if (result === "denied") setState("denied");
        else if (result === "unavailable") setState("unavailable");
      }
    } catch (error) {
      toast.error(error.message || "تغییر اعلان مرورگر انجام نشد.");
    }
    setBusy(false);
  };

  if (!state) return <div className="skel nf-push-skel rise" style={{ "--i": 1 }} aria-hidden="true" />;
  const t = PUSH_TEXT[state];
  const switchable = state === "on" || state === "off";

  return (
    <section className="tile nf-push rise" style={{ "--i": 1 }} data-state={state} aria-labelledby="nf-push-title">
      <span className="nf-push-ic" aria-hidden="true">
        <Ic n={t.icon} />
      </span>
      <div className="nf-push-text">
        <h2 id="nf-push-title">{t.title}</h2>
        <p>{t.text}</p>
      </div>
      {switchable && (
        <button type="button" role="switch" aria-checked={state === "on"} aria-labelledby="nf-push-title" onClick={toggle} disabled={busy} className="nf-switch" data-busy={busy || undefined}>
          <span className="nf-switch-knob">{busy ? <Ic n="loader" className="spin" /> : <Ic n={state === "on" ? "check" : "bell"} />}</span>
          <span className="nf-switch-lb">{state === "on" ? "روشن" : "خاموش"}</span>
        </button>
      )}
    </section>
  );
}

const FILTERS = [
  ["all", "همه", "bell"],
  ["unread", "خوانده‌نشده", "bellRing"],
];

function FilterSeg({ value, counts, onChange }) {
  const ref = useSegmentSlide(value);
  return (
    <div className="fseg seg nf-filter" ref={ref}>
      {FILTERS.map(([k, label, icon]) => (
        <button key={k} type="button" className="seg-tab" aria-pressed={value === k} data-on={value === k ? "" : undefined} onClick={() => onChange(k)}>
          <Ic n={icon} />
          {label}
          <em>{fa(counts[k])}</em>
        </button>
      ))}
    </div>
  );
}

// یک اعلان: کاشی رنگی نوعش، عنوان، متن (دو خط؛ با باز شدن کامل)، زمان و نقطهٔ تپندهٔ «خوانده‌نشده». کلیک باز و بسته می‌کند و همان لحظه خوانده‌اش می‌کند؛
// اعلانی که پیوند دارد در حالت باز دکمهٔ «مشاهده» می‌گیرد
function NotificationCard({ n, index, open, now, onToggle }) {
  const kind = kindOf(n.kind);
  const time = new Date(n.createdAt).getTime();
  const bodyRef = useRef<HTMLSpanElement>(null);
  const [clamped, setClamped] = useState(false);

  useEffect(() => {
    const el = bodyRef.current;
    if (!el || open) return;
    const check = () => setClamped(el.scrollHeight > el.clientHeight + 1);
    check();
    const ro = new ResizeObserver(check);
    ro.observe(el);
    return () => ro.disconnect();
  }, [n.body, open]);

  const expandable = Boolean(n.link) || clamped;

  return (
    <article
      id={`nf-${n.id}`}
      className="nf-card"
      data-read={n.read || undefined}
      data-open={(expandable && open) || undefined}
      style={{ "--k": kind.color, "--i": index }}
    >
      <button
        type="button"
        className="nf-hit"
        onClick={() => onToggle(n, expandable)}
        aria-expanded={expandable ? open : undefined}
        aria-controls={expandable ? `nf-more-${n.id}` : undefined}
      >
        <span className="nf-ic" aria-hidden="true">
          <Ic n={KIND_ICON[n.kind] || "info"} />
        </span>
        <span className="nf-main">
          <span className="nf-top">
            <b className="nf-title">{n.title}</b>
            <span className="nf-kind">{kind.label}</span>
          </span>
          <span ref={bodyRef} className="nf-body">{n.body}</span>
          <span className="nf-meta">
            <Ic n="clock" />
            <time dateTime={new Date(n.createdAt).toISOString()}>{ago(time, now)}</time>
          </span>
        </span>
        <span className="nf-dot" aria-hidden="true" />
        <span className="sr-only">{n.read ? "خوانده‌شده" : "خوانده‌نشده"}</span>
        {expandable && (
          <span className="nf-chev" aria-hidden="true">
            <Ic n="chevD" />
          </span>
        )}
      </button>
      {expandable && (
        <div id={`nf-more-${n.id}`} className="nf-more" inert={!open}>
          <div>
            {n.link && (
              <div className="nf-actions">
                <Link href={n.link} className="btn btn-primary sm">
                  مشاهده
                  <Ic n="arrowL" />
                </Link>
              </div>
            )}
          </div>
        </div>
      )}
    </article>
  );
}

// عنوان ثابت و محوشدگی بر اساس بخش قابل مشاهدهٔ فهرست به‌روز می‌شوند.
function useNotificationScroll(groupCount: number) {
  const shellRef = useRef<HTMLDivElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const dateRef = useRef<HTMLDivElement>(null);
  const [day, setDay] = useState({ index: 0, reverse: false });

  useLayoutEffect(() => {
    const shell = shellRef.current;
    const inner = scrollRef.current;
    const list = listRef.current;
    const date = dateRef.current;
    if (!shell || !inner || !list || !date) return;

    let compact = false;
    let current = -1;
    const clear = () => {
      inner.removeAttribute("data-nf-fade");
      inner.style.removeProperty("--nf-fade-top");
      inner.style.removeProperty("--nf-fade-bottom");
      inner.style.removeProperty("--nf-covered");
      inner.style.removeProperty("--nf-below");
    };
    const update = () => {
      // در پنل کوتاه، خود قاب اسکرول می‌شود و تاریخ پس از عبور فیلترها به بالای آن می‌چسبد.
      const { scrollTop, scrollHeight, clientHeight } = compact ? shell : inner;
      const covered = compact ? Math.max(0, date.getBoundingClientRect().bottom - inner.getBoundingClientRect().top) : 0;
      const offset = compact ? covered : scrollTop;
      const sections = list.children;
      let index = Math.max(0, Math.min(current, sections.length - 1));
      while (index + 1 < sections.length && (sections[index + 1] as HTMLElement).offsetTop <= offset) index++;
      while (index > 0 && (sections[index] as HTMLElement).offsetTop > offset) index--;
      if (index !== current) {
        setDay({ index, reverse: index < current });
        current = index;
      }

      if (scrollHeight <= clientHeight + 1) return clear();
      inner.toggleAttribute("data-nf-fade", true);
      const depth = Math.min(32, clientHeight * 0.16);
      const fade = (distance: number) => `${distance > 1 ? Math.min(distance, depth) : 0}px`;
      const remaining = Math.max(0, scrollHeight - clientHeight - scrollTop);
      inner.style.setProperty("--nf-covered", `${covered}px`);
      inner.style.setProperty("--nf-below", `${compact ? remaining : 0}px`);
      inner.style.setProperty("--nf-fade-top", fade(offset));
      inner.style.setProperty("--nf-fade-bottom", fade(remaining));
    };
    const measure = () => {
      compact = getComputedStyle(shell).overflowY === "auto";
      update();
    };
    const observer = new ResizeObserver(measure);
    observer.observe(shell);
    observer.observe(inner);
    observer.observe(list);
    observer.observe(date);
    shell.addEventListener("scroll", update, true);
    shell.addEventListener("animationend", update);
    measure();
    return () => {
      observer.disconnect();
      shell.removeEventListener("scroll", update, true);
      shell.removeEventListener("animationend", update);
      clear();
    };
  }, [groupCount]);

  return { shellRef, scrollRef, listRef, dateRef, day };
}

// بخش «اعلان‌ها»ی پنل کاربری: سربرگ با شمار خوانده‌نشده‌ها و «خواندن همه»، کارت اعلان مرورگر، فیلتر همه/خوانده‌نشده و فهرست روز به روز.
// focusId: اعلانی که از کلیک روی اعلان مرورگر آمده (?n=)؛ باز، خوانده و وسط صفحه آورده می‌شود
export default function NotificationsView({ userId, focusId, onFocused }: { userId: number; focusId: number | null; onFocused: () => void }) {
  const { items, unread, loading, error } = useNotifications();
  const [filter, setFilter] = useState("all");
  const [openId, setOpenId] = useState(null);
  const [now, setNow] = useState(() => Date.now());
  const handled = useRef(null); // اعلانِ ?n= فقط یک بار باز و آورده می‌شود

  useEffect(() => {
    loadNotifications();
    const timer = setInterval(() => setNow(Date.now()), 60 * 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!focusId || !items || handled.current === focusId) return;
    handled.current = focusId;
    const target = items.find((n) => n.id === focusId);
    if (target) {
      setFilter("all");
      setOpenId(target.id);
      markRead([target.id]);
      requestAnimationFrame(() => {
        const el = document.getElementById(`nf-${target.id}`);
        el?.scrollIntoView({ block: "center", behavior: scrollBehavior() });
        el?.setAttribute("data-spot", "");
      });
    }
    onFocused?.();
  }, [focusId, items, onFocused]);

  const toggle = (n, expandable = true) => {
    if (expandable) setOpenId((cur) => (cur === n.id ? null : n.id));
    if (!n.read) markRead([n.id]);
  };

  const readAll = () => {
    markAllRead();
    toast.success("همهٔ اعلان‌ها خوانده شد.");
  };

  const list = items ?? [];
  const count = unread ?? list.filter((n) => !n.read).length;
  const shown = filter === "unread" ? list.filter((n) => !n.read || n.id === openId) : list;
  const groups = groupByDay(shown, now);
  const { shellRef, scrollRef, listRef, dateRef, day } = useNotificationScroll(groups.length);
  const pinnedLabel = (groups[day.index] ?? groups[0])?.label;
  const order = new Map(shown.map((n, i) => [n.id, i])); // ترتیب ورود پلکانی کارت‌ها در کل فهرست

  return (
    <div className="nf-shell" ref={shellRef}>
      <div className="nf-head">
        <ViewHead
          icon="bell"
          title="اعلان‌ها"
          sub={
            count > 0 ? (
              <HeadChip icon="bellRing" pulse>
                <Tick value={count}>{fa(count)}</Tick> اعلان خوانده‌نشده
              </HeadChip>
            ) : (
              <HeadChip icon="checkAll" muted>
                {list.length ? "همهٔ اعلان‌ها خوانده شده" : "هنوز اعلانی نیامده"}
              </HeadChip>
            )
          }
        >
          {count > 0 && (
            <button type="button" className="btn btn-ghost sm nf-readall" onClick={readAll}>
              <Ic n="checkAll" />
              خواندن همه
            </button>
          )}
        </ViewHead>

        <PushCard userId={userId} />

        {list.length > 0 && (
          <div className="nf-bar rise" style={{ "--i": 2 }}>
            <FilterSeg value={filter} counts={{ all: list.length, unread: list.filter((n) => !n.read).length }} onChange={setFilter} />
          </div>
        )}
      </div>

      {pinnedLabel && (
        <div className="nf-day nf-pinned" ref={dateRef} aria-hidden="true">
          <CalendarDays size={16} />
          <span key={pinnedLabel} data-reverse={day.reverse || undefined}>{pinnedLabel}</span>
        </div>
      )}

      <ScrollArea className="nf-scroll" innerClassName="nf-scroll-in" innerRef={scrollRef} insetTrack lane role="region" aria-label="فهرست اعلان‌ها" tabIndex={0}>
        {items === null && loading && (
          <div className="nf-list" aria-busy="true" aria-label="در حال بارگذاری اعلان‌ها">
            {[0, 1, 2].map((i) => (
              <div key={i} className="skel nf-skel" style={{ animationDelay: `${i * 120}ms` }} />
            ))}
          </div>
        )}

        {items === null && error && (
          <Empty icon="bellOff" title="اعلان‌ها بارگذاری نشد" text="ارتباط با سرور برقرار نشد.">
            <button type="button" className="btn btn-primary" style={{ marginTop: 10 }} onClick={loadNotifications}>
              <Ic n="retry" />
              تلاش دوباره
            </button>
          </Empty>
        )}

        {items !== null && !list.length && (
          <Empty icon="bell" title="هنوز اعلانی ندارید" text="خبرهای فروشگاه، تخفیف‌ها و خبر سفارش‌هایتان اینجا می‌آید." />
        )}

        {list.length > 0 &&
          (shown.length ? (
            <div className="nf-list" ref={listRef}>
              {groups.map((g, index) => (
                <section key={g.label} className="nf-group" aria-label={g.label}>
                  <h3 className={index === 0 ? "sr-only" : "nf-day"} data-pinned={index === day.index || undefined}>
                    <span>{g.label}</span>
                  </h3>
                  {g.items.map((n) => (
                    <NotificationCard key={n.id} n={n} index={order.get(n.id)} open={openId === n.id} now={now} onToggle={toggle} />
                  ))}
                </section>
              ))}
            </div>
          ) : (
            <Empty icon="checkAll" title="همهٔ اعلان‌ها را خوانده‌اید" text="اعلان تازه که بیاید، زنگولهٔ بالای سایت خبرتان می‌کند." />
          ))}
      </ScrollArea>
    </div>
  );
}
