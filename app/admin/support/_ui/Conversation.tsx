"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import Link from "next/link";
import toast from "react-hot-toast";
import { ArrowRight, BookOpenText, Bot, Info, Package, Send, Store, ThumbsDown, ThumbsUp, UserRound, X } from "lucide-react";
import Avatar from "@/app/components/Avatar";
import ScrollArea from "@/app/components/ScrollArea";
import { tip } from "@/lib/tip";
import { EVENTS, MAX_MESSAGE_LENGTH } from "@/lib/assistant/config";
import { api, customerName, dateTime, fa, mergeMessages, STATUS_META, statusOf, timeOf } from "./shared";

const POLL_MS = 4000;
const EVENT_ICONS = { handoff: Info, seller_joined: Store, seller_left: Bot };

// یک گفتگو در پنل: سربرگ مشتری و وضعیت، پیام‌ها (مشتری و اُرکی سمت راست، پاسخ‌های شما سمت چپ، رویدادها وسط) و کادر پاسخ.
// هر ۴ ثانیه پیام‌های تازه خوانده می‌شود. با اولین پاسخ شما اُرکی کنار می‌رود و گفتگو دست شما می‌افتد؛ «بازگرداندن به اُرکی» آن را پس می‌دهد.
// والد با key={id} آن را می‌سازد، پس با عوض شدن گفتگو همه‌چیز از نو شروع می‌شود. onChange(chat): وضعیت تازه برای فهرست
export default function Conversation({ id, onChange, onBack }) {
  const [chat, setChat] = useState(null);
  const [messages, setMessages] = useState(null);
  const [sending, setSending] = useState(false);
  const [ending, setEnding] = useState(false);
  const [closing, setClosing] = useState(false);
  const scrollRef = useRef(null);
  const stick = useRef(true);
  const lastId = useRef(0);

  const take = (list) => {
    for (const m of list) lastId.current = Math.max(lastId.current, m.id);
    setMessages((prev) => mergeMessages(prev ?? [], list));
  };

  useEffect(() => {
    let stopped = false;
    const load = async (first) => {
      try {
        const data = await api(`/api/admin/support/${id}${first ? "" : `?after=${lastId.current}`}`);
        if (stopped) return;
        setChat(data.chat);
        for (const m of data.messages) lastId.current = Math.max(lastId.current, m.id);
        setMessages((prev) => mergeMessages(prev ?? [], data.messages));
      } catch (error) {
        if (first && !stopped) {
          toast.error(error.message);
          setMessages((prev) => prev ?? []);
        }
      }
    };
    load(true);
    const timer = setInterval(() => document.visibilityState === "visible" && load(false), POLL_MS);
    return () => {
      stopped = true;
      clearInterval(timer);
    };
  }, [id]);

  // پیام تازه: اگر پایین فهرست بودید همراهش پایین بروید
  useEffect(() => {
    const el = scrollRef.current;
    if (el && stick.current) el.scrollTo({ top: el.scrollHeight });
  }, [messages]);

  const reply = async (text) => {
    setSending(true);
    try {
      const data = await api(`/api/admin/support/${id}`, { method: "POST", body: { text } });
      stick.current = true;
      setChat(data.chat);
      take(data.messages);
      onChange(data.chat);
      return true;
    } catch (error) {
      toast.error(error.message);
      return false;
    } finally {
      setSending(false);
    }
  };

  const end = async () => {
    setEnding(true);
    try {
      const data = await api(`/api/admin/support/${id}`, { method: "PATCH", body: { action: "end" } });
      stick.current = true;
      setChat(data.chat);
      take(data.messages);
      onChange(data.chat);
      toast.success("گفتگو به اُرکی برگشت.");
    } catch (error) {
      toast.error(error.message);
    } finally {
      setEnding(false);
    }
  };

  const close = async () => {
    if (closing) return;
    if (!window.confirm("این گفتگو بسته شود؟ بعد از بستن، پاسخ تازه‌ای به مشتری نمی‌رسد و پیام تازهٔ او گفتگوی جدیدی می‌سازد.")) return;
    setClosing(true);
    try {
      const data = await api(`/api/admin/support/${id}`, { method: "PATCH", body: { action: "close" } });
      stick.current = true;
      setChat(data.chat);
      take(data.messages);
      onChange(data.chat);
      toast.success("گفتگو بسته شد.");
    } catch (error) {
      toast.error(error.message);
    } finally {
      setClosing(false);
    }
  };

  const state = chat ? statusOf(chat) : null;
  const meta = state ? STATUS_META[state] : null;
  const StatusIcon = meta?.icon;

  return (
    <section className="asp-pane flex min-h-0 flex-col" aria-label="گفتگو">
      <header className="asp-conv-head flex flex-wrap items-center gap-3 px-4 py-3">
        <button type="button" onClick={onBack} className="grid h-9 w-9 place-items-center rounded-full bg-gray-100 text-gray-600 md:hidden" aria-label="بازگشت به فهرست گفتگوها">
          <ArrowRight className="h-5 w-5" aria-hidden="true" />
        </button>
        {chat ? (
          <>
            <Face chat={chat} size={42} />
            <div className="min-w-0 flex-1">
              <h2 className="truncate text-[15px] font-extrabold text-gray-900">{customerName(chat)}</h2>
              <p className="truncate text-xs text-gray-500">
                {chat.customer ? chat.customer.email : `بازدیدکنندهٔ واردنشده · گفتگوی ${fa(chat.id)}`}
                <span className="mx-1.5 text-gray-300">|</span>
                شروع: {dateTime(chat.createdAt)}
              </p>
            </div>
            <span className="asp-status" data-tone={state}>
              <StatusIcon aria-hidden="true" />
              {meta.label}
            </span>
            {chat.dislikes > 0 && (
              <span className="asp-pill" data-tone="down" {...tip("پاسخ‌های نپسندیده‌شدهٔ اُرکی در این گفتگو")}>
                <ThumbsDown aria-hidden="true" />
                {fa(chat.dislikes)}
              </span>
            )}
            {(chat.status === "waiting" || chat.status === "seller") && !chat.closed && (
              <button
                type="button"
                onClick={end}
                disabled={ending}
                className="flex h-9 items-center gap-2 rounded-xl bg-white px-3 text-sm font-bold text-brand-700 shadow-sm ring-1 ring-brand-200 hover:bg-brand-50 disabled:opacity-60"
                {...tip("پاسخ‌گویی دوباره به اُرکی سپرده می‌شود و شمارش نپسندیده‌شده‌ها از نو شروع می‌شود", "bottom")}
              >
                <Bot className="h-4 w-4" aria-hidden="true" />
                بازگرداندن به اُرکی
              </button>
            )}
          </>
        ) : (
          <div className="flex flex-1 items-center gap-3" aria-hidden="true">
            <span className="h-[42px] w-[42px] animate-pulse rounded-full bg-gray-200" />
            <span className="h-4 w-40 animate-pulse rounded-full bg-gray-200" />
          </div>
        )}
      </header>

      <ScrollArea
        className="min-h-0 flex-1"
        innerClassName="asp-thread-bg px-4 py-4"
        innerRef={scrollRef}
        onScroll={(e) => {
          const el = e.currentTarget;
          stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 120;
        }}
      >
        {messages === null ? (
          <div className="flex flex-col gap-3" aria-hidden="true">
            {[60, 45, 70].map((w, i) => (
              <span key={i} className={`h-10 animate-pulse rounded-2xl bg-gray-200/70 ${i === 1 ? "self-end" : ""}`} style={{ width: `${w}%` }} />
            ))}
          </div>
        ) : messages.length === 0 ? (
          <p className="py-10 text-center text-sm text-gray-500">پیامی در این گفتگو نیست.</p>
        ) : (
          <ol className="flex flex-col gap-3" role="log" aria-live="polite">
            {messages.map((m) => (
              <Line key={m.id} m={m} chat={chat} />
            ))}
          </ol>
        )}
      </ScrollArea>

      {chat?.closed ? (
        <p className="asp-closed px-4 py-3 text-center text-[13px] leading-7 text-gray-500">این گفتگو بسته شده است؛ پاسخ تازه‌ای به مشتری نمی‌رسد و پیام تازهٔ او گفتگوی جدیدی می‌سازد.</p>
      ) : (
        <ReplyBox busy={sending || !chat} closing={closing} hint={chat?.status === "seller" ? null : "با اولین پاسخ شما اُرکی کنار می‌رود و گفتگو دست شما می‌افتد."} onSend={reply} onClose={close} />
      )}
    </section>
  );
}

