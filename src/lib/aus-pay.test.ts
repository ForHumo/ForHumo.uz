import { describe, test, expect } from "vitest";
import { periodRange, computePayout, rankPeriod, buildPayoutRows, isMonthKey, validatePayConfig, DEFAULT_PAY_CONFIG } from "./aus-pay";

const iso = (d: Date | null) => d?.toISOString();

describe("periodRange", () => {
  const now = new Date("2026-12-25T12:00:00Z"); // juma
  test("month → oy boshidan, key YYYY-MM", () => {
    const r = periodRange("month", now);
    expect(r.key).toBe("2026-12");
    expect(iso(r.start)).toBe("2026-12-01T00:00:00.000Z");
  });
  test("lastmonth → oldingi oy to'liq", () => {
    const r = periodRange("lastmonth", now);
    expect(r.key).toBe("2026-11");
    expect(iso(r.start)?.slice(0, 10)).toBe("2026-11-01");
    expect(iso(r.end)).toBe("2026-11-30T23:59:59.999Z");
  });
  test("yanvarda lastmonth → o'tgan yil dekabri", () => {
    expect(periodRange("lastmonth", new Date("2027-01-05T00:00:00Z")).key).toBe("2026-12");
  });
  test("YYYY-MM kaliti o'sha oy", () => {
    const r = periodRange("2026-10", now);
    expect(r.key).toBe("2026-10");
    expect(iso(r.start)?.slice(0, 10)).toBe("2026-10-01");
    expect(iso(r.end)?.slice(0, 10)).toBe("2026-10-31");
  });
  test("today / week (dushanbadan) / year", () => {
    expect(iso(periodRange("today", now).start)).toBe("2026-12-25T00:00:00.000Z");
    expect(iso(periodRange("week", now).start)).toBe("2026-12-21T00:00:00.000Z");
    expect(iso(periodRange("week", new Date("2026-12-27T12:00:00Z")).start)).toBe("2026-12-21T00:00:00.000Z"); // yakshanba
    expect(iso(periodRange("year", now).start)).toBe("2026-01-01T00:00:00.000Z");
  });
  test("Toshkentda yarim tundan keyin yangi kun boshlanadi", () => {
    const night = new Date("2026-12-31T20:00:00Z"); // Toshkentda 1-yanvar 01:00
    expect(periodRange("today", night).start?.toISOString()).toBe("2027-01-01T00:00:00.000Z");
    expect(periodRange("month", night).key).toBe("2027-01");
  });
  test("ixtiyoriy oraliq ikkala kunni ham to'liq oladi", () => {
    const r = periodRange("2026-12-03..2026-12-05", now);
    expect(iso(r.start)).toBe("2026-12-03T00:00:00.000Z");
    expect(iso(r.end)).toBe("2026-12-05T23:59:59.999Z");
  });
  test("teskari oraliq to'g'rilanadi", () => {
    expect(periodRange("2026-12-05..2026-12-03", now).key).toBe("2026-12-03..2026-12-05");
  });
  test("all → start null", () => {
    expect(periodRange("all", now).start).toBeNull();
  });
  test("noto'g'ri qiymat → shu oy", () => {
    for (const p of ["", "2026-13", "xato", "2026-02-31..2026-03-01"]) expect(periodRange(p, now).key).toBe("2026-12");
  });
  test("isMonthKey", () => {
    expect(isMonthKey("2026-12")).toBe(true);
    for (const k of ["2026-13", "2026-00", "today", "2026-12-01"]) expect(isMonthKey(k)).toBe(false);
  });
});

describe("computePayout", () => {
  test("baza + komissiya + bonus", () => {
    expect(computePayout({ base: 1000000, commission: 500000, bonus: 250000 }))
      .toEqual({ base: 1000000, commission: 500000, bonus: 250000, total: 1750000 });
  });
  test("yillik limit total'ni clamp qiladi", () => {
    expect(computePayout({ base: 0, commission: 800000, bonus: 0, annualCap: 1000000, priorYearPaid: 600000 }).total).toBe(400000);
  });
  test("limit oshib ketgan → 0, manfiy emas", () => {
    expect(computePayout({ base: 0, commission: 500000, bonus: 0, annualCap: 1000000, priorYearPaid: 1200000 }).total).toBe(0);
  });
});

describe("rankPeriod", () => {
  const B: [number, number, number] = [1000000, 500000, 250000];
  test("komissiya bo'yicha 1-2-3 bonus", () => {
    const out = rankPeriod(
      [{ uid: "a", commission: 300, salesCount: 2 }, { uid: "b", commission: 500, salesCount: 1 }, { uid: "c", commission: 100, salesCount: 1 }], B);
    expect(out.b).toEqual({ rank: 1, bonus: 1000000 });
    expect(out.a).toEqual({ rank: 2, bonus: 500000 });
    expect(out.c).toEqual({ rank: 3, bonus: 250000 });
  });
  test("nol komissiyali ishchi bonus olmaydi", () => {
    const out = rankPeriod([{ uid: "z", commission: 0, salesCount: 0 }, { uid: "a", commission: 100, salesCount: 1 }], B);
    expect(out.a).toEqual({ rank: 1, bonus: 1000000 });
    expect(out.z).toEqual({ rank: 2, bonus: 0 });
  });
  test("teng komissiyada ko'p sotgan yuqorida; 4-o'ringa bonus yo'q", () => {
    const row = (uid: string, salesCount: number) => ({ uid, commission: 100, salesCount });
    const out = rankPeriod([row("a", 1), row("b", 4), row("c", 3), row("d", 2)], B);
    expect(out.b.rank).toBe(1);
    expect(out.a).toEqual({ rank: 4, bonus: 0 });
  });
});

