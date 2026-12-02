// Rieltor — kunlik Joymee auto-yig'ish (Vercel cron, 09:00 Toshkent).
// SOTUVCHILAR (e'lon) LIST'dan partial + nomzodni detal; XARIDORLAR map'dan detal bilan.
// YANGI mos juftlik chiqsa hisobotni botga yuboradi (yangi mos yo'q → jim).
// Qo'lda: ...?seed=1 (chuqur + reportsiz), ?quiet=1 (reportsiz), ?reset=buyers|listings|all.

import { NextResponse } from "next/server";
import type { RealtorListing } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { scrapeNewPartials, scrapeBuyers, enrichMany, pruneOldListings, pruneOldBuyers } from "@/lib/realtor-scrape";
import { prelimCandidates, findMatches } from "@/lib/realtor-match";
import { allowedIds, sendMatchCards } from "@/lib/realtor-bot";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const CRON_SECRET = process.env.CRON_SECRET;

export async function GET(req: Request) {
    if (!CRON_SECRET) return NextResponse.json({ error: "not_configured" }, { status: 503 });
    if (req.headers.get("authorization") !== `Bearer ${CRON_SECRET}`) {
        return NextResponse.json({ error: "forbidden" }, { status: 401 });
    }
    const url = new URL(req.url);

    // Tozalash: ?reset=buyers|listings|all
    const reset = url.searchParams.get("reset");
    if (reset) {
        let dl = 0, dbuyers = 0;
        if (reset === "buyers" || reset === "all") dbuyers = (await prisma.realtorBuyer.deleteMany({})).count;
        if (reset === "listings" || reset === "all") dl = (await prisma.realtorListing.deleteMany({})).count;
        return NextResponse.json({ ok: true, reset, deletedListings: dl, deletedBuyers: dbuyers });
    }

    // Holat: baza sotuvchi/xaridor soni (monitoring)
    if (url.searchParams.get("debug") === "count") {
        const [listings, buyers, buyersJoymee, listingsWithPhone] = await Promise.all([
            prisma.realtorListing.count(),
            prisma.realtorBuyer.count(),
            prisma.realtorBuyer.count({ where: { sourceId: { not: null } } }),
            prisma.realtorListing.count({ where: { phone: { not: null } } }),
        ]);
        return NextResponse.json({ listings, buyers, buyersJoymee, listingsWithPhone });
    }

    const seed = url.searchParams.get("seed") === "1";
    const quiet = seed || url.searchParams.get("quiet") === "1";

    const newListings = await scrapeNewPartials({ deep: seed });
    const newBuyers = await scrapeBuyers({ maxNew: seed ? 50 : 40 });
    const prunedL = await pruneOldListings(45);
    const prunedB = await pruneOldBuyers(60);

    // Seed/quiet — faqat yig'ish (detal/hisobot yo'q). Aks holda nomzodni detallab, mos chiqsa yuboramiz.
    let enriched = 0, matched = 0, sent = 0;
    if (!quiet && (newListings.length || newBuyers.length)) {
        const buyers = await prisma.realtorBuyer.findMany({ take: 5000 });
        const enrichedById = new Map<string, RealtorListing>();

        // Yangi e'lonlar × barcha xaridorlar (Joymee + CSV)
        if (newListings.length) {
            for (const r of await enrichMany(prelimCandidates(newListings, buyers), 40)) enrichedById.set(r.id, r);
        }
        // Mavjud e'lonlar × YANGI xaridorlar
        if (newBuyers.length) {
            const recent = await prisma.realtorListing.findMany({ where: { sourceId: { not: null } }, orderBy: { listedAt: "desc" }, take: 1500 });
            for (const r of await enrichMany(prelimCandidates(recent, newBuyers), 40)) enrichedById.set(r.id, r);
        }

        const enrichedRecs = [...enrichedById.values()];
        enriched = enrichedRecs.length;
        if (enrichedRecs.length) {
            const matches = findMatches(enrichedRecs, buyers, 200);
            if (matches.length) {
                const ids = allowedIds();
                const today = new Date().toLocaleDateString("uz-UZ");
                for (const id of ids) {
                    await sendMatchCards(id, matches, {
                        header: `🆕 <b>Yangi mos e'lonlar — ${today}</b>`,
                        max: 12, silentIfEmpty: true,
                    });
                }
                sent = ids.length;
                matched = 1;
            }
        }
    }

    return NextResponse.json({ ok: true, addedListings: newListings.length, addedBuyers: newBuyers.length, enriched, prunedL, prunedB, matched, sent });
}
