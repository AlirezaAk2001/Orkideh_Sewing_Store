"use client";

import { useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowRight, AtSign, BadgeCheck, Ban, Bell, CalendarDays, ChevronLeft, Clock3, Crown, History, KeyRound, Laptop, LogIn, LogOut, Mail, MapPin, MessageSquareText, Package, ShieldAlert, ShieldCheck, ShoppingBag, UserRound, Wallet, XCircle } from "lucide-react";
import Avatar from "@/app/components/Avatar";
import PageHeader from "../../_shell/PageHeader";
import ScrollArea from "@/app/components/ScrollArea";
import ListCard from "../../_list/ListCard";
import TablePage from "../../_list/TablePage";
import Chip from "../../_list/Chip";
import SegmentedTabs from "../../_list/SegmentedTabs";
import EmptyState from "../../_list/EmptyState";
import { actions, alerts, groups } from "@/lib/customerStatus";
import type { CustomerDetail } from "@/lib/customers/data";
import ActionDialog, { ReviewNotes, toggle, type Change } from "../_ui/ActionDialog";
import { date, fa, Badge, ErrorState, useCustomers } from "../_ui/shared";
import Addresses from "../_ui/Addresses";
import "../users.css";

const orderNames = {
  pending: "منتظر پرداخت", processing: "در حال آماده‌سازی", shipped: "ارسال‌شده",
  delivered: "تحویل‌شده", returned: "مرجوعی", cancelled: "لغوشده", canceled: "لغوشده",
};
const method = (key: string | null) => key === "google" ? "گوگل" : key === "password" ? "ایمیل و رمز عبور" : "ثبت نشده";

function Identity({ user }: { user: CustomerDetail }) {
  const values: [string, string, typeof UserRound][] = [
    ["نام و نام خانوادگی", user.name, UserRound], ["نام کاربری", user.username, AtSign], ["ایمیل", user.email, Mail],
    ["وضعیت ایمیل", user.verified ? "تأییدشده" : "در انتظار تأیید", BadgeCheck], ["روش ثبت‌نام", method(user.signupMethod), KeyRound],
    ["عضویت", date(user.joined, true), CalendarDays], ["آخرین ورود موفق", date(user.lastLogin, true), LogIn],
    ["آخرین خرید موفق", date(user.lastPurchase, true), ShoppingBag], ["میانگین خرید", user.paid ? fa(Math.round(user.amount / user.paid)) + " تومان" : "بدون خرید", Wallet],
  ];
  return <dl className="cu-info">{values.map(([label, value, Icon]) => <div key={label}>
    <dt><Icon size={15} aria-hidden="true"/>{label}</dt><dd><bdi>{value}</bdi></dd>
  </div>)}</dl>;
}

