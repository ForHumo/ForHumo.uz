// AUS Realtor — bitta mijozga mos uylar (scoreMatch tartibida) + mavjud bitim holati.
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAusAuth } from "@/lib/aus-session";
import { scoreMatch } from "@/lib/realtor-match";
import { NEWEST_FIRST, toListingDTO } from "@/lib/aus-listings";
import { hideTrashed, savedKeysOf } from "@/lib/aus-trash-data";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
    const auth = await requireAusAuth();
    if (auth instanceof NextResponse) return auth;

    const { id } = await params;
    const buyer = await prisma.realtorBuyer.findUnique({ where: { id } });
    if (!buyer) return NextResponse.json({ error: "not_found" }, { status: 404 });

    const where = await hideTrashed();
    const [listings, saved] = await Promise.all([
        prisma.realtorListing.findMany({ where, orderBy: NEWEST_FIRST, take: 1500 }),
        savedKeysOf(auth.uid),
    ]);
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
        return { listing: toListingDTO(l, saved), reasons, score, leadStatus: leadMap.get(l.id) ?? null };
    });

    return NextResponse.json({
        buyer: { id: buyer.id, name: buyer.name, phone: buyer.phone },
        items,
    });
}
