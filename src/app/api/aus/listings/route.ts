// AUS Realtor — uylar ro'yxati (FAQAT O'QISH; scraper qayta yozadi, web o'zgartirmaydi).
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAusAuth } from "@/lib/aus-session";
import { buildListingWhere, LISTING_SELECT, NEWEST_FIRST, toListingDTO } from "@/lib/aus-listings";
import { hideTrashed, savedKeysOf } from "@/lib/aus-trash-data";

export async function GET(req: NextRequest) {
    const auth = await requireAusAuth();
    if (auth instanceof NextResponse) return auth;

    const sp = req.nextUrl.searchParams;
    const base = buildListingWhere({
        deal: sp.get("deal"),
        district: sp.get("district"),
        propertyType: sp.get("propertyType"),
        floor: sp.get("floor"),
        minPrice: sp.get("minPrice"),
        maxPrice: sp.get("maxPrice"),
        rooms: sp.get("rooms"),
        q: sp.get("q"),
    });
    const skip = Math.max(0, parseInt(sp.get("skip") || "0", 10) || 0);
    const take = Math.min(60, Math.max(1, parseInt(sp.get("limit") || "24", 10) || 24));

    const where = { AND: [base, await hideTrashed()] };
    const [rows, total, saved] = await Promise.all([
        prisma.realtorListing.findMany({ where, orderBy: NEWEST_FIRST, skip, take, select: LISTING_SELECT }),
        prisma.realtorListing.count({ where }),
        savedKeysOf(auth.uid),
    ]);
    return NextResponse.json({ items: rows.map((l) => toListingDTO(l, saved)), total, hasMore: skip + rows.length < total });
}
