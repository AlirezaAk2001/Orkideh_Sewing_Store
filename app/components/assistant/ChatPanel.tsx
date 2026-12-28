"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  AlertCircle,
  Bot,
  Check,
  Copy,
  Eye,
  Headset,
  Info,
  Package,
  PackageSearch,
  RotateCcw,
  RotateCw,
  Scissors,
  SendHorizontal,
  Sparkles,
  Store,
  ThumbsDown,
  ThumbsUp,
  TicketPercent,
  Truck,
  X,
} from "lucide-react";
import AppImage from "@/app/components/AppImage";
import ScrollArea from "@/app/components/ScrollArea";
import { tip } from "@/lib/tip";
import { ASSISTANT_NAME, EVENTS, MAX_MESSAGE_LENGTH, REVIEW_INTRO, REVIEW_MIN_LENGTH, REVIEW_RELEASED, REVIEW_REPLY, STATUS } from "@/lib/assistant/config";
import OrkiMark from "./OrkiMark";
import RichText from "./RichText";

// پنل گفتگوی اُرکی (فقط بعد از اولین باز شدن بار می‌شود؛ Assistant.tsx). استایل و حرکت‌ها در assistant.css (پیشوند oa-).
// سربرگ شفق‌گون با چهرهٔ اُرکی و وضعیت، خوش‌آمد با پیشنهاد سؤال، پیام‌ها (مشتری، اُرکی با کارت محصول و لایک/دیسلایک، فروشنده، رویدادها)،
// کارت «اتصال به فروشنده» و نوار نوشتن پیام. روی گوشی تمام‌صفحه است.

const fa = (n) => Number(n).toLocaleString("fa-IR");
const isPhone = () => window.matchMedia("(max-width: 40rem)").matches;

const SUGGESTIONS = [
  { icon: Sparkles, text: "برای شروع خیاطی چه چرخی مناسبه؟" },
  { icon: Truck, text: "هزینه و زمان ارسال چقدره؟" },
  { icon: PackageSearch, text: "سفارشم در چه وضعیتیه؟" },
  { icon: TicketPercent, text: "چه محصولاتی الان تخفیف دارن؟" },
];
const PRODUCT_SUGGESTION = { icon: Scissors, text: "دربارهٔ همین محصول بیشتر توضیح بده" };

const EVENT_ICONS = { handoff: Headset, seller_joined: Store, seller_left: Bot };

type ChatPanelProps = {
  id: string;
  open: boolean;
  onClose: () => void;
  bot: ReturnType<typeof import("./useAssistant").useAssistant>;
  titleId: string;
};

