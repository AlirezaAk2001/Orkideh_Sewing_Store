"use client";

import { useMemo, useState } from "react";
import { Dialog } from "@mui/material";
import { BookOpenText, Check, Eye, Tags, X } from "lucide-react";
import { TextArea, TextInput } from "@/app/admin/_form/Fields";
import RichText from "@/app/components/assistant/RichText";
import OrkiMark from "@/app/components/assistant/OrkiMark";
import { tip } from "@/lib/tip";
import { GENERIC, parseKeywords, understand } from "@/lib/assistant/understand";
import { fa } from "../../_ui/shared";
import { Switch } from "./FaqCard";

const LIMITS = { question: 200, keywords: 800, answer: 2000 };

// کلیدواژه‌های پیشنهادی برای پرسشی که از «پرسش‌های بی‌جواب» آمده: کلمه‌های مهم خود پرسش (بدون «چرخ» و «خیاطی»)
function suggestKeywords(question) {
  const words = understand(question).tokens.filter((t) => !GENERIC.has(t) && !/^\d+$/.test(t));
  return words.slice(0, 4).join("، ");
}

// پنجرهٔ نوشتن یا ویرایش پاسخ آماده: پرسش نمونه، کلیدواژه‌ها (با پیش‌نمایش چیپ‌ها)، متن پاسخ (با پیش‌نمایش در حباب گفتگو) و فعال بودن.
// faq: ویرایش؛ draft: پر کردن فرم تازه (از «پرسش‌های بی‌جواب» یا «امتحان اُرکی»)؛ onSave(values) → true اگر ذخیره شد
type FaqEditorProps = {
  faq: import("@prisma/client").AssistantFaq | null;
  draft: { question?: string } | null;
  fromQuestion?: boolean;
  onClose: () => void;
  onSave: (values: Pick<import("@prisma/client").AssistantFaq, "question" | "keywords" | "answer" | "active">) => Promise<boolean>;
};

