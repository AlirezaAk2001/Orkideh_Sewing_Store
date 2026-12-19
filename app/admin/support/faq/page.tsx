"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import toast from "react-hot-toast";
import { BookOpenText, CircleHelp, FlaskConical, MessagesSquare, Plus, Search, Trash2 } from "lucide-react";
import PageHeader from "@/app/admin/_shell/PageHeader";
import ConfirmDialog from "@/app/admin/_shell/ConfirmDialog";
import EmptyState from "@/app/admin/_list/EmptyState";
import ScrollArea from "@/app/components/ScrollArea";
import { tip } from "@/lib/tip";
import { normalizeText } from "@/lib/brands";
import { api, fa } from "../_ui/shared";
import FaqCard from "./_ui/FaqCard";
import FaqEditor from "./_ui/FaqEditor";
import TryBox from "./_ui/TryBox";
import Unanswered from "./_ui/Unanswered";
import "@/app/admin/shipping/switch.css";
import "../support.css";
import "./faq.css";

// صفحهٔ «پاسخ‌های آمادهٔ اُرکی» پنل (زیر «گفتگوی مشتریان»؛ استایل در faq.css با پیشوند asf-).
// مدیر برای پرسش‌های رایج (گارانتی، مرجوعی، ساعت کاری، نکته‌های خیاطی و ...) پاسخ می‌نویسد؛ هر پیامی که یکی از کلیدواژه‌های پاسخ را داشته باشد همان را می‌گیرد.
// ستون کنار: «امتحان اُرکی» (جواب موتور به یک پرسش دلخواه، بدون ذخیره) و «پرسش‌های بی‌جواب» (پیام‌هایی که اُرکی جوابی برایشان نداشت؛ با «نوشتن پاسخ» فرم پر شده باز می‌شود).
// از lg به بالا صفحه هم‌ارتفاع ناحیهٔ محتواست و فقط داخل ستون‌ها اسکرول می‌خورد؛ زیر آن ستون‌ها زیر هم‌اند و خود صفحه اسکرول می‌خورد
export default function AdminAssistantAnswers() {
  const [data, setData] = useState(null); // { items, unanswered: { items, total }, assistant }
  const [query, setQuery] = useState("");
  const [editor, setEditor] = useState(null); // { faq?, draft?, resolveIds? }
  const [removing, setRemoving] = useState(null);
  const [sideTab, setSideTab] = useState("try");
  const [now, setNow] = useState(() => Date.now());

  const load = useCallback(async () => {
    try {
      const d = await api("/api/admin/support/faq");
      setData(d);
      setNow(Date.now());
    } catch (error) {
      toast.error(error.message);
      setData((d) => d ?? { items: [], unanswered: { items: [], total: 0 }, assistant: null });
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const items = data?.items ?? null;
  const shown = useMemo(() => {
    if (!items) return null;
    const q = normalizeText(query);
    if (!q) return items;
    return items.filter((f) => normalizeText(`${f.question} ${f.keywords} ${f.answer}`).includes(q));
  }, [items, query]);
  const activeCount = items ? items.filter((f) => f.active).length : 0;
  const pending = data?.unanswered?.total ?? 0;

  // ذخیرهٔ فرم (تازه یا ویرایش): ردیف همان لحظه در فهرست می‌نشیند؛ اگر از پرسش‌های بی‌جواب آمده بود، فهرست آن‌ها هم تازه می‌شود
  const save = async (values) => {
    const editing = editor?.faq;
    try {
      const res = editing
        ? await api(`/api/admin/support/faq/${editing.id}`, { method: "PATCH", body: values })
        : await api("/api/admin/support/faq", { method: "POST", body: { ...values, resolveIds: editor?.resolveIds ?? [] } });
      setData((d) => d && { ...d, items: editing ? d.items.map((f) => (f.id === res.item.id ? res.item : f)) : [res.item, ...d.items] });
      toast.success(editing ? "پاسخ ذخیره شد." : "پاسخ تازه اضافه شد؛ اُرکی از همین حالا از آن استفاده می‌کند.");
      setEditor(null);
      if (editor?.resolveIds?.length) load();
      return true;
    } catch (error) {
      toast.error(error.message);
      return false;
    }
  };

  // کلید فعال/غیرفعال: همان لحظه عوض می‌شود و اگر ذخیره نشد برمی‌گردد
  const toggle = async (faq, active) => {
    setData((d) => d && { ...d, items: d.items.map((f) => (f.id === faq.id ? { ...f, active } : f)) });
    try {
      await api(`/api/admin/support/faq/${faq.id}`, { method: "PATCH", body: { active } });
    } catch (error) {
      setData((d) => d && { ...d, items: d.items.map((f) => (f.id === faq.id ? { ...f, active: !active } : f)) });
      toast.error(error.message);
    }
  };

  const remove = async () => {
    const faq = removing;
    setRemoving(null);
    try {
      await api(`/api/admin/support/faq/${faq.id}`, { method: "DELETE" });
      setData((d) => d && { ...d, items: d.items.filter((f) => f.id !== faq.id) });
      toast.success("پاسخ حذف شد.");
    } catch (error) {
      toast.error(error.message);
    }
  };

  const dismiss = async (group) => {
    setData((d) => d && { ...d, unanswered: { items: d.unanswered.items.filter((g) => g.key !== group.key), total: Math.max(0, d.unanswered.total - group.count) } });
    try {
      await api("/api/admin/support/faq/dismiss", { method: "POST", body: { ids: group.ids } });
    } catch (error) {
      toast.error(error.message);
      load();
    }
  };

  return (
    <>
      <PageHeader
        icon={<BookOpenText className="h-6 w-6" aria-hidden="true" />}
        title="پاسخ‌های آمادهٔ اُرکی"
        loading={!data}
        subtitleKey={`${activeCount}-${pending}`}
        subtitle={
          pending ? (
            <>
              <b>{fa(activeCount)}</b> پاسخ فعال · <b>{fa(pending)}</b> پرسش بی‌جواب
            </>
          ) : (
            <>
              <b>{fa(activeCount)}</b> پاسخ فعال؛ اُرکی برای پرسش‌های رایج از این‌ها جواب می‌دهد
            </>
          )
        }
        actions={
          <>
            <Link href="/admin/support" className="asp-faq-link">
              <MessagesSquare aria-hidden="true" />
              گفتگوی مشتریان
            </Link>
            <button type="button" className="asf-add" onClick={() => setEditor({})} disabled={!data}>
              <Plus aria-hidden="true" strokeWidth={2.4} />
              پاسخ تازه
            </button>
          </>
        }
      />

      <div className="asf-grid">
        <section className="asp-pane flex min-h-0 flex-col" aria-label="پاسخ‌های آماده">
          <div className="asf-bar">
            <label className="asf-search">
              <Search aria-hidden="true" />
              <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="جستجو در پرسش، کلیدواژه و پاسخ…" aria-label="جستجو در پاسخ‌های آماده" />
            </label>
            {items && (
              <span className="asf-count" {...tip(`${fa(items.length - activeCount)} پاسخ غیرفعال`)}>
                {fa(shown.length)} از {fa(items.length)}
              </span>
            )}
          </div>
          {shown === null ? (
            <div className="flex flex-col gap-3 p-4" aria-hidden="true">
              {[0, 1, 2].map((i) => (
                <span key={i} className="h-36 animate-pulse rounded-2xl bg-gray-100" />
              ))}
            </div>
          ) : shown.length === 0 ? (
            <EmptyState
              icon={query ? Search : BookOpenText}
              title={query ? "پاسخی با این جستجو نیست" : "هنوز پاسخ آماده‌ای ننوشته‌اید"}
              hint={query ? "کلمهٔ دیگری امتحان کنید." : "برای پرسش‌های رایج مشتریان (گارانتی، مرجوعی، ساعت کاری، ...) پاسخ بنویسید تا اُرکی خودش جواب بدهد."}
              action={
                !query && (
                  <button type="button" className="asf-add" onClick={() => setEditor({})}>
                    <Plus aria-hidden="true" strokeWidth={2.4} />
                    نوشتن اولین پاسخ
                  </button>
                )
              }
            />
          ) : (
            <ScrollArea className="min-h-0 flex-1" innerClassName="asf-list">
              {shown.map((faq, i) => (
                <FaqCard key={faq.id} faq={faq} index={i} now={now} onEdit={() => setEditor({ faq })} onDelete={() => setRemoving(faq)} onToggle={(v) => toggle(faq, v)} />
              ))}
            </ScrollArea>
          )}
        </section>

        <div className="asf-side">
          <div className="asf-tabs" role="tablist" aria-label="ابزارهای کناری">
            <button type="button" role="tab" id="asf-tab-try" aria-selected={sideTab === "try"} aria-controls="asf-panel-try" className="asf-tab btn-flat" onClick={() => setSideTab("try")}>
              <FlaskConical aria-hidden="true" />
              امتحان اُرکی
            </button>
            <button type="button" role="tab" id="asf-tab-un" aria-selected={sideTab === "un"} aria-controls="asf-panel-un" className="asf-tab btn-flat" onClick={() => setSideTab("un")}>
              <CircleHelp aria-hidden="true" />
              پرسش‌های بی‌جواب
              {pending > 0 && <span className="asp-faq-badge">{fa(pending)}</span>}
            </button>
          </div>

          <div id="asf-panel-try" role="tabpanel" aria-labelledby="asf-tab-try" className="asf-tabpanel" hidden={sideTab !== "try"}>
            <TryBox
              onEdit={(id) => {
                const faq = items?.find((f) => f.id === id);
                if (faq) setEditor({ faq });
              }}
              onWrite={(text) => setEditor({ draft: { question: text } })}
            />
          </div>
          <div id="asf-panel-un" role="tabpanel" aria-labelledby="asf-tab-un" className="asf-tabpanel" hidden={sideTab !== "un"}>
            <Unanswered
              groups={data?.unanswered?.items ?? null}
              now={now}
              onWrite={(group) => setEditor({ draft: { question: group.text }, resolveIds: group.ids })}
              onDismiss={dismiss}
            />
          </div>
        </div>
      </div>

      {editor && <FaqEditor faq={editor.faq} draft={editor.draft} fromQuestion={Boolean(editor.resolveIds?.length)} onClose={() => setEditor(null)} onSave={save} />}

      <ConfirmDialog open={Boolean(removing)} onClose={() => setRemoving(null)} onConfirm={remove} title="حذف این پاسخ؟" confirmLabel="حذف پاسخ" icon={Trash2}>
        {removing && (
          <>
            پاسخ «{removing.question}» حذف می‌شود و اُرکی دیگر از آن استفاده نمی‌کند. اگر فقط می‌خواهید موقتاً کنار برود، آن را غیرفعال کنید.
          </>
        )}
      </ConfirmDialog>
    </>
  );
}