export default function ChatPanel({ id, open, onClose, bot, titleId }: ChatPanelProps) {
  const pathname = usePathname();
  const listRef = useRef(null);
  const inputRef = useRef(null);
  const stick = useRef(true);
  const status = bot.chat?.status ?? STATUS.ai;
  const withSeller = !bot.reviewing && (status === STATUS.waiting || status === STATUS.seller);
  const canHandoff = bot.chat ? bot.chat.canHandoff : !bot.enabled;
  const showHandoff = !bot.reviewing && canHandoff && !bot.busy && (bot.messages.length > 0 || !bot.enabled);
  const empty = bot.messages.length === 0 && !bot.live;

  // روی گوشی پنل تمام‌صفحه است: رفتن به صفحهٔ دیگر (کارت محصول، لینک داخل پاسخ) آن را می‌بندد
  const onNavigate = () => {
    if (isPhone()) onClose();
  };

  // فرستادن پیام همیشه فهرست را به انتها می‌برد
  const send = (text) => {
    stick.current = true;
    return bot.send(text);
  };

  const onScroll = () => {
    const el = listRef.current;
    if (el) stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 96;
  };

  // پیام تازه یا متن تازهٔ پاسخ: اگر مشتری پایین فهرست است همراهش پایین برو (وسط نوشتن پاسخ بی‌انیمیشن تا نلرزد)
  useEffect(() => {
    const el = listRef.current;
    if (!open || !el || (!stick.current && !bot.reviewing)) return;
    el.scrollTo({ top: el.scrollHeight, behavior: bot.live?.content ? "auto" : "smooth" });
  }, [open, bot.messages, bot.live, bot.reviewing, showHandoff]);

  // با باز شدن پنل روی دسکتاپ نشانگر در کادر پیام می‌نشیند (روی گوشی نه، تا صفحه‌کلید ناخواسته باز نشود)
  useEffect(() => {
    if (!open || !window.matchMedia("(pointer: fine)").matches) return undefined;
    const t = setTimeout(() => inputRef.current?.focus({ preventScroll: true }), 320);
    return () => clearTimeout(t);
  }, [open]);

  const statusText = bot.reviewBusy ? "در حال ارسال برای مدیر…" : bot.busy
    ? `${ASSISTANT_NAME} در حال نوشتن…`
    : bot.reviewing ? "درخواست بررسی مسدودی"
    : status === STATUS.waiting
      ? "در انتظار پاسخ فروشنده"
      : status === STATUS.seller
        ? "فروشنده در گفتگوست"
        : bot.enabled
          ? "آنلاین · پاسخ فوری"
          : "پیام برای فروشنده";
  const tone = status === STATUS.waiting ? "wait" : status === STATUS.seller ? "seller" : bot.enabled ? "on" : "off";
  const suggestions = pathname?.startsWith("/products/") ? [PRODUCT_SUGGESTION, ...SUGGESTIONS.slice(0, 3)] : SUGGESTIONS;

  return (
    <section
      id={id}
      className="oa-panel"
      data-dev={process.env.NODE_ENV === "development" || undefined}
      data-open={open || undefined}
      data-busy={bot.busy || undefined}
      role="dialog"
      aria-labelledby={titleId}
      aria-hidden={!open}
      inert={!open}
      onKeyDown={(e) => e.key === "Escape" && onClose()}
    >
      <div className="oa-sheet">
        <header className="oa-head">
          <span className="oa-aurora" aria-hidden="true">
            <i />
            <i />
            <i />
          </span>
          <div className="oa-head-row">
            <span className="oa-ava">
              <OrkiMark size={38} mood={bot.busy ? "think" : "idle"} />
              <span className="oa-ava-dot" data-tone={tone} />
            </span>
            <div className="oa-head-text">
              <h2 id={titleId} className="oa-name">{ASSISTANT_NAME}</h2>
              <p key={statusText} className="oa-sub">
                <span className="oa-sub-dot" data-tone={tone} aria-hidden="true" />
                {statusText}
              </p>
            </div>
            <div className="oa-head-actions">
              {!bot.reviewing && bot.messages.length > 0 && <NewChatButton disabled={bot.busy} onConfirm={bot.reset} />}
              <button type="button" className="oa-icon-btn" onClick={onClose} aria-label="بستن گفتگو" {...tip("بستن", "bottom")}>
                <X aria-hidden="true" />
              </button>
            </div>
          </div>
          <span className="oa-seam" aria-hidden="true" />
        </header>

        {withSeller && (
          <div className="oa-banner" data-tone={status}>
            <span className="oa-banner-ic">
              {status === STATUS.waiting ? <Headset aria-hidden="true" /> : <Store aria-hidden="true" />}
            </span>
            <span>
              {status === STATUS.waiting
                ? "پیامتان به فروشنده رسید و به‌زودی جواب می‌دهد. می‌توانید صفحه را ببندید و بعداً برگردید."
                : "فروشنده آنلاین است و همین‌جا جوابتان را می‌دهد."}
            </span>
            {status === STATUS.waiting && (
              <span className="oa-dots" aria-hidden="true">
                <i />
                <i />
                <i />
              </span>
            )}
          </div>
        )}

        <ScrollArea className="oa-body" innerClassName="oa-messages" innerRef={listRef} onScroll={onScroll}>
          {empty ? (
            <div className="oa-welcome">
              <div className="oa-hero">
                <span className="oa-hero-glow" aria-hidden="true" />
                <OrkiMark size={86} mood="happy" />
              </div>
              <h3 className="oa-hello">
                سلام! من {ASSISTANT_NAME} هستم{" "}
                <span className="oa-wave" aria-hidden="true">
                  👋
                </span>
              </h3>
              <p className="oa-intro">دستیار هوشمند فروشگاه ارکیده. دربارهٔ چرخ خیاطی، قیمت و موجودی، ارسال و سفارش‌هایتان از من بپرسید.</p>
              {bot.enabled ? (
                <div className="oa-chips">
                  {suggestions.map((s, i) => (
                    <button key={s.text} type="button" className="oa-chip" style={{ "--i": i }} disabled={bot.busy} onClick={() => send(s.text)}>
                      <s.icon aria-hidden="true" />
                      {s.text}
                    </button>
                  ))}
                </div>
              ) : (
                bot.loaded && <HandoffCard off onHandoff={bot.handoff} />
              )}
            </div>
          ) : (
            <div className="oa-thread" role="log" aria-live="polite" aria-relevant="additions">
              {bot.messages.map((m) => (
                <Message key={m.id} m={m} bot={bot} onNavigate={onNavigate} />
              ))}
              {bot.live && <LiveReply live={bot.live} onNavigate={onNavigate} />}
              {showHandoff && <HandoffCard off={!bot.enabled} onHandoff={bot.handoff} />}
            </div>
          )}
        </ScrollArea>

        <Composer
          key={bot.reviewing ? "review" : "chat"}
          reviewing={bot.reviewing}
          sending={bot.reviewBusy}
          inputRef={inputRef}
          busy={bot.busy}
          onSend={send}
          placeholder={bot.reviewing ? "ماجرای ورود را با جزئیات توضیح دهید…" : withSeller || !bot.enabled ? "پیامتان برای فروشنده…" : `از ${ASSISTANT_NAME} بپرسید…`}
          note={
            bot.reviewing ? "حداقل ۱۵ نویسه · رمز عبور یا کد تأیید ننویسید." : withSeller || !bot.enabled
              ? "پیامتان مستقیم برای فروشنده فرستاده می‌شود."
              : `${ASSISTANT_NAME} از روی اطلاعات خود فروشگاه جواب می‌دهد.`
          }
        />
      </div>
    </section>
  );
}

