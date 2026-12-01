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

    // Debug: joymee detail/map so'rovlari Vercel'dan qanday status olyapti?
    if (url.searchParams.get("debug") === "joymee") {
        const UA = "ForHumo-RealtorMatch/1.0 (internal matching; authorized)";
        const h = { Accept: "application/json", "User-Agent": UA };
        const m = await fetch("https://api.joymee.uz/api/v1/announcement/map/?deal_type=102&c_type=request&latitude=41.31&longitude=69.28&radius=20", { headers: h });
        const mapStatus = m.status;
        const ids: number[] = m.ok ? (await m.json() as { id: number }[]).map((x) => x.id).slice(0, 6) : [];
        const det: string[] = [];
        for (const id of ids) {
            try { const r = await fetch(`https://api.joymee.uz/api/v1/announcement/${id}/`, { headers: h }); det.push(`${id}:${r.status}`); }
            catch (e) { det.push(`${id}:ERR:${String(e).slice(0, 40)}`); }
        }
        return NextResponse.json({ debug: true, mapStatus, mapIds: ids.length, det });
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