export default function Profile() {
  const { id } = useParams<{ id: string }>();
  const { data: user, error, reload } = useCustomers<CustomerDetail>("/" + id);
  const [tab, setTab] = useState("info");
  const [change, setChange] = useState<Change>();
  const header = <PageHeader icon={<UserRound size={23}/>} title="پروندهٔ مشتری"
    subtitle={<>شناسهٔ کاربر <b>{fa(Number(id))}</b></>}
    actions={<Link className="cu-btn" href="/admin/users"><ArrowRight size={17}/> مدیریت کاربران</Link>} />;
  if (error) return <>{header}<ErrorState error={error} reload={reload}/></>;
  if (!user) return <>{header}<div aria-busy="true" className="h-56 animate-pulse rounded-3xl bg-white/80"/></>;
  const blocked = user.status === "blocked";
  const tabs = [
    { id: "info", label: "مشخصات", icon: UserRound, color: "#c81a69" },
    { id: "addresses", label: "آدرس‌ها", icon: MapPin, count: user.addresses, color: "#7c3aed" },
    { id: "orders", label: "سفارش‌ها", icon: ShoppingBag, count: user.orders, color: "#078461" },
    { id: "comments", label: "نظرات", icon: MessageSquareText, count: user.comments.length, color: "#246bc6" },
    { id: "devices", label: "نشست‌ها", icon: Laptop, count: user.devices.length, color: "#c81a69" },
    { id: "history", label: "تاریخچه", icon: History, count: user.history.length, color: "#ac6102" },
  ];
  const metrics = [
    { label: "خرید موفق", value: fa(user.paid) + " از " + fa(user.orders) + " سفارش", icon: Package },
    { label: "مبلغ خرید موفق", value: fa(user.amount) + " تومان", icon: Wallet },
    { label: "لغوهای ثبت‌شده", value: fa(user.cancelled) + " سفارش", icon: XCircle },
    { label: "آخرین ورود", value: date(user.lastLogin, true), icon: Clock3 },
  ];
  const approved = user.comments.filter(c => c.approved).length;
  const rejected = user.comments.filter(c => c.rejectedAt).length;
  const selected = tabs.find(t => t.id === tab);
  // تب آدرس‌ها با یک یا دو آدرس (یک ردیف کارت) اسکرول نمی‌خواهد: کارت به اندازهٔ محتوا می‌ماند و اگر جا کم باشد خود صفحه اسکرول می‌شود
  const addressesFit = tab === "addresses" && user.addresses <= 2;
  const panel = <>
    {tab === "info" && <Identity user={user}/>}
    {tab === "addresses" && <Addresses id={user.id}/>}
    {tab !== "addresses" && selected.count === 0 && <EmptyState icon={selected.icon} title={"موردی در بخش «" + selected.label + "» وجود ندارد"} hint={null}/>}
    {tab === "orders" && user.purchases.map(o => <Link className="cu-entry" key={o.id} href={"/admin/orders?order=" + o.id}>
      <ShoppingBag/><div className="min-w-36 flex-1"><b>سفارش {fa(o.id)}</b><small>{date(o.createdAt, true)}</small></div>
      <Chip tone={o.status === "delivered" ? "green" : o.status === "pending" ? "amber" : "blue"}>{orderNames[o.status] || o.status}</Chip>
      <strong>{fa(o.totalPrice)} تومان</strong><ChevronLeft size={18}/>
    </Link>)}
    {tab === "comments" && !!user.comments.length && <>
      <div className="flex flex-wrap gap-2 border-b border-gray-100 p-4">
        <Chip tone="green">{fa(approved)} تأییدشده</Chip>
        <Chip tone="red">{fa(rejected)} ردشده</Chip>
        <Chip tone="amber">{fa(user.comments.length - approved - rejected)} در انتظار تأیید</Chip>
      </div>
      {user.comments.map(c => <Link className="cu-entry" key={c.id} href={"/admin/comments?comment=" + c.id}>
        <MessageSquareText/><div className="min-w-36 flex-1">
          <b>{c.Product.name}</b><small>{date(c.createdAt)} · امتیاز {fa(c.rating)} از ۵</small><p>{c.text}</p>
        </div>
        <Chip tone={c.approved ? "green" : c.rejectedAt ? "red" : "amber"}>{c.approved ? "تأییدشده" : c.rejectedAt ? "ردشده" : "در انتظار تأیید"}</Chip>
        <ChevronLeft size={18}/>
      </Link>)}
    </>}
    {tab === "devices" && !!user.devices.length && <>
      <div className="cu-entry justify-between"><span>نشست‌های معتبر هر مرورگر</span>
        <button className="cu-btn" onClick={() => setChange({ action: "revokeAll", user })}><LogOut size={16}/> خروج از همهٔ دستگاه‌ها</button>
      </div>
      {user.devices.map(s => <div key={s.id} className="cu-entry">
        <Laptop/><div className="min-w-36 flex-1"><bdi className="font-bold">{s.device}</bdi><small>ورود با {method(s.method)} در {date(s.createdAt, true)}</small></div>
        <button className="cu-btn" onClick={() => setChange({ action: "revoke", user, sid: s.id, device: s.device })}>پایان نشست</button>
      </div>)}
    </>}
    {tab === "history" && user.history.map(e => <div className="cu-entry" key={e.id}>
      {alerts.includes(e.action) ? <ShieldAlert/> : <History/>}
      <div className="min-w-36 flex-1"><b>{actions[e.action] || e.action}</b>{e.note && <p>{e.note}</p>}
        {e.until && <small>پایان تعیین‌شده {date(e.until, true)}</small>}
        <small>{e.operator?.name || (e.action === "unlockRequest" ? "مهمان · هویت تأیید نشده" : e.action === "cancelled" ? "مشتری" : "سامانه")}</small>
      </div><small>{date(e.createdAt, true)}</small>
    </div>)}
  </>;
  return <>
    {header}
    {/* مثل صفحه‌های جدول‌دار پنل: قاب به اندازهٔ ناحیهٔ محتوای main است، پس کارت بالای صفحه (مشخصات و تب‌ها) ثابت می‌ماند و فقط بدنهٔ تب اسکرول می‌خورد */}
    <TablePage>
    <section className="cu-hero admin-page-in shrink-0" style={{ "--i": 1 }}>
      <div className="flex flex-wrap items-center justify-between gap-5">
        <div className="flex min-w-0 items-center gap-4">
          <Avatar value={user.avatar} name={user.name} size={72} className="shrink-0 rounded-full shadow-md ring-4 ring-white" />
          <div className="min-w-0">
            <h2 className="break-words text-xl font-extrabold text-gray-900">{user.name}</h2>
            <bdi dir="ltr" className="block truncate text-right text-sm text-gray-500">@{user.username}</bdi>
            <div className="mt-2 flex flex-wrap gap-2">
              <Badge status={user.status}/>
              <Chip tone={user.group === "loyal" ? "amber" : "brand"} icon={user.group === "loyal" ? Crown : ShoppingBag}>{groups[user.group]}</Chip>
            </div>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link className="cu-btn" data-tone="brand" href={"/admin/notifications?user=" + user.id}><Bell size={16}/> اعلان اختصاصی</Link>
          <button className="cu-btn" onClick={() => setChange(toggle(user))}>
            {blocked ? <><ShieldCheck size={17}/> رفع مسدودی</> : <><Ban size={16}/> مسدودسازی</>}
          </button>
        </div>
      </div>
      {blocked && <p className="mt-4 rounded-xl bg-red-50 p-3 text-sm leading-7 text-red-800 [overflow-wrap:anywhere]">
        <b>{user.until ? "مسدود تا " + date(user.until, true) : "مسدود تا رفع محدودیت توسط مدیر"}</b> · {user.reason}
      </p>}
      <ReviewNotes user={user}/>
      {user.flagged && <button className="mt-4 flex cursor-pointer items-center gap-2 rounded-xl bg-amber-50 p-3 text-start text-sm text-amber-900" onClick={() => setTab("history")}>
        <ShieldAlert className="shrink-0" size={18}/> فعالیت نیازمند بررسی در ۲۴ ساعت اخیر · مشاهدهٔ تاریخچه <ChevronLeft size={16}/>
      </button>}
      <div className="cu-metrics">{metrics.map(({ label, value, icon: Icon }) => <div className="cu-metric" key={label}>
        <span className="flex items-center gap-1.5 text-xs text-gray-500"><Icon size={16} className="text-brand-600"/>{label}</span>
        <b className="mt-2 block text-sm text-gray-900 sm:text-base">{value}</b>
      </div>)}</div>
    </section>
    <div className="cu-tabs admin-page-in my-4 shrink-0" style={{ "--i": 2 }}>
      <SegmentedTabs tabs={tabs} label="جزئیات حساب" idPrefix="cu" panelId="cu-panel" value={tab} onChange={setTab}/>
    </div>
    <div role="tabpanel" key={tab} aria-labelledby={"cu-tab-" + tab} id="cu-panel" className="flex min-h-0 flex-1 flex-col">
      <ListCard fill={!addressesFit} i={0}>
        {addressesFit ? panel : <ScrollArea className="min-h-0 flex-1">{panel}</ScrollArea>}
      </ListCard>
    </div>
    </TablePage>
    {change && <ActionDialog change={change} close={() => setChange(null)} reload={reload}/>}
  </>;
}
