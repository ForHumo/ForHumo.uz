// AUS Realtor — bitta e'lon (FAQAT O'QISH) + shu tumandagi mijozlar (xarita pinlari uchun).
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAusAuth } from "@/lib/aus-session";
import type { AusListingDTO } from "@/lib/aus-listings";
import { districtCentroid } from "@/lib/aus-geo";

export type AusAreaBuyer = {
    id: string; name: string | null; phone: string | null; district: string | null; addressText: string | null;
    budgetMin: number | null; budgetMax: number | null; currency: string | null; rooms: number | null; dealType: string;
};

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

    // Shu uy tumanida "uy kerak" degan mijozlar — xaritada ko'k pin, bosilsa mijoz kartasi.
    // Mijozda koordinata yo'q; tuman markazi orqali mos keltiramiz (bir xil deal turi).
    const houseC = districtCentroid(l.district) ?? districtCentroid(l.addressText);
    let areaBuyers: AusAreaBuyer[] = [];
    if (houseC && houseC.level === "district") {
        const raw = await prisma.realtorBuyer.findMany({
            where: { dealType: l.dealType },
            select: { id: true, name: true, phone: true, district: true, addressText: true, budgetMin: true, budgetMax: true, currency: true, rooms: true, dealType: true },
        });
        areaBuyers = raw
            .filter((b) => {
                const c = districtCentroid(b.district) ?? districtCentroid(b.addressText);
                return c && c.level === "district" && c.lat === houseC.lat && c.lng === houseC.lng;
            })
            .slice(0, 40);
    }

    return NextResponse.json({ listing, areaBuyers });
}
