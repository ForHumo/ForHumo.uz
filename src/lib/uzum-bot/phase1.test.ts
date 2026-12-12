import { expect, test } from "vitest";
import { classifyMessage } from "./conversation";
import { normalizeUzLatin } from "./extract";
import { approvalStep, requiredApprovals, teamIds } from "./approval";
import { copyFieldsFrom, retargetArticle } from "./copy";
import { sanitizeUzumFixes } from "./uzum-errors";

// ── Yangi alifbo → hozirgi lotin ──
test("new-alphabet letters become current Latin", () => {
    expect(normalizeUzLatin("Narxi oltı yüz? şu, çiroq, ǵildirak, óng, tañ")).toBe("Narxi oltı yüz? shu, chiroq, g'ildirak, o'ng, tang");
    expect(normalizeUzLatin("Şahar Çilonzor Óqituvchi Ǵalaba")).toBe("Shahar Chilonzor O'qituvchi G'alaba");
    expect(normalizeUzLatin("Тормозные колодки 650000 so'm")).toBe("Тормозные колодки 650000 so'm");
});

test("typographic apostrophes in o' g' are unified", () => {
    expect(normalizeUzLatin("oʻrta gʻildirak so’m")).toBe("o'rta g'ildirak so'm");
});

// ── Ovozli xabar turi ──
test("voice and audio messages are classified as voice", () => {
    expect(classifyMessage({ message_id: 1, chat: { id: 1 }, voice: { file_id: "v", file_unique_id: "u", duration: 5 } })).toBe("voice");
    expect(classifyMessage({ message_id: 1, chat: { id: 1 }, audio: { file_id: "a", file_unique_id: "u", duration: 5 } })).toBe("voice");
});

// ── Ikki admin tasdig'i ──
test("team ids: owner first, unique, env and db members merged", () => {
    expect(teamIds("8090445018", ["111111"], ["1817061199", "111111"])).toEqual(["8090445018", "111111", "1817061199"]);
});

test("required approvals = 2, or 1 when the team has one person", () => {
    expect(requiredApprovals(1)).toBe(1);
    expect(requiredApprovals(2)).toBe(2);
    expect(requiredApprovals(5)).toBe(2);
});

test("approval step: first admin waits, second completes, repeat is ignored", () => {
    expect(approvalStep([], "8090445018", 2)).toEqual({ already: false, approvedBy: ["8090445018"], done: false, remaining: 1 });
    expect(approvalStep(["8090445018"], "8090445018", 2)).toEqual({ already: true, approvedBy: ["8090445018"], done: false, remaining: 1 });
    expect(approvalStep(["8090445018"], "1817061199", 2)).toEqual({ already: false, approvedBy: ["8090445018", "1817061199"], done: true, remaining: 0 });
});

// ── /nusxa ──
test("copy keeps stable fields, drops article/price/images/sku suffix", () => {
    const src = { article: "84847749", brand: "General Motors (GM)", country: "США", categoryId: "16614", mxik: "08708001001000000",
        nameRu: "Колодки GM 84847749", nameUz: "GM 84847749 kolodka", price: 650000, oldPrice: 800000, imageUrls: ["x"], skuSuffix: "-2",
        weightG: 2100, heightMm: 70, widthMm: 130, lengthMm: 180 };
    const c = copyFieldsFrom(src);
    expect(c).toMatchObject({ brand: "General Motors (GM)", country: "США", categoryId: "16614", mxik: "08708001001000000", weightG: 2100, nameRu: "Колодки GM 84847749" });
    for (const k of ["article", "price", "oldPrice", "imageUrls", "skuSuffix"]) expect(c).not.toHaveProperty(k);
});

test("retarget replaces the old article inside names and descriptions only", () => {
    const f = { article: "84847750", nameRu: "Колодки GM 84847749", nameUz: "GM 84847749 kolodka", descUz: "artikul 84847749.", mxik: "08708001001000000" };
    expect(retargetArticle(f, "84847749")).toMatchObject({ nameRu: "Колодки GM 84847750", nameUz: "GM 84847750 kolodka", descUz: "artikul 84847750.", mxik: "08708001001000000" });
    expect(retargetArticle({ nameRu: "GM 84847749" }, "84847749")).toEqual({ nameRu: "GM 84847749" }); // yangi artikul hali yo'q
});

// ── Uzum xatosi ──
test("uzum fixes: only known articles and editable fields survive; ask list kept", () => {
    const r = sanitizeUzumFixes({
        explanation: "SKU band, MXIK noto'g'ri.",
        fixes: [
            { article: "84847749", field: "skuSuffix", value: "-2" },
            { article: "84847749", field: "mxik", value: "08708001001000000" },
            { article: "999", field: "price", value: "1" },
            { article: "84847749", field: "imageUrls", value: "http://evil" },
            { article: "84847749", field: "price", value: 0 },
        ],
        ask: [{ article: "84847749", field: "weightG", question: "Og'irlik?" }, { article: "84847749", field: "hack" }],
    }, ["84847749"]);
    expect(r.explanation).toBe("SKU band, MXIK noto'g'ri.");
    expect(r.fixes).toEqual([
        { article: "84847749", field: "skuSuffix", value: "-2" },
        { article: "84847749", field: "mxik", value: "08708001001000000" },
        { article: "84847749", field: "price", value: "0" },
    ]);
    expect(r.ask).toEqual([{ article: "84847749", field: "weightG" }]);
});

test("uzum fixes: garbage input → empty result with fallback explanation", () => {
    expect(sanitizeUzumFixes(null, ["1"])).toEqual({ explanation: "", fixes: [], ask: [] });
});
