// AUS Realtor — bitta mijozga mos uylar (scoreMatch tartibida) + mavjud bitim holati.
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAusAuth } from "@/lib/aus-session";
import { scoreMatch } from "@/lib/realtor-match";
import type { AusListingDTO } from "@/lib/aus-listings";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
    const auth = await requireAusAuth();
    if (auth instanceof NextResponse) return auth;

    const { id } = await params;
    const buyer = await prisma.realtorBuyer.findUnique({ where: { id } });
    if (!buyer) return NextResponse.json({ error: "not_found" }, { status: 404 });

    const listings = await prisma.realtorListing.findMany({ orderBy: { importedAt: "desc" }, take: 1500 });
    const scored: { l: (typeof listings)[number]; reasons: string[]; score: number; rank: number }[] = [];
    for (const l of listings) {
        const r = scoreMatch(l, buyer);
        if (r) scored.push({ l, reasons: r.reasons, score: r.score, rank: r.rank });
    }
    scored.sort((a, b) => b.rank - a.rank);
    const top = scored.slice(0, 60);

    const leads = top.length
        ? await prisma.realtorLead.findMany({
            where: { buyerId: id, listingId: { in: top.map((s) => s.l.id) } },
            select: { listingId: true, status: true },
        })
        : [];
    const leadMap = new Map(leads.map((x) => [x.listingId, x.status]));

    const items = top.map(({ l, reasons, score }) => {
        const dto: AusListingDTO = {
            id: l.id, dealType: l.dealType, propertyType: l.propertyType, price: l.price, prevPrice: l.prevPrice,
            currency: l.currency, rooms: l.rooms, areaM2: l.areaM2, floor: l.floor, district: l.district,
            addressText: l.addressText, lat: l.lat, lng: l.lng, condition: l.condition, description: l.description,
            sellerName: l.sellerName, phone: l.phone, photos: l.photos, importedAt: l.importedAt.toISOString(),
        };
        return { listing: dto, reasons, score, leadStatus: leadMap.get(l.id) ?? null };
    });

    return NextResponse.json({
        buyer: { id: buyer.id, name: buyer.name, phone: buyer.phone },
        items,
    });
}
