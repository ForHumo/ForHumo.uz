import { describe, it, expect } from "vitest";
import { buildListingWhere, formatRealtorPrice } from "./aus-listings";

describe("buildListingWhere", () => {
    it("filtrlarni where'ga o'giradi", () => {
        const w = buildListingWhere({ deal: "SALE", district: "Yunusobod", minPrice: "50000" });
        expect(w.dealType).toBe("SALE");
        expect(w.district).toBe("Yunusobod");
        expect(w.price).toMatchObject({ gte: 50000 });
    });
    it("narx oralig'ini gte/lte bilan quradi", () => {
        const w = buildListingWhere({ minPrice: "100", maxPrice: "900" });
        expect(w.price).toMatchObject({ gte: 100, lte: 900 });
    });
    it("yaroqsiz qiymatlarni e'tiborsiz qoldiradi, q bo'yicha OR quradi", () => {
        const w = buildListingWhere({ deal: "X", rooms: "abc", q: "chorsu" });
        expect(w.dealType).toBeUndefined();
        expect(w.rooms).toBeUndefined();
        expect(Array.isArray(w.OR)).toBe(true);
        expect(w.price).toBeUndefined();
    });
    it("xonalar sonini raqamga aylantiradi", () => {
        expect(buildListingWhere({ rooms: "3" }).rooms).toBe(3);
    });
});

describe("formatRealtorPrice", () => {
    it("y.e → $ prefiks, so'm → suffiks, null → kelishiladi", () => {
        expect(formatRealtorPrice(62000, "y.e")).toContain("$");
        expect(formatRealtorPrice(62000, "y.e")).toContain("62");
        expect(formatRealtorPrice(5000000, "so'm")).toContain("so'm");
        expect(formatRealtorPrice(null, "y.e")).toBe("Narx kelishiladi");
    });
});
