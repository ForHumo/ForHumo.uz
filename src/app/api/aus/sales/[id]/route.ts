// AUS Realtor — bitta sotuvni o'chirish (xato tuzatish uchun). FAQAT admin.
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAusAdmin } from "@/lib/aus-session";

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
    const auth = await requireAusAdmin();
    if (auth instanceof NextResponse) return auth;

    const { id } = await params;
    try {
        await prisma.ausSale.delete({ where: { id } });
    } catch {
        return NextResponse.json({ error: "not_found" }, { status: 404 });
    }
    return NextResponse.json({ ok: true });
}
