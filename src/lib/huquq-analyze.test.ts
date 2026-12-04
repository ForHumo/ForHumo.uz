import { describe, it, expect } from "vitest";
import { buildAnalysis, HUQUQ_ANALYZE_PROMPT, QUICK_CATEGORY_IDS } from "./huquq-analyze";
import { parseAnalyzeBody } from "./huquq-validate";

describe("parseAnalyzeBody", () => {
  it("rasm ham, matn ham bo'lmasa rad etiladi", () => {
    expect(parseAnalyzeBody({}).ok).toBe(false);
    expect(parseAnalyzeBody({ text: "   " }).ok).toBe(false);
    expect(parseAnalyzeBody(null).ok).toBe(false);
  });
  it("faqat matn yetarli, 2000 belgida kesiladi", () => {
    const r = parseAnalyzeBody({ text: "a".repeat(3000) });
    expect(r.ok && r.text.length).toBe(2000);
    expect(r.ok && r.image).toBe(null);
  });
  it("juda katta yoki base64 bo'lmagan rasm rad etiladi", () => {
    expect(parseAnalyzeBody({ image: "A".repeat(1_500_001) }).ok).toBe(false);
    expect(parseAnalyzeBody({ image: "not base64!!" }).ok).toBe(false);
  });
  it("to'g'ri rasm qabul qilinadi", () => {
    const r = parseAnalyzeBody({ image: "/9j/4AAQSkZJRg==" });
    expect(r.ok && r.image).toBe("/9j/4AAQSkZJRg==");
  });
});

describe("buildAnalysis", () => {
  it("to'g'ri javob", () => {
    const r = buildAnalysis({ categoryId: "yol", seen: "Svetofor ishlamayapti.", title: "Svetofor", body: "Hurmatli xodimlar, svetofor ishlamayapti." });
    expect(r).toEqual({ categoryId: "yol", seen: "Svetofor ishlamayapti.", title: "Svetofor", body: "Hurmatli xodimlar, svetofor ishlamayapti." });
  });
  it("noma'lum kategoriya → boshqa", () => {
    expect(buildAnalysis({ categoryId: "xyz", seen: "", title: "", body: "Matn" })?.categoryId).toBe("boshqa");
  });
  it("bo'sh body yoki buzuq JSON → null", () => {
    expect(buildAnalysis({ categoryId: "yol", body: "" })).toBeNull();
    expect(buildAnalysis("{buzuq")).toBeNull();
    expect(buildAnalysis(null)).toBeNull();
  });
  it("JSON matn ko'rinishida kelsa ham o'qiydi", () => {
    expect(buildAnalysis(JSON.stringify({ categoryId: "eko", body: "B" }))?.categoryId).toBe("eko");
  });
});

describe("tahlil prompti", () => {
  it("barcha kategoriyalarni sanaydi", () => {
    for (const id of QUICK_CATEGORY_IDS) expect(HUQUQ_ANALYZE_PROMPT).toContain(id);
  });
  it("manzil/koordinata va shaxsni tavsiflash taqiqlangan", () => {
    expect(HUQUQ_ANALYZE_PROMPT).toMatch(/koordinata/);
    expect(HUQUQ_ANALYZE_PROMPT).toMatch(/avtoraqam/);
  });
});
