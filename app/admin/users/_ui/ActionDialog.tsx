import { useEffect, useRef, useState } from "react";
import PulseDialog from "@/app/components/PulseDialog";
import {
  Ban, CalendarDays, CalendarRange, Clock3, Ellipsis, Headset, Infinity as InfinityIcon,
  Info, ListFilter, LogOut, MessageSquareWarning, PackageX, Pencil, ShieldAlert, ShieldCheck,
  ShieldX, Timer, UserRound, X, type LucideIcon,
} from "lucide-react";
import toast from "react-hot-toast";
import { actions, periods, reasons } from "@/lib/customerStatus";
import type { Customer } from "@/lib/customers/data";
import { SelectInput } from "../../_form/Fields";
import Chip from "../../_list/Chip";
import { fa, request } from "./shared";

const MAX_NOTE = 300;

const reasonIcons = [ShieldAlert, PackageX, MessageSquareWarning, Headset, ShieldX, Ellipsis];
const reasonOptions = [
  { value: "", label: "انتخاب دلیل", icon: ListFilter },
  ...reasons.map((label, index) => ({ value: label, label, icon: reasonIcons[index] })),
];
const periodIcons: Record<number, LucideIcon> = {
  1: Clock3, 7: CalendarRange, 30: CalendarDays, 0: InfinityIcon,
};

export type Change = { user: Customer; action: "block" | "unblock" | "revoke" | "revokeAll"; sid?: string; device?: string };
export const toggle = (user: Customer): Change => ({ user, action: user.status === "blocked" ? "unblock" : "block" });

export function ReviewNotes({ user }: { user: Customer }) {
  if (!user.reviews?.length) return null;
  return <section className="mt-4 rounded-2xl border border-violet-100 bg-gradient-to-bl from-violet-50 to-brand-50 p-4 text-start text-sm leading-6">
    <h3 className="flex items-center gap-2 font-bold text-violet-900"><Headset size={18}/> درخواست رفع مسدودی با اُرکی</h3>
    <p className="mt-1 text-xs leading-6 text-violet-900">هویت فرستنده تأیید نشده است. پیش از رفع مسدودی، مالکیت حساب را بررسی کنید.</p>
    {user.reviews.map((note, i) => <blockquote key={i} dir="auto" className="mt-2 whitespace-pre-wrap rounded-xl bg-white p-3 text-gray-800 [overflow-wrap:anywhere]">{note}</blockquote>)}
  </section>;
}

