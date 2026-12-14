// AUS Realtor — "Realtor'lar": bir xil telefonli 3+ e'lon qo'yganlar (faol sotuvchi/rieltor).
// Scraper olib kelgan e'lonlardan JS'da guruhlanadi (telefon normallashtiriladi — +998 variantlari birlashadi).
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAusAuth } from "@/lib/aus-session";
import { groupRealtors, type RealtorListingLite } from "@/lib/aus-realtors";

export async function GET(req: NextRequest) {
    const auth = await requireAusAuth();
    if (auth instanceof NextResponse) return auth;

    const min = Math.max(2, Math.min(20, parseInt(req.nextUrl.searchParams.get("min") || "3", 10) || 3));

    const rows = await prisma.realtorListing.findMany({
        where: { phone: { not: null } },
        select: { phone: true, sellerName: true, district: true, dealType: true },
    });

    const groups = groupRealtors(rows as RealtorListingLite[], min).slice(0, 300);
    return NextResponse.json({ items: groups, min });
}
