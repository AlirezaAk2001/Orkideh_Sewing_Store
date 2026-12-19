"use client";

import Link from "next/link";
import { CheckCheck, CircleHelp, EyeOff, MessagesSquare, PenLine } from "lucide-react";
import ScrollArea from "@/app/components/ScrollArea";
import { tip } from "@/lib/tip";
import { ago, dateTime, fa } from "../../_ui/shared";

// «پرسش‌های بی‌جواب»: پیام‌هایی که اُرکی جوابی برایشان نداشت (پرسش تکراری یک ردیف با شمار). «نوشتن پاسخ» فرم را با همان پرسش باز می‌کند و با ذخیره
// پرسش از فهرست برداشته می‌شود؛ «نادیده گرفتن» فقط از این فهرست برمی‌دارد (در گفتگو می‌ماند)
export default function Unanswered({ groups, now, onWrite, onDismiss }) {
  return (
    <section className="asp-pane asf-un-pane flex min-h-0 flex-col" aria-label="پرسش‌های بی‌جواب">
      <header className="asf-side-head">
        <span className="asf-side-ic" data-tone="miss" aria-hidden="true">
          <CircleHelp />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="asf-side-title">پرسش‌های بی‌جواب</h2>
          <p className="asf-side-hint">اُرکی برای این‌ها جوابی نداشت؛ برایشان پاسخ بنویسید.</p>
        </div>
        {groups?.length > 0 && <span className="asf-count">{fa(groups.length)}</span>}
      </header>
      {groups === null ? (
        <div className="flex flex-col gap-2 p-3" aria-hidden="true">
          {[0, 1].map((i) => (
            <span key={i} className="h-20 animate-pulse rounded-2xl bg-gray-100" />
          ))}
        </div>
      ) : groups.length === 0 ? (
        <div className="asf-un-empty">
          <span aria-hidden="true">
            <CheckCheck />
          </span>
          <b>پرسش بی‌جوابی نیست</b>
          <p>هر پرسشی که اُرکی جوابی برایش نداشته باشد این‌جا می‌آید.</p>
        </div>
      ) : (
        <ScrollArea className="min-h-0 flex-1 asf-sbr" innerClassName="p-2.5 asf-sbr-in">
          <ul className="flex flex-col gap-2">
            {groups.map((g, i) => (
              <li key={g.key} className="asf-un" style={{ "--i": Math.min(i, 8) }}>
                <p className="asf-un-text">{g.text}</p>
                <div className="asf-un-meta">
                  {g.count > 1 && <b>{fa(g.count)} بار پرسیده شده</b>}
                  <time {...tip(dateTime(g.lastAt))}>{ago(g.lastAt, now)}</time>
                  <Link href={`/admin/support?chat=${g.chatId}`} className="asf-un-link">
                    <MessagesSquare aria-hidden="true" />
                    دیدن گفتگو
                  </Link>
                </div>
                <div className="flex gap-1.5">
                  <button type="button" className="asf-btn asf-btn-soft" onClick={() => onWrite(g)}>
                    <PenLine aria-hidden="true" />
                    نوشتن پاسخ
                  </button>
                  <button type="button" className="asf-btn asf-btn-ghost" onClick={() => onDismiss(g)} {...tip("فقط از این فهرست برداشته می‌شود")}>
                    <EyeOff aria-hidden="true" />
                    نادیده گرفتن
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </ScrollArea>
      )}
    </section>
  );
}
