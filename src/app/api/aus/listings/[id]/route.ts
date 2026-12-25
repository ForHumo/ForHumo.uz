// AUS Realtor — bitta e'lon (FAQAT O'QISH) + shu tumandagi mijozlar (xarita pinlari uchun).
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAusAuth } from "@/lib/aus-session";
import { toListingDTO } from "@/lib/aus-listings";
import { listingKey } from "@/lib/aus-trash";
import { enrichListing } from "@/lib/realtor-scrape";
import { districtCentroid } from "@/lib/aus-geo";

export type AusAreaBuyer = {
    id: string; name: string | null; phone: string | null; district: string | null; addressText: string | null;
    budgetMin: number | null; budgetMax: number | null; currency: string | null; rooms: number | null; dealType: string;
};

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
    const auth = await requireAusAuth();
    if (auth instanceof NextResponse) return auth;

    const { id } = await params;
    const row = await prisma.realtorListing.findUnique({ where: { id } });
    if (!row) return NextResponse.json({ error: "not_found" }, { status: 404 });
    // Kunlik yig'uvchi e'lonni telefonsiz (qisqa) yozadi — ochilganda to'liq ma'lumoti olib kelinadi.
    const l = row.sourceId && !row.phone ? (await enrichListing(row)) ?? row : row;

    const key = listingKey(l);
    const [saved, trash] = await Promise.all([
        prisma.ausSaved.findUnique({ where: { ausUserId_key: { ausUserId: auth.uid, key } }, select: { id: true } }),
        prisma.ausTrash.findUnique({ where: { key }, select: { reason: true, byName: true, trashedAt: true } }),
    ]);
    const listing = toListingDTO(l, new Set(saved ? [key] : []));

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

    return NextResponse.json({ listing, areaBuyers, trash });
}
