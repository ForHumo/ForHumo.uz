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
