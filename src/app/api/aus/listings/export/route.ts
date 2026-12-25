// AUS Realtor — Uylar ro'yxatini (joriy filtr bilan) CSV qilib yuklash. Excel ochadi.
// 45 ming qator Vercel'ning 4.5 MB javob chegarasidan katta — shuning uchun bo'laklab OQIM bilan beriladi.
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { tashkentDay } from "@/lib/aus-date";
import { requireAusAuth } from "@/lib/aus-session";
import { buildListingWhere, NEWEST_FIRST } from "@/lib/aus-listings";
import { csvLine, LISTING_HEADER, listingCells } from "@/lib/aus-export";
import { getUsdUzsRate } from "@/lib/fx";
import { hideTrashed } from "@/lib/aus-trash-data";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

const CHUNK = 4000;
const SELECT = {
    id: true, listedAt: true, dealType: true, propertyType: true, price: true, currency: true, rooms: true, areaM2: true, floor: true,
    district: true, addressText: true, sellerName: true, phone: true, link: true, description: true,
} as const;

export async function GET(req: NextRequest) {
    const auth = await requireAusAuth();
    if (auth instanceof NextResponse) return auth;

    const where = { AND: [buildListingWhere(Object.fromEntries(req.nextUrl.searchParams), (await getUsdUzsRate()).rate), await hideTrashed()] };
    const enc = new TextEncoder();
    let skip = 0;

    const stream = new ReadableStream<Uint8Array>({
        async pull(ctrl) {
            try {
                const rows: Awaited<ReturnType<typeof page>> = await page(where, skip);
                const lines = rows.map((r) => csvLine(listingCells(r)));
                if (skip === 0) lines.unshift("\ufeff" + csvLine(LISTING_HEADER));
                if (lines.length) ctrl.enqueue(enc.encode(lines.join("\r\n") + "\r\n"));
                if (rows.length < CHUNK) ctrl.close();
                else skip += CHUNK;
            } catch (e) {
                ctrl.error(e); // yarim fayl "to'liq" bo'lib ko'rinmasin — yuklash xato bilan uziladi
            }
        },
    });
    return new NextResponse(stream, {
        headers: {
            "Content-Type": "text/csv; charset=utf-8",
            "Content-Disposition": `attachment; filename="aus-uylar-${tashkentDay()}.csv"`,
            "Cache-Control": "no-store",
        },
    });
}

function page(where: ReturnType<typeof buildListingWhere>, skip: number) {
    return prisma.realtorListing.findMany({
        // cursor emas skip: Prisma cursor listedAt=null qatorlarni tashlab ketadi
        where, orderBy: NEWEST_FIRST, take: CHUNK, skip, select: SELECT,
    });
}
