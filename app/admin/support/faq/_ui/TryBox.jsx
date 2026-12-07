"use client";

import { useState } from "react";
import { BookOpenText, Bot, CircleHelp, FlaskConical, Package, PenLine, Play, Smile } from "lucide-react";
import RichText from "@/app/components/assistant/RichText";
import OrkiMark from "@/app/components/assistant/OrkiMark";
import { api } from "../../_ui/shared";

// منبع جواب اُرکی (source.kind از موتور) با آیکون و رنگ
const SOURCES = {
  faq: { icon: BookOpenText, tone: "faq", prefix: "پاسخ آماده" },
  intent: { icon: Bot, tone: "intent", prefix: "جواب داخلی" },
  products: { icon: Package, tone: "products", prefix: "محصولات" },
  smalltalk: { icon: Smile, tone: "intent", prefix: "گپ کوتاه" },
  miss: { icon: CircleHelp, tone: "miss", prefix: "" },
};

// «امتحان اُرکی»: یک پرسش دلخواه به موتور خود سایت (بدون ذخیره، مثل مشتری مهمان). نشان می‌دهد جواب از کجا آمد؛ اگر از پاسخ آماده بود دکمهٔ ویرایش همان،
// و اگر بی‌جواب بود دکمهٔ نوشتن پاسخ برایش
export default function TryBox({ onEdit, onWrite }) {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null); // { question, text, cards, source, unanswered } یا { error }

  const run = async (e) => {
    e.preventDefault();
    const q = text.trim();
    if (!q || busy) return;
    setBusy(true);
    try {
      const r = await api("/api/admin/support/faq/test", { method: "POST", body: { text: q } });
      setResult({ ...r, question: q });
    } catch (error) {
      setResult({ error: error.message, question: q });
    } finally {
      setBusy(false);
    }
  };

  const meta = result?.source ? SOURCES[result.source.kind] ?? SOURCES.intent : null;
  const SourceIcon = meta?.icon;

  return (
    <section className="asp-pane asf-try" aria-label="امتحان اُرکی">
      <header className="asf-side-head">
        <span className="asf-side-ic" data-tone="try" aria-hidden="true">
          <FlaskConical />
        </span>
        <div className="min-w-0">
          <h2 className="asf-side-title">امتحان اُرکی</h2>
          <p className="asf-side-hint">یک پرسش بنویسید و ببینید اُرکی چه جوابی می‌دهد.</p>
        </div>
      </header>
      <form className="asf-try-form" onSubmit={run}>
        <input value={text} onChange={(e) => setText(e.target.value)} maxLength={1000} placeholder="مثلاً: گارانتی چرخ‌ها چقدره؟" aria-label="پرسش آزمایشی" />
        <button type="submit" className="asf-btn asf-btn-primary" disabled={!text.trim() || busy}>
          <Play aria-hidden="true" />
          {busy ? "…" : "امتحان"}
        </button>
      </form>

      {result && (
        <div key={result.question + (result.text ?? result.error)} className="asf-try-result">
          {result.error ? (
            <p className="text-sm text-red-600">{result.error}</p>
          ) : (
            <>
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="asf-source" data-tone={meta.tone}>
                  <SourceIcon aria-hidden="true" />
                  {result.source.kind === "miss" ? "متوجه نشد" : `${meta.prefix}: ${result.source.label}`}
                </span>
                {result.unanswered && result.source.kind !== "miss" && (
                  <span className="asf-source" data-tone="miss">
                    <CircleHelp aria-hidden="true" />
                    بی‌جواب حساب می‌شود
                  </span>
                )}
              </div>
              <div className="asf-preview-row mt-2.5">
                <span className="asf-preview-ava" aria-hidden="true">
                  <OrkiMark size={26} />
                </span>
                <div className="asf-bubble asf-bubble-sm">
                  <RichText text={result.text} />
                  {result.cards?.length > 0 && (
                    <div className="asf-try-cards">
                      {result.cards.map((c) => (
                        <span key={c.id} className="asp-pill asp-product">
                          <Package aria-hidden="true" />
                          {c.name}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>
              {result.unanswered && <p className="asf-try-note">برای مشتری کارت «اتصال به فروشنده» هم باز می‌شود.</p>}
              {(result.source.kind === "faq" || result.unanswered) && (
                <button
                  type="button"
                  className="asf-btn asf-btn-soft mt-2.5"
                  onClick={() => (result.source.kind === "faq" ? onEdit(result.source.id) : onWrite(result.question))}
                >
                  <PenLine aria-hidden="true" />
                  {result.source.kind === "faq" ? "ویرایش همین پاسخ" : "نوشتن پاسخ برای این پرسش"}
                </button>
              )}
            </>
          )}
        </div>
      )}
    </section>
  );
}
