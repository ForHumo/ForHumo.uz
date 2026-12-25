// AUS Realtor — xarita uchun YENGIL nuqtalar (koordinatali e'lonlar, kichik maydonlar).
// Oddiy ro'yxat endpointi 60 taga qisadi; xaritaga esa barcha koordinatali e'lon kerak
// (klient tomonda klasterlanadi). FAQAT O'QISH.
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAusAuth } from "@/lib/aus-session";
import { buildListingWhere, NEWEST_FIRST } from "@/lib/aus-listings";
import { getUsdUzsRate } from "@/lib/fx";
import { hideTrashed } from "@/lib/aus-trash-data";
import { parseSotix } from "@/lib/aus-area";
import { packPoint } from "@/lib/aus-map-points";

const MAP_SELECT = {
    id: true, dealType: true, propertyType: true, price: true, currency: true,
    rooms: true, areaM2: true, floor: true, district: true, lat: true, lng: true, listedAt: true,
} as const;
const MAP_CAP = 50000;
const CHUNK = 2000;

export async function GET(req: NextRequest) {
    const auth = await requireAusAuth();
    if (auth instanceof NextResponse) return auth;

    const sp = req.nextUrl.searchParams;
    const base = buildListingWhere(Object.fromEntries(sp), (await getUsdUzsRate()).rate);
    // Faqat koordinatali e'lonlar (xaritada pin bo'ladiganlar).
    const where = { AND: [base, { lat: { not: null } }, { lng: { not: null } }, await hideTrashed()] };

    const [rows, total, texts] = await Promise.all([
        prisma.realtorListing.findMany({ where, orderBy: NEWEST_FIRST, take: MAP_CAP, select: MAP_SELECT }),
        prisma.realtorListing.count({ where }),
        // Yer sotixi faqat hovli/tijoratda kerak — 45 ming tavsifni emas, shularnikini o'qiymiz.
        prisma.realtorListing.findMany({
            where: { AND: [where, { propertyType: { not: "kvartira" } }, { areaM2: { gt: 30 } }] },
            select: { id: true, description: true },
        }),
    ]);
    const land = new Map(texts.map((x) => [x.id, parseSotix(x.description)]));
    // Vercel oddiy javobni 4.5 MB bilan cheklaydi — 32 ming nuqta shundan katta, shuning uchun OQIM bilan beriladi.
    const enc = new TextEncoder();
    let at = 0;
    const stream = new ReadableStream<Uint8Array>({
        pull(ctrl) {
            const part = rows.slice(at, at + CHUNK).map((l) => JSON.stringify(packPoint({ ...l, lat: l.lat!, lng: l.lng!, landSotix: land.get(l.id) })));
            const head = at === 0 ? `{"total":${total},"points":[` : part.length ? "," : "";
            at += CHUNK;
            const last = at >= rows.length;
            ctrl.enqueue(enc.encode(head + part.join(",") + (last ? "]}" : "")));
            if (last) ctrl.close();
        },
    });
    return new NextResponse(stream, { headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "private, no-store" } });
}
