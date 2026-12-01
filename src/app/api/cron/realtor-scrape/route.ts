// Rieltor — kunlik Joymee auto-yig'ish (Vercel cron, 09:00 Toshkent).
// Eng yangi e'lonlarni LIST'dan partial yig'adi → xaridorga NOMZOD bo'lganlarini detal
// (telefon) qiladi → YANGI mos juftlik chiqsa hisobotni botga yuboradi (yangi mos yo'q → jim).
// Qo'lda: ...?quiet=1 (hisobot yubormasdan yig'ish — seed uchun).

import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { scrapeNewPartials, enrichMany, pruneOldListings } from "@/lib/realtor-scrape";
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

    // Tozalash (eski/test ma'lumotni olib tashlash): ?reset=buyers|listings|all
    const reset = url.searchParams.get("reset");
    if (reset) {
        let dl = 0, dbuyers = 0;
        if (reset === "buyers" || reset === "all") dbuyers = (await prisma.realtorBuyer.deleteMany({})).count;
        if (reset === "listings" || reset === "all") dl = (await prisma.realtorListing.deleteMany({})).count;
        return NextResponse.json({ ok: true, reset, deletedListings: dl, deletedBuyers: dbuyers });
    }

    const seed = url.searchParams.get("seed") === "1";
    const quiet = seed || url.searchParams.get("quiet") === "1";

    const newPartials = await scrapeNewPartials({ deep: seed });
    const pruned = await pruneOldListings(45);

    // Seed/quiet — faqat yig'ish (detal/hisobot yo'q, tez). Aks holda nomzodni detallab, mos chiqsa yuboramiz.
    let enriched = 0, matched = 0, sent = 0;
    if (!quiet && newPartials.length) {
        const buyers = await prisma.realtorBuyer.findMany({ take: 2000 });
        const candidates = prelimCandidates(newPartials, buyers);
        const enrichedRecs = await enrichMany(candidates, 60);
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

    return NextResponse.json({ ok: true, added: newPartials.length, enriched, pruned, matched, sent });
}
