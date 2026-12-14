// AUS Realtor — uylar ro'yxati (FAQAT O'QISH; scraper qayta yozadi, web o'zgartirmaydi).
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAusAuth } from "@/lib/aus-session";
import { buildListingWhere } from "@/lib/aus-listings";

const LISTING_SELECT = {
    id: true, dealType: true, propertyType: true, price: true, prevPrice: true,
    currency: true, rooms: true, areaM2: true, floor: true, district: true,
    addressText: true, lat: true, lng: true, condition: true, description: true,
    sellerName: true, phone: true, photos: true, importedAt: true,
} as const;

export async function GET(req: NextRequest) {
    const auth = await requireAusAuth();
    if (auth instanceof NextResponse) return auth;

    const sp = req.nextUrl.searchParams;
    const where = buildListingWhere({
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

    const [items, total] = await Promise.all([
        prisma.realtorListing.findMany({ where, orderBy: { importedAt: "desc" }, skip, take, select: LISTING_SELECT }),
        prisma.realtorListing.count({ where }),
    ]);
    return NextResponse.json({ items, total, hasMore: skip + items.length < total });
}
