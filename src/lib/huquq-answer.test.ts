import { describe, it, expect } from "vitest";
import { buildAnswer } from "./huquq-answer";

const chunks = [
  { id: "MK-125", docCode: "MK", docTitle: "Mehnat kodeksi", article: "125", edition: "2022", url: "https://lex.uz/x", text: "Ish haqi har oyda kamida ikki marta to'lanadi va hokazo uzun matn." },
];

describe("buildAnswer", () => {
  it("C-raqamni haqiqiy bo'lakka aylantiradi", () => {
    const a = buildAnswer({ summary: "S", citations: ["C1"], steps: [{ title: "T", detail: "D" }], canDraft: true }, chunks);
    expect(a.citations).toEqual([{ docTitle: "Mehnat kodeksi", article: "125", url: "https://lex.uz/x", quote: "Ish haqi har oyda kamida ikki marta to'lanadi va hokazo uzun matn." }]);
    expect(a.noCitation).toBe(false);
    expect(a.canDraft).toBe(true);
  });
  it("mavjud bo'lmagan havolani tashlaydi", () => {
    const a = buildAnswer({ summary: "S", citations: ["C1", "C9", "MK-999"], steps: [] }, chunks);
    expect(a.citations).toHaveLength(1);
  });
  it("JSON bo'lmagan matnni xulosa sifatida ko'rsatadi", () => {
    const a = buildAnswer("Oddiy matn javob", chunks);
    expect(a.summary).toBe("Oddiy matn javob");
    expect(a.citations).toEqual([]);
    expect(a.noCitation).toBe(true);
    expect(a.canDraft).toBe(false);
  });
  it("quote 280 belgidan oshmaydi", () => {
    const long = [{ ...chunks[0], text: "x".repeat(1000) }];
    expect(buildAnswer({ summary: "S", citations: ["C1"] }, long).citations[0].quote.length).toBeLessThanOrEqual(281);
  });
});

describe("buildAnswer offTopic", () => {
  it("mavzudan tashqari savolni belgilaydi va havola/qadamlarni bermaydi", () => {
    const a = buildAnswer({ offTopic: true, summary: "Bu savol huquqqa oid emas.", citations: ["C1"], steps: [{ title: "T", detail: "D" }], canDraft: true }, chunks);
    expect(a.offTopic).toBe(true);
    expect(a.citations).toEqual([]);
    expect(a.steps).toEqual([]);
    expect(a.canDraft).toBe(false);
    expect(a.summary).toBe("Bu savol huquqqa oid emas.");
  });
  it("oddiy javobda offTopic false", () => {
    expect(buildAnswer({ summary: "S", citations: ["C1"] }, chunks).offTopic).toBe(false);
    expect(buildAnswer("matn", chunks).offTopic).toBe(false);
  });
});

describe("buildAnswer bo'sh xulosa", () => {
  it("bo'sh javob (safety blok) o'rniga tushunarli xulosa", () => {
    expect(buildAnswer("", chunks).summary.length).toBeGreaterThan(0);
    expect(buildAnswer({ citations: ["C1"] }, chunks).summary.length).toBeGreaterThan(0);
    expect(buildAnswer({ offTopic: true }, chunks).summary.length).toBeGreaterThan(0);
  });
});
