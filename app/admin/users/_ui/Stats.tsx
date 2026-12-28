import { useState, type CSSProperties } from "react";
import PulseDialog from "@/app/components/PulseDialog";
import {
  Calculator, ChartNoAxesCombined, CircleHelp, Crown, FileSpreadsheet, Heart, Info,
  PackageCheck, PackageOpen, Repeat2, ShoppingBag, UsersRound, Wallet, X,
} from "lucide-react";
import toast from "react-hot-toast";
import Tip from "../../_list/Tip";
import { useCountUp } from "../../_ui/useCountUp";
import { groups } from "@/lib/customerStatus";
import type { Customer } from "@/lib/customers/data";
import { fa, modes, request } from "./shared";

export type Filter = keyof typeof modes;
export function Tile({ id, count, total, active, select, loading, index }: {
  id: Filter; count: number; total: number; active: boolean; select: () => void; loading: boolean; index: number;
}) {
  const { color, name, icon: Icon } = modes[id];
  const value = useCountUp(count, { duration: 650 });
  const percent = total ? count / total * 100 : 0;
  return <button className="cu-tile admin-page-in" aria-pressed={active} onClick={select}
    style={{ "--cu": color, "--i": index + 1 }}>
    <span className="cu-symbol"><Icon size={22} strokeWidth={1.8} /></span>
    <span className="min-w-0 text-start">
      <span className="block text-xs font-semibold text-gray-600 sm:text-sm">{name}</span>
      <b className="mt-1 block text-2xl leading-none tabular-nums text-gray-900">{loading ? "…" : fa(Math.round(value))}</b>
    </span>
    <span className="cu-dial" aria-hidden="true">
      <svg viewBox="0 0 42 42" fill="none" stroke="currentColor" strokeWidth="3.5">
        <circle cx="21" cy="21" r="18" opacity=".12" />
        <circle cx="21" cy="21" r="18" pathLength="100" strokeDasharray="100" strokeDashoffset={100 - percent}
          strokeLinecap="round" transform="rotate(-90 21 21)"/>
      </svg>
      {fa(Math.round(percent))}٪
    </span>
  </button>;
}

type PurchaseGroup = keyof typeof groupColor;
const purchaseGroups = ["new", "once", "repeat", "loyal"] as const;
const groupColor = { new: "#8a8195", once: "#b76a04", repeat: "#cc1769", loyal: "#078461" } as const;
const groupIcons = { new: PackageOpen, once: ShoppingBag, repeat: Repeat2, loyal: Crown } as const;
const groupHint: Partial<Record<PurchaseGroup, string>> = {
  repeat: "دقیقاً دو خرید موفق دارد.",
  loyal: "مشتری وفادار دست‌کم سه خرید موفق دارد.",
};

function ReportRow({ id, n, total, index, pick }: {
  id: PurchaseGroup; n: number; total: number; index: number; pick: (id: PurchaseGroup) => void;
}) {
  const hint = groupHint[id];
  const Icon = groupIcons[id];
  const final = total ? 100 * n / total : 0;
  const value = useCountUp(n, { duration: 650, delay: 110 * index + 140 });
  const percent = total ? 100 * value / total : 0;
  return <button type="button" className="cu-report-row" onClick={() => pick(id)}
    aria-label={`نمایش مشتریان گروه ${groups[id]}`}
    style={{ "--cu": groupColor[id], "--i": index } as CSSProperties}>
    <span className="mb-1.5 flex items-center justify-between gap-2 text-sm font-semibold">
      <span className="inline-flex items-center gap-1.5">
        <Icon size={15} className="cu-report-row-icon" />
        {groups[id]}
        {hint && <Tip title={hint}>
          <span className="cu-report-help" tabIndex={0} role="img" aria-label={hint}
            onClick={e => e.stopPropagation()}><CircleHelp size={14} /></span>
        </Tip>}
      </span>
      <span className="inline-flex items-center tabular-nums">{fa(Math.round(value))} نفر<span className="cu-report-pct">{fa(Math.round(percent))}٪</span></span>
    </span>
    <span className="block h-2 overflow-hidden rounded-full bg-gray-100"><span className="cu-bar block" style={{ width: final + "%" }}/></span>
  </button>;
}

