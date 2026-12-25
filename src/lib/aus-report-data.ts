// AUS Realtor — hisobot uchun DB o'qish qatlami (faqat server). Matematika aus-report-rows / aus-pay'da.
import type { AusPayConfig } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getUsdUzsRate } from "@/lib/fx";
import { buildWorkerCard, type WorkerCard, type WorkerProfileLite } from "@/lib/aus-workers";
import { buildPayoutRows, DEFAULT_PAY_CONFIG, periodRange, type PaidSnapshot, type PayConfig, type PeriodRange } from "@/lib/aus-pay";
import { tashkentInstant } from "@/lib/aus-date";
import { buildReportRows } from "@/lib/aus-report-rows";

const USER_SELECT = { id: true, username: true, role: true, humoId: true, recruitedById: true } as const;
export type ReportUser = { id: string; username: string; role: string; humoId: string; recruitedById: string | null };

export function toPayConfig(c: AusPayConfig): PayConfig {
    return {
        baseSalary: Number(c.baseSalary),
        buyerRate: Number(c.buyerRate),
        listerRate: Number(c.listerRate),
        recruiterRate: Number(c.recruiterRate),
        annualCap: c.annualCap == null ? null : Number(c.annualCap),
        bonus1: Number(c.bonus1),
        bonus2: Number(c.bonus2),
        bonus3: Number(c.bonus3),
        currency: "UZS",
        periodType: "MONTHLY",
    };
}

export async function loadPayConfig(): Promise<PayConfig> {
    const c = await prisma.ausPayConfig.findUnique({ where: { id: "default" } });
    return c ? toPayConfig(c) : DEFAULT_PAY_CONFIG;
}

/** Xodim kartalari (ism/rasm Humo ID profilidan), uid bo'yicha. */
export async function loadWorkerCards(users: ReportUser[]): Promise<Map<string, WorkerCard>> {
    const humoIds = [...new Set(users.map((u) => u.humoId).filter(Boolean))];
    const profiles = humoIds.length
        ? await prisma.userProfile.findMany({
              where: { humoId: { in: humoIds } },
              select: { humoId: true, name: true, firstName: true, lastName: true, username: true, image: true },
          })
        : [];
    const byHumo = new Map<string, WorkerProfileLite>();
    for (const { humoId, ...p } of profiles) if (humoId) byHumo.set(humoId, p);
    return new Map(users.map((u) => [u.id, buildWorkerCard(u, byHumo.get(u.humoId) ?? null)]));
}

/** Sotuv SANASI uchun Prisma filtri: "all" uchun chegara yo'q. */
export function dateWhere(range: PeriodRange) {
    return range.start ? { gte: range.start, lte: range.end } : undefined;
}

/** Aniq VAQTLI yozuvlar (AusActivity.createdAt) uchun — chegara Toshkent yarim tuni. */
export function instantWhere(range: PeriodRange) {
    return range.start ? { gte: tashkentInstant(range.start), lte: tashkentInstant(range.end) } : undefined;
}

/** Davr hisoboti: faol xodimlar + ko'rsatkichlar, o'rin tartibida. */
export async function loadReport(period: string) {
    const range = periodRange(period);
    const when = dateWhere(range);
    const [users, sales, activity, config, fx] = await Promise.all([
        prisma.ausUser.findMany({ where: { active: true }, select: USER_SELECT }),
        prisma.ausSale.findMany({ where: { soldAt: when } }),
        prisma.ausActivity.findMany({ where: { createdAt: instantWhere(range) }, select: { ausUserId: true, type: true, createdAt: true } }),
        loadPayConfig(),
        getUsdUzsRate(),
    ]);
    const cards = await loadWorkerCards(users);
    const stats = buildReportRows({ uids: users.map((u) => u.id), sales, activity, rate: fx.rate, config, periodKey: range.key });
    const rows = users
        .map((u) => ({ ...cards.get(u.id)!, recruitedById: u.recruitedById, ...stats[u.id] }))
        .sort((a, b) => a.rank - b.rank);
    return { range, config, users, cards, rows };
}

/** Oylik maoshlar ro'yxati (monthKey = "YYYY-MM"). To'langanlari saqlangan snapshot'dan. */
export async function loadPayouts(monthKey: string) {
    const range = periodRange(monthKey);
    const [users, sales, config, fx, yearPayouts] = await Promise.all([
        prisma.ausUser.findMany({ select: { ...USER_SELECT, active: true } }),
        prisma.ausSale.findMany({ where: { soldAt: dateWhere(range) } }),
        loadPayConfig(),
        getUsdUzsRate(),
        prisma.ausPayout.findMany({ where: { status: "PAID", periodKey: { startsWith: `${range.key.slice(0, 4)}-` } } }),
    ]);

    const paid: Record<string, PaidSnapshot> = {};
    const priorYearPaid: Record<string, number> = {};
    for (const p of yearPayouts) {
        if (p.periodKey === range.key) {
            paid[p.ausUserId] = {
                base: Number(p.base),
                commission: Number(p.commission),
                bonus: Number(p.bonus),
                total: Number(p.total),
                paidAt: p.paidAt,
            };
        } else {
            priorYearPaid[p.ausUserId] = (priorYearPaid[p.ausUserId] ?? 0) + Number(p.total);
        }
    }

    const cards = await loadWorkerCards(users);
    const rows = buildPayoutRows({
        activeUids: users.filter((u) => u.active).map((u) => u.id),
        sales,
        rate: fx.rate,
        config,
        paid,
        priorYearPaid,
    })
        .map((r) => ({ ...r, displayName: cards.get(r.uid)?.displayName ?? "O'chirilgan xodim", currency: config.currency }))
        .sort((a, b) => b.total - a.total);
    return { range, rate: fx.rate, rows };
}
