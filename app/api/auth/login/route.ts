import { NextResponse } from "next/server";
import bcrypt from "bcrypt";
import prisma from "@/lib/prisma";
import { clientIp, hit, peek, reset, tooManyRequests } from "@/lib/rateLimit";
import { startSession, deniedLogin } from "@/lib/session";
import { isBlocked } from "@/lib/customerStatus";
import { activeLoginLock, lockedResponse, recordPasswordMiss } from "@/lib/customers/loginLock";
import { avatarFields } from "@/lib/avatar";

// سقف IP برای همه است. شمارندهٔ مشتری مستقل از IP و شناسهٔ واردشده در دیتابیس نگهداری می‌شود.
const MAX_FAILS_PER_ACCOUNT = 5;
const MAX_FAILS_PER_IP = 50;
const FAIL_WINDOW_SEC = 15 * 60;

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => null);
    const password = body?.password;
    const identifier = typeof body?.identifier === "string" ? body.identifier.trim() : "";

    if (!identifier || typeof password !== "string" || !password.trim()) {
      return NextResponse.json(
        { error: "ایمیل/نام کاربری و رمز عبور الزامی است." },
        { status: 400 }
      );
    }

    if (!process.env.JWT_SECRET) {
      console.error("JWT_SECRET تنظیم نشده");
      return NextResponse.json({ error: "سرویس ورود در دسترس نیست." }, { status: 500 });
    }

    const ip = clientIp(req);
    const accountKey = `login:${identifier.trim().toLowerCase().slice(0, 200)}|${ip || "unknown"}`;
    const ipKey = ip ? `login-ip:${ip}` : null;

    const accountLock = peek(accountKey, MAX_FAILS_PER_ACCOUNT);
    const ipLock = ipKey ? peek(ipKey, MAX_FAILS_PER_IP) : { limited: false, retryAfter: 0 };
    if (ipLock.limited) {
      return tooManyRequests(
        ipLock.retryAfter,
        "تعداد تلاش‌های ناموفق برای ورود زیاد است."
      );
    }

    const recordFailure = () => {
      hit(accountKey, MAX_FAILS_PER_ACCOUNT, FAIL_WINDOW_SEC);
      if (ipKey) hit(ipKey, MAX_FAILS_PER_IP, FAIL_WINDOW_SEC);
    };

    // 🔎 کاربر رو از دیتابیس با ایمیل یا نام کاربری پیدا کن
    const user = await prisma.user.findFirst({
      where: {
        OR: [
          { email: identifier },
          { username: identifier }
        ]
      },
    });

    const active = user && await activeLoginLock(user);
    if (active) return lockedResponse(active);
    if (accountLock.limited && (!user?.password_hash || user.is_admin || isBlocked(user))) {
      return tooManyRequests(accountLock.retryAfter, "تعداد تلاش‌های ناموفق برای ورود زیاد است.");
    }
    if (!user?.password_hash) {
      recordFailure();
      return NextResponse.json(
        { error: "مشخصات ورود درست نیست." },
        { status: 401 }
      );
    }

    // 🔑 بررسی پسورد
    const isPasswordValid = await bcrypt.compare(password, user.password_hash);
    if (!isPasswordValid) {
      recordFailure();
      if (!user.is_admin) {
        const lock = await recordPasswordMiss(user);
        if (lock) return lockedResponse(lock);
      }
      return NextResponse.json(
        { error: "مشخصات ورود درست نیست." },
        { status: 401 },
      );
    }
    reset(accountKey);
    if (isBlocked(user)) return deniedLogin();

    // ایمیل تأییدنشده: بعد از درست‌بودن رمز اعلام می‌شود (تا وضعیت حساب برای رمز اشتباه لو نرود)
    if (!user.is_verified) {
      return NextResponse.json(
        {
          error: "ایمیل شما هنوز تأیید نشده است. کد تأیید را وارد کنید.",
          code: "EMAIL_NOT_VERIFIED",
          email: user.email,
        },
        { status: 403 }
      );
    }

    // 🪙 ساخت توکن
    const session = await startSession(req, user, "password");
    if (!session) return deniedLogin();
    const { token } = session;

    return NextResponse.json({
      message: "ورود موفق",
      firstLogin: session.firstLogin,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        username: user.username,
        is_admin: user.is_admin,
        is_verified: user.is_verified,
        role: user.is_admin ? "admin" : "user",
        ...avatarFields(user),
      },
      token,
    });
  } catch (error) {
    console.error("❌ Login Error:", error);
    return NextResponse.json(
      { error: "خطای داخلی سرور" },
      { status: 500 }
    );
  }
}