// «گفتگوی تازه» دومرحله‌ای: کلیک اول دکمه را به «شروع تازه؟» تبدیل می‌کند و کلیک دوم (تا ۳ ثانیه) گفتگو را بایگانی می‌کند
function NewChatButton({ disabled, onConfirm }) {
  const [asking, setAsking] = useState(false);
  useEffect(() => {
    if (!asking) return undefined;
    const t = setTimeout(() => setAsking(false), 3000);
    return () => clearTimeout(t);
  }, [asking]);
  if (asking) {
    return (
      <button
        type="button"
        className="oa-icon-btn oa-confirm"
        disabled={disabled}
        onClick={() => {
          setAsking(false);
          onConfirm();
        }}
      >
        <Check aria-hidden="true" />
        شروع تازه؟
      </button>
    );
  }
  return (
    <button type="button" className="oa-icon-btn" disabled={disabled} onClick={() => setAsking(true)} aria-label="گفتگوی تازه" {...tip("گفتگوی تازه", "bottom")}>
      <RotateCcw aria-hidden="true" />
    </button>
  );
}

function Message({ m, bot, onNavigate }) {
  if (m.role === "event") {
    const Icon = EVENT_ICONS[m.content] ?? Info;
    return (
      <div className="oa-event oa-in" data-kind={m.content}>
        <Icon aria-hidden="true" />
        {EVENTS[m.content] ?? m.content}
      </div>
    );
  }
  if (m.role === "error") {
    return (
      <div className="oa-row oa-in" data-role="error">
        <span className="oa-ava-sm oa-ava-err">
          <AlertCircle aria-hidden="true" />
        </span>
        <div className="oa-bubble">
          <p className="oa-plain">{m.content}</p>
          {m.retry && (
            <button type="button" className="oa-retry" onClick={() => bot.retry(m)}>
              <RotateCw aria-hidden="true" />
              تلاش دوباره
            </button>
          )}
        </div>
      </div>
    );
  }
  if (m.role === "user") {
    return (
      <div className="oa-row oa-in" data-role="user" data-pending={m.pending || undefined}>
        <div className="oa-bubble">
          <p className="oa-plain">{m.content}</p>
        </div>
      </div>
    );
  }
  if (m.role === "seller") {
    return (
      <div className="oa-row oa-in" data-role="seller">
        <span className="oa-ava-sm oa-ava-seller">
          <Store aria-hidden="true" />
        </span>
        <div className="oa-col">
          <span className="oa-who">فروشنده</span>
          <div className="oa-bubble">
            <p className="oa-plain">{m.content}</p>
          </div>
        </div>
      </div>
    );
  }
  // پاسخ اُرکی؛ پاسخی که همین حالا جریانی نوشته شد بی‌انیمیشن ورود جای حباب زنده می‌نشیند
  return (
    <div className={`oa-row${m.streamed ? "" : " oa-in"}`} data-role="assistant">
      <span className="oa-ava-sm">
        <OrkiMark size={24} />
      </span>
      <div className="oa-col">
        <div className="oa-bubble">
          <RichText text={m.content} onNavigate={onNavigate} />
        </div>
        {m.products?.length > 0 && <ProductStrip items={m.products} onNavigate={onNavigate} animate={!m.streamed} />}
        {typeof m.id === "number" && m.content !== REVIEW_INTRO && m.content !== REVIEW_RELEASED && !m.content.startsWith(REVIEW_REPLY) && <Feedback m={m} onRate={bot.rate} />}
      </div>
    </div>
  );
}

