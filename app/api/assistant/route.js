import { NextResponse } from "next/server";
import { hit, limitByIp, tooManyRequests } from "@/lib/rateLimit";
import { MAX_MESSAGE_LENGTH, STATUS, canHandoff, wantsSeller } from "@/lib/assistant/config";
import { addMessage, chatIdentity, currentChat, listMessages, recordOutcome, shapeChat, shapeMessage, startHandoff } from "@/lib/assistant/chats";
import { activeEngine, aiReady, runTurn, turnErrorText } from "@/lib/assistant/engine";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

const NO_STORE = { "Cache-Control": "no-store" };
const bad = (error, status = 400) => NextResponse.json({ error }, { status });

// ویجت اُرکی، گفتگوی جاری مشتری (کاربر واردشده با توکن یا مهمان با هدر x-orki-guest).
// GET: وضعیت اُرکی (روشن بودن و موتور: rules یا claude) و پیام‌های گفتگو (?after=<id> فقط پیام‌های تازه؛ برای سرزدن ویجت وقتی منتظر جواب فروشنده است)
export async function GET(req) {
  try {
    const poll = limitByIp(req, "orki-read", 400, 600);
    if (poll) return tooManyRequests(poll.retryAfter);
    const engine = activeEngine();
    const enabled = engine !== null;
    const identity = await chatIdentity(req);
    if (!identity) return NextResponse.json({ enabled, engine, chat: null, messages: [] }, { headers: NO_STORE });
    const after = Math.max(0, parseInt(new URL(req.url).searchParams.get("after"), 10) || 0);
    const chat = await currentChat(identity);
    const messages = chat ? await listMessages(chat.id, { after }) : [];
    return NextResponse.json({ enabled, engine, chat: shapeChat(chat), messages }, { headers: NO_STORE });
  } catch (error) {
    console.error("اُرکی: خطا در خواندن گفتگو:", error.message);
    return bad("دریافت گفتگو انجام نشد.", 500);
  }
}

// پیام تازهٔ مشتری. پاسخ یک جریان NDJSON است (هر خط یک رویداد JSON):
//   user: پیام ذخیره‌شدهٔ مشتری | status: کاری که اُرکی در حال انجامش است | delta: تکهٔ تازهٔ متن پاسخ | rewind: متن تا این‌جا (بعد از تکرار یک نوبت)
//   products: کارت‌های محصول | event: رویداد گفتگو (مثل درخواست اتصال به فروشنده) | done: پایان، با وضعیت گفتگو و پاسخ ذخیره‌شده | error: خطا
// وقتی گفتگو دست فروشنده است (waiting / seller) اُرکی جواب نمی‌دهد و پیام فقط برای فروشنده ذخیره می‌شود
export async function POST(req) {
  const identity = await chatIdentity(req);
  if (!identity) return bad("شناسهٔ گفتگو نامعتبر است.");

  let body;
  try {
    body = await req.json();
  } catch {
    return bad("درخواست نامعتبر است.");
  }
  const text = typeof body?.text === "string" ? body.text.replace(/\r\n?/g, "\n").trim() : "";
  if (!text) return bad("پیام خالی است.");
  if (text.length > MAX_MESSAGE_LENGTH) return bad(`پیام حداکثر ${MAX_MESSAGE_LENGTH.toLocaleString("fa-IR")} نویسه می‌تواند باشد.`);

  // سقف پیام: هر IP، و هر مشتری در ۱۰ دقیقه و در روز (جلوی پیام انبوه؛ با موتور claude هر پاسخ هزینه هم دارد)
  const who = identity.user ? `u${identity.user.id}` : `g${identity.guestKey}`;
  const ipLimit = limitByIp(req, "orki", 40, 600);
  if (ipLimit) return tooManyRequests(ipLimit.retryAfter, "پیام‌های زیادی فرستاده‌اید.");
  for (const [key, limit, windowSec] of [[`orki:${who}`, 15, 600], [`orki-day:${who}`, 120, 86400]]) {
    const rl = hit(key, limit, windowSec);
    if (rl.limited) return tooManyRequests(rl.retryAfter, "پیام‌های زیادی فرستاده‌اید.");
  }

  let chat, userMessage;
  try {
    chat = await currentChat(identity, { create: true });
    userMessage = await addMessage(chat.id, { role: "user", content: text });
  } catch (error) {
    console.error("اُرکی: ذخیرهٔ پیام انجام نشد:", error.message);
    return bad("فرستادن پیام انجام نشد.", 500);
  }

  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      // اگر مشتری صفحه را بست، نوشتن بی‌اثر می‌شود ولی پاسخ تا آخر ساخته و ذخیره می‌شود تا با بازگشت ببیندش
      const send = (event) => {
        try {
          controller.enqueue(encoder.encode(`${JSON.stringify(event)}\n`));
        } catch {
          // جریان بسته شده
        }
      };
      send({ t: "user", message: shapeMessage(userMessage) });
      try {
        const ready = aiReady();
        if (chat.status !== STATUS.ai) {
          send({ t: "done", chat: shapeChat(chat), message: null });
        } else if (canHandoff(chat, ready) && wantsSeller(text)) {
          const handoff = await startHandoff(chat, identity);
          send({ t: "event", message: shapeMessage(handoff.event) });
          send({ t: "done", chat: shapeChat(handoff.chat), message: null });
        } else if (!ready) {
          // اُرکی خاموش است: ویجت کارت «اتصال به فروشنده» را نشان می‌دهد
          send({ t: "done", chat: shapeChat(chat), message: null });
        } else {
          try {
            const answer = await runTurn({ chat, text, user: identity.user, page: body?.page, send });
            const saved = await addMessage(chat.id, { role: "assistant", content: answer.text, ...(answer.cards.length ? { products: answer.cards } : null) });
            // موتور قاعده‌محور می‌گوید جوابی داشت یا نه (پیام بی‌جواب در پنل دیده می‌شود و «اتصال به فروشنده» را باز می‌کند)
            const updated = typeof answer.unanswered === "boolean" ? await recordOutcome(chat, userMessage.id, answer.unanswered) : chat;
            send({ t: "done", chat: shapeChat(updated), message: shapeMessage(saved) });
          } catch (error) {
            send({ t: "error", error: await turnErrorText(error), chat: shapeChat(chat) });
          }
        }
      } catch (error) {
        console.error("اُرکی: خطا در گفتگو:", error.message);
        send({ t: "error", error: "پاسخ‌دادن با مشکل روبه‌رو شد؛ لطفاً دوباره تلاش کنید.", chat: shapeChat(chat) });
      }
      try {
        controller.close();
      } catch {
        // جریان بسته شده
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "application/x-ndjson; charset=utf-8",
      "Cache-Control": "no-store, no-transform",
      "X-Accel-Buffering": "no", // nginx جریان را نگه ندارد تا متن تکه‌تکه برسد
    },
  });
}
