import { describe, it, expect } from "vitest";
import { listingCurToCode, convertAusPrice, formatAusPrice } from "./aus-currency";

describe("listingCurToCode", () => {
    it("maps y.e / $ / usd to USD", () => {
        expect(listingCurToCode("y.e")).toBe("USD");
        expect(listingCurToCode("$")).toBe("USD");
        expect(listingCurToCode("USD")).toBe("USD");
    });
    it("maps so'm, null, empty to UZS", () => {
        expect(listingCurToCode("so'm")).toBe("UZS");
        expect(listingCurToCode(null)).toBe("UZS");
        expect(listingCurToCode("")).toBe("UZS");
    });
});

describe("convertAusPrice", () => {
    const rate = 12900;
    it("USD listing to UZS multiplies by rate", () => {
        expect(convertAusPrice(100, "y.e", "UZS", rate)).toBe(1290000);
    });
    it("so'm listing to USD divides by rate", () => {
        expect(convertAusPrice(1290000, "so'm", "USD", rate)).toBe(100);
    });
    it("same currency returns rounded input unchanged", () => {
        expect(convertAusPrice(100, "y.e", "USD", rate)).toBe(100);
        expect(convertAusPrice(1290000, "so'm", "UZS", rate)).toBe(1290000);
    });
    it("missing/zero rate across currencies returns input unchanged", () => {
        expect(convertAusPrice(100, "y.e", "UZS", 0)).toBe(100);
    });
    it("null price returns null", () => {
        expect(convertAusPrice(null, "y.e", "UZS", rate)).toBeNull();
        expect(convertAusPrice(undefined, "so'm", "USD", rate)).toBeNull();
    });
});

describe("formatAusPrice", () => {
    it("formats USD with $ prefix", () => {
        const n = (1234).toLocaleString("ru-RU");
        expect(formatAusPrice(1234, "USD")).toBe(`$${n}`);
    });
    it("formats UZS with so'm suffix and grouping", () => {
        const n = (1290000).toLocaleString("ru-RU");
        expect(formatAusPrice(1290000, "UZS")).toBe(`${n} so'm`);
    });
    it("null amount -> Narx kelishiladi", () => {
        expect(formatAusPrice(null, "USD")).toBe("Narx kelishiladi");
    });
});
