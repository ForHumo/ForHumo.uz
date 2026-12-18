import { describe, test, expect } from "vitest";
import { saleShares, aggregateSalaries } from "./aus-commission";

describe("saleShares", () => {
  test("uch rol alohida agentlar", () => {
    const s = saleShares({
      commission: 500,
      buyerPct: 0.15,
      listerPct: 0.1,
      recruiterPct: 0.01,
      buyerAgentId: "b",
      listerAgentId: "l",
      recruiterAgentId: "r",
    });
    expect(s).toEqual({ b: 75, l: 50, r: 5 });
  });

  test("bitta xodim ikkala rolda → 25%", () => {
    const s = saleShares({
      commission: 500,
      buyerPct: 0.15,
      listerPct: 0.1,
      recruiterPct: 0.01,
      buyerAgentId: "x",
      listerAgentId: "x",
      recruiterAgentId: null,
    });
    expect(s).toEqual({ x: 125 });
  });

  test("taklifchisi yo'q → +1% yo'q", () => {
    const s = saleShares({
      commission: 500,
      buyerPct: 0.15,
      listerPct: 0.1,
      recruiterPct: 0.01,
      buyerAgentId: "b",
      listerAgentId: null,
      recruiterAgentId: null,
    });
    expect(s).toEqual({ b: 75 });
  });
});

describe("aggregateSalaries", () => {
  test("ikki bitim bo'yicha yig'indi", () => {
    const out = aggregateSalaries([
      {
        commission: 500,
        buyerPct: 0.15,
        listerPct: 0.1,
        recruiterPct: 0.01,
        buyerAgentId: "b",
        listerAgentId: "l",
        recruiterAgentId: "r",
      },
      {
        commission: 1000,
        buyerPct: 0.15,
        listerPct: 0.1,
        recruiterPct: 0.01,
        buyerAgentId: "l",
        listerAgentId: null,
        recruiterAgentId: null,
      },
    ]);
    expect(out).toEqual({ b: 75, l: 50 + 150, r: 5 });
  });
});
