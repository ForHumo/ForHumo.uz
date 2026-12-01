// Rieltor — kunlik Joymee auto-yig'ish (Vercel cron, 09:00 Toshkent).
// Eng yangi sotuv e'lonlarini oladi → yangilarini bazaga qo'shadi → eskirganini chiqaradi →
// YANGI mos juftlik chiqsa hisobotni botga yuboradi (yangi mos yo'q bo'lsa — jim).
// Seed uchun qo'lda: GET ...?seed=1&maxNew=200 (Authorization: Bearer CRON_SECRET) bir necha marta.

import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { scrapeNewListings, pruneOldListings } from "@/lib/realtor-scrape";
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
    const seed = url.searchParams.get("seed") === "1";
    const maxNew = Math.min(Math.max(parseInt(url.searchParams.get("maxNew") || (seed ? "200" : "300"), 10) || 200, 1), 2000);

    const { added, records } = await scrapeNewListings({ maxNew, deep: seed });
    const pruned = await pruneOldListings(45);

    let sent = 0;
    let matched = 0;
    if (records.length) {
        const buyers = await prisma.realtorBuyer.findMany({ take: 2000 });
        const report = buildNewMatchReport(records, buyers);
        if (report.text) {
            const ids = allowedIds();
            await Promise.all(ids.map((id) => sendDailyReport(id, report)));
            sent = ids.length;
            matched = 1;
        }
    }

    return NextResponse.json({ ok: true, added, pruned, matched, sent });
}
