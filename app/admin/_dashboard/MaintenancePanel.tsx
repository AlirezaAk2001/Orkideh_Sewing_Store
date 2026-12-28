"use client";

import { useEffect, useState, type FormEvent } from "react";
import dynamic from "next/dynamic";
import axios from "axios";
import toast from "react-hot-toast";
import {
  Activity, ChartNoAxesCombined, Check, ChevronDown, CircleAlert, Eye, History,
  Loader2, PencilLine, Power, PowerOff, RefreshCw, RotateCcw, Save, Settings,
  ShieldCheck, SlidersHorizontal, Timer, Wrench,
} from "lucide-react";
import { TextInput } from "@/app/admin/_form/Fields";
import ConfirmDialog from "@/app/admin/_shell/ConfirmDialog";
import { parseMaintenanceInfo, type MaintenanceInfo } from "@/lib/maintenance-shared";
import { toLatinDigits } from "@/lib/productQuery";
import Panel from "./Panel";
import { fa } from "./format";
import "./maintenance-panel.css";

const MaintenancePreview = dynamic(() => import("./MaintenancePreview"), { ssr: false });
const endpoint = "/api/admin/maintenance";
const headers = () => ({ Authorization: `Bearer ${localStorage.getItem("token")}` });
const timestamp = new Intl.DateTimeFormat("fa-IR", {
  timeZone: "Asia/Tehran", year: "numeric", month: "long", day: "numeric", hour: "2-digit", minute: "2-digit",
});

type Settings = { on: boolean; info: MaintenanceInfo; updatedAt: string | null };
type Draft = { estimate: string; status: string; percent: string };

function readSettings(data: Settings): Settings {
  const info = parseMaintenanceInfo(data?.info);
  if (!info || typeof data?.on !== "boolean" ||
      (data.updatedAt != null && !Number.isFinite(Date.parse(data.updatedAt)))) {
    throw new Error("Invalid maintenance settings");
  }
  return { on: data.on, info, updatedAt: data.updatedAt ?? null };
}

function ProgressSlider({ value, onChange }: { value: number; onChange: (value: string) => void }) {
  // مسیر مرکز دستگیره از هر دو لبه به اندازهٔ شعاع آن کوتاه‌تر است.
  const position = `calc(${value}% + ${12 - value * .24}px)`;
  return (
    <div className="mc-slider" data-full={value === 100 || undefined} dir="ltr"
      style={{ "--position": position, "--progress": value + "%" }}>
      <div className="mc-track" aria-hidden="true">
        <div className="mc-fill vbar-stripes" />
      </div>
      <span className="mc-bubble" aria-hidden="true">{fa(value)}٪</span>
      <input type="range" min={0} max={100} step={1} value={value}
        aria-label="تنظیم درصد پیشرفت" aria-valuetext={fa(value) + " درصد"}
        onChange={event => onChange(event.target.value)} />
      <div className="mc-ticks" aria-hidden="true">
        {[0, 25, 50, 75, 100].map(n => <span key={n}>{fa(n)}٪</span>)}
      </div>
    </div>
  );
}

