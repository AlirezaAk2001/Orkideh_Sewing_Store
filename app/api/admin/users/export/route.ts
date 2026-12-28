import { NextResponse } from "next/server";
import writeExcelFile, { type Row } from "write-excel-file/node";
import { requireAdmin } from "@/lib/auth";
import { customerList } from "@/lib/customers/data";
import { groups, statuses } from "@/lib/customerStatus";
import { hit, tooManyRequests } from "@/lib/rateLimit";

export async function POST(req: Request) {
  const auth = await requireAdmin(req);
  if (auth.error) return auth.error;
  const limit = hit("customer-export:" + auth.user.id, 5, 60);
  if (limit.limited) return tooManyRequests(limit.retryAfter);
  const ids = (await req.json().catch(() => null))?.ids;
  if (!Array.isArray(ids) || !ids.length || ids.length > 10000 || !ids.every(n => Number.isInteger(n) && n > 0 && n <= 2147483647)) {
    return NextResponse.json({ error: "بین ۱ تا ۱۰٬۰۰۰ مشتری را با فیلترها انتخاب کنید." }, { status: 400 });
  }
  const rows = new Map((await customerList(ids)).map(u => [u.id, u]));
  const header = ["شناسه", "نام", "نام کاربری", "عضویت", "وضعیت", "گروه", "سفارش", "خرید موفق", "مجموع خرید (تومان)"];
  const sheet: Row[] = [header.map(value => ({ value, fontWeight: "bold", backgroundColor: "#CB1969", color: "#FFFFFF" }))];
  for (const id of new Set<number>(ids)) {
    const u = rows.get(id);
    if (!u) continue;
    sheet.push([u.id, u.name, u.username, new Date(u.joined).toLocaleDateString("fa-IR", { timeZone: "Asia/Tehran" }),
      statuses[u.status], groups[u.group], u.orders, u.paid, u.amount]);
  }
  const bytes = await writeExcelFile(sheet, {
    columns: [10, 28, 22, 18, 19, 17, 12, 14, 24].map(width => ({ width })),
  }).toBuffer();
  console.info("customer-export", { operator: auth.user.id, count: rows.size });
  return new Response(new Uint8Array(bytes), { headers: {
    "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    "Content-Disposition": "attachment; filename=orkideh-customers.xlsx",
    "Cache-Control": "private, no-store",
  } });
}
