// AUS Realtor — davr oralig'i, bellashuv reytingi va oylik maosh hisobi (sof funksiyalar, DB'siz).
// Davr chegaralari — kalendar kunlari (UTC yarim tun; sotuv sanasi ham shunday saqlanadi). "Bugun" Toshkent bo'yicha.
import { AUS_RATES, aggregateSalaries } from "./aus-commission";
import { convertAusPrice } from "./aus-currency";
import { toTashkent } from "./aus-date";

export type PeriodPreset = "today" | "week" | "month" | "lastmonth" | "year" | "all";
export interface PeriodRange { key: string; start: Date | null; end: Date }

const DAY_MS = 86_400_000;
const MONTH_RE = /^(\d{4})-(0[1-9]|1[0-2])$/;
const SPAN_RE = /^(\d{4}-\d{2}-\d{2})\.\.(\d{4}-\d{2}-\d{2})$/;

/** "2026-12" ko'rinishidagi oylik davr kalitimi (to'lov va bonus faqat oylik davrda). */
export function isMonthKey(key: string): boolean {
  return MONTH_RE.test(key);
}

function monthRange(y: number, m: number): PeriodRange {
  const start = new Date(Date.UTC(y, m, 1));
  return { key: start.toISOString().slice(0, 7), start, end: new Date(Date.UTC(y, m + 1, 1) - 1) };
}

function parseDay(s: string): number | null {
  const t = Date.parse(`${s}T00:00:00.000Z`);
  // "2026-02-31" kabi yo'q sana boshqa kunga surilmasin
  return Number.isFinite(t) && new Date(t).toISOString().slice(0, 10) === s ? t : null;
}

/** Preset, "YYYY-MM" yoki "YYYY-MM-DD..YYYY-MM-DD" → oraliq. Noma'lum qiymat → shu oy. */
export function periodRange(period: string, now: Date = new Date()): PeriodRange {
  const local = toTashkent(now);
  const y = local.getUTCFullYear();
  const m = local.getUTCMonth();
  const today = Date.UTC(y, m, local.getUTCDate());
  const endOfToday = new Date(today + DAY_MS - 1);

  if (period === "all") return { key: "all", start: null, end: endOfToday };
  if (period === "today") return { key: "today", start: new Date(today), end: endOfToday };
  if (period === "week") {
    const sinceMonday = (local.getUTCDay() + 6) % 7;
    return { key: "week", start: new Date(today - sinceMonday * DAY_MS), end: endOfToday };
  }
  if (period === "year") return { key: "year", start: new Date(Date.UTC(y, 0, 1)), end: endOfToday };
  if (period === "lastmonth") return monthRange(y, m - 1);

  const month = MONTH_RE.exec(period);
  if (month) return monthRange(Number(month[1]), Number(month[2]) - 1);

  const span = SPAN_RE.exec(period);
  if (span) {
    const a = parseDay(span[1]);
    const b = parseDay(span[2]);
    if (a !== null && b !== null) {
      const [from, to] = a <= b ? [a, b] : [b, a];
      const day = (t: number) => new Date(t).toISOString().slice(0, 10);
      return { key: `${day(from)}..${day(to)}`, start: new Date(from), end: new Date(to + DAY_MS - 1) };
    }
  }
  return monthRange(y, m);
}

export interface PayoutInput {
  base: number;
  commission: number;
  bonus: number;
  annualCap?: number | null;
  priorYearPaid?: number;
}

/** Jami maosh. Hamma qiymat BITTA valyutada bo'lishi shart. Yillik limit faqat total'ni kamaytiradi. */
export function computePayout({ base, commission, bonus, annualCap, priorYearPaid = 0 }: PayoutInput) {
  let total = base + commission + bonus;
  if (annualCap != null) total = Math.max(0, Math.min(total, annualCap - priorYearPaid));
  return { base, commission, bonus, total };
}

export type Bonuses = [number, number, number];

/** Komissiya, teng bo'lsa sotuvlar soni bo'yicha o'rin. Nol komissiyaga bonus yo'q. */
export function rankPeriod(
  rows: { uid: string; commission: number; salesCount: number }[],
  bonuses: Bonuses,
): Record<string, { rank: number; bonus: number }> {
  const out: Record<string, { rank: number; bonus: number }> = {};
  [...rows]
    .sort((a, b) => b.commission - a.commission || b.salesCount - a.salesCount)
    .forEach((r, i) => {
      out[r.uid] = { rank: i + 1, bonus: r.commission > 0 ? bonuses[i] ?? 0 : 0 };
    });
  return out;
}

// ── Maosh sozlamasi ──
export interface PayConfig {
  baseSalary: number;
  buyerRate: number;
  listerRate: number;
  recruiterRate: number;
  annualCap: number | null;
  bonus1: number;
  bonus2: number;
  bonus3: number;
  currency: "UZS";
  periodType: "MONTHLY";
}

export const DEFAULT_PAY_CONFIG: PayConfig = {
  baseSalary: 0,
  buyerRate: AUS_RATES.buyer,
  listerRate: AUS_RATES.lister,
  recruiterRate: AUS_RATES.recruiter,
  annualCap: null,
  bonus1: 1_000_000,
  bonus2: 500_000,
  bonus3: 250_000,
  currency: "UZS",
  periodType: "MONTHLY",
};

const MAX_MONEY = 1e13; // Decimal(18,2) sig'imidan ancha past