// پاسخ در حال نوشتن: تا رسیدن اولین کلمه کارت «فکر کردن» (Thinking) و هالهٔ تپنده دور آواتار، بعد متن با نشانگر چشمک‌زن
function LiveReply({ live, onNavigate }) {
  const thinking = !live.content;
  return (
    <div className="oa-row oa-in" data-role="assistant" data-thinking={thinking ? "" : undefined} aria-hidden="true">
      <span className="oa-ava-sm">
        <OrkiMark size={24} mood="think" />
      </span>
      <div className="oa-col">
        <div className="oa-bubble" data-live="">
          {thinking ? <Thinking steps={live.steps} /> : <RichText text={live.content} caret onNavigate={onNavigate} />}
        </div>
        {live.products?.length > 0 && <ProductStrip items={live.products} onNavigate={onNavigate} animate />}
      </div>
    </div>
  );
}

// «در حال فکر کردن» (حباب با قاب گرادیانی چرخان): مرحله‌های کار اُرکی (رویدادهای status) پله‌پله زیر هم؛ مرحلهٔ جاری با حلقهٔ دوخت چرخان و برچسب درخشان،
// مرحله‌های تمام‌شده با تیک و متن «انجام شد» (done)، و زیر همه نوار پارچه‌ای که سوزن رویش یکسره می‌دوزد. تا رسیدن اولین مرحله: «اُرکی در حال فکر کردن…»
function Thinking({ steps }) {
  const list = steps?.length ? steps : [{ text: `${ASSISTANT_NAME} در حال فکر کردن…` }];
  const last = list.length - 1;
  return (
    <div className="oa-think">
      <ol className="oa-steps">
        {list.map((s, i) => {
          const done = i < last;
          return (
            <li key={i} className="oa-step" data-done={done ? "" : undefined}>
              {done ? (
                <span className="oa-step-ic oa-step-check">
                  <Check strokeWidth={3.2} />
                </span>
              ) : (
                <span className="oa-step-ic">
                  <svg viewBox="0 0 20 20" className="oa-ring-spin">
                    <circle cx="10" cy="10" r="7.5" className="oa-ring-track" />
                    <circle cx="10" cy="10" r="7.5" pathLength="100" className="oa-ring-arc" />
                    <circle cx="10" cy="10" r="2.1" className="oa-ring-core" />
                  </svg>
                </span>
              )}
              <span key={done ? `${s.text}-done` : s.text} className={done ? "oa-step-text" : "oa-step-text oa-step-live"}>
                {done ? (s.done ?? s.text.replace(/…$/, "")) : s.text}
              </span>
            </li>
          );
        })}
      </ol>
      <span className="oa-think-seam">
        <svg viewBox="0 0 12 26" className="oa-think-needle">
          <path className="oa-think-thread" d="M6 5C10.5 1.8 14 5.8 11.5 11" />
          <path d="M6 1V21" />
          <circle cx="6" cy="5" r="1.3" />
        </svg>
      </span>
    </div>
  );
}

// لایک (با پرتاب قلب‌های کوچک)، دیسلایک و کپی متن پاسخ
function Feedback({ m, onRate }) {
  const [copied, setCopied] = useState(false);
  const [burst, setBurst] = useState(0);
  useEffect(() => {
    if (!copied) return undefined;
    const t = setTimeout(() => setCopied(false), 1600);
    return () => clearTimeout(t);
  }, [copied]);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(m.content);
      setCopied(true);
    } catch {
      // مرورگر اجازهٔ کپی نداد
    }
  };
  return (
    <div className="oa-fb">
      <button
        type="button"
        className="oa-fb-btn"
        data-kind="up"
        aria-pressed={m.feedback === 1}
        aria-label="پاسخ مفید بود"
        {...tip("پاسخ مفید بود")}
        onClick={() => {
          if (m.feedback !== 1) setBurst((b) => b + 1);
          onRate(m, 1);
        }}
      >
        <ThumbsUp aria-hidden="true" />
        {burst > 0 && (
          <span key={burst} className="oa-burst" aria-hidden="true">
            {[0, 1, 2, 3, 4, 5].map((k) => (
              <i key={k} style={{ "--k": k }} />
            ))}
          </span>
        )}
      </button>
      <button type="button" className="oa-fb-btn" data-kind="down" aria-pressed={m.feedback === -1} aria-label="پاسخ مفید نبود" {...tip("پاسخ مفید نبود")} onClick={() => onRate(m, -1)}>
        <ThumbsDown aria-hidden="true" />
      </button>
      <button type="button" className="oa-fb-btn" data-kind="copy" aria-label="کپی پاسخ" {...tip(copied ? "کپی شد" : "کپی پاسخ")} onClick={copy}>
        {copied ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
      </button>
    </div>
  );
}

