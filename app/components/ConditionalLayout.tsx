"use client";
import { usePathname } from "next/navigation";
import { useRef } from "react";
import BackToTop from "./BackToTop";
import Header from "./Header";
import Footer from "./Footer";
import Assistant from "./assistant/Assistant";

export default function ConditionalLayout({ children }: React.PropsWithChildren) {
  const pathname = usePathname();
  const mainRef = useRef(null);
  const showBackToTop = pathname === "/" || pathname === "/products" || /^\/categories\/[^/]+\/?$/.test(pathname);
  const isAdmin = pathname?.startsWith("/admin");
  const isProfile = pathname === "/profile" || pathname?.startsWith("/profile/");

  // لایهٔ ادمین خودش <main> دارد؛ دور آن <main> دوم نمی‌پیچیم تا تودرتو نشود
  if (isAdmin) return <>{children}</>;

  if (pathname === "/payment-result" || pathname === "/maintenance") return <main className="flex-grow">{children}</main>;

  // صفحه‌های ورود، ثبت‌نام، تأیید ایمیل و بازیابی رمز قالب خودشان (AuthShell) را دارند: بدون هدر و فوتر سایت
  const isAuth = pathname === "/auth" || pathname?.startsWith("/auth/") || pathname === "/verify";
  if (isAuth) {
    return (
      <>
        <main className="flex-grow">{children}</main>
        <Assistant />
      </>
    );
  }

  return (
    <>
      <Header />
      <main ref={mainRef} tabIndex={showBackToTop ? -1 : undefined} className={isProfile ? "profile-page" : "flex-grow"}>{children}</main>
      {!isProfile && <Footer />}
      {/* اُرکی، دستیار هوشمند فروشگاه: دکمهٔ گوشهٔ پایین راست و پنل گفتگو */}
      <Assistant>
        {showBackToTop && <BackToTop key={pathname} mainRef={mainRef} />}
      </Assistant>
    </>
  );
}
