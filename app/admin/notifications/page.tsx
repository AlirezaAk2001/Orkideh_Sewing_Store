"use client";

import { useCallback, useEffect, useState } from "react";
import toast from "react-hot-toast";
import { Bell, Trash2 } from "lucide-react";
import PageHeader from "@/app/admin/_shell/PageHeader";
import ConfirmDialog from "@/app/admin/_shell/ConfirmDialog";
import Composer, { EMPTY_DRAFT } from "./_ui/Composer";
import History from "./_ui/History";
import NotifyStats from "./_ui/NotifyStats";
import Preview from "./_ui/Preview";
import { api, fa } from "./_ui/shared";
import "./notifications.css";

const LEAVE_MS = 600; // همان مدت comment-dissolve در globals.css

// صفحهٔ اعلان‌های پنل: نوار آمار، فرم «اعلان تازه» کنار پیش‌نمایش زنده (از عرض ۵۶rem کنار هم و پیش‌نمایش چسبان) و تاریخچه با آمار خواندن.
// اعلانی که فرستاده می‌شود همان لحظه بالای تاریخچه می‌نشیند (بدون بارگذاری دوباره)
export default function AdminNotifications() {
  const [data, setData] = useState(null); // { items, stats }
  const [draft, setDraft] = useState(EMPTY_DRAFT);
  const [freshId, setFreshId] = useState(null);
  const [askDelete, setAskDelete] = useState(null);
  const [leavingId, setLeavingId] = useState(null);
  const [now, setNow] = useState(() => Date.now());

  const load = useCallback(async () => {
    try {
      setData(await api("/api/admin/notifications"));
    } catch (error) {
      toast.error(error.message || "دریافت اعلان‌ها انجام نشد.");
      setData({ items: [], stats: { users: 0, pushUsers: 0, pushDevices: 0, pushReady: false } });
    }
  }, []);

  useEffect(() => {
    const target = new URLSearchParams(location.search).get("user");
    let active = true;
    if (target) {
      setDraft({ ...EMPTY_DRAFT, audience: "one" });
      api(`/api/admin/notifications/users?id=${encodeURIComponent(target)}`).then(({ users }) => {
        if (!active) return;
        if (!users?.length) throw new Error();
        setDraft(draft => draft.audience === "one" && !draft.user ? { ...draft, user: users[0] } : draft);
      }).catch(() => { if (active) toast.error("گیرنده پیدا نشد. یک کاربر انتخاب کنید."); });
    }
    load();
    const timer = setInterval(() => setNow(Date.now()), 60 * 1000);
    return () => { active = false; clearInterval(timer); };
  }, [load]);

  const onSent = (item) => {
    setNow(Date.now());
    setFreshId(item.id);
    setData((d) => ({ ...d, items: [item, ...(d?.items ?? [])] }));
  };

  const confirmDelete = async () => {
    const n = askDelete;
    setAskDelete(null);
    try {
      await api(`/api/admin/notifications?id=${n.id}`, { method: "DELETE" });
      setLeavingId(n.id);
      setTimeout(() => {
        setData((d) => ({ ...d, items: d.items.filter((x) => x.id !== n.id) }));
        setLeavingId(null);
      }, LEAVE_MS);
      toast.success("اعلان حذف شد.");
    } catch (error) {
      toast.error(error.message || "حذف اعلان انجام نشد.");
    }
  };

  const count = data?.items.length ?? 0;

  return (
    <>
      <PageHeader
        icon={<Bell className="h-6 w-6" aria-hidden="true" />}
        title="اعلان‌ها"
        loading={!data}
        subtitleKey={count}
        subtitle={count ? <><b>{fa(count)}</b> اعلان ارسال‌شده</> : "اعلان بفرستید تا در پنل کاربران و مرورگرشان دیده شود"}
      />

      <NotifyStats data={data} />

      <div className="grid items-start gap-4 @4xl:grid-cols-[minmax(0,1fr)_minmax(0,21rem)] @6xl:grid-cols-[minmax(0,1fr)_minmax(0,24rem)]">
        <Composer draft={draft} setDraft={setDraft} users={data?.stats.users} onSent={onSent} />
        <div className="@4xl:sticky @4xl:top-0">
          <Preview draft={draft} users={data?.stats.users} />
        </div>
      </div>

      <History items={data?.items} now={now} freshId={freshId} leavingId={leavingId} onDelete={setAskDelete} />

      <ConfirmDialog open={Boolean(askDelete)} onClose={() => setAskDelete(null)} onConfirm={confirmDelete} title="حذف اعلان" confirmLabel="بله، حذف کن" icon={Trash2}>
        اعلان <b className="text-gray-900">«{askDelete?.title}»</b> از فهرست اعلان‌های همهٔ گیرندگان برداشته می‌شود. اعلان مرورگری که پیش‌تر روی دستگاه‌ها نشان داده شده برنمی‌گردد.
      </ConfirmDialog>
    </>
  );
}
