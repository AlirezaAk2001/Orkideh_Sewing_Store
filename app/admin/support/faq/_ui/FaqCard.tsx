"use client";

import { ChartNoAxesColumn, MessageCircleQuestion, Tags } from "lucide-react";
import { IconAction } from "@/app/admin/_list/IconAction";
import { PenIcon, TrashCan } from "@/app/components/ActionIcons";
import RichText from "@/app/components/assistant/RichText";
import { ago, fa } from "../../_ui/shared";

// کلید فعال/غیرفعال (همان کلید صفحهٔ روش‌های ارسال؛ ظاهر در shipping/switch.css با پیشوند shs-)
export function Switch({ checked, onChange, label }: { checked: boolean; onChange: (checked: boolean) => void; label: string }) {
  return (
    <button type="button" role="switch" aria-checked={checked} aria-label={label} onClick={() => onChange(!checked)} className="shs btn-flat">
      <span aria-hidden="true" className="shs-knob" />
      <span aria-hidden="true" className="shs-txt shs-on">
        فعال
      </span>
      <span aria-hidden="true" className="shs-txt shs-off">
        غیرفعال
      </span>
    </button>
  );
}

// کارت یک پاسخ آماده: پرسش نمونه، کلیدواژه‌ها، متن پاسخ (همان‌طور که در گفتگو دیده می‌شود)، و چند بار به مشتری داده شده
type FaqCardProps = {
  faq: Pick<import("@prisma/client").AssistantFaq, "question" | "active" | "answer" | "hits"> & { keywordList: string[]; lastHitAt: string | null };
  index: number;
  now: number;
  onEdit: () => void;
  onDelete: () => void;
  onToggle: (checked: boolean) => void;
};

export default function FaqCard({ faq, index, now, onEdit, onDelete, onToggle }: FaqCardProps) {
  return (
    <article className="asf-card" data-off={faq.active ? undefined : ""} style={{ "--i": Math.min(index, 8) }}>
      <header className="flex items-start gap-3">
        <span className="asf-q-ic" aria-hidden="true">
          <MessageCircleQuestion />
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="asf-q">{faq.question}</h3>
          <div className="asf-kws" aria-label="کلیدواژه‌ها">
            <Tags className="asf-kws-ic" aria-hidden="true" />
            {faq.keywordList.map((k) => (
              <span key={k} className="asf-kw">
                {k}
              </span>
            ))}
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <Switch checked={faq.active} onChange={onToggle} label={`فعال بودن پاسخ «${faq.question}»`} />
          <IconAction label="ویرایش پاسخ" onClick={onEdit}>
            <PenIcon />
          </IconAction>
          <IconAction label="حذف پاسخ" onClick={onDelete} tone="danger">
            <TrashCan />
          </IconAction>
        </div>
      </header>
      <div className="asf-answer">
        <RichText text={faq.answer} />
      </div>
      <footer className="asf-meta">
        <ChartNoAxesColumn aria-hidden="true" />
        {faq.hits ? (
          <>
            <b>{fa(faq.hits)}</b> بار به مشتری داده شده{faq.lastHitAt && ` · آخرین بار ${ago(faq.lastHitAt, now)}`}
          </>
        ) : (
          "هنوز به مشتری داده نشده"
        )}
      </footer>
    </article>
  );
}