/** Admin yuborgan sozlamani tekshiradi. Pul >= 0, stavka 0..1, stavkalar yig'indisi <= 1. */
export function validatePayConfig(raw: unknown): PayConfig | { error: string } {
  if (!raw || typeof raw !== "object") return { error: "invalid_body" };
  const b = raw as Record<string, unknown>;
  const num = (k: string, max: number) => {
    const v = b[k];
    return typeof v === "number" && Number.isFinite(v) && v >= 0 && v <= max ? v : null;
  };
  const baseSalary = num("baseSalary", MAX_MONEY);
  const bonus1 = num("bonus1", MAX_MONEY);
  const bonus2 = num("bonus2", MAX_MONEY);
  const bonus3 = num("bonus3", MAX_MONEY);
  if (baseSalary === null || bonus1 === null || bonus2 === null || bonus3 === null) return { error: "money_invalid" };

  const buyerRate = num("buyerRate", 1);
  const listerRate = num("listerRate", 1);
  const recruiterRate = num("recruiterRate", 1);
  if (buyerRate === null || listerRate === null || recruiterRate === null) return { error: "rate_invalid" };
  if (buyerRate + listerRate + recruiterRate > 1) return { error: "rate_sum_invalid" };

  const annualCap = b.annualCap == null ? null : num("annualCap", MAX_MONEY);
  if (b.annualCap != null && annualCap === null) return { error: "cap_invalid" };
  if (b.periodType !== "MONTHLY") return { error: "period_invalid" };
  if (b.currency !== "UZS") return { error: "currency_invalid" };

  return { baseSalary, buyerRate, listerRate, recruiterRate, annualCap, bonus1, bonus2, bonus3, currency: "UZS", periodType: "MONTHLY" };
}

// ── Oylik to'lovlar ro'yxati ──
export interface PaySale {
  commission: number;
  currency: string;
  buyerPct: number;
  listerPct: number;
  recruiterPct: number;
  buyerAgentId: string;
  listerAgentId: string | null;
  recruiterAgentId: string | null;
  createdAt?: Date;
}

/** Bitim qatnashchilari (mijoz + uy rieltori): har biriga bitim komissiyasi va 1 sotuv. */
export function brokerStats(sales: PaySale[], toAmount: (s: PaySale) => number) {
  const out: Record<string, { commission: number; salesCount: number }> = {};
  for (const s of sales) {
    const amount = toAmount(s);
    for (const uid of new Set([s.buyerAgentId, s.listerAgentId])) {
      if (!uid) continue;
      const r = (out[uid] ??= { commission: 0, salesCount: 0 });
      r.commission += amount;
      r.salesCount++;
    }
  }
  return out;
}

/** Bellashuv o'rinlari — hisobot va to'lov AYNAN shu bitta hisobdan foydalanadi. Mezon: USD'ga keltirilgan komissiya. */
export function rankWorkers(activeUids: string[], sales: PaySale[], rate: number, bonuses: Bonuses) {
  const stats = brokerStats(sales, (s) => convertAusPrice(s.commission, s.currency, "USD", rate) ?? 0);
  return rankPeriod(
    activeUids.map((uid) => ({ uid, commission: stats[uid]?.commission ?? 0, salesCount: stats[uid]?.salesCount ?? 0 })),
    bonuses,
  );
}

export interface PaidSnapshot { base: number; commission: number; bonus: number; total: number; paidAt: Date | null }
export interface PayoutRow extends PaidSnapshot {
  uid: string;
  status: "PENDING" | "PAID";
  lateCommission: number; // to'langandan KEYIN shu oyga kiritilgan sotuvlardan ulush — total'ga kirmagan
}

/**
 * Oy bo'yicha maoshlar (so'mda). To'langan yozuv saqlangan holicha qaytadi — qayta hisoblanmaydi.
 * Nofaol xodim faqat topgan ulushini oladi (baza va bonussiz).
 */
export function buildPayoutRows(input: {
  activeUids: string[];
  sales: PaySale[];
  rate: number;
  config: PayConfig;
  paid: Record<string, PaidSnapshot>;
  priorYearPaid: Record<string, number>;
}): PayoutRow[] {
  const { activeUids, sales, rate, config, paid, priorYearPaid } = input;
  const inUzs = sales.map((s) => ({ ...s, commission: convertAusPrice(s.commission, s.currency, config.currency, rate) ?? 0 }));
  const earned = aggregateSalaries(inUzs);
  const ranks = rankWorkers(activeUids, sales, rate, [config.bonus1, config.bonus2, config.bonus3]);
  const active = new Set(activeUids);

  return [...new Set([...activeUids, ...Object.keys(earned), ...Object.keys(paid)])].map((uid) => {
    const snap = paid[uid];
    if (snap) {
      const late = snap.paidAt ? inUzs.filter((s) => s.createdAt && s.createdAt > snap.paidAt!) : [];
      return { uid, ...snap, status: "PAID" as const, lateCommission: Math.round(aggregateSalaries(late)[uid] ?? 0) };
    }
    const pay = computePayout({
      base: active.has(uid) ? config.baseSalary : 0,
      commission: Math.round(earned[uid] ?? 0),
      bonus: ranks[uid]?.bonus ?? 0,
      annualCap: config.annualCap,
      priorYearPaid: priorYearPaid[uid] ?? 0,
    });
    return { uid, ...pay, status: "PENDING" as const, paidAt: null, lateCommission: 0 };
  });
}
