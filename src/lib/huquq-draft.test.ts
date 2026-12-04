import { describe, it, expect } from "vitest";
import { buildDraft, buildReview, normalizePlaceholders, HUQUQ_DRAFT_PROMPT, HUQUQ_REVIEW_PROMPT } from "./huquq-draft";
import { parseDraftBody, parseReviewBody } from "./huquq-validate";

const ok = {
  docType: "talabnoma",
  title: "Ish haqi bo'yicha talabnoma",
  addressee: "[Tashkilot nomi] rahbariga [ISM_1] dan",
  body: "Men [ISM_1], tel [TELEFON_2], ish haqim to'lanmagan.",
  organIds: ["pm", "fake"],
  selfCheck: { ok: true, notes: [] },
};

describe("normalizePlaceholders", () => {
  it("PII belgilarini o'qiladigan joy egalariga almashtiradi", () => {
    expect(normalizePlaceholders("Men [ISM_1], tel [TELEFON_2]")).toBe("Men [F.I.Sh.], tel [Telefon]");
    expect(normalizePlaceholders("[MANZIL_1] [PASPORT_1] [JSHSHIR_3] [EMAIL_1] [KARTA_2]"))
      .toBe("[Manzil] [Pasport] [JShShIR] [Email] [Karta raqami]");
  });
});

describe("buildDraft", () => {
  it("to'g'ri javobni o'tkazadi, katalogda yo'q organni tashlaydi, joy egalarini normallashtiradi", () => {
    const d = buildDraft(ok, ["pm"])!;
    expect(d.docType).toBe("talabnoma");
    expect(d.organIds).toEqual(["pm"]);
    expect(d.body).toBe("Men [F.I.Sh.], tel [Telefon], ish haqim to'lanmagan.");
    expect(d.addressee).toBe("[Tashkilot nomi] rahbariga [F.I.Sh.] dan");
    expect(d.selfCheck.ok).toBe(true);
  });
  it("noma'lum docType → murojaat", () => {
    expect(buildDraft({ ...ok, docType: "xat" }, [])!.docType).toBe("murojaat");
  });
  it("bo'sh yoki buzuq javobda null (route 503 qaytaradi, hujjat sifatida saqlanmaydi)", () => {
    for (const raw of [null, "", "{buzuq", { body: "  " }]) {
      expect(buildDraft(raw, ["pm"])).toBeNull();
    }
  });
  it("JSON matn ko'rinishida kelsa ham o'qiydi", () => {
    expect(buildDraft(JSON.stringify(ok), ["pm"])!.title).toBe("Ish haqi bo'yicha talabnoma");
  });
});

describe("buildReview", () => {
  it("bo'sh quote'li xavfni tashlaydi va 5 tagacha cheklaydi", () => {
    const risks = Array.from({ length: 7 }, (_, i) => ({ quote: i === 0 ? "" : `q${i}`, reason: "r", fix: "f" }));
    const r = buildReview({ risks, fixedBody: "tuzatilgan" }, "asl")!;
    expect(r.risks).toHaveLength(5);
    expect(r.risks[0].quote).toBe("q1");
    expect(r.fixedBody).toBe("tuzatilgan");
  });
  it("fixedBody bo'sh bo'lsa asl matn qaytadi", () => {
    expect(buildReview({ risks: [] }, "asl")!.fixedBody).toBe("asl");
  });
  it("buzuq javob yoki risks massiv emas → null (tekshiruv o'tdi deb hisoblanmaydi)", () => {
    expect(buildReview(null, "asl")).toBeNull();
    expect(buildReview("{buzuq", "asl")).toBeNull();
    expect(buildReview({ fixedBody: "x" }, "asl")).toBeNull();
  });
});

describe("parseDraftBody / parseReviewBody", () => {
  it("draft body ask qoidalari bilan tekshiriladi", () => {
    expect(parseDraftBody({ messages: [{ role: "user", text: "savol" }] }).ok).toBe(true);
    expect(parseDraftBody({ messages: [] }).ok).toBe(false);
  });
  it("draft: ilovadagi tarix model javobi bilan tugaydi — qabul qilinadi", () => {
    const r = parseDraftBody({ messages: [{ role: "user", text: "maosh berilmadi" }, { role: "model", text: "Mehnat kodeksi..." }] });
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.messages.map(m => m.role)).toEqual(["user", "model"]);
  });
  it("draft: foydalanuvchi xabari umuman bo'lmasa rad etiladi", () => {
    expect(parseDraftBody({ messages: [{ role: "model", text: "salom" }] }).ok).toBe(false);
  });
  it("review: ikkala matn majburiy, 8000 belgida kesiladi", () => {
    expect(parseReviewBody({ aiBody: "a", userBody: "" }).ok).toBe(false);
    const r = parseReviewBody({ aiBody: "a", userBody: "x".repeat(9000) });
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.userBody.length).toBe(8000);
  });
});

describe("joy egalari qoidalari", () => {
  it("[sana] faqat hujjat sanasi, to'lov/ijro muddati uchun alohida [muddat]", () => {
    // Qurilma [sana]ni bugungi kun bilan to'ldiradi — muddat uchun ishlatilsa "bugungacha to'lang" bo'lib qoladi.
    for (const p of [HUQUQ_DRAFT_PROMPT, HUQUQ_REVIEW_PROMPT]) {
      expect(p).toContain("[muddat]");
      expect(p).toMatch(/\[sana\][^\n]*faqat[^\n]*hujjat/);
    }
  });
});
