"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import toast from "react-hot-toast";
import { BookOpenText, Bot, CalendarClock, Headset, MessagesSquare, Smile, ThumbsDown } from "lucide-react";
import PageHeader from "@/app/admin/_shell/PageHeader";
import SegmentedTabs from "@/app/admin/_list/SegmentedTabs";
import EmptyState from "@/app/admin/_list/EmptyState";
import ScrollArea from "@/app/components/ScrollArea";
import { tip } from "@/lib/tip";
import Conversation, { Face } from "./_ui/Conversation";
import { ago, api, customerName, fa, previewOf, STATUS_META, statusOf } from "./_ui/shared";
import "./support.css";

const POLL_MS = 10000;
const AMBER = "#f5b00a";
const ROSE = "#e11d48";

// فیلترهای فهرست؛ «منتظر و در گفتگو» همان گفتگوهایی است که مشتری خواسته به فروشنده وصل شود (شمارش سایدبار هم از همین‌هاست)
const TAB_DEFS = [
  { id: "live", label: "منتظر و در گفتگو", icon: Headset, color: AMBER, ink: `color-mix(in srgb, ${AMBER} 55%, black)` },
  { id: "disliked", label: "پاسخ‌های دیسلایک‌شده", icon: ThumbsDown, color: ROSE },
  { id: "all", label: "همهٔ گفتگوها", icon: MessagesSquare, color: "var(--color-brand-600)", ink: "var(--color-brand-700)" },
];

const EMPTY = {
  live: { title: "گفتگویی منتظر شما نیست", hint: "وقتی مشتری بخواهد به فروشنده وصل شود، گفتگویش این‌جا می‌آید و شمارش آن کنار «گفتگوی مشتریان» در سایدبار دیده می‌شود." },
  disliked: { title: "پاسخ دیسلایک‌شده‌ای نیست", hint: "گفتگوهایی که مشتری به پاسخ اُرکی دیسلایک داده این‌جا جمع می‌شوند تا ببینید کجا کمک نکرده است." },
  all: { title: "هنوز گفتگویی نیست", hint: "پرسش‌های مشتریان از اُرکی (ویجت گوشهٔ پایین سایت) این‌جا دیده می‌شود." },
};

// صفحهٔ «گفتگوی مشتریان»: آمار کوتاه، فیلترها، فهرست گفتگوها و گفتگوی انتخاب‌شده کنار هم (روی گوشی یکی‌یکی). فهرست هر ۱۰ ثانیه تازه می‌شود
export default function AdminSupport() {
  const [filter, setFilter] = useState("live");
  const [data, setData] = useState(null); // { filter, items, counts, stats, assistant }
  const [picked, setPicked] = useState(null);
  const [now, setNow] = useState(() => Date.now());

  // ?chat=<id> (از صفحهٔ پاسخ‌های آماده): همان گفتگو باز می‌شود و فیلتر «همه» می‌شود تا ردیفش در فهرست باشد
  useEffect(() => {
    const id = Number(new URLSearchParams(window.location.search).get("chat"));
    if (Number.isInteger(id) && id > 0) {
      setFilter("all");
      setPicked(id);
    }
  }, []);

  const load = useCallback(async (f) => {
    try {
      const d = await api(`/api/admin/support?filter=${f}`);
      setData({ ...d, filter: f });
      setNow(Date.now());
    } catch (error) {
      toast.error(error.message || "دریافت گفتگوها انجام نشد.");
      setData((d) => d ?? { filter: f, items: [], counts: { live: 0, disliked: 0, all: 0 }, stats: null, assistant: null });
    }
  }, []);

  useEffect(() => {
    load(filter);
    const timer = setInterval(() => document.visibilityState === "visible" && load(filter), POLL_MS);
    return () => clearInterval(timer);
  }, [filter, load]);

  // تغییر وضعیت از داخل گفتگو (پاسخ، بازگرداندن به اُرکی): ردیف فهرست همان لحظه به‌روز می‌شود
  const onChange = useCallback((chat) => {
    setData((d) => d && { ...d, items: d.items.map((it) => (it.id === chat.id ? { ...it, ...chat, preview: it.preview, messageCount: it.messageCount, unread: 0 } : it)) });
  }, []);

  const loading = !data || data.filter !== filter;
  const items = loading ? null : data.items;
  const stats = data?.stats;
  const assistant = data?.assistant;
  const rated = stats ? stats.likes + stats.dislikes : 0;
  const tabs = TAB_DEFS.map((t) => ({ ...t, count: data?.counts?.[t.id] ?? 0 }));

  return (
    <>
      <PageHeader
        icon={<MessagesSquare className="h-6 w-6" aria-hidden="true" />}
        title="گفتگوی مشتریان"
        loading={!data}
        subtitleKey={stats?.waiting ?? 0}
        subtitle={
          stats?.waiting ? (
            <>
              <b>{fa(stats.waiting)}</b> گفتگو منتظر پاسخ شماست
            </>
          ) : (
            "پرسش‌های مشتریان از اُرکی و گفتگوهایی که به شما سپرده شده"
          )
        }
        actions={
          assistant && (
            <>
              <span className="asp-ai" data-on={assistant.enabled || undefined} {...tip(engineHint(assistant), "bottom")}>
                <Bot aria-hidden="true" />
                {assistant.enabled ? "اُرکی فعال است" : "اُرکی خاموش است"}
              </span>
              <Link href="/admin/support/faq" className="asp-faq-link" {...tip("پاسخ‌هایی که اُرکی به پرسش‌های رایج می‌دهد، و پرسش‌هایی که جوابی برایشان نداشت", "bottom")}>
                <BookOpenText aria-hidden="true" />
                پاسخ‌های آمادهٔ اُرکی
                {stats?.unanswered > 0 && (
                  <span className="asp-faq-badge" aria-label={`${fa(stats.unanswered)} پرسش بی‌جواب`}>
                    {fa(stats.unanswered)}
                  </span>
                )}
              </Link>
            </>
          )
        }
      />

      <div className="flex min-w-0 flex-col gap-3 md:h-[100cqh] md:min-h-[28.25rem]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <SegmentedTabs label="فیلتر گفتگوها" tabs={tabs} value={filter} onChange={setFilter} loading={!data} idPrefix="asp" panelId="asp-panel" />
          <div className="flex flex-wrap gap-2">
            <Stat icon={Headset} tone="wait" value={stats?.waiting} label="منتظر پاسخ شما" />
            <Stat icon={CalendarClock} tone="brand" value={stats?.today} label="گفتگوی ۲۴ ساعت اخیر" />
            <Stat
              icon={Smile}
              tone="up"
              value={rated ? `${fa(Math.round((stats.likes / rated) * 100))}٪` : stats ? "—" : undefined}
              label="رضایت از پاسخ‌های اُرکی"
              hint={stats ? `${fa(stats.likes)} لایک و ${fa(stats.dislikes)} دیسلایک` : undefined}
            />
          </div>
        </div>

        <div id="asp-panel" role="tabpanel" aria-labelledby={`asp-tab-${filter}`} className="asp-grid grid min-h-0 flex-1 gap-3" data-picked={picked ? "" : undefined}>
          <section className="asp-pane asp-list flex min-h-0 flex-col" aria-label="فهرست گفتگوها">
            {items === null ? (
              <div className="flex flex-col gap-2 p-3" aria-hidden="true">
                {[0, 1, 2, 3].map((i) => (
                  <span key={i} className="h-[68px] animate-pulse rounded-2xl bg-gray-100" />
                ))}
              </div>
            ) : items.length === 0 ? (
              <EmptyState icon={TAB_DEFS.find((t) => t.id === filter).icon} title={EMPTY[filter].title} hint={EMPTY[filter].hint} />
            ) : (
              <ScrollArea className="min-h-0 flex-1" innerClassName="p-2">
                <ul className="flex flex-col gap-1">
                  {items.map((it) => (
                    <li key={it.id}>
                      <ChatRow chat={it} now={now} active={it.id === picked} onPick={() => setPicked(it.id)} />
                    </li>
                  ))}
                </ul>
              </ScrollArea>
            )}
          </section>

          {picked ? (
            <Conversation key={picked} id={picked} onChange={onChange} onBack={() => setPicked(null)} />
          ) : (
            <section className="asp-pane asp-none hidden min-h-0 flex-col items-center justify-center md:flex" aria-label="گفتگو">
              <EmptyState icon={MessagesSquare} title="یک گفتگو را انتخاب کنید" hint="پیام‌های مشتری، پاسخ‌های اُرکی با لایک و دیسلایک مشتری و پاسخ‌های شما این‌جا دیده می‌شود." />
            </section>
          )}
        </div>
      </div>
    </>
  );
}