export default function ActionDialog({ change, close, reload }: { change: Change; close: () => void; reload: () => void }) {
  const { action, user, sid, device } = change;
  const [reason, setReason] = useState("");
  const [note, setNote] = useState("");
  const [days, setDays] = useState(1);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const noteRef = useRef<HTMLTextAreaElement>(null);
  const block = action === "block";
  const lift = action === "unblock";
  const Icon = block ? Ban : lift ? ShieldCheck : LogOut;
  const other = reason === reasons.at(-1);
  useEffect(() => {
    if (!other || !block) return undefined;
    const id = requestAnimationFrame(() => {
      noteRef.current?.focus({ preventScroll: true });
      noteRef.current?.scrollIntoView({ block: "nearest" });
    });
    return () => cancelAnimationFrame(id);
  }, [other, block]);
  const confirm = async () => {
    if (saving) return;
    setSaving(true);
    try {
      await request("/" + user.id, { action, sid, ...(block && { reason, days, note }), ...(lift && { blockedAt: user.blockedAt }) });
      toast.success(actions[action] + " انجام شد.");
      reload();
      close();
    } catch (e) {
      setError(e.message);
      setSaving(false);
      reload();
    }
  };

  return <PulseDialog open dir="rtl" aria-labelledby="cu-title"
    scroll={block ? "body" : "paper"} maxWidth={false}
    PaperProps={{ sx: {
      borderRadius: "22px", width: "calc(100% - 32px)", maxWidth: block ? 576 : 450, m: 2,
      ...(block && { overflow: "visible", textAlign: "start" }),
    } }}>
    <div className="cu-dialog p-6">
      <div className="flex items-center gap-3">
        <span className={"grid size-12 shrink-0 place-items-center rounded-2xl " + (lift ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-600")}><Icon /></span>
        <div className="min-w-0">
          <h2 className="text-lg font-extrabold" id="cu-title">{actions[action]}</h2>
          <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
            <Chip icon={UserRound} className="max-w-full [&>svg]:shrink-0">
              <bdi className="truncate leading-4">{user.name}</bdi>
            </Chip>
            <Chip tone="brand" className="max-w-full">
              <bdi dir="ltr" className="truncate leading-4"><span className="me-0.5 font-extrabold text-brand-600">@</span>{user.username}</bdi>
            </Chip>
          </div>
        </div>
      </div>
      {lift && <ReviewNotes user={user}/>}
      {block ? (
        <p className="mt-4 mb-5 flex items-center justify-center gap-2 rounded-2xl border border-brand-100 bg-brand-50/60 p-3 text-sm text-gray-700">
          <Info size={18} className="shrink-0 text-brand-600" aria-hidden="true" />
          <span className="no-scrollbar overflow-x-auto overflow-y-hidden overscroll-x-contain whitespace-nowrap">
            کاربر از همهٔ دستگاه‌ها خارج می‌شود. سفارش‌ها و سوابق خرید او محفوظ می‌ماند.
          </span>
        </p>
      ) : (
        <p className="my-4 text-sm leading-7 text-gray-600">
          {lift ? "محدودیت برداشته و شمارش خطاها از نو شروع می‌شود. کاربر باید با رمز خودش دوباره وارد شود." :
           sid ? <>نشست <bdi>{device}</bdi> پایان می‌یابد. سایر نشست‌ها باز می‌مانند.</> :
           "همهٔ نشست‌های این کاربر بسته می‌شوند. امکان ورود دوباره برقرار می‌ماند."}
        </p>
      )}
      {block && <div className="grid grid-cols-1 gap-4">
        <SelectInput label="دلیل مسدودی" options={reasonOptions} value={reason}
          onChange={setReason} disabled={saving} revealOnOpen />
        {other && <div className="cu-note-wrap">
          <div className="cu-note-clip">
            <div className="cu-note">
              <div className="cu-note-head">
                <label className="cu-note-title" htmlFor="cu-note-field"><Pencil size={15} aria-hidden="true" />توضیحات داخلی</label>
                <span className="cu-note-count tabular-nums" data-warn={note.length >= 270 || undefined} dir="rtl">{fa(note.length)} / {fa(MAX_NOTE)}</span>
              </div>
              <p className="cu-note-hint" id="cu-note-hint">این متن فقط برای مدیران نمایش داده می‌شود و به کاربر نشان داده نمی‌شود.</p>
              <textarea id="cu-note-field" ref={noteRef} rows={3} className="cu-note-area" placeholder="دلیل مسدودسازی را کوتاه و روشن بنویسید…"
                aria-describedby="cu-note-hint" value={note} maxLength={MAX_NOTE} onChange={e => setNote(e.target.value)} />
            </div>
          </div>
        </div>}
        <fieldset>
          <legend className="mb-2 flex items-center gap-1.5 text-sm font-bold">
            <Timer size={17} className="text-brand-600" aria-hidden="true" />
            مدت مسدودی
          </legend>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {periods.map(p => {
              const PeriodIcon = periodIcons[p.days] ?? Timer;
              return (
                <button key={p.days} className="cu-period" aria-pressed={days === p.days} onClick={() => setDays(p.days)}>
                  <PeriodIcon size={16} aria-hidden="true" />
                  {p.label}
                </button>
              );
            })}
          </div>
        </fieldset>
      </div>}
      {error && <p role="alert" className="mt-4 text-sm text-red-700">{error}</p>}
      <div className="mt-6 flex gap-2">
        <button autoFocus className="cu-btn flex-1" disabled={saving} onClick={close}><X size={16}/> انصراف</button>
        <button className="cu-btn flex-1" data-tone={lift ? "green" : "red"} disabled={saving || (block && (!reason || (other && !note.trim())))} onClick={confirm}>
          <Icon size={16}/>{saving ? "در حال ثبت…" : block ? "مسدودسازی" : lift ? "رفع مسدودی" : "تأیید خروج"}
        </button>
      </div>
    </div>
  </PulseDialog>;
}
