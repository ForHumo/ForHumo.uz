// AUS Realtor — bitim quvuri holatini o'rnatish (upsert). RealtorListing TEGILMAYDI.
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAusAuth } from "@/lib/aus-session";
import { isValidLeadStatus } from "@/lib/aus-leads";

export async function POST(req: NextRequest) {
    const auth = await requireAusAuth();
    if (auth instanceof NextResponse) return auth;

    let body: unknown;
    try {
        body = await req.json();
    } catch {
        return NextResponse.json({ error: "invalid" }, { status: 400 });
    }
    const b = (body ?? {}) as Record<string, unknown>;
    const listingId = typeof b.listingId === "string" ? b.listingId : "";
    const buyerId = typeof b.buyerId === "string" ? b.buyerId : "";
    const status = b.status;
    const note = typeof b.note === "string" ? b.note.slice(0, 500) : undefined;

    if (!listingId || !buyerId || !isValidLeadStatus(status)) {
        return NextResponse.json({ error: "invalid" }, { status: 400 });
    }

    const [listing, buyer] = await Promise.all([
        prisma.realtorListing.findUnique({ where: { id: listingId }, select: { id: true } }),
        prisma.realtorBuyer.findUnique({ where: { id: buyerId }, select: { id: true } }),
    ]);
    if (!listing || !buyer) return NextResponse.json({ error: "not_found" }, { status: 404 });

    const lead = await prisma.realtorLead.upsert({
        where: { listingId_buyerId: { listingId, buyerId } },
        update: { status, ...(note !== undefined ? { note } : {}) },
        create: { listingId, buyerId, status, ...(note !== undefined ? { note } : {}) },
    });
    return NextResponse.json({ ok: true, status: lead.status });
}
