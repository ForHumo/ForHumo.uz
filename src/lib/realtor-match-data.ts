// Rieltor — mijozlarni BUTUN bazaga (45 ming e'lon) moslash uchun DB o'qishlari (qoidalar: realtor-match.ts).
// Avval faqat kerakli 8 ustun o'qiladi, to'liq e'lon esa faqat g'oliblar uchun olinadi.
import type { RealtorBuyer, RealtorListing } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getUsdUzsRate } from "@/lib/fx";
import { hideTrashed } from "@/lib/aus-trash-data";
import { NEWEST_FIRST } from "@/lib/aus-listings";
import { findMatches, MATCH_SELECT, type Match, type MatchListing } from "@/lib/realtor-match";

/** Chiqitdondagilardan tashqari e'lonlar, eng yangisi birinchi. */
export async function lightListings(dealTypes?: string[]): Promise<MatchListing[]> {
    return prisma.realtorListing.findMany({
        where: { AND: [await hideTrashed(), dealTypes ? { dealType: { in: dealTypes } } : {}] },
        orderBy: NEWEST_FIRST, select: MATCH_SELECT,
    });
}

/** Mijozlarga eng mos `limit` ta juftlik (to'liq e'lon bilan) + ko'rib chiqilgan e'lonlar soni. */
export async function matchBuyers(buyers: RealtorBuyer[], limit: number): Promise<{ matches: Match<RealtorListing>[]; listingCount: number }> {
    const [light, fx] = await Promise.all([
        lightListings([...new Set(buyers.map((b) => b.dealType || "SALE"))]),
        getUsdUzsRate(),
    ]);
    const top = findMatches(light, buyers, limit, fx.rate);
    const full = await prisma.realtorListing.findMany({ where: { id: { in: [...new Set(top.map((m) => m.listing.id))] } } });
    const byId = new Map(full.map((l) => [l.id, l]));
    return {
        listingCount: light.length,
        matches: top.flatMap((m) => { const listing = byId.get(m.listing.id); return listing ? [{ ...m, listing }] : []; }),
    };
}
