import { NextResponse } from "next/server";
import { getMaintenanceInfo, isMaintenanceOn } from "@/lib/maintenance";

// در خطای خواندن، مرورگر آخرین وضعیت معتبر را نگه می‌دارد و دوباره سر می‌زند.
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const [on, info] = await Promise.all([isMaintenanceOn({ strict: true }), getMaintenanceInfo({ strict: true })]);
    return NextResponse.json({ on, info }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("GET maintenance status error:", error?.message ?? error);
    return NextResponse.json({ error: "خطا در دریافت وضعیت سایت" }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}
