import { describe, test, expect } from "vitest";
import { validateSaleInput, buildSaleData } from "./aus-sales";

describe("validateSaleInput", () => {
  test("komissiya 0 → xato", () => {
    expect(
      validateSaleInput({ saleAmount: 50000, commission: 0, currency: "USD", buyerAgentId: "b" }),
    ).toEqual({ error: "commission_invalid" });
  });

  test("to'g'ri kirish", () => {
    const r = validateSaleInput({
      saleAmount: 50000,
      commission: 500,
      currency: "USD",
      buyerAgentId: "b",
      soldAt: "2026-12-18",
    });
    expect(r).toMatchObject({
      commission: 500,
      currency: "USD",
      buyerAgentId: "b",
      listerAgentId: null,
    });
  });
});

describe("buildSaleData", () => {
  test("stavkalar + taklifchi nusxalanadi", () => {
    const d = buildSaleData(
      {
        saleAmount: 50000,
        commission: 500,
        currency: "USD",
        buyerAgentId: "b",
        listerAgentId: null,
        listingId: null,
        buyerId: null,
        note: null,
        soldAt: new Date("2026-12-18"),
      },
      "rec",
      "abduvoris",
    );
    expect(d).toMatchObject({
      buyerPct: 0.15,
      listerPct: 0.1,
      recruiterPct: 0.01,
      recruiterAgentId: "rec",
      createdBy: "abduvoris",
    });
  });

  test("admin o'zgartirgan stavkalar yangi sotuvga yoziladi", () => {
    const input = {
      saleAmount: 1, commission: 1, currency: "USD" as const, buyerAgentId: "b", listerAgentId: null,
      listingId: null, buyerId: null, note: null, soldAt: new Date(),
    };
    expect(buildSaleData(input, null, "abduvoris", { buyer: 0.2, lister: 0.12, recruiter: 0.02 })).toMatchObject({
      buyerPct: 0.2,
      listerPct: 0.12,
      recruiterPct: 0.02,
    });
  });

  test("taklifchi == buyer bo'lsa null", () => {
    const d = buildSaleData(
      {
        saleAmount: 1,
        commission: 1,
        currency: "USD",
        buyerAgentId: "b",
        listerAgentId: null,
        listingId: null,
        buyerId: null,
        note: null,
        soldAt: new Date(),
      },
      "b",
      "abduvoris",
    );
    expect(d.recruiterAgentId).toBeNull();
  });
});

describe("sotuv sanasi", () => {
  const base = { saleAmount: 50000, commission: 500, currency: "USD", buyerAgentId: "a" };
  const now = new Date("2026-12-25T20:30:00Z"); // Toshkentda 26-dekabr 01:30
  test("kelajakdagi sana rad etiladi, Toshkentdagi bugun qabul qilinadi", () => {
    expect(validateSaleInput({ ...base, soldAt: "2026-12-27" }, now)).toEqual({ error: "soldAt_future" });
    expect(validateSaleInput({ ...base, soldAt: "2026-12-26" }, now)).toMatchObject({ soldAt: new Date("2026-12-26") });
  });
  test("sana berilmasa Toshkentdagi bugun yoziladi", () => {
    expect(validateSaleInput(base, now)).toMatchObject({ soldAt: new Date("2026-12-26") });
  });
});
