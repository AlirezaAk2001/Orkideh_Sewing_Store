import { requireUser } from "@/lib/auth";
import prisma from "@/lib/prisma";

export async function GET(req: Request) {
  const auth = await requireUser(req);
  return auth.error || new Response(null, { status: 204, headers: { "Cache-Control": "no-store" } });
}

export async function DELETE(req: Request) {
  const auth = await requireUser(req);
  if (auth.error) return auth.error;
  await prisma.loginSession.deleteMany({ where: { userId: auth.user.id, id: auth.claims.sid } });
  return new Response(null, { status: 204 });
}
