"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowDown01, ArrowDown10, ArrowDownNarrowWide, ArrowDownWideNarrow, Ban,
  CalendarArrowDown, CalendarArrowUp, Crown, Eye, ListOrdered, PackageOpen, Repeat2,
  SearchX, ShieldAlert, ShieldCheck, ShoppingBag, UsersRound, X, MessagesSquare,
} from "lucide-react";
import Avatar from "@/app/components/Avatar";
import AttentionBell from "../_dashboard/AttentionBell";
import ExpandSearch from "@/app/components/ExpandSearch";
import { SelectInput } from "../_form/Fields";
import PageHeader from "../_shell/PageHeader";
import ListCard from "../_list/ListCard";
import TablePage from "../_list/TablePage";
import DataTable from "../_list/DataTable";
import EmptyState from "../_list/EmptyState";
import Highlight from "../_list/Highlight";
import Chip from "../_list/Chip";
import IdChip from "../_list/IdChip";
import Pagination from "../_list/Pagination";
import Tip from "../_list/Tip";
import { IconAction } from "../_list/IconAction";
import { joinFields, parseTerms } from "../_list/search";
import { groups } from "@/lib/customerStatus";
import type { Customer } from "@/lib/customers/data";
import ActionDialog, { toggle, type Change } from "./_ui/ActionDialog";
import { Badge, date, fa, modes, useCustomers, ErrorState } from "./_ui/shared";
import { Reports, Tile, type Filter } from "./_ui/Stats";
import "./users.css";

const sizes = [10, 20, 50, 100];
const groupIcons = {
  all: UsersRound, new: PackageOpen, once: ShoppingBag, repeat: Repeat2, loyal: Crown, flagged: ShieldAlert, review: MessagesSquare,
};
const sorts = [
  { value: "", label: "پیش‌فرض", icon: ListOrdered },
  { value: "joined-desc", label: "جدیدترین عضویت", icon: CalendarArrowDown },
  { value: "joined-asc", label: "قدیمی‌ترین عضویت", icon: CalendarArrowUp },
  { value: "id-asc", label: "شناسه صعودی", icon: ArrowDown01 },
  { value: "id-desc", label: "شناسه نزولی", icon: ArrowDown10 },
  { value: "orders-desc", label: "بیشترین سفارش", icon: ArrowDownWideNarrow },
  { value: "orders-asc", label: "کمترین سفارش", icon: ArrowDownNarrowWide },
];

function OrderCount({ count }: { count: number }) {
  return <Chip size="lg" className="min-w-8 justify-center tabular-nums">{fa(count)}</Chip>;
}

