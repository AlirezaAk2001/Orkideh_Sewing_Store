"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import toast from "react-hot-toast";
import { GUEST_KEY_PATTERN, STATUS } from "@/lib/assistant/config";

// منطق ویجت اُرکی: بارگذاری گفتگو، فرستادن پیام و خواندن پاسخ جریانی، بازخورد، اتصال به فروشنده، گفتگوی تازه، و سرزدن دوره‌ای وقتی گفتگو دست فروشنده است.
// مشتری مهمان با یک شناسهٔ تصادفی در localStorage شناخته می‌شود (هدر x-orki-guest) و کاربر واردشده با توکن؛ با ورود به حساب گفتگوی مهمانی به حسابش منتقل می‌شود.

const GUEST_KEY = "orki:guest";
const SEEN_KEY = "orki:seen"; // شناسهٔ آخرین پیامی که مشتری دیده (برای نشان پیام تازهٔ فروشنده روی دکمهٔ ویجت)
const LIVE_KEY = "orki:live"; // گفتگو دست فروشنده است: بعد از بارگذاری دوبارهٔ صفحه هم برای پیام تازه سر زده شود
const POLL_OPEN_MS = 4000;
const POLL_CLOSED_MS = 20000;

const store = {
  get(key) {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  },
  set(key, value) {
    try {
      if (value === null) localStorage.removeItem(key);
      else localStorage.setItem(key, value);
    } catch {
      // حالت خصوصی مرورگر
    }
  },
};

