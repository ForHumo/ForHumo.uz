// AUS Realtor — bitta mijozga mos uylar (scoreMatch tartibida) + mavjud bitim holati.
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAusAuth } from "@/lib/aus-session";
import { matchBuyers } from "@/lib/realtor-match-data";
import { toListingDTO } from "@/lib/aus-listings";
import { savedKeysOf } from "@/lib/aus-trash-data";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
    const auth = await requireAusAuth();
    if (auth instanceof NextResponse) return auth;

    const { id } = await params;
    const buyer = await prisma.realtorBuyer.findUnique({ where: { id } });
    if (!buyer) return NextResponse.json({ error: "not_found" }, { status: 404 });

    const [{ matches: top }, saved] = await Promise.all([matchBuyers([buyer], 60), savedKeysOf(auth.uid)]);

    const leads = top.length
        ? await prisma.realtorLead.findMany({
            where: { buyerId: id, listingId: { in: top.map((m) => m.listing.id) } },
            select: { listingId: true, status: true },
        })
        : [];
    const leadMap = new Map(leads.map((x) => [x.listingId, x.status]));

    const items = top.map(({ listing: l, reasons, score }) => (
        { listing: toListingDTO(l, saved), reasons, score, leadStatus: leadMap.get(l.id) ?? null }
    ));

    return NextResponse.json({
        buyer: { id: buyer.id, name: buyer.name, phone: buyer.phone },
        items,
    });
}
