// AUS Realtor — umumiy Chiqitdon: ro'yxat (hammaga) va tashlash (sabab majburiy).
import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireAusAuth } from "@/lib/aus-session";
import { cleanTrashReason, listingKey, listingSnapshot, trashDaysLeft } from "@/lib/aus-trash";

export async function GET() {
    const auth = await requireAusAuth();
    if (auth instanceof NextResponse) return auth;
    const rows = await prisma.ausTrash.findMany({ where: { purgedAt: null }, orderBy: { trashedAt: "desc" }, take: 500 });
    return NextResponse.json({
        isAdmin: auth.isAdmin,
        items: rows.map((r) => ({ id: r.id, snapshot: r.snapshot, reason: r.reason, byName: r.byName, trashedAt: r.trashedAt, daysLeft: trashDaysLeft(r.trashedAt) })),
    });
}

export async function POST(req: NextRequest) {
    const auth = await requireAusAuth();
    if (auth instanceof NextResponse) return auth;
    const b = (await req.json().catch(() => null)) as { listingId?: unknown; reason?: unknown } | null;
    const reason = cleanTrashReason(b?.reason);
    if (!reason) return NextResponse.json({ error: "reason_required" }, { status: 400 });
    if (typeof b?.listingId !== "string" || !b.listingId) return NextResponse.json({ error: "invalid" }, { status: 400 });

    const l = await prisma.realtorListing.findUnique({ where: { id: b.listingId } });
    if (!l) return NextResponse.json({ error: "not_found" }, { status: 404 });
    try {
        await prisma.ausTrash.create({
            data: { key: listingKey(l), snapshot: { ...listingSnapshot(l) }, reason, byId: auth.uid, byName: auth.username },
        });
    } catch (e) {
        // Boshqa xodim shu payt tashlab ulgurgan — birinchisining sababi qoladi.
        if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
            return NextResponse.json({ error: "already_trashed" }, { status: 409 });
        }
        throw e;
    }
    return NextResponse.json({ ok: true });
}
