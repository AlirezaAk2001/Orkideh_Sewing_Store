import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
import { invalidateFaqs, shapeFaq, validateFaq } from "@/lib/assistant/faq";

const fail = (error, status) => NextResponse.json({ error }, { status });

async function idOf(params) {
  const id = Number((await params).id);
  return Number.isInteger(id) ? id : null;
}

// ویرایش یک پاسخ آماده (هر فیلدی که آمده باشد؛ مثلاً فقط active برای کلید فعال/غیرفعال)
export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const auth = await requireAdmin(req);
    if (auth.error) return auth.error;
    const id = await idOf(params);
    if (!id) return fail("شناسه نامعتبر است.", 400);
    const body = await req.json().catch(() => ({}));
    const { data, error } = validateFaq(body ?? {}, { partial: true });
    if (error) return fail(error, 400);
    if (!Object.keys(data).length) return fail("چیزی برای ذخیره نیست.", 400);
    const exists = await prisma.assistantFaq.findUnique({ where: { id }, select: { id: true } });
    if (!exists) return fail("این پاسخ پیدا نشد.", 404);
    const faq = await prisma.assistantFaq.update({ where: { id }, data });
    invalidateFaqs();
    return NextResponse.json({ item: shapeFaq(faq) });
  } catch (error) {
    console.error("Error updating assistant answer:", error.message);
    return fail("ذخیرهٔ پاسخ انجام نشد.", 500);
  }
}

export async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const auth = await requireAdmin(req);
    if (auth.error) return auth.error;
    const id = await idOf(params);
    if (!id) return fail("شناسه نامعتبر است.", 400);
    const { count } = await prisma.assistantFaq.deleteMany({ where: { id } });
    if (!count) return fail("این پاسخ پیدا نشد.", 404);
    invalidateFaqs();
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Error deleting assistant answer:", error.message);
    return fail("حذف پاسخ انجام نشد.", 500);
  }
}
