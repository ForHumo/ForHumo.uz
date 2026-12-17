// AUS Realtor — xarita uchun YENGIL nuqtalar (koordinatali e'lonlar, kichik maydonlar).
// Oddiy ro'yxat endpointi 60 taga qisadi; xaritaga esa barcha koordinatali e'lon kerak
// (klient tomonda klasterlanadi). FAQAT O'QISH.
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAusAuth } from "@/lib/aus-session";
import { buildListingWhere } from "@/lib/aus-listings";

const MAP_SELECT = {
    id: true, dealType: true, propertyType: true, price: true, currency: true,
    rooms: true, areaM2: true, floor: true, district: true, lat: true, lng: true,
} as const;
const MAP_CAP = 50000;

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
    // Faqat koordinatali e'lonlar (xaritada pin bo'ladiganlar).
    const where = { AND: [base, { lat: { not: null } }, { lng: { not: null } }] };

    const [items, total] = await Promise.all([
        prisma.realtorListing.findMany({ where, orderBy: { importedAt: "desc" }, take: MAP_CAP, select: MAP_SELECT }),
        prisma.realtorListing.count({ where }),
    ]);
    return NextResponse.json({ items, total });
}
