import { describe, it, expect } from "vitest";
import { parseSotix, listingArea, areaText } from "./aus-area";

describe("parseSotix", () => {
    it("reads latin, cyrillic and russian spellings", () => {
        expect(parseSotix("4.2 sotix yer")).toBe(4.2);
        expect(parseSotix("Участка 6 сотох 8 хона")).toBe(6);
        expect(parseSotix("земельный участок — 12 соток")).toBe(12);
        expect(parseSotix("Дом 2,56 соток")).toBe(2.56);
        expect(parseSotix("6 сотихлик участка")).toBe(6);
        expect(parseSotix("Участок 5 сот. 3 комнаты")).toBe(5);
    });
    it("ignores texts without a sotix mention", () => {
        expect(parseSotix("50 soat ichida sotiladi")).toBeNull();
        expect(parseSotix("3 xonali uy sotiladi")).toBeNull();
        expect(parseSotix("5 сотрудников")).toBeNull();
        expect(parseSotix(null)).toBeNull();
    });
    it("rejects impossible values", () => {
        expect(parseSotix("0 sotix")).toBeNull();
        expect(parseSotix("99999 sotix")).toBeNull();
    });
});

describe("listingArea", () => {
    it("treats a small house area as sotix (manba uni sotixda beradi)", () => {
        expect(listingArea({ propertyType: "uy", areaM2: 4, description: null })).toEqual({ m2: 400, sotix: 4 });
        expect(listingArea({ propertyType: "uy", areaM2: 2.6, description: "1.9 sotix" })).toEqual({ m2: 260, sotix: 2.6 });
    });
    it("keeps building m2 and takes land from the text when they differ", () => {
        expect(listingArea({ propertyType: "uy", areaM2: 52, description: "участок 12 соток" })).toEqual({ m2: 52, sotix: 12 });
        expect(listingArea({ propertyType: "tijorat", areaM2: 843, description: "20 соток" })).toEqual({ m2: 843, sotix: 20 });
    });
    it("treats a big house area as sotix only when the text says the same number", () => {
        expect(listingArea({ propertyType: "uy", areaM2: 40, description: "40 sotix yer" })).toEqual({ m2: 4000, sotix: 40 });
        expect(listingArea({ propertyType: "uy", areaM2: 500, description: null })).toEqual({ m2: 500, sotix: 5 });
    });
    it("converts apartments by 100 and ignores the text", () => {
        expect(listingArea({ propertyType: "kvartira", areaM2: 94, description: "yonida 6 sotix bog'" })).toEqual({ m2: 94, sotix: 0.94 });
    });
    it("uses a ready land value when the text is not sent", () => {
        expect(listingArea({ propertyType: "uy", areaM2: 266, landSotix: 1.3 })).toEqual({ m2: 266, sotix: 1.3 });
    });
    it("is null without area", () => {
        expect(listingArea({ propertyType: "uy", areaM2: null, description: null })).toBeNull();
        expect(listingArea({ propertyType: "uy", areaM2: 0, description: null })).toBeNull();
    });
});

describe("areaText", () => {
    it("shows both units", () => {
        expect(areaText({ propertyType: "kvartira", areaM2: 94 })).toBe("94 m² · 0,94 sotix");
        expect(areaText({ propertyType: "uy", areaM2: 4.25 })).toBe("425 m² · 4,25 sotix");
        expect(areaText({ propertyType: "kvartira", areaM2: 94 }, "соток")).toBe("94 m² · 0,94 соток");
        expect(areaText({ propertyType: "uy", areaM2: null })).toBeNull();
    });
});
