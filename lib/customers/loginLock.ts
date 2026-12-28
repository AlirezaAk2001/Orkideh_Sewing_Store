import type { Prisma, User } from "@prisma/client";
import jwt from "jsonwebtoken";
import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { isBlocked } from "@/lib/customerStatus";
import { expireBlock } from "./accessNotices";

const hour = 3600_000;
const audience = "orki:review-login-lock";
const headers = { "Cache-Control": "private, no-store" };
type Lock = { id: number; createdAt: Date; until: Date | null };
type Account = Pick<User, "id" | "blockedAt" | "blockedUntil" | "is_admin">;

// این مجوز فقط شناسهٔ یک رویداد را دارد و به عنوان نشست ورود پذیرفته نمی‌شود.
export function readTicket(req: Request) {
  const token = req.headers.get("authorization")?.match(/^Bearer (\S+)$/)?.[1];
  if (!token || !process.env.JWT_SECRET) return null;
  try {
    // فقط سرزدن برای وضعیت می‌تواند در لحظهٔ پایان تایمر، ثبت اعلان را تکمیل کند.
    const data = jwt.verify(token, process.env.JWT_SECRET, {
      algorithms: ["HS256"], audience, clockTolerance: req.method === "GET" ? 90 : 0,
    });
    return typeof data !== "string" && Number.isSafeInteger(data.lockId) ? Number(data.lockId) : null;
  } catch {
    return null;
  }
}

export function lockInfo(event: Lock) {
  const until = event.until.getTime();
  return { until, serverNow: Date.now(), hours: (until - event.createdAt.getTime()) / hour };
}

export function lockedResponse(event: Lock) {
  const lock = lockInfo(event);
  const retryAfter = Math.max(1, Math.ceil((lock.until - lock.serverNow) / 1000));
  const ticket = jwt.sign({ lockId: event.id, exp: Math.ceil(lock.until / 1000) }, process.env.JWT_SECRET, { audience });
  return NextResponse.json({
    code: "LOGIN_LOCKED", error: "پس از سه بار ورود رمز اشتباه، حساب موقتاً مسدود شد.",
    lock, ticket, retryAfter,
  }, { status: 423, headers: { ...headers, "Retry-After": String(retryAfter) } });
}

// زمان شروع و پایان باید دقیقاً متعلق به همین مسدودی باشند، حتی پس از رفع و مسدودسازی دوباره.
export function matchesLock(user: Account, event: Lock, now = new Date()) {
  return !user.is_admin && !!event.until && isBlocked(user, now) &&
    user.blockedAt?.getTime() === event.createdAt.getTime() &&
    user.blockedUntil?.getTime() === event.until.getTime();
}

export async function activeLoginLock(user: Account, db: Prisma.TransactionClient = prisma) {
  if (user.is_admin || !user.blockedUntil || !isBlocked(user)) return null;
  return db.customerEvent.findFirst({
    where: { customerId: user.id, action: "loginLock", createdAt: user.blockedAt, until: user.blockedUntil },
    select: { id: true, createdAt: true, until: true },
  });
}

// تاریخچهٔ موجود هم شمارندهٔ پایدار است و هم گزارش مدیر. در هر دوره دو خطا و سپس یک مسدودی داریم.
// آخرین ورود موفق یا رفع مسدودی مدیر مرز شروع دوباره است. انقضای طبیعی مرحله را حفظ می‌کند.
export async function recordPasswordMiss(attempt: Pick<User, "id" | "sessionVersion" | "password_hash">) {
  return prisma.$transaction(async tx => {
    const [user] = await tx.$queryRaw<Pick<User, "id" | "is_admin" | "blockedAt" | "blockedUntil" | "lastLoginAt" | "sessionVersion" | "password_hash">[]>`
      SELECT id, is_admin, "blockedAt", "blockedUntil", "lastLoginAt", "sessionVersion", password_hash
      FROM "User" WHERE id = ${attempt.id} AND NOT is_admin FOR UPDATE`;
    if (!user || user.password_hash !== attempt.password_hash) return null;
    const now = new Date();
    if (isBlocked(user, now)) return activeLoginLock(user, tx);
    if (user.sessionVersion !== attempt.sessionVersion) return null;
    await expireBlock(tx, user.id, user);

    const recent = await tx.customerEvent.findMany({
      where: {
        customerId: user.id, action: { in: ["passwordMiss", "loginLock", "unblock"] },
        ...(user.lastLoginAt && { createdAt: { gt: user.lastLoginAt } }),
      },
      orderBy: { id: "desc" }, take: 3, select: { action: true, createdAt: true, until: true },
    });
    const data = { customerId: user.id, createdAt: now };
    if (recent[0]?.action !== "passwordMiss" || recent[1]?.action !== "passwordMiss") {
      await tx.customerEvent.create({ data: { ...data, action: "passwordMiss" } });
      return null;
    }

    const prior = recent[2];
    const previousHours = prior?.action === "loginLock" ? (+prior.until - +prior.createdAt) / hour : 0;
    const hours = !previousHours ? 1 : previousHours === 1 ? 24 : 72;
    const until = new Date(+now + hours * hour);
    const reason = `سه بار ورود رمز اشتباه پیاپی · مسدودی خودکار ${hours.toLocaleString("fa-IR")} ساعته`;
    await tx.user.update({
      where: { id: user.id },
      data: { blockedAt: now, blockedUntil: until, blockReason: reason, sessionVersion: { increment: 1 } },
    });
    await tx.loginSession.deleteMany({ where: { userId: user.id } });
    return tx.customerEvent.create({ data: { ...data, action: "loginLock", note: reason, until } });
  });
}
