"use client";

import { BellOff, Clock, History as HistoryIcon, Link2, Users, UserRound } from "lucide-react";
import FormSection from "@/app/admin/_form/FormSection";
import EmptyState from "@/app/admin/_list/EmptyState";
import { IconAction } from "@/app/admin/_list/IconAction";
import { TrashCan } from "@/app/components/ActionIcons";
import ValueBar from "@/app/admin/_ui/ValueBar";
import { kindOf } from "@/lib/notificationKinds";
import { tip } from "@/lib/tip";
import { ago, dateTime, fa, KIND_ICONS } from "./shared";

// یک اعلان فرستاده: کاشی رنگی نوع، عنوان و متن، زمان، گیرندگان و پیوند، و نوار درصد خواندن (از گیرندگان چند نفر خوانده‌اند). اعلانی که همین حالا رفته
// با درخشش وارد می‌شود و حذف‌شده محو می‌شود
function Row({ n, now, fresh, leaving, onDelete, index }) {
  const kind = kindOf(n.kind);
  const Icon = KIND_ICONS[n.kind] ?? KIND_ICONS.info;
  const pct = n.audience ? Math.round((n.reads / n.audience) * 100) : 0;
  return (
    <article
      className={`anf-row ${leaving ? "comment-dissolve" : "admin-row-in"}`}
      data-fresh={fresh || undefined}
      style={{ "--k": kind.color, animationDelay: leaving || fresh ? undefined : `${Math.min(index, 10) * 40}ms` }}
    >
      <span className="anf-row-ic" aria-hidden="true">
        <Icon className="h-5 w-5" />
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <h3 className="text-sm font-extrabold text-gray-900">{n.title}</h3>
          <span className="anf-card-kind">{kind.label}</span>
        </div>
        <p className="mt-1 line-clamp-2 whitespace-pre-line text-[13px] leading-6 text-gray-600">{n.body}</p>
        <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[11px]">
          <span className="anf-meta" {...tip(dateTime(n.createdAt))}>
            <Clock className="h-3 w-3" aria-hidden="true" />
            {ago(n.createdAt, now)}
          </span>
          {n.target ? (
            <span className="anf-meta">
              <UserRound className="h-3 w-3" aria-hidden="true" />
              {n.target.name} <bdi dir="ltr">@{n.target.username}</bdi>
            </span>
          ) : (
            <span className="anf-meta">
              <Users className="h-3 w-3" aria-hidden="true" />
              همهٔ کاربران
            </span>
          )}
          {n.link && (
            <span className="anf-meta">
              <Link2 className="h-3 w-3" aria-hidden="true" />
              <bdi dir="ltr">{n.link}</bdi>
            </span>
          )}
        </div>
      </div>
      <div className="anf-row-stat">
        <p className="text-[11px] leading-5 text-gray-500">
          {n.audience ? (
            <>
              <b className="text-gray-800">{fa(n.reads)}</b> از {fa(n.audience)} خوانده‌اند
            </>
          ) : (
            "گیرنده‌ای نداشت"
          )}
        </p>
        <ValueBar value={pct} color={kind.color} plain label={`درصد خوانده‌شدن «${n.title}»`} className="mt-1" />
      </div>
      <IconAction label="حذف اعلان" tone="danger" onClick={() => onDelete(n)}>
        <TrashCan />
      </IconAction>
    </article>
  );
}

// تاریخچهٔ اعلان‌های فرستاده‌شده، جدیدترین اول
export default function History({ items, now, freshId, leavingId, onDelete }) {
  return (
    <FormSection index={5} icon={HistoryIcon} title="تاریخچهٔ اعلان‌ها" hint="آمار خواندن هر اعلان با باز شدنش در پنل کاربران به‌روز می‌شود" className="mt-4">
      {!items ? (
        <div className="space-y-3" aria-hidden="true">
          {[0, 1, 2].map((i) => (
            <div key={i} className="flex animate-pulse items-center gap-3 rounded-2xl p-3 ring-1 ring-gray-100">
              <div className="h-11 w-11 rounded-2xl bg-gray-200" />
              <div className="flex-1 space-y-2">
                <div className="h-4 w-48 rounded-full bg-gray-200" />
                <div className="h-3 w-3/4 rounded-full bg-gray-100" />
              </div>
            </div>
          ))}
        </div>
      ) : items.length ? (
        <div className="space-y-2.5">
          {items.map((n, i) => (
            <Row key={n.id} n={n} index={i} now={now} fresh={n.id === freshId} leaving={n.id === leavingId} onDelete={onDelete} />
          ))}
        </div>
      ) : (
        <EmptyState icon={BellOff} title="هنوز اعلانی نفرستاده‌اید" hint="اولین اعلان را از فرم بالا بفرستید؛ اینجا با آمار خواندنش می‌آید." />
      )}
    </FormSection>
  );
}
