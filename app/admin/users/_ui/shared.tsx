import { useEffect, useState } from "react";
import { Ban, CircleCheck, Clock3, UsersRound, WifiOff } from "lucide-react";
import Chip from "../../_list/Chip";
import EmptyState from "../../_list/EmptyState";
import { statuses, type CustomerStatus } from "@/lib/customerStatus";

export const fa = (n: number) => Number(n).toLocaleString("fa-IR");
export const date = (value: string | Date, time = false) => value ? new Date(value).toLocaleString("fa-IR", {
  timeZone: "Asia/Tehran", year: "numeric", month: "short", day: "numeric",
  ...(time && { hour: "2-digit", minute: "2-digit" }),
}) : "ثبت نشده";

export const modes = {
  all: { name: "کل کاربران", icon: UsersRound, color: "#cc1769", tone: "brand" },
  active: { name: "کاربران فعال", icon: CircleCheck, color: "#078461", tone: "green" },
  pending: { name: "در انتظار تأیید", icon: Clock3, color: "#b76a04", tone: "amber" },
  blocked: { name: "مسدودشده", icon: Ban, color: "#d3324d", tone: "red" },
};
export function Badge({ status }: { status: CustomerStatus }) {
  return <Chip tone={modes[status].tone} icon={modes[status].icon}>{statuses[status]}</Chip>;
}

export async function request(path: string, body?: unknown, signal?: AbortSignal) {
  const res = await fetch("/api/admin/users" + path, {
    method: body ? "POST" : "GET",
    headers: { Authorization: "Bearer " + localStorage.getItem("token"), ...(body && { "Content-Type": "application/json" }) },
    body: body ? JSON.stringify(body) : undefined, cache: "no-store", signal,
  });
  if (!res.ok) {
    const data = await res.json().catch(() => null);
    throw new Error(data?.error || "دریافت اطلاعات انجام نشد.");
  }
  return res;
}

export function useCustomers<T>(path: string) {
  const [result, setResult] = useState<{ path: string; data?: T; error?: string }>();
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    let ctrl: AbortController;
    const load = () => {
      ctrl?.abort();
      ctrl = new AbortController();
      const { signal } = ctrl;
      request(path, undefined, signal).then(r => r.json()).then(data => {
        if (!signal.aborted) setResult({ path, data });
      }).catch(e => {
        if (!signal.aborted) setResult({ path, error: e.message });
      });
    };
    load();
    const update = () => { if (!document.hidden) load(); };
    const timer = setInterval(update, 60000);
    document.addEventListener("visibilitychange", update);
    return () => {
      ctrl.abort(); clearInterval(timer);
      document.removeEventListener("visibilitychange", update);
    };
  }, [path, revision]);
  return { ...(result?.path === path && result), reload: () => setRevision(v => v + 1) };
}

export function ErrorState({ error, reload }: { error: string; reload: () => void }) {
  return <EmptyState icon={WifiOff} title="اطلاعات در دسترس نیست" hint={error}
    action={<button className="cu-btn" onClick={reload}>تلاش دوباره</button>} />;
}
