import type { NextRequest } from "next/server";
import { NextResponse } from 'next/server'
import { isMaintenanceOn } from "@/lib/maintenance";

export async function proxy(request: NextRequest) {
  // نکست ۱۶ برای آدرس با درصدکد خراب (مثل /products/100%) به‌جای ۴۰۰ یک ۵۰۰ خام برمی‌گرداند؛ ربات‌ها و اسکنرها این آدرس‌ها را زیاد می‌زنند
  try {
    decodeURIComponent(request.nextUrl.pathname);
  } catch {
    return new NextResponse('Bad Request', { status: 400 });
  }

  const { pathname } = request.nextUrl;
  // حالت به‌روزرسانی از دیتابیس خوانده می‌شود (پنل مدیریت تغییرش می‌دهد)؛ متغیر محیطی فقط مقدار اولیه است
  const isMaintenancePath = pathname === '/maintenance' || pathname.startsWith('/maintenance/');
  // پنل مدیریت در حالت به‌روزرسانی هم باز می‌ماند تا مدیر بتواند سایت را دوباره فعال کند
  const isAdminPath = pathname === '/admin' || pathname.startsWith('/admin/');

  if (!isMaintenancePath && !isAdminPath && (await isMaintenanceOn())) {
    return NextResponse.redirect(new URL('/maintenance', request.url))
  }

  return NextResponse.next();
}

export const config = {
  // فایل‌های تصویر و فونت باید در زمان تعمیرات نیز مستقیماً در دسترس باشند.
  matcher: [
    '/((?!api|_next/static|_next/image|favicon.ico|maintenance|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|woff2)$).*)',
  ],
}
