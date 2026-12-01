// Rieltor — kunlik Joymee auto-yig'ish (Vercel cron, 09:00 Toshkent).
// SOTUVCHILAR (e'lon) LIST'dan partial + nomzodni detal; XARIDORLAR map'dan detal bilan.
// YANGI mos juftlik chiqsa hisobotni botga yuboradi (yangi mos yo'q → jim).
// Qo'lda: ...?seed=1 (chuqur + reportsiz), ?quiet=1 (reportsiz), ?reset=buyers|listings|all.

import { NextResponse } from "next/server";
import type { RealtorListing } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { scrapeNewPartials, scrapeBuyers, enrichMany, pruneOldListings, pruneOldBuyers } from "@/lib/realtor-scrape";
import { prelimCandidates } from "@/lib/realtor-match";
import { allowedIds, sendDailyReport, buildNewMatchReport } from "@/lib/realtor-bot";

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

    // Debug: Vercel'dan xaridor map grid union + upsert + buyer count
    if (url.searchParams.get("debug") === "joymee") {
        const UA = "ForHumo-RealtorMatch/1.0 (internal matching; authorized)";
        const h = { Accept: "application/json", "User-Agent": UA };
        const centers: [number, number][] = [[41.31, 69.28], [41.35, 69.30], [41.28, 69.20], [41.33, 69.24], [41.30, 69.34], [41.26, 69.28], [41.34, 69.21], [41.38, 69.33], [41.29, 69.27], [41.32, 69.31], [41.25, 69.23], [41.36, 69.26]];
        const per: number[] = [];
        const ids = new Set<number>();
        for (const [la, lo] of centers) {
            try {
                const r = await fetch(`https://api.joymee.uz/api/v1/announcement/map/?deal_type=102&c_type=request&latitude=${la}&longitude=${lo}&radius=20`, { headers: h });
                if (r.ok) { const m = await r.json() as { id: number }[]; per.push(m.length); for (const x of m) if (x?.id) ids.add(x.id); } else per.push(-r.status);
            } catch { per.push(-1); }
        }
        let upsertResult = "none";
        const first = [...ids][0];
        if (first != null) {
            try {
                const rec = await prisma.realtorBuyer.upsert({ where: { sourceId: String(first) }, create: { sourceId: String(first), name: "dbgtest" }, update: { name: "dbgtest" } });
                upsertResult = "ok:" + rec.id.slice(0, 8);
            } catch (e) { upsertResult = "ERR:" + String(e).slice(0, 140); }
        }
        const buyerCount = await prisma.realtorBuyer.count();
        return NextResponse.json({ debug: true, per, union: ids.size, upsertResult, buyerCount });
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
            const report = buildNewMatchReport(enrichedRecs, buyers);
            if (report.text) {
                const ids = allowedIds();
                await Promise.all(ids.map((id) => sendDailyReport(id, report)));
                sent = ids.length;
                matched = 1;
            }
        }
    }

    return NextResponse.json({ ok: true, addedListings: newListings.length, addedBuyers: newBuyers.length, enriched, prunedL, prunedB, matched, sent });
}
