// AUS Realtor — leaderboard (bellashuv): per-xodim yuborish/sotuv/pul/o'rin. HAMMAGA ochiq (requireAusAuth).
// So'm va $ alohida qaytadi (commission/earned); *Usd maydonlari faqat saralash va diagramma uchun.
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAusAuth } from "@/lib/aus-session";
import { loadReport } from "@/lib/aus-report-data";

export async function GET(req: Request) {
    const auth = await requireAusAuth();
    if (auth instanceof NextResponse) return auth;

    const period = new URL(req.url).searchParams.get("period") ?? "month";
    const [report, listingGroups, buyerGroups] = await Promise.all([
        loadReport(period),
        prisma.realtorListing.groupBy({ by: ["ausOwnerId"], where: { ausOwnerId: { not: null } }, _count: { _all: true } }),
        prisma.realtorBuyer.groupBy({ by: ["ausOwnerId"], where: { ausOwnerId: { not: null } }, _count: { _all: true } }),
    ]);
    const { range, config, users, cards } = report;

    const listingsByUid = new Map(listingGroups.map((g) => [g.ausOwnerId, g._count._all]));
    const clientsByUid = new Map(buyerGroups.map((g) => [g.ausOwnerId, g._count._all]));
    const recruitsByUid = new Map<string, number>();
    for (const u of users) if (u.recruitedById) recruitsByUid.set(u.recruitedById, (recruitsByUid.get(u.recruitedById) ?? 0) + 1);

    const rows = report.rows.map(({ recruitedById, ...r }) => ({
        ...r,
        recruitedByName: recruitedById ? cards.get(recruitedById)?.displayName ?? null : null,
        recruitsCount: recruitsByUid.get(r.uid) ?? 0,
        listingsCount: listingsByUid.get(r.uid) ?? 0,
        clientsCount: clientsByUid.get(r.uid) ?? 0,
    }));

    return NextResponse.json({
        isAdmin: auth.isAdmin,
        period: range.key,
        rows,
        payConfig: { currency: config.currency, bonus1: config.bonus1, bonus2: config.bonus2, bonus3: config.bonus3 },
    });
}