export default function MaintenancePanel({ index = 0 }: { index?: number }) {
  const [settings, setSettings] = useState<Settings | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [failure, setFailure] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [expanded, setExpanded] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [preview, setPreview] = useState(false);
  const [busy, setBusy] = useState<"toggle" | "save" | null>(null);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    axios.get<Settings>(endpoint, { headers: headers(), signal: controller.signal, timeout: 15000 })
      .then(({ data }) => {
        if (controller.signal.aborted) return;
        const next = readSettings(data);
        setSettings(next);
        setExpanded(next.on);
      })
      .catch(() => { if (!controller.signal.aborted) setFailure(true); });
    return () => controller.abort();
  }, [attempt]);

  useEffect(() => {
    if (!saved) return;
    const timer = setTimeout(() => setSaved(false), 2400);
    return () => clearTimeout(timer);
  }, [saved]);

  const active = settings?.on;
  const info = settings?.info;
  const fields = draft ?? (info && { ...info, percent: String(info.percent) });
  const digits = toLatinDigits(fields?.percent);
  const percent = /^\d{1,3}$/.test(digits) ? Number(digits) : NaN;
  const percentValid = Number.isFinite(percent) && percent <= 100;
  const valid = fields && parseMaintenanceInfo({ ...fields, percent });
  const dirty = Boolean(draft && info && (draft.estimate.trim() !== info.estimate ||
    draft.status.trim() !== info.status || percent !== info.percent));
  const unsaved = dirty && <span className="mc-unsaved" role="status"><PencilLine size={14} />تغییرات ذخیره‌نشده</span>;
  const state = failure ? "error" : !settings ? "loading" : active ? "maintenance" : "online";
  const StatusIcon = failure ? CircleAlert : !settings ? Loader2 : active ? Settings : ShieldCheck;

  function edit(changes: Partial<Draft>) {
    setSaved(false);
    setDraft({ ...fields, ...changes });
  }

  async function submit(action: "save" | "toggle") {
    if (busy || !settings || (action === "save" && (!valid || !dirty))) return;
    setConfirm(false);
    setBusy(action);
    setSaved(false);
    try {
      const body = action === "save" ? { info: valid } : { on: !active };
      const { data } = await axios.post<Settings>(endpoint, body, { headers: headers(), timeout: 15000 });
      const next = readSettings(data);
      setSettings(next);
      if (action === "save") {
        setDraft(null);
        setSaved(true);
        toast.success("تنظیمات صفحه ذخیره شد");
      } else {
        setExpanded(next.on);
        toast.success(next.on ? "حالت به‌روزرسانی فعال شد" : "فروشگاه دوباره در دسترس است");
      }
    } catch (error) {
      // پس از قطع ارتباط معلوم نیست درخواست روی سرور اعمال شده باشد. پیش‌نویس تا تلاش مجدد باقی می‌ماند.
      if (!axios.isAxiosError(error) || !error.response || error.response.status >= 500) setFailure(true);
      toast.error(axios.isAxiosError(error) && error.response?.data?.error || "تغییرات تأیید نشد. وضعیت را دوباره بررسی کنید.");
    } finally {
      setBusy(null);
    }
  }

  function save(event: FormEvent) {
    event.preventDefault();
    void submit("save");
  }

  return (
    <div className="mc" data-state={state}>
      <Panel icon={Wrench} titleId="maintenance-title" title="حالت به‌روزرسانی سایت"
        index={index} className="mc-panel"
        subtitle={active && !failure ? "مشتریان صفحهٔ به‌روزرسانی را می‌بینند. پنل مدیریت در دسترس است." :
          "دسترسی مشتریان و محتوای صفحهٔ به‌روزرسانی را مدیریت کنید."}
        actions={
          <div className="mc-status" role="status">
            <StatusIcon key={state} size={19} aria-hidden="true" />
            {failure ? "خطا در دریافت وضعیت" : !settings ? "در حال دریافت وضعیت" :
              active ? "به‌روزرسانی فعال است" : "فروشگاه آنلاین است"}
            {settings && !failure && <i className="beat-dot" aria-hidden="true" />}
          </div>
        }>
        {failure ? (
          <div className="mc-row" role="alert">
            <p className="text-sm text-gray-600">وضعیت فعلی فروشگاه مشخص نیست. دوباره بررسی کنید.</p>
            <button type="button" className="mc-btn" onClick={() => {
              setSettings(null);
              setFailure(false);
              setAttempt(n => n + 1);
            }}><RefreshCw />تلاش مجدد</button>
          </div>
        ) : !settings ? <div className="h-11 rounded-xl bg-gray-50 motion-safe:animate-pulse" /> : (
          <>
            <div className="mc-row">
              <div className="mc-controls">
                <button className="mc-btn mc-expand" type="button" aria-expanded={expanded}
                  aria-controls="maintenance-settings" onClick={() => setExpanded(!expanded)}>
                  <SlidersHorizontal />تنظیمات به‌روزرسانی<ChevronDown />
                </button>
                <button type="button" className="mc-btn mc-preview-btn" disabled={!valid || !!busy}
                  onClick={() => setPreview(true)} aria-haspopup="dialog">
                  <Eye />پیش‌نمایش صفحه
                </button>
                {unsaved}
              </div>
              <button type="button" className="mc-btn mc-power bar-sheen" disabled={!!busy}
                aria-busy={busy === "toggle"} onClick={() => active ? submit("toggle") : setConfirm(true)}>
                {busy === "toggle" ? <Loader2 className="motion-safe:animate-spin" /> : active ? <Power /> : <PowerOff />}
                {busy === "toggle" ? "در حال تغییر وضعیت…" : active ? "بازگشایی فروشگاه" : "فعال‌سازی حالت به‌روزرسانی"}
              </button>
            </div>

            <div id="maintenance-settings" className="mc-collapse" inert={!expanded} aria-hidden={!expanded}>
              <div>
                <form onSubmit={save} aria-label="تنظیمات صفحهٔ به‌روزرسانی">
                  <fieldset disabled={!!busy} className="min-w-0">
                    <div className="mc-fields">
                      <TextInput className="mc-field" label="زمان تخمینی" placeholder="مثلاً ۲ تا ۴ ساعت"
                        suffix={<Timer />} value={fields.estimate} maxLength={40}
                        error={!fields.estimate.trim() && "زمان تخمینی را بنویسید."}
                        onChange={e => edit({ estimate: e.target.value })} />
                      <TextInput className="mc-field" label="وضعیت فعلی" placeholder="مثلاً در حال بررسی"
                        suffix={<Activity />} value={fields.status} maxLength={40}
                        error={!fields.status.trim() && "وضعیت را بنویسید."}
                        onChange={e => edit({ status: e.target.value })} />
                      <TextInput className="mc-field" label="درصد پیشرفت" placeholder="۰ تا ۱۰۰"
                        suffix={<ChartNoAxesCombined />} value={fields.percent} inputMode="numeric"
                        error={!percentValid && "عدد صحیح بین ۰ و ۱۰۰ وارد کنید."}
                        onChange={e => edit({ percent: e.target.value })} />
                    </div>
                    <ProgressSlider value={percentValid ? percent : info.percent}
                      onChange={percent => edit({ percent })} />
                    {active && percent === 100 && <p role="status" className="mc-complete"><Check />برای بازگشایی، دکمهٔ «بازگشایی فروشگاه» را بزنید.</p>}
                    <div className="mc-row mc-footer">
                      {unsaved}
                      <div className="mc-time"><History size={17} />
                        {settings.updatedAt ? <>آخرین تغییر <time dateTime={settings.updatedAt}>
                          {timestamp.format(new Date(settings.updatedAt))}
                        </time></> : "هنوز تغییری ثبت نشده است"}
                      </div>
                      <div className="mc-controls">
                        <button className="mc-btn" type="button" disabled={!dirty} onClick={() => setDraft(null)}>
                          <RotateCcw />بازگردانی
                        </button>
                        <button className="mc-btn mc-save bar-sheen" type="submit" disabled={!dirty || !valid}
                          data-saved={saved || undefined} aria-busy={busy === "save"}>
                          {busy === "save" ? <Loader2 className="motion-safe:animate-spin" /> : saved ? <Check /> : <Save />}
                          {busy === "save" ? "در حال ذخیره…" : saved ? "ذخیره شد" : "ذخیره تغییرات"}
                        </button>
                      </div>
                    </div>
                  </fieldset>
                </form>
              </div>
            </div>
          </>
        )}
      </Panel>
      <ConfirmDialog open={confirm} onClose={() => setConfirm(false)} onConfirm={() => submit("toggle")}
        title="فعال‌سازی حالت به‌روزرسانی" confirmLabel="بله، فعال کن" icon={PowerOff}>
        مشتریان تا زمان بازگشایی فروشگاه فقط صفحهٔ به‌روزرسانی را می‌بینند و امکان خرید ندارند.
        {dirty && <p className="mt-2 font-semibold text-amber-800">فقط مقادیر ذخیره‌شده نمایش داده می‌شوند. برای انتشار پیش‌نویس، ابتدا آن را ذخیره کنید.</p>}
      </ConfirmDialog>
      {preview && valid && <MaintenancePreview info={valid} dirty={dirty} onClose={() => setPreview(false)} />}
    </div>
  );
}
