import { describe, test, expect } from "vitest";
import { anonymizeStats, buildInsightPrompt, insightLabels, normalizeInsight, restoreNames, type WorkerStat } from "./aus-ai-insight";

const workers: WorkerStat[] = [
  { displayName: "Alisher Valiyev", username: "alisher", humoId: "UZ1111111", sends: 3, salesCount: 1, commissionUsd: 200 },
  { displayName: "Bek", username: "bek", humoId: "UZ2222222", sends: 9, salesCount: 3, commissionUsd: 800 },
];

describe("anonymizeStats", () => {
  test("Ishchi N yorliqlari, komissiya bo'yicha", () => {
    const out = anonymizeStats(workers);
    expect(out[0]).toEqual({ label: "Ishchi 1", sends: 9, sales: 3, commission: 800 });
    expect(out[1]).toEqual({ label: "Ishchi 2", sends: 3, sales: 1, commission: 200 });
  });
  test("chiqishda ism/username/humoId va ortiqcha maydon yo'q", () => {
    const leaky = workers.map((w) => ({ ...w, phone: "+998901234567", clientName: "Mijoz Karim" }));
    const blob = JSON.stringify(anonymizeStats(leaky));
    expect(blob).not.toMatch(/Alisher|alisher|UZ1111111|Bek|bek|UZ2222222|998901234567|Karim/);
  });
});

describe("buildInsightPrompt", () => {
  test("anon yorliqlar bor, ism yo'q", () => {
    const p = buildInsightPrompt(anonymizeStats(workers));
    expect(p).toContain("Ishchi 1");
    expect(p).not.toMatch(/Alisher|UZ1111111/);
  });
});

describe("restoreNames", () => {
  const labels = insightLabels(workers);
  test("yorliqlar anonymizeStats bilan bir xil tartibda ismga qaytadi", () => {
    expect(labels).toEqual({ "Ishchi 1": "Bek", "Ishchi 2": "Alisher Valiyev" });
    const r = restoreNames({ summary: "Ishchi 1 yaxshi, Ishchi 2 sust", topLabel: "Ishchi 1", lowLabel: "Ishchi 2", tips: ["Ishchi 2 ko'proq yuborsin"] }, labels);
    expect(r).toEqual({ summary: "Bek yaxshi, Alisher Valiyev sust", topLabel: "Bek", lowLabel: "Alisher Valiyev", tips: ["Alisher Valiyev ko'proq yuborsin"] });
  });
  test("Ishchi 12 ni Ishchi 1 deb almashtirmaydi", () => {
    expect(restoreNames({ summary: "Ishchi 12", topLabel: "", lowLabel: "", tips: [] }, labels).summary).toBe("Ishchi 12");
  });
});

describe("normalizeInsight", () => {
  test("to'liq bo'lmagan AI javobi sahifani yiqitmaydi", () => {
    expect(normalizeInsight({ summary: "Yaxshi", tips: "bitta" })).toEqual({ summary: "Yaxshi", topLabel: "", lowLabel: "", tips: [] });
    expect(normalizeInsight({ summary: "A", tips: ["x", 5, ""] })?.tips).toEqual(["x"]);
  });
  test("xulosa yo'q bo'lsa null", () => {
    expect(normalizeInsight({ tips: ["x"] })).toBeNull();
    expect(normalizeInsight(null)).toBeNull();
  });
});
