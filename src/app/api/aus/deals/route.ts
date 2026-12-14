// AUS Realtor — "Bitimlar": faol/yopilgan bitimlar (RealtorLead: VIEWING | DEAL | CLOSED).
// Lead'da FK yo'q (e'lon prune bo'lishi mumkin) — e'lon/xaridorni id bo'yicha alohida olib bog'laymiz.
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAusAuth } from "@/lib/aus-session";

const DEAL_STATUSES = ["VIEWING", "DEAL", "CLOSED"];

export async function GET() {
    const auth = await requireAusAuth();
    if (auth instanceof NextResponse) return auth;

    const [leads, counts] = await Promise.all([
        prisma.realtorLead.findMany({
            where: { status: { in: DEAL_STATUSES } },
            orderBy: { updatedAt: "desc" },
            take: 200,
            select: { id: true, listingId: true, buyerId: true, status: true, note: true, updatedAt: true },
        }),
        prisma.realtorLead.groupBy({ by: ["status"], _count: { _all: true } }),
    ]);

    const listingIds = [...new Set(leads.map((l) => l.listingId))];
    const buyerIds = [...new Set(leads.map((l) => l.buyerId))];
    const [listings, buyers] = await Promise.all([
        prisma.realtorListing.findMany({
            where: { id: { in: listingIds } },
            select: { id: true, price: true, currency: true, district: true, propertyType: true, dealType: true, addressText: true, rooms: true },
        }),
        prisma.realtorBuyer.findMany({
            where: { id: { in: buyerIds } },
            select: { id: true, name: true, phone: true, dealType: true },
        }),
    ]);
    const lMap = new Map(listings.map((l) => [l.id, l]));
    const bMap = new Map(buyers.map((b) => [b.id, b]));

    const items = leads.map((l) => ({
        id: l.id,
        status: l.status,
        note: l.note,
        updatedAt: l.updatedAt.toISOString(),
        listing: lMap.get(l.listingId) ?? null,
        buyer: bMap.get(l.buyerId) ?? null,
    }));

    const countByStatus: Record<string, number> = {};
    for (const c of counts) countByStatus[c.status] = c._count._all;

    return NextResponse.json({ items, countByStatus });
}
