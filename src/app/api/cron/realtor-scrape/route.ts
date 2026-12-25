// Rieltor — kunlik Joymee auto-yig'ish (Vercel cron, 09:00 Toshkent).
// SOTUVCHILAR (e'lon) LIST'dan partial + nomzodni detal; XARIDORLAR map'dan detal bilan.
// YANGI mos juftlik chiqsa hisobotni botga yuboradi (yangi mos yo'q → jim).
// Qo'lda: ...?seed=1 (chuqur + reportsiz), ?quiet=1 (reportsiz), ?reset=buyers|listings|all.

import { NextResponse } from "next/server";
import type { RealtorListing } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { scrapeNewPartials, scrapeBuyers, enrichMany, listingsForNewBuyers, pruneOldListings, pruneOldBuyers } from "@/lib/realtor-scrape";
import { prelimCandidates, findMatches } from "@/lib/realtor-match";
import { realtorChatIds, agentLang, sendMatchCards } from "@/lib/realtor-bot";
import { t } from "@/lib/realtor-i18n";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 300;
const LISTINGS_MS = 130_000; // e'lon yig'ish shu vaqtda to'xtaydi — mijozlar va hisobotga ham vaqt qolsin
const BUYERS_MS = 200_000;

const CRON_SECRET = process.env.CRON_SECRET;

export async function GET(req: Request) {
    if (!CRON_SECRET) return NextResponse.json({ error: "not_configured" }, { status: 503 });
    if (req.headers.get("authorization") !== `Bearer ${CRON_SECRET}`) {
        return NextResponse.json({ error: "forbidden" }, { status: 401 });
    }
    const url = new URL(req.url);
    const started = Date.now();

    // Tozalash: ?reset=buyers|listings|all — FAQAT shu yig'uvchi olib kelganlari (import, mijoz va xodim qo'shganiga tegmaydi)
    const reset = url.searchParams.get("reset");
    if (reset) {
        let dl = 0, dbuyers = 0;
        if (reset === "buyers" || reset === "all") dbuyers = (await prisma.realtorBuyer.deleteMany({ where: { sourceId: { not: null } } })).count;
        if (reset === "listings" || reset === "all") dl = (await prisma.realtorListing.deleteMany({ where: { sourceId: { not: null } } })).count;
        return NextResponse.json({ ok: true, reset, deletedListings: dl, deletedBuyers: dbuyers });
    }

    // Holat: baza sotuvchi/xaridor soni (monitoring) — sotuv/ijara ajratilgan
    if (url.searchParams.get("debug") === "count") {
        const [listings, buyers, buyersJoymee, listingsWithPhone, rentListings, rentBuyers] = await Promise.all([
            prisma.realtorListing.count(),
            prisma.realtorBuyer.count(),
            prisma.realtorBuyer.count({ where: { sourceId: { not: null } } }),
            prisma.realtorListing.count({ where: { phone: { not: null } } }),
            prisma.realtorListing.count({ where: { dealType: "RENT" } }),
            prisma.realtorBuyer.count({ where: { dealType: "RENT" } }),
        ]);
        return NextResponse.json({ listings, buyers, buyersJoymee, listingsWithPhone, rentListings, rentBuyers });
    }

    const seed = url.searchParams.get("seed") === "1";
    const quiet = seed || url.searchParams.get("quiet") === "1";

    // Maqsadli seed: ?stream=sale-59 | rent-69 | ... (bitta e'lon oqimi, chuqur, 60s ga sig'adi)
    // yoki ?stream=buyers (faqat xaridorlar). Parametrsiz — hammasi (kunlik early-stop/seed bounded).
    const streamParam = url.searchParams.get("stream");
    const onlyBuyers = streamParam === "buyers";
    const onlyStream = !!streamParam && !onlyBuyers;

    let newListings: RealtorListing[] = [];
    let dropped: RealtorListing[] = [];
    if (!onlyBuyers) {
        if (onlyStream) {
            const [dl, rg] = (streamParam ?? "").split("-");
            const dealType = dl.toUpperCase() === "RENT" ? "RENT" : "SALE";
            const dt = dealType === "RENT" ? 2 : 3;
            ({ listings: newListings, dropped } = await scrapeNewPartials({
                deep: true, maxScanPages: 400, deadline: started + BUYERS_MS, region: rg ? Number(rg) : undefined, streams: [[dealType, dt]],
            }));
        } else {
            ({ listings: newListings, dropped } = await scrapeNewPartials({ deep: seed, deadline: started + LISTINGS_MS }));
        }
    }
    const newBuyers = onlyStream ? [] : await scrapeBuyers({ maxNew: seed ? 50 : 40, deadline: started + BUYERS_MS });
    const prunedL = onlyStream ? 0 : await pruneOldListings(45);
    const prunedB = onlyStream ? 0 : await pruneOldBuyers(60);

    // Seed/quiet — faqat yig'ish (detal/hisobot yo'q). Aks holda nomzodni detallab, mos chiqsa yuboramiz.
    let enriched = 0, matched = 0, sent = 0;
    if (!quiet && (newListings.length || newBuyers.length || dropped.length)) {
        const buyers = await prisma.realtorBuyer.findMany({ take: 5000 });
        const enrichedById = new Map<string, RealtorListing>();

        // Yangi + narxi tushgan e'lonlar × barcha xaridorlar (Joymee + CSV)
        const fresh = [...newListings, ...dropped.filter((d) => !newListings.some((n) => n.id === d.id))];
        if (fresh.length) {
            for (const r of await enrichMany(prelimCandidates(fresh, buyers), 40)) enrichedById.set(r.id, r);
        }
        // Butun baza × YANGI xaridorlar (telefoni yo'g'i detallanadi)
        for (const r of await listingsForNewBuyers(newBuyers, 40)) enrichedById.set(r.id, r);

        const enrichedRecs = [...enrichedById.values()];
        enriched = enrichedRecs.length;
        if (enrichedRecs.length) {
            const matches = findMatches(enrichedRecs, buyers, 200);
            if (matches.length) {
                const ids = await realtorChatIds();
                for (const id of ids) {
                    const lang = await agentLang(id);
                    const today = new Date().toLocaleDateString(lang === "ru" ? "ru-RU" : lang === "en" ? "en-US" : "uz-UZ");
                    await sendMatchCards(id, matches, {
                        lang,
                        header: t(lang, "r.new.header", { now: today }),
                        max: 12, silentIfEmpty: true,
                    });
                }
                sent = ids.length;
                matched = 1;
            }
        }
    }

    return NextResponse.json({ ok: true, addedListings: newListings.length, addedBuyers: newBuyers.length, droppedPrices: dropped.length, enriched, prunedL, prunedB, matched, sent });
}
