"use client";

import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";

// انتقال به صفحهٔ تعمیرات. خود آن صفحه اطلاعات زنده و بازگشت پس از نمایش پیام موفقیت را مدیریت می‌کند.
const POLL_MS = 5000;

export default function MaintenanceWatcher() {
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    if (pathname === "/maintenance" || pathname === "/admin" || pathname.startsWith("/admin/")) return;
    let stopped = false;

    const check = async () => {
      try {
        const res = await fetch("/api/maintenance", { cache: "no-store" });
        if (!res.ok) return;
        const data = await res.json();
        if (stopped || typeof data?.on !== "boolean") return;
        if (data.on) router.replace("/maintenance");
      } catch {
        // خطای شبکه یا قطع بودن سرور: دور بعدی دوباره امتحان می‌کند
      }
    };

    check();
    const timer = setInterval(check, POLL_MS);
    return () => {
      stopped = true;
      clearInterval(timer);
    };
  }, [pathname, router]);

  return null;
}
