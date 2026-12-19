"use client";

import { useEffect, useRef, useState } from "react";
import toast from "react-hot-toast";
import { Check, Link2, Loader2, PenLine, Send, UserRound, Users, X } from "lucide-react";
import FormSection from "@/app/admin/_form/FormSection";
import { TextArea, TextInput } from "@/app/admin/_form/Fields";
import { useSegmentSlide } from "@/app/admin/_ui/useSegmentSlide";
import { cleanLink, KIND_KEYS, LIMITS, NOTIFICATION_KINDS } from "@/lib/notificationKinds";
import UserPicker from "./UserPicker";
import { api, fa, KIND_ICONS } from "./shared";

export const EMPTY_DRAFT = { kind: "info", title: "", body: "", link: "", audience: "all", user: null };

// پیوندهای آماده (صفحه‌هایی که بیشتر اعلان‌ها به آن‌ها می‌برند)
const QUICK_LINKS = [
  ["محصولات", "/products"],
  ["سبد خرید", "/profile?tab=cart"],
  ["سفارش‌های من", "/profile?tab=orders"],
  ["علاقه‌مندی‌ها", "/profile?tab=favorites"],
];

const CONFIRM_MS = 6000;

// انتخاب نوع اعلان: چهار کارت رنگی (radio)؛ رنگ و آیکون هر نوع همان است که کاربر در پنل خودش می‌بیند
function KindPicker({ value, onChange }) {
  const onKeyDown = (e) => {
    const step = e.key === "ArrowLeft" ? 1 : e.key === "ArrowRight" ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    const next = KIND_KEYS[(KIND_KEYS.indexOf(value) + step + KIND_KEYS.length) % KIND_KEYS.length];
    onChange(next);
    e.currentTarget.querySelector(`[data-kind="${next}"]`)?.focus();
  };
  return (
    <div role="radiogroup" aria-label="نوع اعلان" className="grid grid-cols-2 gap-2 @2xl:grid-cols-4" onKeyDown={onKeyDown}>
      {KIND_KEYS.map((k) => {
        const Icon = KIND_ICONS[k];
        const on = value === k;
        return (
          <button
            key={k}
            type="button"
            role="radio"
            aria-checked={on}
            tabIndex={on ? 0 : -1}
            data-kind={k}
            onClick={() => onChange(k)}
            className="anf-kind btn-flat"
            style={{ "--k": NOTIFICATION_KINDS[k].color }}
          >
            <span className="anf-kind-ic" aria-hidden="true">
              <Icon className="h-[18px] w-[18px]" />
            </span>
            <span className="truncate">{NOTIFICATION_KINDS[k].label}</span>
            <Check className="anf-kind-check h-3.5 w-3.5" strokeWidth={3} aria-hidden="true" />
          </button>
        );
      })}
    </div>
  );
}

// همه یا یک کاربر: دو تب قطعه‌ای (همان .seg پنل، با قرص لغزان)
function AudienceSeg({ value, users, onChange }) {
  const ref = useSegmentSlide(value);
  const options = [
    { key: "all", label: "همهٔ کاربران", icon: Users, count: users },
    { key: "one", label: "یک کاربر", icon: UserRound },
  ];
  return (
    <div ref={ref} role="group" aria-label="گیرندگان" className="seg grid grid-cols-2 gap-1 rounded-xl bg-gray-100 p-1">
      {options.map(({ key, label, icon: Icon, count }) => {
        const on = value === key;
        return (
          <button
            key={key}
            type="button"
            aria-pressed={on}
            data-on={on ? "" : undefined}
            onClick={() => onChange(key)}
            className={`seg-tab inline-flex h-10 cursor-pointer items-center justify-center gap-2 rounded-lg text-sm font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-300 ${on ? "text-brand-700" : "text-gray-600 hover:text-gray-900"}`}
          >
            <Icon className="h-4 w-4" aria-hidden="true" />
            {label}
            {count != null && <span className={`rounded-full px-1.5 text-[11px] leading-5 ${on ? "bg-brand-600 text-white" : "bg-gray-200 text-gray-600"}`}>{fa(count)}</span>}
          </button>
        );
      })}
    </div>
  );
}

