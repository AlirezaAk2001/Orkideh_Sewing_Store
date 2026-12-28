import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { customerDetail } from "@/lib/customers/data";
import { announceRelease, expireBlock } from "@/lib/customers/accessNotices";
import { isBlocked, periods, reasons, day } from "@/lib/customerStatus";
import { withMapUrl } from "@/lib/neshan";

type Context = { params: Promise<{ id: string }> };
const invalid = (error: string, status = 400) => NextResponse.json({ error }, { status });
const unavailable = () => invalid("این حساب در فهرست مشتریان نیست.", 404);
const validId = (id: number) => Number.isInteger(id) && id > 0 && id <= 2147483647;
const headers = { "Cache-Control": "private, no-store" };

export async function GET(req: Request, ctx: Context) {
  const auth = await requireAdmin(req);
  if (auth.error) return auth.error;
  const id = Number((await ctx.params).id);
  if (!validId(id)) return unavailable();
  if (new URL(req.url).searchParams.get("view") === "addresses") {
    const addresses = await prisma.address.findMany({
      where: { userId: id, User: { is_admin: false }, deletedAt: null },
      select: { id: true, title: true, address: true, plate: true, unit: true, postalCode: true, lat: true, lng: true },
      orderBy: { createdAt: "desc" },
    });
    return NextResponse.json(addresses.map(withMapUrl), { headers });
  }
  const customer = await customerDetail(id);
  return customer ? NextResponse.json(customer, { headers }) : unavailable();
}

export async function POST(req: Request, ctx: Context) {
  const auth = await requireAdmin(req);
  if (auth.error) return auth.error;
  const id = Number((await ctx.params).id);
  if (!validId(id) || id === auth.user.id) return unavailable();
  const body = await req.json().catch(() => null);
  const action = body?.action;
  if (!["block", "unblock", "revoke", "revokeAll"].includes(action)) return invalid("درخواست نامعتبر است.");
  if (action === "revoke" && (typeof body.sid !== "string" || body.sid.length !== 36)) return invalid("نشست نامعتبر است.");
  let reason: string | null = null;
  if (action === "block") {
    if (!reasons.includes(body.reason) || !periods.some(p => p.days === body.days)) return invalid("دلیل و مدت مسدودی را انتخاب کنید.");
    reason = body.reason === reasons.at(-1) ? (typeof body.note === "string" ? body.note.trim() : "") : body.reason;
    if (!reason || reason.length > 300) return invalid("دلیل مسدودی را در حداکثر ۳۰۰ نویسه بنویسید.");
  }

  return prisma.$transaction(async tx => {
    // تغییرات هم‌زمان این مشتری به ترتیب اجرا می‌شوند. نقش مدیر هم داخل تراکنش بررسی می‌شود.
    const [target] = await tx.$queryRaw<{ blockedAt: Date | null; blockedUntil: Date | null }[]>`
      SELECT "blockedAt", "blockedUntil" FROM "User" WHERE id = ${id} AND NOT is_admin FOR UPDATE`;
    if (!target) return unavailable();
    const now = new Date();
    const block = action === "block";
    const until = block && body.days ? new Date(+now + body.days * day) : null;
    if (((block || action === "unblock") && isBlocked(target, now) === block) ||
        (action === "unblock" && body.blockedAt !== target.blockedAt?.toISOString())) {
      return invalid("وضعیت حساب تغییر کرده است. صفحه را تازه کنید.", 409);
    }
    if (block) await expireBlock(tx, id, target);
    let note = reason;
    if (action === "revoke") {
      const session = await tx.loginSession.findFirst({ where: { userId: id, id: body.sid, expiresAt: { gt: now } } });
      if (!session) return invalid("این نشست فعال نیست.", 409);
      note = session.device;
      await tx.loginSession.deleteMany({ where: { id: body.sid, userId: id } });
    } else {
      await tx.user.update({
        where: { id, is_admin: false },
        data: {
          sessionVersion: { increment: 1 },
          ...(action !== "revokeAll" && { blockedAt: block ? now : null, blockedUntil: until, blockReason: reason }),
        },
      });
      await tx.loginSession.deleteMany({ where: { userId: id } });
    }
    await tx.customerEvent.create({ data: { customerId: id, operatorId: auth.user.id, action, note, until, createdAt: now } });
    if (action === "unblock") await announceRelease(tx, id, target, false);
    return NextResponse.json({ ok: true }, { headers });
  });
}
