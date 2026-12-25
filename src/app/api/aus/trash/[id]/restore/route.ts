// AUS Realtor — chiqitdondan qaytarish. FAQAT admin (founder qarori).
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAusAdmin } from "@/lib/aus-session";

export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
    const auth = await requireAusAdmin();
    if (auth instanceof NextResponse) return auth;
    const { id } = await params;
    const r = await prisma.ausTrash.deleteMany({ where: { id, purgedAt: null } });
    if (!r.count) return NextResponse.json({ error: "not_found" }, { status: 404 });
    return NextResponse.json({ ok: true });
}