export default function FaqEditor({ faq, draft, fromQuestion = false, onClose, onSave }: FaqEditorProps) {
  const [question, setQuestion] = useState(() => (faq?.question ?? draft?.question ?? "").slice(0, LIMITS.question));
  const [keywords, setKeywords] = useState(() => faq?.keywords ?? (draft?.question ? suggestKeywords(draft.question) : ""));
  const [answer, setAnswer] = useState(faq?.answer ?? "");
  const [active, setActive] = useState(faq?.active ?? true);
  const [saving, setSaving] = useState(false);
  const [tried, setTried] = useState(false);
  const chips = useMemo(() => parseKeywords(keywords), [keywords]);

  const errors = {
    question: !question.trim() ? "پرسش نمونه را بنویسید." : null,
    keywords: !chips.length ? "دست‌کم یک کلیدواژه بنویسید." : null,
    answer: !answer.trim() ? "متن پاسخ را بنویسید." : null,
  };
  const invalid = Object.values(errors).some(Boolean);

  const submit = async (e) => {
    e.preventDefault();
    setTried(true);
    if (invalid || saving) return;
    setSaving(true);
    const ok = await onSave({ question: question.trim(), keywords: keywords.trim(), answer: answer.trim(), active });
    if (!ok) setSaving(false);
  };

  return (
    <Dialog
      open
      onClose={saving ? undefined : onClose}
      dir="rtl"
      aria-labelledby="asf-editor-title"
      PaperProps={{ sx: { overflow: "hidden", borderRadius: "24px", width: "100%", maxWidth: 680, m: 2, boxShadow: "0 30px 70px -20px rgb(0 0 0 / 0.35)" } }}
    >
      <form onSubmit={submit} noValidate className="asf-editor">
        <header className="asf-editor-head">
          <span className="asf-editor-ic" aria-hidden="true">
            <BookOpenText />
          </span>
          <div className="min-w-0 flex-1">
            <h2 id="asf-editor-title" className="text-lg font-extrabold text-gray-900">
              {faq ? "ویرایش پاسخ آماده" : "پاسخ آمادهٔ تازه"}
            </h2>
            <p className="text-[12.5px] leading-6 text-gray-500">
              {fromQuestion ? "برای پرسشی که اُرکی جوابی برایش نداشت؛ با ذخیره، از فهرست بی‌جواب‌ها برداشته می‌شود." : "اگر پیام مشتری یکی از کلیدواژه‌ها را داشته باشد، اُرکی همین پاسخ را می‌دهد."}
            </p>
          </div>
          <button type="button" className="asf-x btn-flat" onClick={onClose} disabled={saving} aria-label="بستن" {...tip("بستن", "bottom")}>
            <X aria-hidden="true" />
          </button>
        </header>

        <div className="asf-editor-body">
          <TextInput
            label="پرسش نمونه"
            required
            maxLength={LIMITS.question}
            placeholder="مثلاً: گارانتی چرخ‌ها چه مدت است؟"
            value={question}
            error={tried ? errors.question : undefined}
            hint="همان‌طور که مشتری می‌پرسد؛ کلمه‌های مهمش هم به پیدا شدن این پاسخ کمک می‌کنند."
            onChange={(e) => setQuestion(e.target.value)}
          />

          <div>
            <TextArea
              label="کلیدواژه‌ها"
              required
              rows={2}
              maxLength={LIMITS.keywords}
              placeholder="گارانتی، ضمانت، وارانتی"
              value={keywords}
              error={tried ? errors.keywords : undefined}
              hint="با «،» یا خط تازه جدا کنید. عبارت دوکلمه‌ای (مثل «ارسال رایگان») دقیق‌تر از یک کلمهٔ تنهاست؛ شکل‌های محاوره‌ای را هم بنویسید («میخوام»، «میشه»)."
              onChange={(e) => setKeywords(e.target.value)}
            />
            {chips.length > 0 && (
              <div className="asf-kws mt-2" aria-label="کلیدواژه‌های شناخته‌شده">
                <Tags className="asf-kws-ic" aria-hidden="true" />
                {chips.map((k) => (
                  <span key={k} className="asf-kw asf-kw-pop">
                    {k}
                  </span>
                ))}
              </div>
            )}
          </div>

          <TextArea
            label="متن پاسخ"
            required
            rows={6}
            maxLength={LIMITS.answer}
            placeholder="پاسخی که اُرکی به مشتری می‌دهد…"
            value={answer}
            error={tried ? errors.answer : undefined}
            hint={`قالب ساده: **پررنگ**، فهرست با «- » اول خط، و لینک داخل سایت مثل [سبد خرید](/profile?tab=cart). ${fa(answer.length)} از ${fa(LIMITS.answer)} نویسه.`}
            onChange={(e) => setAnswer(e.target.value)}
          />

          {answer.trim() && (
            <div className="asf-preview">
              <span className="asf-preview-label">
                <Eye aria-hidden="true" />
                در گفتگو این‌طور دیده می‌شود
              </span>
              <div className="asf-preview-row">
                <span className="asf-preview-ava" aria-hidden="true">
                  <OrkiMark size={30} />
                </span>
                <div className="asf-bubble">
                  <RichText text={answer} />
                </div>
              </div>
            </div>
          )}

          <div className="flex items-center justify-between gap-3 rounded-2xl bg-gray-50 px-4 py-3 ring-1 ring-gray-200">
            <span className="text-sm leading-6 text-gray-700">
              <b className="text-gray-900">فعال</b>؛ اُرکی از این پاسخ استفاده کند
            </span>
            <Switch checked={active} onChange={setActive} label="فعال بودن پاسخ" />
          </div>
        </div>

        <footer className="asf-editor-foot">
          <button type="button" className="asf-btn asf-btn-ghost" onClick={onClose} disabled={saving}>
            <X aria-hidden="true" />
            انصراف
          </button>
          <button type="submit" className="asf-btn asf-btn-primary" disabled={saving || (tried && invalid)}>
            <Check aria-hidden="true" />
            {saving ? "در حال ذخیره…" : faq ? "ذخیرهٔ تغییرات" : "افزودن پاسخ"}
          </button>
        </footer>
      </form>
    </Dialog>
  );
}
