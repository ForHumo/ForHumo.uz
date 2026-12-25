// AUS Realtor — "Hisobot": umumiy statistika (e'lonlar, mijozlar, bitim quvuri).
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAusAuth } from "@/lib/aus-session";
import { hideTrashed } from "@/lib/aus-trash-data";

export async function GET() {
    const auth = await requireAusAuth();
    if (auth instanceof NextResponse) return auth;

    const live = await hideTrashed();
    const weekAgo = new Date(Date.now() - 7 * 24 * 3600 * 1000);

    const [
        listingsTotal, saleCount, rentCount, newWeek, buyersTotal,
        byDistrict, leadsByStatus,
    ] = await Promise.all([
        prisma.realtorListing.count({ where: live }),
        prisma.realtorListing.count({ where: { AND: [live, { dealType: "SALE" }] } }),
        prisma.realtorListing.count({ where: { AND: [live, { dealType: "RENT" }] } }),
        prisma.realtorListing.count({ where: { AND: [live, { listedAt: { gte: weekAgo } }] } }),
        prisma.realtorBuyer.count(),
        prisma.realtorListing.groupBy({
            by: ["district"],
            where: { AND: [live, { district: { not: null } }] },
            _count: { _all: true },
            orderBy: { _count: { district: "desc" } },
            take: 6,
        }),
        prisma.realtorLead.groupBy({ by: ["status"], _count: { _all: true } }),
    ]);

    const leadCounts: Record<string, number> = {};
    for (const s of leadsByStatus) leadCounts[s.status] = s._count._all;

    return NextResponse.json({
        listings: { total: listingsTotal, sale: saleCount, rent: rentCount, newWeek },
        buyers: { total: buyersTotal },
        districts: byDistrict.map((d) => ({ district: d.district as string, count: d._count._all })),
        leads: {
            byStatus: leadCounts,
            activeDeals: (leadCounts.DEAL ?? 0) + (leadCounts.VIEWING ?? 0),
            closed: leadCounts.CLOSED ?? 0,
        },
    });
}
