"use client";

import { usePathname, useRouter } from "next/navigation";
import toast from "react-hot-toast";
import { LogOut } from "lucide-react";
import { useAuth } from "@/lib/context";
import { useState, useEffect, useCallback, useRef } from "react";
import { DesktopSidebar, MobileDrawer } from "./_shell/AdminSidebar";
import AdminTopBar from "./_shell/AdminTopBar";
import AdminBackdrop from "./_shell/AdminBackdrop";
import PageLoader from "@/app/components/PageLoader";
import ScrollArea from "@/app/components/ScrollArea";
import ConfirmDialog from "./_shell/ConfirmDialog";
import { findNavItem } from "./_shell/nav";
import useAdminCounts from "./_shell/useAdminCounts";
import { HeaderSlotContext } from "./_shell/HeaderSlot";
import { ShellActionsContext } from "./_shell/ShellActions";
import usePageTransitions from "./_shell/usePageTransitions";

export default function AdminLayout({ children }: React.PropsWithChildren) {
  const { currentUser, loading: authLoading, logout } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const isAdminUser = Boolean(currentUser?.is_admin);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [logoutDialogOpen, setLogoutDialogOpen] = useState(false);
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const menuButton = useRef(null);
  // عنصر جایگاه سربرگ صفحه (بالای <main>): state است نه ref تا با ساخته‌شدنش، PageHeaderِ صفحه پیش از اولین رنگ‌شدن در آن portal بسازد
  const [headerSlot, setHeaderSlot] = useState(null);
  // نشان‌های «منتظر شما» روی آیتم‌های سایدبار (سفارش جاری، نظر تأییدنشده)
  const counts = useAdminCounts(pathname, isAdminUser);
  // گذار نرم میان صفحه‌های پنل (کلیک لینک‌های سایدبار، کارت‌ها و دکمه‌ها؛ _shell/usePageTransitions.ts)
  usePageTransitions(pathname);

  useEffect(() => {
    const saved = localStorage.getItem('adminSidebarOpen');
    if (saved !== null) setIsSidebarOpen(saved === 'true');
  }, []);

  const toggleSidebar = () => {
    setIsSidebarOpen(prev => {
      const next = !prev;
      localStorage.setItem('adminSidebarOpen', String(next));
      return next;
    });
  };

  const closeDrawer = useCallback(() => setDrawerOpen(false), []);

  // با هر رفتن به صفحهٔ دیگر (کلیک روی منو، دکمهٔ برگشت مرورگر) کشوی موبایل بسته می‌شود
  useEffect(() => {
    setDrawerOpen(false);
  }, [pathname]);

  useEffect(() => {
    const checkLoading = () => {
      const loadingState = localStorage.getItem('adminLoading');
      setIsLoading(loadingState === 'true');
    };
    checkLoading();
    const interval = setInterval(checkLoading, 100);
    const handleStorageChange = () => checkLoading();
    window.addEventListener('storage', handleStorageChange);
    return () => {
      clearInterval(interval);
      window.removeEventListener('storage', handleStorageChange);
    };
  }, []);

  // گارد ادمین: فقط برای تجربهٔ کاربری است؛ امنیت واقعی را خود APIها تأمین می‌کنند
  useEffect(() => {
    if (authLoading || isAdminUser || isLoggingOut) return;
    toast.error(currentUser ? "شما دسترسی ادمین ندارید" : "لطفاً ابتدا وارد شوید", {
      id: "admin-guard",
      position: "top-center",
    });
    router.replace(currentUser ? "/" : "/auth");
  }, [authLoading, isAdminUser, isLoggingOut, currentUser, router]);

  const confirmLogout = () => {
    setIsLoggingOut(true); // تا گارد بالا وسط خروج، ریدایرکت دومی نکند
    logout("/");
    toast.success("شما با موفقیت از حساب خود خارج شدید.", {
      duration: 2000,
      position: "top-center",
    });
    setLogoutDialogOpen(false);
  };

  const handleLogout = () => {
    setLogoutDialogOpen(true);
  };
  // مقدار ثابت (تابع setter ثابت است) تا صفحه‌هایی که از آن استفاده می‌کنند با هر رندر layout دوباره رندر نشوند
  const [shellActions] = useState(() => ({ requestLogout: () => setLogoutDialogOpen(true) }));

  // پنل مدیریت هدر فروشگاه را ندارد، پس لودینگ خروج تمام ارتفاع صفحه را می‌گیرد.
  if (isLoggingOut) {
    return <PageLoader className="min-h-dvh" label="در حال انتقال به صفحه اصلی..." />;
  }

  // تا مشخص نشدن دسترسی، پنل نمایش داده نمی‌شود (غیرادمین پنل را حتی لحظه‌ای نمی‌بیند)
  if (authLoading || !isAdminUser) {
    return (
      <div className="admin-canvas relative grid min-h-dvh place-items-center" dir="rtl">
        <PageLoader className="relative z-10" label="در حال بررسی دسترسی..." />
      </div>
    );
  }

  const shell = { busy: isLoading, pathname, counts };

  return (
    <>
      <div className="admin-canvas relative flex h-dvh overflow-hidden" dir="rtl">
        <AdminBackdrop />
        <DesktopSidebar collapsed={!isSidebarOpen} onToggleCollapsed={toggleSidebar} onLogout={handleLogout} {...shell} />
        <MobileDrawer
          open={drawerOpen}
          onClose={closeDrawer}
          returnFocusRef={menuButton}
          onLogout={() => {
            setDrawerOpen(false);
            handleLogout();
          }}
          {...shell}
        />

        {/* adm-stage: ستون محتوا (سربرگ و صفحه) که در گذار نرم میان صفحه‌ها جابه‌جا می‌شود؛ سایدبار ثابت می‌ماند (_shell/transition.css) */}
        <div className="adm-stage relative z-10 flex min-w-0 flex-1 flex-col">
          <AdminTopBar
            title={findNavItem(pathname)?.label ?? "پنل مدیریت"}
            onOpenMenu={() => setDrawerOpen(true)}
            menuRef={menuButton}
            drawerOpen={drawerOpen}
          />
          {/* جایگاه ثابت سربرگ صفحه (PageHeader با portal در آن می‌نشیند): بیرون از اسکرولر main است، پس سربرگ هنگام اسکرول جایش می‌ماند و اسکرول از زیر خط‌چینش شروع می‌شود.
              px-4 pt-4 همان فاصله‌ای است که سربرگ پیش‌تر از padding main داشت؛ صفحه‌ای بی‌سربرگ (داشبورد) جایگاهش خالی است و empty:hidden آن را کاملاً حذف می‌کند.
              z-10: سایه و حلقهٔ دکمه‌های سربرگ روی محتوای زیرش می‌افتد */}
          <div ref={setHeaderSlot} className="relative z-10 shrink-0 px-4 pt-4 empty:hidden" />
          {/* container-type:size = واحد cqh (ارتفاع محتوای خود main) برای صفحه‌های جدول‌دار: TablePage با h-[100cqh] دقیقاً به اندازهٔ main می‌شود و فقط ردیف‌های جدول اسکرول می‌خورند. ScrollArea: اسکرولر main با شست سفارشی سمت راست */}
          <ScrollArea as="main" className="min-h-0 flex-1" innerClassName="overflow-x-hidden p-4 [container-type:size]">
            {/* min-h-full و نه h-full: با h-full لفاف همیشه هم‌قد پنجره می‌ماند و محتوای بلندتر از آن بیرون می‌زند، پس فاصلهٔ پایینِ p-4 در اسکرول حساب نمی‌شد و کارت‌های آخر هر صفحه (مثل دو کارت آخر داشبورد) به لبهٔ پنجره می‌چسبیدند و پایینشان بریده دیده می‌شد */}
            <HeaderSlotContext.Provider value={headerSlot}>
              <ShellActionsContext.Provider value={shellActions}>
                {/* key: هر صفحه از نو ساخته می‌شود تا سربرگ و کارت‌هایش (admin-page-in / admin-row-in) یکی‌یکی و نرم وارد شوند، مثل بخش‌های پنل کاربری؛ خود لفاف حرکتی ندارد */}
                <div key={pathname} className="min-h-full">
                  {children}
                </div>
              </ShellActionsContext.Provider>
            </HeaderSlotContext.Provider>
          </ScrollArea>
        </div>
      </div>

      <ConfirmDialog
        open={logoutDialogOpen}
        onClose={() => setLogoutDialogOpen(false)}
        onConfirm={confirmLogout}
        title="خروج از حساب"
        confirmLabel="بله، خروج"
        icon={LogOut}
      >
        آیا مطمئن هستید که می‌خواهید از حساب کاربری خود خارج شوید؟
      </ConfirmDialog>
    </>
  );
}