export default function Customers() {
  const { data, error, reload } = useCustomers<Customer[]>("");
  const loading = !data && !error;
  const [query, setQuery] = useState("");
  const [mode, setMode] = useState<Filter>("all");
  const [group, setGroup] = useState("all");
  const [sort, setSort] = useState("");
  const [index, setIndex] = useState(1);
  const [size, setSize] = useState(sizes[0]);
  const [change, setChange] = useState<Change>();
  const terms = useMemo(() => parseTerms(query), [query]);
  const [id, dir] = sort.split("-");
  const handleSort = (key: string) => {
    setSort(key !== id ? key + "-asc" : dir === "asc" ? key + "-desc" : "");
    setIndex(1);
  };
  const results = useMemo(() => {
    const found = (data || []).filter(u => {
      if (mode !== "all" && u.status !== mode) return false;
      if (group === "review" ? !u.reviews?.length : group === "flagged" ? !u.flagged : group !== "all" && u.group !== group) return false;
      if (!terms.length) return true;
      const text = joinFields([u.id, u.name, "@" + u.username, u.email]);
      return terms.every(t => text.includes(t));
    });
    return found.sort((a, b) => {
      const diff = id === "id" ? a.id - b.id : id === "orders" ? a.orders - b.orders : a.joined.localeCompare(b.joined);
      return (dir === "asc" ? diff : -diff) || b.id - a.id;
    });
  }, [data, terms, mode, group, id, dir]);
  const pages = Math.max(1, Math.ceil(results.length / size));
  const page = Math.min(pages, index);
  const filtered = !!terms.length || mode !== "all" || group !== "all";
  const reset = () => { setIndex(1); setGroup("all"); setMode("all"); setQuery(""); };
  const flagged = data?.filter(u => u.flagged).length ?? 0;
  const pending = data?.filter(u => u.reviews?.length).length ?? 0;
  const groupOptions = Object.entries({ ...groups, review: "درخواست رفع مسدودی (" + fa(pending) + ")" }).map(([value, label]) => ({
    value,
    label: value === "flagged" ? `${label} (${fa(flagged)})` : label,
    icon: groupIcons[value],
  }));
  const name = (u: Customer) => <Link className="cu-name" href={"/admin/users/" + u.id}>
    <Avatar name={u.name} value={u.avatar} className="shrink-0" />
    <div className="min-w-0">
      <div className="flex items-center gap-1">
        <b className="truncate text-sm"><Highlight text={u.name} terms={terms} /></b>
        {u.group === "loyal" && <Tip title="مشتری وفادار"><Crown size={16} aria-label="مشتری وفادار" className="shrink-0 text-amber-500" /></Tip>}
        {u.reviews?.length ? <Tip title="درخواست رفع مسدودی با اُرکی"><MessagesSquare size={16} aria-label="درخواست رفع مسدودی" className="shrink-0 text-violet-600"/></Tip>
          : u.flagged && <Tip title="فعالیت نیازمند بررسی در ۲۴ ساعت اخیر"><ShieldAlert size={16} aria-label="نیازمند بررسی" className="shrink-0 text-red-600" /></Tip>}
      </div>
      <bdi dir="ltr" className="block truncate text-right text-xs text-gray-500">@<Highlight text={u.username} terms={terms} /></bdi>
      <span className="cu-compact-email">{email(u)}</span>
      <span className="cu-compact-date text-xs text-gray-500">{date(u.joined)} · شناسه {fa(u.id)}</span>
    </div>
  </Link>;
  const email = (u: Customer) => <bdi dir="ltr" className="block max-w-56 truncate text-right text-xs text-gray-600" title={u.email}><Highlight text={u.email} terms={terms}/></bdi>;
  const buttons = (u: Customer) => <div className="flex gap-0.5">
    <IconAction label={"جزئیات " + u.name} href={"/admin/users/" + u.id}><span className="cu-act cu-eye"><Eye size={18}/></span></IconAction>
    <IconAction label={u.unread ? `ارسال اعلان به ${u.name} (${fa(u.unread)} اعلان خوانده‌نشده)` : "ارسال اعلان به " + u.name} href={"/admin/notifications?user=" + u.id}>
      <span className="cu-act cu-bell" data-new={u.unread ? "" : undefined}>
        <AttentionBell ringing={false} className="cu-bell-svg h-[17px] w-[17px]" aria-hidden="true" />
      </span>
    </IconAction>
    {u.status === "blocked"
      ? <IconAction label={"رفع مسدودی " + u.name} onClick={() => setChange(toggle(u))}><ShieldCheck className="text-emerald-700" size={18} /></IconAction>
      : <IconAction label={"مسدودسازی " + u.name} tone="danger" onClick={() => setChange(toggle(u))}><span className="cu-act cu-ban"><Ban size={17}/></span></IconAction>}
  </div>;
  const columns = [
    { id: "id", label: "شناسه", align: "center", sortable: true, th: "cu-id-col", td: "cu-id-col", cell: (u: Customer) => <IdChip id={u.id} /> },
    { id: "name", label: <span className="cu-name-heading">نام و نام کاربری</span>, cell: name, align: "center", th: "cu-name-col", td: "cu-name-col" },
    { id: "email", label: "ایمیل", align: "center" ,th: "cu-email-col", td: "cu-email-col", cell: email },
    { id: "joined", label: "عضویت", sortable: true, th: "cu-date-col", td: "cu-date-col whitespace-nowrap text-xs", cell: (u: Customer) => date(u.joined) },
    { id: "orders", label: "سفارش‌ها", align: "center", sortable: true, cell: (u: Customer) => <OrderCount count={u.orders} /> },
    { id: "status", label: "وضعیت", align: "center", cell: (u: Customer) => <Badge status={u.status}/> },
    { id: "actions", label: "عملیات", align: "center", cell: buttons },
  ];
  return <TablePage>
    <PageHeader icon={<UsersRound size={23}/>} title="مدیریت کاربران" loading={loading}
      subtitle={<><b>{fa(results.length)}</b> کاربر {filtered ? "در نتایج" : "در فروشگاه"}</>}
      actions={<Reports rows={results} onPick={value => { setGroup(value); setIndex(1); }} />} />
    <div className="cu-stats">
      {(Object.keys(modes) as Filter[]).map((key, i) => <Tile key={key} index={i} id={key} active={mode === key}
        total={data?.length ?? 0} count={data?.filter(u => key === "all" || u.status === key).length ?? 0}
        loading={loading} select={() => { setMode(key); if (group === "review") setGroup("all"); setIndex(1); }}/>)}
    </div>
    {pending > 0 && <button type="button" className="flex w-fit max-w-full cursor-pointer items-center gap-2 rounded-2xl border border-violet-100 bg-violet-50 px-4 py-2 text-sm font-bold text-violet-900 transition hover:bg-violet-100"
      onClick={() => { setQuery(""); setGroup("review"); setMode("blocked"); setIndex(1); }}>
      <MessagesSquare size={18} className="shrink-0"/>{fa(pending)} حساب با درخواست رفع مسدودی از اُرکی
    </button>}
    <ListCard fill i={4} toolbar={<>
      <div className="flex flex-1 items-center gap-2">
        <ExpandSearch label="جستجوی کاربران" placeholder="نام، نام کاربری، ایمیل یا شناسه…" value={query}
          className="min-w-10 max-w-72 flex-1" onChange={e => { setQuery(e.target.value); setIndex(1); }} onClear={() => { setQuery(""); setIndex(1); }}/>
        {filtered && <button className="cu-btn ms-auto" onClick={reset}><X size={15}/> پاک کردن</button>}
      </div>
      <div className="cu-filters">
        <SelectInput label="گروه مشتری" value={group} options={groupOptions} revealOnOpen
          onChange={value => { setGroup(value); if (value === "review") setMode("blocked"); setIndex(1); }} />
        <SelectInput label="ترتیب نمایش" value={sort} options={sorts} revealOnOpen
          onChange={value => { setSort(value); setIndex(1); }} />
      </div>
    </>}>
      {error ? <ErrorState error={error} reload={reload} /> : !loading && !results.length ?
        <EmptyState icon={filtered ? SearchX : UsersRound} title={filtered ? "کاربری پیدا نشد" : "هنوز مشتری‌ای ثبت‌نام نکرده است"}
          hint={filtered ? "فیلتر یا عبارت جستجو را تغییر دهید." : "پس از اولین ثبت‌نام، مشخصات مشتری اینجا نمایش داده می‌شود."}
          action={filtered && <button className="cu-btn" onClick={reset}>نمایش همه</button>} /> :
        <div className="cu-table contents"><DataTable<Customer> key={page + "-" + size + mode + group} label="حساب‌های مشتریان" columns={columns}
          rows={results.slice((page - 1) * size, page * size)} rowKey={u => u.id} loading={loading} skeletonRows={5}
          sort={sort ? { id, dir } : null} onSort={handleSort}
          renderCard={u => <div className="grid gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2">{name(u)}<Badge status={u.status} /></div>
            <div className="flex items-center justify-between gap-2">{email(u)}<IdChip id={u.id}/></div>
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-gray-500">
              <span className="inline-flex items-center gap-1.5">{date(u.joined)} · <OrderCount count={u.orders} /> سفارش</span>{buttons(u)}
            </div>
          </div>} /></div>}
      {!!results.length && <Pagination page={page} totalPages={pages} pageSize={size} pageSizes={sizes}
        onPageChange={setIndex} onPageSizeChange={s => { setSize(s); setIndex(1); }} />}
    </ListCard>
    {change && <ActionDialog change={change} close={() => setChange(null)} reload={reload}/>}
  </TablePage>;
}