export function Reports({ rows, onPick }: { rows: Customer[]; onPick: (group: PurchaseGroup) => void }) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const orders = rows.reduce((n, u) => n + u.paid, 0);
  const amount = rows.reduce((n, u) => n + u.amount, 0);
  const buyers = rows.filter(u => u.paid).length;
  const average = orders ? Math.round(amount / orders) : 0;
  const amountValue = useCountUp(amount, { duration: 750, delay: 60 });
  const buyersValue = useCountUp(buyers, { duration: 650 });
  const ordersValue = useCountUp(orders, { duration: 650, delay: 90 });
  const averageValue = useCountUp(average, { duration: 700, delay: 180 });
  const pick = (id: PurchaseGroup) => { onPick(id); setOpen(false); };
  async function download() {
    setBusy(true);
    try {
      const file = await request("/export", { ids: rows.map(u => u.id) });
      const url = URL.createObjectURL(await file.blob());
      const a = document.createElement("a");
      a.download = "orkideh-customers.xlsx"; a.href = url; a.click();
      setTimeout(() => URL.revokeObjectURL(url), 30000);
    } catch (e) { toast.error(e.message); }
    finally { setBusy(false); }
  }
  return <>
    <button className="cu-btn" onClick={() => setOpen(true)} disabled={!rows.length}><ChartNoAxesCombined size={18}/> گزارش خرید</button>
    <Tip title="همهٔ صفحات نتایج فعلی">
      <span className="inline-flex">
        <button className="cu-btn" data-tone="green" onClick={download} disabled={busy || !rows.length}>
          <FileSpreadsheet size={17}/>{busy ? "در حال آماده‌سازی…" : "خروجی اکسل"}
        </button>
      </span>
    </Tip>
    <PulseDialog open={open} dir="rtl" aria-labelledby="cu-report"
      PaperProps={{ sx: { borderRadius: "24px", width: "100%", maxWidth: 510, m: 2 } }}>
      <div className="p-6">
        <div className="flex items-center justify-between">
          <h2 id="cu-report" className="flex items-center gap-2 text-lg font-extrabold">
            <ChartNoAxesCombined size={20} className="shrink-0 text-brand-600" />
            <span>رفتار خرید {fa(rows.length)} مشتری در نتایج</span>
          </h2>
          <button className="cu-btn" aria-label="بستن" onClick={() => setOpen(false)}><X size={17} /></button>
        </div>
        <div className="my-5 rounded-2xl bg-brand-50 p-4 text-sm text-brand-800">
          <span className="inline-flex items-center gap-1.5"><Wallet size={15} className="text-brand-600" /> مجموع خریدهای موفق</span>
          <strong className="mt-1.5 block text-xl tabular-nums">{fa(Math.round(amountValue))} تومان</strong>
          <div className="cu-report-sum">
            <div><small><UsersRound size={13} /> خریدار</small><b>{fa(Math.round(buyersValue))} نفر</b></div>
            <div><small><ShoppingBag size={13} /> سفارش</small><b>{fa(Math.round(ordersValue))} سفارش</b></div>
            <div><small><Calculator size={13} /> میانگین هر سفارش</small><b>{fa(Math.round(averageValue))} تومان</b></div>
          </div>
        </div>
        <div className="cu-report-rows">
          {purchaseGroups.map((key, i) => <ReportRow key={key} id={key} index={i} total={rows.length}
            n={rows.filter(u => u.group === key).length} pick={pick} />)}
        </div>
        <div className="cu-report-note">
          <p className="cu-report-note-title"><Info size={15} /> راهنمای این گزارش</p>
          <ul>
            <li><PackageCheck size={15} /><span><b>خرید موفق:</b> سفارش‌های در حال آماده‌سازی، ارسال‌شده و تحویل‌شده</span></li>
            <li><Heart size={15} /><span><b>مشتری وفادار:</b> دست‌کم سه خرید موفق</span></li>
            <li><FileSpreadsheet size={15} /><span><b>گزارش و اکسل:</b> همهٔ صفحات فیلتر فعلی</span></li>
          </ul>
        </div>
      </div>
    </PulseDialog>
  </>;
}