// آواتار مشتری؛ مهمان یک آیکون آدمک می‌گیرد
export function Face({ chat, size }) {
  if (chat.customer) return <Avatar value={chat.customer.avatar} name={chat.customer.name} size={size} className="shrink-0" />;
  return (
    <span className="asp-guest" style={{ width: size, height: size }} aria-hidden="true">
      <UserRound />
    </span>
  );
}

function Line({ m, chat }) {
  if (m.role === "event" && m.reviewCustomerId) {
    return <li className="mx-auto my-2 grid justify-items-center gap-2 rounded-2xl border border-brand-100 bg-brand-50 p-3 text-center text-sm text-brand-900">
      <strong>درخواست رفع مسدودی از طریق اُرکی</strong>
      <span className="text-xs text-gray-700">هویت فرستنده هنگام ثبت درخواست تأیید نشده است.</span>
      <Link href={"/admin/users/" + m.reviewCustomerId} className="rounded-full bg-white px-4 py-1.5 font-bold text-brand-700 shadow-sm hover:underline">
        بررسی حساب در مدیریت کاربران
      </Link>
    </li>;
  }
  if (m.role === "event") {
    const Icon = EVENT_ICONS[m.content] ?? Info;
    return (
      <li className="asp-event" data-kind={m.content}>
        <Icon aria-hidden="true" />
        {EVENTS[m.content] ?? m.content}
        <time {...tip(dateTime(m.at))}>{timeOf(m.at)}</time>
      </li>
    );
  }
  const who = m.role === "user" ? (chat ? customerName(chat) : "مشتری") : m.role === "assistant" ? "اُرکی" : "شما";
  return (
    <li className="asp-msg" data-role={m.role}>
      <span className="asp-who">
        {m.role === "assistant" && <Bot aria-hidden="true" />}
        {m.role === "seller" && <Store aria-hidden="true" />}
        {who}
        <time {...tip(dateTime(m.at))}>{timeOf(m.at)}</time>
      </span>
      <div className="asp-bubble">{m.content}</div>
      {/* پرسشی که اُرکی جوابی برایش نداشت: با نوشتن پاسخ آماده دفعهٔ بعد جواب می‌دهد */}
      {m.role === "user" && m.unanswered && (
        <div className="asp-extra">
          <Link href="/admin/support/faq" className="asp-pill asp-miss" {...tip("اُرکی جوابی برای این پرسش نداشت؛ در «پاسخ‌های آمادهٔ اُرکی» برایش پاسخ بنویسید")}>
            <BookOpenText aria-hidden="true" />
            اُرکی جوابی نداشت
          </Link>
        </div>
      )}
      {m.role === "assistant" && (m.feedback || m.products?.length > 0) && (
        <div className="asp-extra">
          {m.feedback === 1 && (
            <span className="asp-pill" data-tone="up">
              <ThumbsUp aria-hidden="true" />
              مشتری: مفید بود
            </span>
          )}
          {m.feedback === -1 && (
            <span className="asp-pill" data-tone="down">
              <ThumbsDown aria-hidden="true" />
              مشتری: مفید نبود
            </span>
          )}
          {m.products?.map((p) => (
            <Link key={p.id} href={`/products/${p.slug}`} target="_blank" className="asp-pill asp-product" {...tip("محصولی که اُرکی پیشنهاد داد (در زبانهٔ تازه)")}>
              <Package aria-hidden="true" />
              {p.name}
            </Link>
          ))}
        </div>
      )}
    </li>
  );
}

