import { describe, it, expect } from "vitest";
import { buildDraft, buildReview, normalizePlaceholders } from "./huquq-draft";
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
    const d = buildDraft(ok, ["pm"]);
    expect(d.docType).toBe("talabnoma");
    expect(d.organIds).toEqual(["pm"]);
    expect(d.body).toBe("Men [F.I.Sh.], tel [Telefon], ish haqim to'lanmagan.");
    expect(d.addressee).toBe("[Tashkilot nomi] rahbariga [F.I.Sh.] dan");
    expect(d.selfCheck.ok).toBe(true);
  });
  it("noma'lum docType → murojaat", () => {
    expect(buildDraft({ ...ok, docType: "xat" }, []).docType).toBe("murojaat");
  });
  it("bo'sh yoki buzuq javobda fallback matn va selfCheck.ok=false", () => {
    for (const raw of [null, "", "{buzuq", { body: "  " }]) {
      const d = buildDraft(raw, ["pm"]);
      expect(d.body).toBe("Murojaat matnini hozir tayyorlay olmadim. Birozdan keyin qayta urining.");
      expect(d.selfCheck.ok).toBe(false);
    }
  });
  it("JSON matn ko'rinishida kelsa ham o'qiydi", () => {
    expect(buildDraft(JSON.stringify(ok), ["pm"]).title).toBe("Ish haqi bo'yicha talabnoma");
  });
});

describe("buildReview", () => {
  it("bo'sh quote'li xavfni tashlaydi va 5 tagacha cheklaydi", () => {
    const risks = Array.from({ length: 7 }, (_, i) => ({ quote: i === 0 ? "" : `q${i}`, reason: "r", fix: "f" }));
    const r = buildReview({ risks, fixedBody: "tuzatilgan" }, "asl");
    expect(r.risks).toHaveLength(5);
    expect(r.risks[0].quote).toBe("q1");
    expect(r.fixedBody).toBe("tuzatilgan");
  });
  it("fixedBody bo'sh bo'lsa asl matn qaytadi", () => {
    expect(buildReview({ risks: [] }, "asl").fixedBody).toBe("asl");
    expect(buildReview(null, "asl")).toEqual({ risks: [], fixedBody: "asl" });
  });
});

describe("parseDraftBody / parseReviewBody", () => {
  it("draft body ask qoidalari bilan tekshiriladi", () => {
    expect(parseDraftBody({ messages: [{ role: "user", text: "savol" }] }).ok).toBe(true);
    expect(parseDraftBody({ messages: [] }).ok).toBe(false);
  });
  it("review: ikkala matn majburiy, 8000 belgida kesiladi", () => {
    expect(parseReviewBody({ aiBody: "a", userBody: "" }).ok).toBe(false);
    const r = parseReviewBody({ aiBody: "a", userBody: "x".repeat(9000) });
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.userBody.length).toBe(8000);
  });
});