// UUID نسخهٔ ۴؛ crypto.randomUUID فقط در https (یا localhost) هست
function uuid() {
  if (typeof crypto.randomUUID === "function") return crypto.randomUUID();
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const h = [...b].map((x) => x.toString(16).padStart(2, "0")).join("");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

function guestKey() {
  let key = store.get(GUEST_KEY);
  if (!key || !GUEST_KEY_PATTERN.test(key)) {
    key = uuid();
    store.set(GUEST_KEY, key);
  }
  return key;
}

function headers(json = false) {
  const h = { "x-orki-guest": guestKey() };
  const token = store.get("token");
  if (token) h.Authorization = `Bearer ${token}`;
  if (json) h["Content-Type"] = "application/json";
  return h;
}

async function call(path, body) {
  const res = await fetch(path, body === undefined ? { headers: headers(), cache: "no-store" } : { method: "POST", headers: headers(true), body: JSON.stringify(body) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || "ارتباط با سرور برقرار نشد.");
  return data;
}

const isLive = (chat) => chat?.status === STATUS.waiting || chat?.status === STATUS.seller;
const lastSavedId = (messages) => {
  for (let i = messages.length - 1; i >= 0; i--) if (typeof messages[i].id === "number") return messages[i].id;
  return 0;
};

// پیام‌های تازه بدون تکرار (با شناسه)
function merge(list, incoming) {
  if (!incoming.length) return list;
  const ids = new Set(list.map((m) => m.id));
  const fresh = incoming.filter((m) => !ids.has(m.id));
  return fresh.length ? [...list, ...fresh] : list;
}

// open: پنل باز است؛ userId: کاربر واردشده (با عوض شدنش گفتگو دوباره خوانده می‌شود)؛ active: ویجت برای این صفحه/کاربر فعال است
export function useAssistant({ open, userId, active }) {
  const [loaded, setLoaded] = useState(false);
  const [enabled, setEnabled] = useState(true);
  const [engine, setEngine] = useState(null); // rules (موتور خود سایت) یا claude (هوش مصنوعی)
  const [chat, setChat] = useState(null);
  const [messages, setMessages] = useState([]);
  const [live, setLive] = useState(null); // پاسخ در حال نوشتن اُرکی: { content, products, steps: [{ text, done }] } (steps = مرحله‌های «فکر کردن»)
  const [busy, setBusy] = useState(false);
  const [unread, setUnread] = useState(0);
  // آخرین مقدارها برای سرزدن دوره‌ای و پاسخ‌های ناهمگام (بدون ساختن دوبارهٔ تایمرها)
  const messagesRef = useRef(messages);
  const openRef = useRef(open);
  useEffect(() => {
    messagesRef.current = messages;
    openRef.current = open;
  }, [messages, open]);

  const remember = useCallback((nextChat) => {
    setChat(nextChat);
    store.set(LIVE_KEY, isLive(nextChat) ? "1" : null);
  }, []);

  // بارگذاری کامل گفتگو. پنل بسته: پیام‌های فروشنده‌ای که مشتری هنوز ندیده روی دکمه شمرده می‌شوند
  const load = useCallback(async () => {
    try {
      const data = await call("/api/assistant");
      setEnabled(data.enabled);
      setEngine(data.engine ?? null);
      remember(data.chat);
      setMessages(data.messages);
      setLoaded(true);
      if (!openRef.current) {
        const seen = Number(store.get(SEEN_KEY)) || 0;
        setUnread(data.messages.filter((m) => m.role === "seller" && m.id > seen).length);
      }
    } catch {
      setLoaded(true);
    }
  }, [remember]);

  // با باز شدن پنل (بار اول) گفتگو خوانده می‌شود؛ اگر گفتگو دست فروشنده بود از همان ابتدا (برای نشان پیام تازه)
  useEffect(() => {
    if (!active) return;
    if ((open || store.get(LIVE_KEY)) && !loaded) load();
  }, [active, open, loaded, load]);

  // ورود و خروج از حساب: گفتگوی مشتری عوض می‌شود
  const firstUser = useRef(userId);
  useEffect(() => {
    if (firstUser.current === userId) return;
    firstUser.current = userId;
    setMessages([]);
    remember(null);
    setLive(null);
    setUnread(0);
    if (loaded) load();
  }, [userId, loaded, load, remember]);

  // پنل باز: همه دیده شده‌اند
  useEffect(() => {
    if (!open) return;
    setUnread(0);
    const last = lastSavedId(messages);
    if (last) store.set(SEEN_KEY, String(last));
  }, [open, messages]);

  // سرزدن دوره‌ای وقتی گفتگو دست فروشنده است (پنل باز: هر ۴ ثانیه، بسته: هر ۲۰ ثانیه؛ زبانهٔ پنهان: هیچ)
  const liveChat = active && isLive(chat);
  useEffect(() => {
    if (!liveChat) return undefined;
    let stopped = false;
    const tick = async () => {
      if (document.visibilityState !== "visible" || busy) return;
      try {
        const data = await call(`/api/assistant?after=${lastSavedId(messagesRef.current)}`);
        if (stopped) return;
        setEnabled(data.enabled);
        setEngine(data.engine ?? null);
        remember(data.chat);
        if (data.messages.length) {
          setMessages((list) => merge(list, data.messages));
          if (!openRef.current) setUnread((n) => n + data.messages.filter((m) => m.role === "seller").length);
        }
      } catch {
        // دفعهٔ بعد
      }
    };
    const id = setInterval(tick, open ? POLL_OPEN_MS : POLL_CLOSED_MS);
    return () => {
      stopped = true;
      clearInterval(id);
    };
  }, [liveChat, open, busy, remember]);

  const send = useCallback(
    async (input) => {
      const text = String(input ?? "").trim();
      if (!text || busy) return;
      setBusy(true);
      const tempId = `tmp-${Date.now()}`;
      setMessages((list) => [...list, { id: tempId, role: "user", content: text, pending: true }]);
      const expectsReply = enabled && (chat?.status ?? STATUS.ai) === STATUS.ai;
      setLive(expectsReply ? { content: "", products: null, steps: [] } : null);

      let content = "";
      let frame = 0;
      let userId = tempId; // پیام مشتری؛ بعد از ذخیره شناسهٔ واقعی‌اش
      const flush = () => {
        frame = 0;
        setLive((l) => (l ? { ...l, content } : l));
      };
      // پیام خطا زیر پیام مشتری؛ «تلاش دوباره» همان پیام را برمی‌دارد و دوباره می‌فرستد (drop)
      const fail = (error) => {
        setLive(null);
        setMessages((list) => [
          ...list.map((m) => (m.id === userId ? { ...m, pending: false } : m)),
          { id: `err-${Date.now()}`, role: "error", content: error, retry: text, drop: userId },
        ]);
      };

      try {
        const res = await fetch("/api/assistant", { method: "POST", headers: headers(true), body: JSON.stringify({ text, page: window.location.pathname }) });
        if (!res.ok || !res.body) {
          const data = await res.json().catch(() => ({}));
          fail(data.error || "فرستادن پیام انجام نشد.");
          return;
        }
        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";
        const handle = (event) => {
          switch (event.t) {
            case "user":
              userId = event.message.id;
              setMessages((list) => list.map((m) => (m.id === tempId ? event.message : m)));
              break;
            case "status":
              // مرحلهٔ تازهٔ «فکر کردن» (done = متن همان مرحله بعد از تمام شدن؛ موتور Claude آن را ندارد)
              setLive((l) => (!l || l.steps.at(-1)?.text === event.text ? l : { ...l, steps: [...l.steps, { text: event.text, done: event.done ?? null }] }));
              break;
            case "delta":
              content += event.text;
              if (!frame) frame = requestAnimationFrame(flush);
              break;
            case "rewind":
              content = event.text;
              flush();
              break;
            case "products":
              setLive((l) => (l ? { ...l, products: event.items } : l));
              break;
            case "event":
              setMessages((list) => merge(list, [event.message]));
              break;
            case "done":
              cancelAnimationFrame(frame);
              setLive(null);
              if (event.message) setMessages((list) => merge(list, [{ ...event.message, streamed: true }]));
              remember(event.chat);
              break;
            case "error":
              cancelAnimationFrame(frame);
              if (event.chat) remember(event.chat);
              fail(event.error);
              break;
            default:
          }
        };
        for (;;) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          let nl;
          while ((nl = buffer.indexOf("\n")) >= 0) {
            const line = buffer.slice(0, nl).trim();
            buffer = buffer.slice(nl + 1);
            if (line) handle(JSON.parse(line));
          }
        }
      } catch {
        fail("ارتباط قطع شد؛ لطفاً دوباره تلاش کنید.");
      } finally {
        cancelAnimationFrame(frame);
        setLive(null);
        setBusy(false);
      }
    },
    [busy, enabled, chat, remember]
  );

  // تلاش دوباره برای پیامی که جواب نگرفت: پیام خطا و خود پیام مشتری از فهرست برداشته و همان متن دوباره فرستاده می‌شود
  const retry = useCallback(
    (errorMessage) => {
      setMessages((list) => list.filter((m) => m.id !== errorMessage.id && m.id !== errorMessage.drop));
      send(errorMessage.retry);
    },
    [send]
  );

  // لایک / دیسلایک (زدن دوباره همان، بازخورد را برمی‌دارد)
  const rate = useCallback(
    async (message, value) => {
      const next = message.feedback === value ? 0 : value;
      const before = message.feedback ?? null;
      setMessages((list) => list.map((m) => (m.id === message.id ? { ...m, feedback: next || null } : m)));
      try {
        const data = await call("/api/assistant/feedback", { messageId: message.id, value: next });
        remember(data.chat);
      } catch (error) {
        setMessages((list) => list.map((m) => (m.id === message.id ? { ...m, feedback: before } : m)));
        toast.error(error.message);
      }
    },
    [remember]
  );

  const handoff = useCallback(async () => {
    try {
      const data = await call("/api/assistant/handoff", {});
      remember(data.chat);
      if (data.message) setMessages((list) => merge(list, [data.message]));
    } catch (error) {
      toast.error(error.message);
    }
  }, [remember]);

  const reset = useCallback(async () => {
    try {
      await call("/api/assistant/reset", {});
      setMessages([]);
      remember(null);
      setLive(null);
    } catch (error) {
      toast.error(error.message);
    }
  }, [remember]);

  return { loaded, enabled, engine, chat, messages, live, busy, unread, send, retry, rate, handoff, reset };
}
