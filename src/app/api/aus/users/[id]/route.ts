// AUS Realtor — admin: xodimni o'chirish/yoqish yoki yangi parol berish (parol javobda BIR MARTA qaytadi).
// Ikkalasi ham darhol kuchga kiradi: nofaol xodim va eski parol bilan ochilgan sessiya keyingi so'rovdayoq rad etiladi.
import { NextRequest, NextResponse } from "next/server";
import { randomBytes } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { requireAusAdmin } from "@/lib/aus-session";
import { hashPassword } from "@/lib/aus-auth";
import { parseUserPatch } from "@/lib/aus-users";

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
    const auth = await requireAusAdmin();
    if (auth instanceof NextResponse) return auth;

    const { id } = await params;
    const patch = parseUserPatch(await req.json().catch(() => null), id === auth.uid);
    if ("error" in patch) return NextResponse.json({ error: patch.error }, { status: 400 });

    const password = "resetPassword" in patch ? randomBytes(12).toString("base64url") : null;
    const data = password ? { passwordHash: hashPassword(password) } : { active: "active" in patch && patch.active };
    const { count } = await prisma.ausUser.updateMany({ where: { id }, data });
    if (!count) return NextResponse.json({ error: "not_found" }, { status: 404 });
    return NextResponse.json({ ok: true, ...(password ? { password } : {}) }, { headers: { "Cache-Control": "no-store" } });
}
