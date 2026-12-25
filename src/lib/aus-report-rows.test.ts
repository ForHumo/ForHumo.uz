import { describe, test, expect } from "vitest";
import { buildReportRows, compactTrend } from "./aus-report-rows";
import { DEFAULT_PAY_CONFIG } from "./aus-pay";

const sale = { buyerPct: 0.15, listerPct: 0.1, recruiterPct: 0.01, listerAgentId: null as string | null, recruiterAgentId: null as string | null };
const input = {
  uids: ["a", "b", "z"],
  sales: [
    { ...sale, commission: 500, currency: "USD", buyerAgentId: "a" },
    { ...sale, commission: 1200000, currency: "UZS", buyerAgentId: "a", listerAgentId: "b" },
  ],
  activity: [{ ausUserId: "z", type: "SEND" as const, createdAt: new Date("2026-12-05T10:00:00Z") }],
  rate: 12000,
  config: DEFAULT_PAY_CONFIG,
};

describe("buildReportRows", () => {
  test("so'm va dollar alohida; saralash uchun USD jami", () => {
    const r = buildReportRows({ ...input, periodKey: "2026-12" });
    expect(r.a.commission).toEqual({ usd: 500, uzs: 1200000 });
    expect(r.a.earned).toEqual({ usd: 75, uzs: 180000 });
    expect(r.a.commissionUsd).toBe(600);
    expect(r.b).toMatchObject({ salesCount: 1, commission: { usd: 0, uzs: 1200000 }, earned: { usd: 0, uzs: 120000 } });
  });
  test("o'rin va bonus; sotuvsiz ishchi bonus olmaydi, yuborishi ko'rinadi", () => {
    const r = buildReportRows({ ...input, periodKey: "2026-12" });
    expect(r.a).toMatchObject({ rank: 1, bonusUzs: 1000000 });
    expect(r.b).toMatchObject({ rank: 2, bonusUzs: 500000 });
    expect(r.z).toMatchObject({ rank: 3, bonusUzs: 0, sends: 1, callsCount: 0, lastActivityAt: "2026-12-05T10:00:00.000Z" });
  });
  test("oylik bo'lmagan davrda bonus yo'q, o'rin bor", () => {
    expect(buildReportRows({ ...input, periodKey: "today" }).a).toMatchObject({ rank: 1, bonusUzs: 0 });
  });
});

describe("compactTrend", () => {
  const days = (n: number) => Array.from({ length: n }, (_, i) => ({ day: new Date(Date.UTC(2026, 0, 1 + i)).toISOString().slice(0, 10), count: 1 }));
  test("qisqa davr kunma-kun qoladi", () => {
    expect(compactTrend(days(31))).toHaveLength(31);
  });
  test("uzun davr oylarga yig'iladi, jami o'zgarmaydi", () => {
    const out = compactTrend(days(90));
    expect(out).toEqual([{ day: "2026-01", count: 31 }, { day: "2026-02", count: 28 }, { day: "2026-03", count: 31 }]);
  });
});
