"use client";

import { ArrowLeft, Bell, Clock, Eye, Monitor, Users, UserRound } from "lucide-react";
import AttentionBell from "@/app/admin/_dashboard/AttentionBell";
import { cleanLink, kindOf } from "@/lib/notificationKinds";
import { fa, KIND_ICONS } from "./shared";

// پیش‌نمایش زندهٔ اعلانی که در حال نوشتن است، همان‌طور که کاربر می‌بیند: یک بار به شکل اعلان مرورگر (کارت سیستم‌عامل با آیکون فروشگاه) و یک بار داخل سایت
// (زنگولهٔ تاب‌خور هدر با شمارنده و کارت اعلان پنل کاربری). با عوض شدن نوع، کارت‌ها دوباره وارد می‌شوند
export default function Preview({ draft, users }) {
  const kind = kindOf(draft.kind);
  const Icon = KIND_ICONS[draft.kind] ?? KIND_ICONS.info;
  const title = draft.title.trim() || "عنوان اعلان";
  const body = draft.body.trim() || "متن اعلان اینجا دیده می‌شود.";
  const link = cleanLink(draft.link);
  const empty = !draft.title.trim() && !draft.body.trim();

  return (
    <section aria-label="پیش‌نمایش اعلان" className="anf-preview admin-row-in" style={{ animationDelay: "140ms", "--k": kind.color }} data-empty={empty || undefined}>
      <header className="flex items-center gap-2 border-b border-gray-100 px-5 py-4">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-600 ring-1 ring-brand-100">
          <Eye className="h-5 w-5" aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <h2 className="text-base font-bold leading-6 text-gray-900">پیش‌نمایش زنده</h2>
          <p className="text-xs leading-5 text-gray-500">همان چیزی که گیرنده می‌بیند</p>
        </div>
      </header>

      <div className="space-y-4 p-5">
        <p className="anf-pv-label">
          <Monitor className="h-3.5 w-3.5" aria-hidden="true" />
          اعلان مرورگر
        </p>
        <div key={`os-${draft.kind}`} className="anf-os">
          {/* eslint-disable-next-line @next/next/no-img-element -- آیکون ثابت کوچک، همان که service worker در اعلان می‌گذارد */}
          <img src="/image/apple-touch-icon.png" alt="" width={40} height={40} className="anf-os-icon" />
          <div className="min-w-0 flex-1">
            <p className="flex items-center gap-1.5 text-[11px] text-gray-500">
              <span className="truncate font-semibold">فروشگاه چرخ خیاطی ارکیده</span>
              <span aria-hidden="true">·</span>
              <span className="shrink-0">هم‌اکنون</span>
            </p>
            <p className="anf-os-title">{title}</p>
            <p className="anf-os-body">{body}</p>
          </div>
        </div>

        <p className="anf-pv-label">
          <Bell className="h-3.5 w-3.5" aria-hidden="true" />
          داخل سایت
        </p>
        <div className="anf-site">
          <div className="anf-site-bar" aria-hidden="true">
            <span className="h-2 w-16 rounded-full bg-gray-200" />
            <span className="relative text-brand-600">
              <AttentionBell className="h-5 w-5" />
              <span className="anf-site-count">{fa(1)}</span>
            </span>
          </div>
          <div key={`card-${draft.kind}`} className="anf-card">
            <span className="anf-card-ic" aria-hidden="true">
              <Icon className="h-[18px] w-[18px]" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <b className="text-sm font-extrabold text-gray-900">{title}</b>
                <span className="anf-card-kind">{kind.label}</span>
              </p>
              <p className="mt-1 whitespace-pre-line text-[13px] leading-7 text-gray-600">{body}</p>
              <p className="mt-1 flex items-center gap-1 text-[11px] text-gray-400">
                <Clock className="h-3 w-3" aria-hidden="true" />
                همین حالا
              </p>
              {link && (
                <span className="anf-card-link">
                  مشاهده
                  <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
              )}
            </div>
            <span className="anf-card-dot" aria-hidden="true" />
          </div>
        </div>

        <p className="flex items-center gap-2 rounded-xl bg-gray-50 px-3 py-2 text-xs text-gray-600 ring-1 ring-inset ring-gray-100">
          {draft.audience === "one" ? <UserRound className="h-4 w-4 text-brand-600" aria-hidden="true" /> : <Users className="h-4 w-4 text-brand-600" aria-hidden="true" />}
          <span className="min-w-0 truncate">
            گیرنده:{" "}
            {draft.audience === "one" ? (
              draft.user ? (
                <b className="text-gray-900">
                  {draft.user.name} <bdi dir="ltr">@{draft.user.username}</bdi>
                </b>
              ) : (
                "هنوز انتخاب نشده"
              )
            ) : (
              <b className="text-gray-900">همهٔ کاربران ({fa(users ?? 0)})</b>
            )}
          </span>
        </p>
      </div>
    </section>
  );
}
