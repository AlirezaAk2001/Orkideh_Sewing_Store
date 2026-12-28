import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { customerList } from "@/lib/customers/data";

export async function GET(req: Request) {
  const auth = await requireAdmin(req);
  if (auth.error) return auth.error;
  return NextResponse.json(await customerList(), { headers: { "Cache-Control": "private, no-store" } });
}
