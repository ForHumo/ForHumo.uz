// AUS Realtor — bitta e'lon (FAQAT O'QISH).
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAusAuth } from "@/lib/aus-session";
import type { AusListingDTO } from "@/lib/aus-listings";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
    const auth = await requireAusAuth();
    if (auth instanceof NextResponse) return auth;

    const { id } = await params;
    const l = await prisma.realtorListing.findUnique({ where: { id } });
    if (!l) return NextResponse.json({ error: "not_found" }, { status: 404 });

    const listing: AusListingDTO = {
        id: l.id, dealType: l.dealType, propertyType: l.propertyType, price: l.price, prevPrice: l.prevPrice,
        currency: l.currency, rooms: l.rooms, areaM2: l.areaM2, floor: l.floor, district: l.district,
        addressText: l.addressText, lat: l.lat, lng: l.lng, condition: l.condition, description: l.description,
        sellerName: l.sellerName, phone: l.phone, photos: l.photos, importedAt: l.importedAt.toISOString(),
    };
    return NextResponse.json({ listing });
}
