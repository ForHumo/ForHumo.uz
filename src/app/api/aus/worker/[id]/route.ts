// AUS Realtor — bitta ishchi kartasi: davr ko'rsatkichlari + oxirgi amallar. HAMMAGA ochiq (requireAusAuth).
// Mijoz ismi/telefoni qaytmaydi — faqat qabul qiluvchi TURI.
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAusAuth } from "@/lib/aus-session";
import { instantWhere, loadReport } from "@/lib/aus-report-data";

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
    const auth = await requireAusAuth();
    if (auth instanceof NextResponse) return auth;

    const { id } = await params;
    const { range, cards, rows } = await loadReport(new URL(req.url).searchParams.get("period") ?? "month");
    const card = cards.get(id);
    const row = rows.find((r) => r.uid === id);
    if (!card || !row) return NextResponse.json({ error: "not_found" }, { status: 404 });

    const where = { ausUserId: id, createdAt: instantWhere(range) };
    const [recent, kinds] = await Promise.all([
        prisma.ausActivity.findMany({ where, orderBy: { createdAt: "desc" }, take: 50, select: { type: true, createdAt: true, recipientKind: true } }),
        prisma.ausActivity.groupBy({ by: ["recipientKind"], where: { ...where, type: "SEND" }, _count: { _all: true } }),
    ]);

    return NextResponse.json({
        card,
        sends: row.sends,
        salesCount: row.salesCount,
        commissionUsd: row.commission.usd,
        commissionUzs: row.commission.uzs,
        earned: row.earned,
        earnedUsd: row.earnedUsd,
        byKind: Object.fromEntries(kinds.filter((k) => k.recipientKind).map((k) => [k.recipientKind, k._count._all])),
        timeline: recent.map((a) => ({ type: a.type, at: a.createdAt.toISOString(), recipientKind: a.recipientKind })),
    });
}