// کادر پاسخ فروشنده: Enter می‌فرستد و Shift+Enter خط تازه است؛ «بستن چت» گفتگو را می‌بندد
function ReplyBox({ busy, closing, hint, onSend, onClose }) {
  const [text, setText] = useState("");
  const ref = useRef(null);
  const clean = text.trim();

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 140)}px`;
  }, [text]);

  const submit = async () => {
    if (!clean || busy) return;
    if (await onSend(clean)) setText("");
  };

  return (
    <form
      className="asp-reply px-4 pb-3 pt-2.5"
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      <div className="asp-field flex items-end gap-2">
        <textarea
          ref={ref}
          rows={1}
          value={text}
          maxLength={MAX_MESSAGE_LENGTH * 2}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault();
              submit();
            }
          }}
          placeholder="پاسخ شما به مشتری…"
          aria-label="پاسخ به مشتری"
          className="min-w-0 flex-1 resize-none bg-transparent py-2 text-sm leading-7 text-gray-900 outline-none placeholder:text-gray-400"
        />
        <button
          type="submit"
          disabled={!clean || busy}
          className="flex h-10 shrink-0 items-center gap-2 rounded-xl bg-gradient-to-l from-brand-600 to-fuchsia-600 px-4 text-sm font-bold text-white shadow-[0_10px_20px_-10px_rgb(190_24_93/0.8)] disabled:from-gray-300 disabled:to-gray-300 disabled:shadow-none"
        >
          <Send className="h-4 w-4 -scale-x-100" aria-hidden="true" />
          ارسال پاسخ
        </button>
        <button
          type="button"
          onClick={onClose}
          disabled={busy || closing}
          className="flex h-10 shrink-0 items-center gap-1.5 rounded-xl bg-white px-3 text-sm font-bold text-gray-700 shadow-sm ring-1 ring-gray-200 hover:bg-gray-50 disabled:opacity-60"
          {...tip("گفتگو بسته می‌شود و از فهرست گفتگوهای در جریان خارج می‌شود", "bottom")}
        >
          <X className="h-4 w-4" aria-hidden="true" />
          {closing ? "در حال بستن…" : "بستن چت"}
        </button>
      </div>
      {hint && <p className="mt-1.5 px-1 text-[11.5px] text-gray-500">{hint}</p>}
    </form>
  );
}
