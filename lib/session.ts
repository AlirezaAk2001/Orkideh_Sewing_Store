import jwt from "jsonwebtoken";
import { randomUUID } from "node:crypto";
import prisma from "./prisma";
import { blockedMessage, isBlocked } from "./customerStatus";
import { expireBlock, welcome } from "./customers/accessNotices";
import { NextResponse } from "next/server";

/**
 * عمر نشست ورود (فقط سمت سرور).
 *
 * - idle: مدت اعتبار هر توکن. تا وقتی کاربر فعال است سایت توکن را خودکار تمدید می‌کند (POST /api/auth/refresh)،
 *   پس این عدد در عمل «مدت بی‌فعالیتی تا خروج خودکار» است.
 * - max: حداکثر عمر یک ورود، حتی با فعالیت دائم؛ بعد از آن باید دوباره رمز وارد شود. auth_time لحظهٔ ورود
 *   واقعی است و در تمدیدها ثابت می‌ماند.
 * ادمین کوتاه‌تر است چون توکنش دسترسی بیشتری دارد.
 */
const HOUR = 60 * 60;
const DAY = 24 * HOUR;

export const SESSION = {
  user: { idle: 7 * DAY, max: 30 * DAY },
  admin: { idle: 12 * HOUR, max: 7 * DAY },
};

// توکن تازه می‌سازد؛ authTime فقط در تمدید داده می‌شود. اگر عمر مجاز نشست تمام شده باشد null برمی‌گرداند
export function issueToken(user: Pick<import("@prisma/client").User, "id" | "email" | "is_admin">, sid: string, version: number, authTime?: number) {
  const now = Math.floor(Date.now() / 1000);
  const life = user.is_admin ? SESSION.admin : SESSION.user;
  const start = Number.isInteger(authTime) && authTime <= now ? authTime : now;
  const exp = Math.min(now + life.idle, start + life.max);
  if (exp <= now) return null;

  const token = jwt.sign(
    { id: user.id, email: user.email, is_admin: user.is_admin, auth_time: start, iat: now, exp, sid, version },
    process.env.JWT_SECRET
  );
  return { token, exp };
}

export const deniedLogin = () => NextResponse.json({ error: blockedMessage, code: "ACCOUNT_BLOCKED" }, { status: 403 });

function deviceName(req: Request) {
  const agent = req.headers.get("user-agent") || "";
  const os = /Android/.test(agent) ? "Android" : /iPhone|iPad/.test(agent) ? "iOS" :
    /Windows/.test(agent) ? "Windows" : /Macintosh/.test(agent) ? "macOS" : /Linux/.test(agent) ? "Linux" : "";
  const browser = /Edg/.test(agent) ? "Edge" : /Firefox|FxiOS/.test(agent) ? "Firefox" :
    /Chrome|CriOS/.test(agent) ? "Chrome" : /Safari/.test(agent) ? "Safari" : "مرورگر";
  return [browser, os].filter(Boolean).join(" · ");
}

export async function startSession(req: Request, user: import("@prisma/client").User, method: "password" | "google") {
  if (isBlocked(user)) return null;
  const sid = randomUUID();
  const issued = issueToken(user, sid, user.sessionVersion);
  const now = new Date();
  // قفل ردیف هنگام ثبت ورود از ایجاد نشست هم‌زمان با مسدودسازی جلوگیری می‌کند.
  return prisma.$transaction(async tx => {
    if (!user.is_admin) await expireBlock(tx, user.id, user);
    const where = { id: user.id, sessionVersion: user.sessionVersion, is_verified: true };
    const data = { lastLoginAt: now };
    // حساب‌های قدیمی بدون signupMethod ممکن است سابقهٔ ورود ثبت‌شده هم نداشته باشند.
    // در ورودهای هم‌زمان فقط یک تراکنش می‌تواند lastLoginAt خالی را پر کند.
    let firstLogin = false;
    if (!user.is_admin && user.signupMethod && !user.lastLoginAt) {
      const first = await tx.user.updateMany({
        where: { ...where, is_admin: false, lastLoginAt: null },
        data,
      });
      firstLogin = first.count === 1;
    }
    if (!firstLogin) {
      const updated = await tx.user.updateMany({ where, data });
      if (!updated.count) return null;
    }
    const userId = user.id;
    await tx.loginSession.deleteMany({ where: { userId, expiresAt: { lte: now } } });
    await tx.loginSession.create({ data: {
      id: sid, userId, method, device: deviceName(req), expiresAt: new Date(issued.exp * 1000),
    } });
    if (firstLogin) await welcome(tx, userId);
    if (!user.is_admin && (await tx.loginSession.count({ where: { userId } })) === 4) {
      await tx.customerEvent.create({ data: { customerId: userId, action: "manySessions", note: "۴ نشست هم‌زمان در حساب" } });
    }
    return { ...issued, firstLogin };
  });
}