// فرم نوشتن و فرستادن اعلان. draft در صفحه است تا پیش‌نمایش زنده هم آن را ببیند. فرستادن برای همه دو مرحله‌ای است (۶ ثانیه برای تأیید)؛
// بعد از ارسال، هواپیمای کاغذی دکمه پرواز می‌کند، فرم خالی می‌شود و نتیجهٔ اعلان مرورگر (چند دستگاه) در پیام می‌آید
export default function Composer({ draft, setDraft, users, onSent }) {
  const [busy, setBusy] = useState(false);
  const [asking, setAsking] = useState(false);
  const [tried, setTried] = useState(false);
  const [flying, setFlying] = useState(0);
  const askTimer = useRef(null);
  useEffect(() => () => clearTimeout(askTimer.current), []);

  const patch = (p) => {
    setDraft((d) => ({ ...d, ...p }));
    setAsking(false);
  };

  const title = draft.title.trim();
  const body = draft.body.trim();
  const link = cleanLink(draft.link);
  const errors = {
    title: title.length < 2 ? "عنوان دست‌کم ۲ نویسه است." : "",
    body: !body ? "متن اعلان را بنویسید." : "",
    link: link === undefined ? "پیوند باید نشانی صفحه‌ای از خود سایت باشد و با / شروع شود (مثل /products)." : "",
    user: draft.audience === "one" && !draft.user ? "کاربر گیرنده را انتخاب کنید." : "",
  };
  const ready = !Object.values(errors).some(Boolean);
  const show = (key) => (tried ? errors[key] : key === "link" ? errors.link : "");

  const send = async () => {
    setBusy(true);
    try {
      const data = await api("/api/admin/notifications", {
        method: "POST",
        body: { kind: draft.kind, title, body, link: link ?? "", userId: draft.audience === "one" ? draft.user.id : null },
      });
      setFlying((n) => n + 1);
      const push = data.push ?? {};
      const device = push.disabled ? "اعلان مرورگر روی سرور خاموش است." : push.sent ? `به ${fa(push.sent)} دستگاه هم اعلان مرورگر رفت.` : "دستگاهی با اعلان مرورگر روشن نبود.";
      toast.success(`اعلان فرستاده شد. ${device}`, { duration: 4000 });
      setDraft(EMPTY_DRAFT);
      setTried(false);
      onSent(data.item);
    } catch (error) {
      toast.error(error.message || "ارسال اعلان انجام نشد.");
    }
    setBusy(false);
    setAsking(false);
  };

  const submit = (e) => {
    e.preventDefault();
    if (busy) return;
    setTried(true);
    if (!ready) {
      toast.error(Object.values(errors).find(Boolean));
      return;
    }
    if (draft.audience === "all" && !asking) {
      setAsking(true);
      clearTimeout(askTimer.current);
      askTimer.current = setTimeout(() => setAsking(false), CONFIRM_MS);
      return;
    }
    clearTimeout(askTimer.current);
    send();
  };

  return (
    <FormSection index={3} icon={PenLine} title="اعلان تازه" hint="نوع، متن و گیرندگان را مشخص کنید؛ پیش‌نمایش همان لحظه عوض می‌شود" className="@container">
      <form onSubmit={submit} noValidate className="space-y-5">
        <KindPicker value={draft.kind} onChange={(kind) => patch({ kind })} />

        <TextInput
          label="عنوان اعلان"
          required
          value={draft.title}
          onChange={(e) => patch({ title: e.target.value.slice(0, LIMITS.title) })}
          maxLength={LIMITS.title}
          placeholder="مثلاً: تخفیف ویژهٔ آخر هفته"
          suffix={`${fa(draft.title.length)}/${fa(LIMITS.title)}`}
          error={show("title")}
        />

        <TextArea
          label="متن اعلان"
          required
          rows={4}
          value={draft.body}
          onChange={(e) => patch({ body: e.target.value.slice(0, LIMITS.body) })}
          maxLength={LIMITS.body}
          placeholder="متنی کوتاه و روشن؛ اعلان مرورگر دو سه خط اولش را نشان می‌دهد."
          hint={`${fa(draft.body.length)} از ${fa(LIMITS.body)} نویسه`}
          error={show("body")}
        />

        <div>
          <TextInput
            label="پیوند (اختیاری)"
            ltr
            value={draft.link}
            onChange={(e) => patch({ link: e.target.value })}
            placeholder="/products"
            hint="صفحه‌ای از سایت که دکمهٔ «مشاهده» در اعلان باز می‌کند"
            error={show("link")}
          />
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            <Link2 className="h-3.5 w-3.5 text-gray-400" aria-hidden="true" />
            {QUICK_LINKS.map(([label, href]) => (
              <button key={href} type="button" onClick={() => patch({ link: draft.link === href ? "" : href })} className="anf-quick btn-flat" data-on={draft.link === href || undefined}>
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-3">
          <AudienceSeg value={draft.audience} users={users} onChange={(audience) => patch({ audience })} />
          {draft.audience === "one" && (
            <div className="admin-swap">
              <UserPicker value={draft.user} onChange={(user) => patch({ user })} invalid={Boolean(show("user"))} />
              {show("user") && <p className="mt-1.5 text-xs leading-5 text-red-600">{show("user")}</p>}
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2 border-t border-dashed border-gray-200 pt-4">
          {asking && (
            <>
              <p className="admin-swap me-auto text-xs leading-5 text-gray-600">
                این اعلان برای <b className="text-brand-700">{fa(users ?? 0)}</b> کاربر فرستاده می‌شود و پس گرفتنش ممکن نیست.
              </p>
              <button
                type="button"
                onClick={() => {
                  clearTimeout(askTimer.current);
                  setAsking(false);
                }}
                className="inline-flex h-11 cursor-pointer items-center gap-2 rounded-xl bg-gray-100 px-4 text-sm font-semibold text-gray-700 transition hover:bg-gray-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gray-400"
              >
                <X className="h-4 w-4" aria-hidden="true" />
                انصراف
              </button>
            </>
          )}
          <button
            type="submit"
            disabled={busy}
            data-asking={asking || undefined}
            className="anf-send bar-sheen relative inline-flex h-11 cursor-pointer items-center gap-2 overflow-hidden rounded-xl bg-brand-600 px-5 text-sm font-semibold text-white shadow-lg shadow-brand-600/25 transition enabled:hover:bg-brand-700 disabled:cursor-wait disabled:opacity-80 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-200"
          >
            {busy ? (
              <Loader2 className="h-[18px] w-[18px] animate-spin" aria-hidden="true" />
            ) : (
              <Send key={flying} className={`h-[18px] w-[18px] -scale-x-100 ${flying ? "anf-plane" : ""}`} aria-hidden="true" />
            )}
            {busy ? "در حال ارسال…" : asking ? "بله، برای همه بفرست" : "ارسال اعلان"}
            {asking && <span aria-hidden="true" className="anf-timer" style={{ animationDuration: `${CONFIRM_MS}ms` }} />}
          </button>
        </div>
      </form>
    </FormSection>
  );
}
