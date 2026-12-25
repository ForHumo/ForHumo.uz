// AUS Realtor — hisobot qatorlari (sof). Leaderboard, CSV, ishchi kartasi va AI tahlil shu bitta hisobdan oladi.
import { aggregateActivity, type ActivityRow } from "./aus-activity";
import { aggregateSalaries } from "./aus-commission";
import { convertAusPrice, listingCurToCode } from "./aus-currency";
import { brokerStats, isMonthKey, rankWorkers, type PayConfig, type PaySale } from "./aus-pay";

/** So'm va dollar ALOHIDA — ko'rsatishda kurs bilan qo'shib yuborilmaydi. */
export interface Money2 { usd: number; uzs: number }

export interface ReportStats {
  sends: number;
  callsCount: number;
  salesCount: number;
  commission: Money2;
  earned: Money2;
  commissionUsd: number; // USD'ga keltirilgan jami — faqat saralash/diagramma uchun
  earnedUsd: number;
  rank: number;
  bonusUzs: number;
  lastActivityAt: string | null;
}

export function buildReportRows(input: {
  uids: string[];
  sales: PaySale[];
  activity: ActivityRow[];
  rate: number;
  config: PayConfig;
  periodKey: string;
}): Record<string, ReportStats> {
  const { uids, sales, activity, rate, config, periodKey } = input;
  const usdSales = sales.filter((s) => listingCurToCode(s.currency) === "USD");
  const uzsSales = sales.filter((s) => listingCurToCode(s.currency) === "UZS");
  const toUsd = (s: PaySale) => convertAusPrice(s.commission, s.currency, "USD", rate) ?? 0;

  const act = aggregateActivity(activity);
  const all = brokerStats(sales, toUsd);
  const commUsd = brokerStats(usdSales, (s) => s.commission);
  const commUzs = brokerStats(uzsSales, (s) => s.commission);
  const earnUsd = aggregateSalaries(usdSales);
  const earnUzs = aggregateSalaries(uzsSales);
  const earnAll = aggregateSalaries(sales.map((s) => ({ ...s, commission: toUsd(s) })));
  // Bonus oylik to'lanadi — boshqa davrda ko'rsatilsa, to'lanmaydigan pul va'da qilingan bo'lardi.
  const ranks = rankWorkers(uids, sales, rate, isMonthKey(periodKey) ? [config.bonus1, config.bonus2, config.bonus3] : [0, 0, 0]);

  return Object.fromEntries(
    uids.map((uid) => [
      uid,
      {
        sends: act[uid]?.sends ?? 0,
        callsCount: act[uid]?.calls ?? 0,
        salesCount: all[uid]?.salesCount ?? 0,
        commission: { usd: commUsd[uid]?.commission ?? 0, uzs: commUzs[uid]?.commission ?? 0 },
        earned: { usd: earnUsd[uid] ?? 0, uzs: earnUzs[uid] ?? 0 },
        commissionUsd: all[uid]?.commission ?? 0,
        earnedUsd: earnAll[uid] ?? 0,
        rank: ranks[uid].rank,
        bonusUzs: ranks[uid].bonus,
        lastActivityAt: act[uid]?.lastAt?.toISOString() ?? null,
      },
    ]),
  );
}

/** Uzun davr (62 kundan ko'p) diagrammaga sig'maydi — oylarga yig'iladi ("YYYY-MM"). */
export function compactTrend(trend: { day: string; count: number }[]): { day: string; count: number }[] {
  if (trend.length <= 62) return trend;
  const byMonth = new Map<string, number>();
  for (const t of trend) byMonth.set(t.day.slice(0, 7), (byMonth.get(t.day.slice(0, 7)) ?? 0) + t.count);
  return [...byMonth].map(([day, count]) => ({ day, count }));
}
