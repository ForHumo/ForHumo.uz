import { describe, expect, test } from "vitest";
import { BRAND_ALIASES, COUNTRY_ALIASES, normalizeToList, parseArticle, parseDims, parsePrice, parseWeight } from "./extract";

const BRANDS = ["General Motors (GM)", "ACDelco", "Chevrolet", "GMC", "Cadillac", "Hyundai Mobis"];
const COUNTRIES = ["США", "Мексика", "Южная Корея", "Корея", "Узбекистан"];

describe("parsePrice", () => {
    test.each<[string, number | "usd" | null]>([
        ["650 000 so'm", 650000], ["650.000", 650000], ["650,000", 650000], ["650k", 650000], ["650 ming", 650000],
        ["narxi 1 200 000", 1200000], ["1.2 mln", 1200000], ["$50", "usd"], ["50 dollar", "usd"], ["50 USD", "usd"],
        ["narx yo'q", null],
    ])("%s", (t, v) => expect(parsePrice(t)).toBe(v));
});

describe("parseDims", () => {
    test("mm", () => expect(parseDims("180x130x70 mm")).toEqual({ heightMm: 180, widthMm: 130, lengthMm: 70 }));
    test("cm→mm", () => expect(parseDims("18x13x7 sm")).toEqual({ heightMm: 180, widthMm: 130, lengthMm: 70 }));
    test("× and spaces, decimals in cm", () => expect(parseDims("18,5 × 13 × 7 см")).toEqual({ heightMm: 185, widthMm: 130, lengthMm: 70 }));
    test("none", () => expect(parseDims("o'lcham keyin")).toBeNull());
});

describe("parseWeight", () => {
    test("kg", () => expect(parseWeight("1.2 kg")).toBe(1200));
    test("g", () => expect(parseWeight("850 g")).toBe(850));
    test("gr/кг", () => { expect(parseWeight("850gr")).toBe(850); expect(parseWeight("2,1 кг")).toBe(2100); });
    test("none", () => expect(parseWeight("og'ir")).toBeNull());
});

describe("parseArticle", () => {
    test("digits", () => expect(parseArticle("GM 84847749 Tahoe uchun")).toBe("84847749"));
    test("alnum", () => expect(parseArticle("artikul 58101-3SA26 old")).toBe("58101-3SA26"));
    test("ignores short numbers", () => expect(parseArticle("2 dona 650")).toBeNull());
});

describe("normalizeToList", () => {
    test("exact ignoring case/space", () => expect(normalizeToList("  acdelco ", BRANDS)).toEqual({ exact: "ACDelco" }));
    test("brand alias", () => expect(normalizeToList("gm", BRANDS, BRAND_ALIASES)).toEqual({ exact: "General Motors (GM)" }));
    test("country alias", () => expect(normalizeToList("Америка", COUNTRIES, COUNTRY_ALIASES)).toEqual({ exact: "США" }));
    test("country alias aqsh/usa", () => {
        expect(normalizeToList("AQSH", COUNTRIES, COUNTRY_ALIASES)).toEqual({ exact: "США" });
        expect(normalizeToList("USA", COUNTRIES, COUNTRY_ALIASES)).toEqual({ exact: "США" });
    });
    test("koreya → Южная Корея", () => expect(normalizeToList("Koreya", COUNTRIES, COUNTRY_ALIASES)).toEqual({ exact: "Южная Корея" }));
    test("unknown gives candidates, never invents", () => {
        const r = normalizeToList("Genral Motor", BRANDS);
        expect(r).toHaveProperty("candidates");
        expect((r as { candidates: string[] }).candidates[0]).toBe("General Motors (GM)");
        expect((r as { candidates: string[] }).candidates.length).toBeLessThanOrEqual(4);
    });
    test("alias target missing from list is not returned as exact", () => {
        expect(normalizeToList("gm", ["ACDelco"], BRAND_ALIASES)).toHaveProperty("candidates");
    });
});

describe("review fixes", () => {
    test.each<[string, number]>([["650000сум", 650000], ["650000so'm", 650000], ["650000so‘m", 650000]])("unspaced currency %s", (t, v) => expect(parsePrice(t)).toBe(v));
    test("article skips year range", () => expect(parseArticle("Tahoe 2015-2020 uchun 84847749")).toBe("84847749"));
    test("article skips MXIK", () => expect(parseArticle("MXIK 08708001001000000 artikul 84847749")).toBe("84847749"));
    test("article skips price before currency", () => expect(parseArticle("Narx 650000 so'm\n84847749")).toBe("84847749"));
    test("labelled article wins", () => expect(parseArticle("123456789 kod, artikul: 58101-3SA26")).toBe("58101-3SA26"));
    test("weight ignores year 'г.'", () => expect(parseWeight("Tahoe 2015 г. uchun")).toBeNull());
    test("dims with long unit word", () => expect(parseDims("7x13x18 сантиметр")).toEqual({ heightMm: 70, widthMm: 130, lengthMm: 180 }));
});