describe("buildPayoutRows", () => {
  const sale = { buyerPct: 0.15, listerPct: 0.1, recruiterPct: 0.01, listerAgentId: null, recruiterAgentId: null };
  const config = { ...DEFAULT_PAY_CONFIG, baseSalary: 2000000 };
  const base = { rate: 12000, config, paid: {}, priorYearPaid: {} };

  test("dollar va so'm sotuvlari bitta valyutaga (so'm) o'giriladi, xom qo'shilmaydi", () => {
    const [r] = buildPayoutRows({
      ...base, activeUids: ["a"],
      sales: [{ ...sale, commission: 500, currency: "USD", buyerAgentId: "a" }, { ...sale, commission: 1000000, currency: "UZS", buyerAgentId: "a" }],
    });
    // 500$ * 12000 * 15% = 900 000; 1 000 000 * 15% = 150 000
    expect(r).toMatchObject({ base: 2000000, commission: 1050000, bonus: 1000000, total: 4050000, status: "PENDING" });
  });
  test("to'langan yozuv qayta hisoblanmaydi", () => {
    const paidAt = new Date("2026-12-10T00:00:00Z");
    const [r] = buildPayoutRows({
      ...base, activeUids: ["a"], sales: [{ ...sale, commission: 500, currency: "USD", buyerAgentId: "a" }],
      paid: { a: { base: 1, commission: 2, bonus: 3, total: 6, paidAt } },
    });
    expect(r).toMatchObject({ base: 1, commission: 2, bonus: 3, total: 6, status: "PAID", paidAt });
  });
  test("to'langandan keyin kiritilgan sotuv ulushi alohida ko'rsatiladi (jim yo'qolmaydi)", () => {
    const paidAt = new Date("2026-12-10T00:00:00Z");
    const s = { ...sale, commission: 1000000, currency: "UZS", buyerAgentId: "a" };
    const [r] = buildPayoutRows({
      ...base, activeUids: ["a"],
      sales: [{ ...s, createdAt: new Date("2026-12-05T00:00:00Z") }, { ...s, createdAt: new Date("2026-12-12T00:00:00Z") }],
      paid: { a: { base: 0, commission: 150000, bonus: 0, total: 150000, paidAt } },
    });
    expect(r).toMatchObject({ total: 150000, lateCommission: 150000 });
  });
  test("ishdan chiqqan xodim: topgan ulushi chiqadi, lekin baza va bonussiz", () => {
    const rows = buildPayoutRows({ ...base, activeUids: ["a"], sales: [{ ...sale, commission: 500, currency: "USD", buyerAgentId: "x" }] });
    expect(rows.find((r) => r.uid === "x")).toMatchObject({ base: 0, commission: 900000, bonus: 0, total: 900000 });
    expect(rows.find((r) => r.uid === "a")).toMatchObject({ commission: 0, bonus: 0, total: 2000000 });
  });
  test("yillik limit shu yil to'langanini hisobga oladi", () => {
    const [r] = buildPayoutRows({ ...base, activeUids: ["a"], sales: [], config: { ...config, annualCap: 3000000 }, priorYearPaid: { a: 2500000 } });
    expect(r.total).toBe(500000);
  });
});

describe("validatePayConfig", () => {
  test("to'g'ri qiymatlar qabul qilinadi; bo'sh limit = null", () => {
    const { ...cfg } = DEFAULT_PAY_CONFIG;
    expect(validatePayConfig({ ...cfg, baseSalary: 5, annualCap: null })).toMatchObject({ baseSalary: 5, annualCap: null });
  });
  test("manfiy, 1 dan katta stavka, son emas, boshqa davr rad etiladi", () => {
    const bad = [{ baseSalary: -1 }, { buyerRate: 1.5 }, { bonus1: "abc" }, { bonus2: null }, { annualCap: -5 }, { periodType: "WEEKLY" }, { baseSalary: 1e17 }];
    for (const b of bad) expect(validatePayConfig({ ...DEFAULT_PAY_CONFIG, ...b })).toHaveProperty("error");
    expect(validatePayConfig(null)).toHaveProperty("error");
  });
  test("stavkalar yig'indisi 100% dan oshmaydi", () => {
    expect(validatePayConfig({ ...DEFAULT_PAY_CONFIG, buyerRate: 0.6, listerRate: 0.5 })).toHaveProperty("error");
  });
});
