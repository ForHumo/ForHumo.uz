// AUS Realtor — mijozlar ro'yxati + har biriga mos uy soni + eng ilgarilagan bitim bosqichi.
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAusAuth } from "@/lib/aus-session";
import { scoreMatch } from "@/lib/realtor-match";
import { NEWEST_FIRST } from "@/lib/aus-listings";
import { hideTrashed } from "@/lib/aus-trash-data";
import type { AusBuyerDTO } from "@/lib/aus-buyers";

const STAGE_RANK: Record<string, number> = { DEAD: 0, NEW: 1, CONTACTED: 2, VIEWING: 3, DEAL: 4, CLOSED: 5 };

export async function GET() {
    const auth = await requireAusAuth();
    if (auth instanceof NextResponse) return auth;

    const where = await hideTrashed();
    const [buyers, listings, leads] = await Promise.all([
        prisma.realtorBuyer.findMany({ orderBy: { importedAt: "desc" } }),
        prisma.realtorListing.findMany({ where, orderBy: NEWEST_FIRST, take: 1500 }),
        prisma.realtorLead.findMany({ select: { buyerId: true, status: true } }),
    ]);

    // Har mijoz uchun eng ilgarilagan bosqich
    const bestStage = new Map<string, string>();
    for (const l of leads) {
        const cur = bestStage.get(l.buyerId);
        if (!cur || (STAGE_RANK[l.status] ?? 0) > (STAGE_RANK[cur] ?? 0)) bestStage.set(l.buyerId, l.status);
    }

    const items: AusBuyerDTO[] = buyers.map((b) => ({
        id: b.id,
        name: b.name,
        phone: b.phone,
        dealType: b.dealType,
        propertyType: b.propertyType,
        rooms: b.rooms,
        budgetMin: b.budgetMin,
        budgetMax: b.budgetMax,
        currency: b.currency,
        areaMin: b.areaMin,
        areaMax: b.areaMax,
        district: b.district,
        note: b.note,
        hasTelegram: !!b.telegramChatId,
        matchCount: listings.reduce((n, l) => n + (scoreMatch(l, b) ? 1 : 0), 0),
        stage: bestStage.get(b.id) ?? null,
    }));

    return NextResponse.json({ items });
}