// راهنمای برچسب وضعیت اُرکی: کدام موتور جواب می‌دهد (خود سایت یا Claude) یا چرا خاموش است
function engineHint(assistant) {
  if (!assistant.enabled) return "ASSISTANT_DISABLED در .env روشن است؛ پیام‌های مشتریان مستقیم برای شما می‌آیند";
  if (assistant.engine === "claude") return `هوش مصنوعی Claude (مدل: ${assistant.model})`;
  return assistant.note || "موتور پاسخ خود سایت: از روی محصولات، ارسال، سفارش‌ها و پاسخ‌های آمادهٔ شما جواب می‌دهد (بدون هزینه و سرویس بیرونی)";
}

function Stat({ icon: Icon, tone, value, label, hint }) {
  return (
    <span className="asp-stat" data-tone={tone} {...tip(hint)}>
      <span className="asp-stat-ic">
        <Icon aria-hidden="true" />
      </span>
      {value === undefined ? <span className="h-4 w-6 animate-pulse rounded bg-gray-200" aria-hidden="true" /> : <b>{typeof value === "number" ? fa(value) : value}</b>}
      <span>{label}</span>
    </span>
  );
}

function ChatRow({ chat, now, active, onPick }) {
  const state = statusOf(chat);
  const meta = STATUS_META[state];
  const StatusIcon = meta.icon;
  const unread = active ? 0 : chat.unread;
  return (
    <button type="button" onClick={onPick} aria-current={active ? "true" : undefined} className="asp-row btn-flat">
      <Face chat={chat} size={40} />
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-2">
          <b className="truncate text-sm text-gray-900">{customerName(chat)}</b>
          <span className="ms-auto shrink-0 text-[11px] text-gray-400">{ago(chat.lastMessageAt, now)}</span>
        </span>
        <span className="mt-0.5 block truncate text-[12.5px] text-gray-500">{previewOf(chat.preview)}</span>
        <span className="mt-1.5 flex flex-wrap items-center gap-1.5">
          <span className="asp-status asp-status-sm" data-tone={state}>
            <StatusIcon aria-hidden="true" />
            {meta.label}
          </span>
          {chat.dislikes > 0 && (
            <span className="asp-pill" data-tone="down">
              <ThumbsDown aria-hidden="true" />
              {fa(chat.dislikes)}
            </span>
          )}
          {unread > 0 && <span className="asp-unread">{fa(unread)} پیام تازه</span>}
        </span>
      </span>
    </button>
  );
}
