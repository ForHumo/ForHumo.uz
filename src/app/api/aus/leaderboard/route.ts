// AUS Realtor — leaderboard: per-xodim sotuv/komissiya/maosh/taklif. HAMMAGA ochiq (requireAusAuth).
// Kartalar Humo ID'dan (humoId → UserProfile). Maosh aralash valyutada bo'lsa har sotuv
// komissiyasi USD'ga keltiriladi (xom USD+UZS qo'shilmaydi).
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAusAuth } from "@/lib/aus-session";
import { aggregateSalaries, type SaleShareInput } from "@/lib/aus-commission";
import { convertAusPrice } from "@/lib/aus-currency";
import { getUsdUzsRate } from "@/lib/fx";
import { buildWorkerCard, type WorkerCard, type WorkerProfileLite } from "@/lib/aus-workers";

export async function GET(req: Request) {
    const auth = await requireAusAuth();
    if (auth instanceof NextResponse) return auth;

    const period = new URL(req.url).searchParams.get("period") === "all" ? "all" : "month";
    const now = new Date();
    const since = period === "month" ? new Date(now.getFullYear(), now.getMonth(), 1) : null;
    const saleWhere = since ? { soldAt: { gte: since } } : {};

    const [users, sales, fx, listingGroups, buyerGroups] = await Promise.all([
        prisma.ausUser.findMany({
            where: { active: true },
            select: { id: true, username: true, role: true, humoId: true, recruitedById: true },
        }),
        prisma.ausSale.findMany({ where: saleWhere }),
        getUsdUzsRate(),
        prisma.realtorListing.groupBy({
            by: ["ausOwnerId"],
            where: { ausOwnerId: { not: null } },
            _count: { _all: true },
        }),
        prisma.realtorBuyer.groupBy({
            by: ["ausOwnerId"],
            where: { ausOwnerId: { not: null } },
            _count: { _all: true },
        }),
    ]);
    const rate = fx.rate;

    // humoId → UserProfile (bitta so'rov)
    const humoIds = [...new Set(users.map((u) => u.humoId).filter(Boolean))];
    const profiles = humoIds.length
        ? await prisma.userProfile.findMany({
              where: { humoId: { in: humoIds } },
              select: { humoId: true, name: true, firstName: true, lastName: true, username: true, image: true },
          })
        : [];
    const profByHumo = new Map<string, WorkerProfileLite>();
    for (const p of profiles) {
        if (p.humoId)
            profByHumo.set(p.humoId, {
                name: p.name,
                firstName: p.firstName,
                lastName: p.lastName,
                username: p.username,
                image: p.image,
            });
    }

    // Maosh (earnedUsd): har sotuv komissiyasini USD'ga keltirib SaleShareInput yasash → yig'ish.
    const shareInputs: SaleShareInput[] = sales.map((s) => ({
        commission: convertAusPrice(s.commission, s.currency, "USD", rate) ?? 0,
        buyerPct: s.buyerPct,
        listerPct: s.listerPct,
        recruiterPct: s.recruiterPct,
        buyerAgentId: s.buyerAgentId,
        listerAgentId: s.listerAgentId,
        recruiterAgentId: s.recruiterAgentId,
    }));
    const earned = aggregateSalaries(shareInputs);

    // Sotuvlar/komissiya = xodim BROKERLIK qilgan (mijoz yoki uy rieltori) bitimlar.
    // Taklif (passiv) qatnashuv bu yerga kirmaydi — u earnedUsd + recruitsCount'da aks etadi.
    const salesCount: Record<string, number> = {};
    const commissionUsd: Record<string, number> = {};
    for (const s of sales) {
        const commUsd = convertAusPrice(s.commission, s.currency, "USD", rate) ?? 0;
        const brokers = new Set<string>([s.buyerAgentId]);
        if (s.listerAgentId) brokers.add(s.listerAgentId);
        for (const uid of brokers) {
            salesCount[uid] = (salesCount[uid] ?? 0) + 1;
            commissionUsd[uid] = (commissionUsd[uid] ?? 0) + commUsd;
        }
    }

    const listingsByUid: Record<string, number> = {};
    for (const g of listingGroups) if (g.ausOwnerId) listingsByUid[g.ausOwnerId] = g._count._all;
    const clientsByUid: Record<string, number> = {};
    for (const g of buyerGroups) if (g.ausOwnerId) clientsByUid[g.ausOwnerId] = g._count._all;

    const recruitsByUid: Record<string, number> = {};
    for (const u of users) if (u.recruitedById) recruitsByUid[u.recruitedById] = (recruitsByUid[u.recruitedById] ?? 0) + 1;

    const cardByUid = new Map<string, WorkerCard>();
    for (const u of users) cardByUid.set(u.id, buildWorkerCard(u, profByHumo.get(u.humoId) ?? null));

    const rows = users
        .map((u) => {
            const card = cardByUid.get(u.id)!;
            return {
                ...card,
                recruitedByName: u.recruitedById ? cardByUid.get(u.recruitedById)?.displayName ?? null : null,
                recruitsCount: recruitsByUid[u.id] ?? 0,
                salesCount: salesCount[u.id] ?? 0,
                commissionUsd: commissionUsd[u.id] ?? 0,
                earnedUsd: earned[u.id] ?? 0,
                listingsCount: listingsByUid[u.id] ?? 0,
                clientsCount: clientsByUid[u.id] ?? 0,
            };
        })
        .sort((a, b) => b.earnedUsd - a.earnedUsd || b.salesCount - a.salesCount);

    return NextResponse.json({ isAdmin: auth.isAdmin, period, rows });
}
