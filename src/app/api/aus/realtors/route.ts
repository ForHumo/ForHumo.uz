// AUS Realtor — "Realtor'lar": bir xil telefonli 3+ e'lon qo'yganlar (faol sotuvchi/rieltor).
// Scraper olib kelgan e'lonlardan JS'da guruhlanadi (telefon normallashtiriladi — +998 variantlari birlashadi).
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { tashkentDay } from "@/lib/aus-date";
import { requireAusAuth } from "@/lib/aus-session";
import { groupRealtors, type RealtorListingLite } from "@/lib/aus-realtors";
import { hideTrashed } from "@/lib/aus-trash-data";
import { csvLine, REALTOR_HEADER, realtorCells } from "@/lib/aus-export";

export async function GET(req: NextRequest) {
    const auth = await requireAusAuth();
    if (auth instanceof NextResponse) return auth;

    const min = Math.max(2, Math.min(20, parseInt(req.nextUrl.searchParams.get("min") || "3", 10) || 3));

    const rows = await prisma.realtorListing.findMany({
        where: { AND: [{ phone: { not: null } }, await hideTrashed()] },
        select: { phone: true, sellerName: true, district: true, dealType: true },
    });

    const all = groupRealtors(rows as RealtorListingLite[], min);
    // ?format=csv — Excel eksporti (ekrandagi 300 ta chegarasisiz)
    if (req.nextUrl.searchParams.get("format") === "csv") {
        const csv = [REALTOR_HEADER, ...all.map(realtorCells)].map(csvLine).join("\r\n");
        return new NextResponse("\ufeff" + csv, {
            headers: {
                "Content-Type": "text/csv; charset=utf-8",
                "Content-Disposition": `attachment; filename="aus-realtorlar-${min}plus-${tashkentDay()}.csv"`,
                "Cache-Control": "no-store",
            },
        });
    }
    const groups = all.slice(0, 300);
    return NextResponse.json({ items: groups, min });
}
