"use client";

import { UserCog } from "lucide-react";
import PageHeader from "@/app/admin/_shell/PageHeader";
import { useAuth } from "@/lib/context";
import IdentityCard from "./_ui/IdentityCard";
import PasswordCard from "./_ui/PasswordCard";
import SessionCard from "./_ui/SessionCard";
import UsernameCard from "./_ui/UsernameCard";
import "./account.css";

// تنظیمات حساب مدیر: کارت هویت (کنار، و از عرض ۵۶rem چسبان) و کارت‌های نام کاربری، نشست و رمز عبور. layout پنل فقط وقتی صفحه را نشان می‌دهد که مدیر وارد شده باشد،
// پس currentUser اینجا همیشه هست
export default function AdminAccountPage() {
  const { currentUser } = useAuth();

  return (
    <>
      <PageHeader
        icon={<UserCog className="h-6 w-6" aria-hidden="true" />}
        title="تنظیمات حساب"
        subtitle={
          <>
            حساب <b>مدیر فروشگاه</b>؛ نام کاربری، رمز عبور و نشست
          </>
        }
      />

      <div className="grid items-start gap-4 @4xl:grid-cols-[minmax(0,19rem)_minmax(0,1fr)] @6xl:grid-cols-[minmax(0,21rem)_minmax(0,1fr)]">
        <div className="@4xl:sticky @4xl:top-0">
          <IdentityCard user={currentUser} />
        </div>
        {/* بدون items-start: دو کارت ردیف اول (نام کاربری و نشست) هم‌قد می‌شوند و زیر کارت کوتاه‌تر جای خالی نمی‌ماند */}
        <div className="grid gap-4 @6xl:grid-cols-2">
          <UsernameCard i={1} />
          <SessionCard i={2} />
          <PasswordCard i={3} className="@6xl:col-span-2" />
        </div>
      </div>
    </>
  );
}
