import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { getAdminMaintenance, parseMaintenanceInfo, setMaintenanceInfo, setMaintenanceOn } from "@/lib/maintenance";

// خواندن و تغییر حالت به‌روزرسانی سایت و مقدارهای صفحهٔ آن (فقط مدیر)
export async function GET(req: Request) {
  const auth = await requireAdmin(req);
  if (auth.error) return auth.error;
  try {
    return NextResponse.json(await getAdminMaintenance(), { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("GET admin maintenance error:", error?.message ?? error);
    return NextResponse.json({ error: "خطا در دریافت وضعیت سایت" }, { status: 500 });
  }
}

// بدنه: { on: boolean } برای روشن/خاموش کردن، یا { info: { estimate, status, percent } } برای مقدارهای صفحه
export async function POST(req: Request) {
  const auth = await requireAdmin(req);
  if (auth.error) return auth.error;

  let body;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "درخواست نامعتبر است" }, { status: 400 });
  }

  try {
    if (body?.info !== undefined) {
      const info = parseMaintenanceInfo(body.info);
      if (!info) {
        return NextResponse.json({ error: "مقدارهای صفحهٔ به‌روزرسانی نامعتبر است" }, { status: 400 });
      }
      await setMaintenanceInfo(info);
    } else if (typeof body?.on === "boolean") {
      await setMaintenanceOn(body.on);
    } else {
      return NextResponse.json({ error: "مقدار وضعیت نامعتبر است" }, { status: 400 });
    }
    return NextResponse.json(await getAdminMaintenance());
  } catch (error) {
    console.error("POST admin maintenance error:", error?.message ?? error);
    return NextResponse.json({ error: "خطا در تغییر وضعیت سایت" }, { status: 500 });
  }
}
