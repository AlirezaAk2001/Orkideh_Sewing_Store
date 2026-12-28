import { Suspense } from "react";
import { preload } from "react-dom";
import "./globals.css";
import { AuthProvider, FavoritesProvider, CartProvider } from "../lib/context";
import { Toaster } from "react-hot-toast";
import ConditionalLayout from "./components/ConditionalLayout";
import ButtonDepth from "./components/ButtonDepth";
import PageScrollbar from "./components/PageScrollbar";
import NavProgress from "./components/NavProgress";
import AppTooltip from "./components/AppTooltip";
import MotionProvider from "./components/MotionProvider";
import MaintenanceWatcher from "./components/MaintenanceWatcher";
import { SITE_NAME, SITE_DESCRIPTION, getSiteUrl, previewImage } from "../lib/seo";

export const metadata = {
  // آدرس‌های نسبی (تصویر پیش‌نمایش، canonical) نسبت به آدرس واقعی سایت کامل می‌شوند؛ NEXT_PUBLIC_BASE_URL را در production تنظیم کنید
  metadataBase: new URL(getSiteUrl()),
  title: { default: SITE_NAME, template: "%s | فروشگاه ارکیده" },
  description: SITE_DESCRIPTION,
  // «./» یعنی آدرس خود همان صفحه (بدون ?پارامتر)؛ صفحه‌هایی که متادیتای خودشان را دارند آن را عوض می‌کنند
  alternates: { canonical: "./" },
  openGraph: {
    type: "website",
    locale: "fa_IR",
    siteName: SITE_NAME,
    url: "./",
    title: SITE_NAME,
    description: SITE_DESCRIPTION,
    images: [{ url: previewImage(), alt: SITE_NAME }],
  },
  twitter: {
    card: "summary_large_image",
    title: SITE_NAME,
    description: SITE_DESCRIPTION,
    images: [previewImage()],
  },
  icons: {
    // فاویکون از app/favicon.ico می‌آید (نکست خودش هش می‌گذارد، پس کش مرورگر قدیمی نمی‌ماند)؛ apple-touch-icon باید PNG مربع باشد
    apple: "/image/apple-touch-icon.png",
  },
};

export default function RootLayout({ children }: React.PropsWithChildren) {
  // فونت Vazirmatn (تعریف در globals.css): حروف فارسی و حروف/اعداد لاتین از همان ابتدا گرفته می‌شوند
  preload("/fonts/Vazirmatn-arabic-v16.woff2", { as: "font", type: "font/woff2", crossOrigin: "anonymous" });
  preload("/fonts/Vazirmatn-latin-v16.woff2", { as: "font", type: "font/woff2", crossOrigin: "anonymous" });

  return (
    <html lang="fa" dir="rtl">
      <body className="bg-gray-100 text-gray-900 antialiased flex flex-col min-h-screen">
        <ButtonDepth />
        <PageScrollbar />
        {/* راهنمای دکمه‌ها به‌جای title مرورگر (lib/tip.ts) */}
        <AppTooltip />
        {/* نوار پیشرفت ناوبری؛ useSearchParams داخلش پشت Suspense است تا صفحه‌های ایستا را کلاینتی نکند */}
        <Suspense fallback={null}>
          <NavProgress />
        </Suspense>
        <AuthProvider>
          <FavoritesProvider>
            <CartProvider>
              {/* تنها Toaster برنامه: هر Toaster همهٔ پیام‌ها را نشان می‌دهد، پس Toasterهای جدا در صفحه‌ها پیام‌ها را دوبار نشان می‌دادند.
                  همهٔ پیام‌ها بالا و وسط صفحه می‌آیند (پیش‌فرض همین‌جاست؛ پیامی جای جدا نمی‌گیرد) */}
              <Toaster
                position="top-center"
                toastOptions={{
                  duration: 2500,
                  style: {
                    fontFamily: "Vazirmatn, sans-serif",
                    direction: "rtl",
                    borderRadius: "10px",
                    fontSize: "14px",
                  },
                  error: { duration: 4000 },
                }}
              />
              {/* MotionProvider: «کاهش حرکت» سیستم را به همهٔ انیمیشن‌های framer-motion می‌رساند */}
              <MotionProvider>
                <MaintenanceWatcher />
                <ConditionalLayout>{children}</ConditionalLayout>
              </MotionProvider>
            </CartProvider>
          </FavoritesProvider>
        </AuthProvider>
      </body>
    </html>
  );
}