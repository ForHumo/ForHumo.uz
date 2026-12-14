import { describe, it, expect } from "vitest";
import type { Prisma } from "@prisma/client";
import { buildListingWhere, formatRealtorPrice } from "./aus-listings";

describe("buildListingWhere", () => {
    it("filtrlarni where'ga o'giradi", () => {
        const w = buildListingWhere({ deal: "SALE", district: "Yunusobod", minPrice: "50000" });
        expect(w.dealType).toBe("SALE");
        expect(w.price).toMatchObject({ gte: 50000 });
        expect(Array.isArray(w.AND)).toBe(true);
    });
    it("tumanni UZ+RU tokenlar bilan moslaydi (scraper aralash yozadi — RU qiymat ham topilsin)", () => {
        const w = buildListingWhere({ district: "Mirzo Ulug'bek" });
        const and = w.AND as Prisma.RealtorListingWhereInput[];
        const or = (and[0] as { OR: Array<Record<string, { contains?: string }>> }).OR;
        const hasRu = or.some((c) => c.district?.contains?.includes("улугбек") || c.addressText?.contains?.includes("улугбек"));
        expect(hasRu).toBe(true);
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
    it("uy turini (propertyType) katta-kichik harfga sezgirsiz solishtiradi", () => {
        const w = buildListingWhere({ propertyType: "kvartira" });
        expect(w.propertyType).toMatchObject({ equals: "kvartira", mode: "insensitive" });
    });
    it("bo'sh/Barcha uy turini e'tiborsiz qoldiradi", () => {
        expect(buildListingWhere({ propertyType: "" }).propertyType).toBeUndefined();
        expect(buildListingWhere({ propertyType: "   " }).propertyType).toBeUndefined();
    });
    it("bir nechta uy turini (vergul) OR bilan quradi", () => {
        const w = buildListingWhere({ propertyType: "kvartira,uy" });
        const and = w.AND as Prisma.RealtorListingWhereInput[];
        const grp = and.find((g) => Array.isArray((g as { OR?: unknown }).OR)) as { OR: unknown[] };
        expect(grp.OR).toHaveLength(2);
        expect(w.propertyType).toBeUndefined();
    });
    it("bir nechta xonani (vergul) in bilan quradi", () => {
        expect(buildListingWhere({ rooms: "2,3" }).rooms).toMatchObject({ in: [2, 3] });
    });
    it("qavatni ANIQ joriy qavat bilan filtrlaydi (3 ≠ 13, 10/13)", () => {
        const w = buildListingWhere({ floor: "3" });
        const and = w.AND as Prisma.RealtorListingWhereInput[];
        const grp = and.find((g) => Array.isArray((g as { OR?: unknown }).OR)) as { OR: unknown[] };
        expect(grp.OR).toEqual([{ floor: "3" }, { floor: { startsWith: "3/" } }]);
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