// کارت‌های محصولی که اُرکی پیشنهاد داده: ردیف افقی با اسکرول و چسبیدن کارت‌ها؛ کل کارت لینک صفحهٔ محصول است
function ProductStrip({ items, onNavigate, animate }) {
  return (
    <div className="oa-cards" data-animate={animate || undefined}>
      {items.map((p, i) => (
        <Link key={p.id} href={`/products/${p.slug}`} className="oa-card" style={{ "--i": i }} onClick={onNavigate}>
          <span className="oa-card-img">
            {p.image ? <AppImage src={p.image} alt="" width={168} height={126} sizes="168px" /> : <Package aria-hidden="true" />}
            {p.discount > 0 && <span className="oa-card-off">{fa(p.discount)}٪</span>}
            {p.soldOut && <span className="oa-card-out">ناموجود</span>}
          </span>
          <span className="oa-card-body">
            <span className="oa-card-name">{p.name}</span>
            <span className="oa-card-price">
              {p.discount > 0 && p.price > p.finalPrice && <s>{fa(p.price)}</s>}
              <b>{fa(p.finalPrice)}</b>
              <small>تومان</small>
            </span>
            <span className="oa-card-cta">
              <Eye aria-hidden="true" />
              مشاهده
            </span>
          </span>
        </Link>
      ))}
    </div>
  );
}

// پیشنهاد اتصال به فروشنده: بعد از چند پاسخ دیسلایک‌شده، وقتی اُرکی جوابی برای پیام مشتری نداشت، یا وقتی اُرکی در دسترس نیست
function HandoffCard({ off = false, onHandoff }) {
  const [busy, setBusy] = useState(false);
  return (
    <div className="oa-handoff oa-in">
      <span className="oa-handoff-ic" aria-hidden="true">
        <Headset />
      </span>
      <div className="oa-handoff-text">
        <b>{off ? `${ASSISTANT_NAME} فعلاً در دسترس نیست` : "جوابتان را پیدا نکردید؟"}</b>
        <span>{off ? "پیامتان را برای فروشنده بفرستید؛ همین‌جا جوابتان را می‌دهد." : "می‌توانم شما را به فروشنده وصل کنم تا خودش جوابتان را بدهد."}</span>
      </div>
      <button
        type="button"
        className="oa-cta"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          await onHandoff();
          setBusy(false);
        }}
      >
        <Headset aria-hidden="true" />
        اتصال به فروشنده
      </button>
    </div>
  );
}

// کادر پیام: بلند شونده تا ۵ خط، Enter = فرستادن و Shift+Enter = خط تازه؛ دکمهٔ فرستادن با هر پیام پرواز می‌کند.
function Composer({ inputRef, busy, reviewing, sending, onSend, placeholder, note }) {
  const [text, setText] = useState("");
  const [flights, setFlights] = useState(0);
  const clean = text.trim();
  const disabled = busy || clean.length < (reviewing ? REVIEW_MIN_LENGTH : 1);
  const sendLabel = reviewing ? "ارسال برای بررسی مدیر" : "فرستادن";

  useLayoutEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 124)}px`;
  }, [text, inputRef]);

  const submit = async () => {
    if (disabled) return;
    const result = onSend(clean);
    if (reviewing && !await result) return;
    setText("");
    setFlights((n) => n + 1);
  };

  return (
    <form
      className="oa-compose"
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      <div className="oa-field">
        <textarea
          ref={inputRef}
          rows={1}
          value={text}
          maxLength={MAX_MESSAGE_LENGTH}
          readOnly={sending}
          placeholder={placeholder}
          aria-label="پیام شما"
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault();
              submit();
            }
          }}
        />
        <span className="flex shrink-0" {...tip(disabled ? sendLabel : undefined)}>
          <button type="submit" className="oa-send" disabled={disabled} aria-label={sendLabel} {...tip(disabled ? undefined : sendLabel)}>
            <SendHorizontal key={flights} data-fly={flights ? "" : undefined} aria-hidden="true" />
          </button>
        </span>
      </div>
      <div className="oa-foot">
        <span>{note}</span>
        {(reviewing || text.length > MAX_MESSAGE_LENGTH * 0.8) && (
          <span className="oa-count">
            {fa(text.length)} / {fa(MAX_MESSAGE_LENGTH)}
          </span>
        )}
      </div>
    </form>
  );
}
