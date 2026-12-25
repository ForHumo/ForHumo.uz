import { describe, it, expect } from "vitest";
import { LISTING_HEADER, listingCells, REALTOR_HEADER, realtorCells, csvLine } from "./aus-export";

describe("listing export", () => {
    it("has one cell per header column and real m2/sotix", () => {
        const c = listingCells({
            listedAt: new Date("2026-12-11T09:19:38Z"), dealType: "SALE", propertyType: "uy", price: 100, currency: "y.e", rooms: 3, areaM2: 4,
            floor: null, district: "Olmazor", addressText: "Ko'cha", sellerName: "Ali", phone: "+998901234567", link: "https://x/1", description: null,
        });
        expect(c).toHaveLength(LISTING_HEADER.length);
        expect(c.slice(0, 8)).toEqual(["11.12.2026", "Sotuv", "uy", 100, "$", 3, 400, 4]);
    });
});
describe("realtor export", () => {
    it("has one cell per header column", () => {
        const c = realtorCells({ phone: "901234567", name: "Ali", names: ["Ali", "Vali"], count: 5, sale: 4, rent: 1, districts: ["A", "B"] });
        expect(c).toHaveLength(REALTOR_HEADER.length);
        expect(c).toEqual(["Ali", "998 90 123 45 67", 5, 4, 1, "A, B", "Vali"]);
    });
});
describe("csvLine", () => {
    it("keeps a phone readable but blocks formulas", () => {
        expect(csvLine(["=1+1", "+998901234567", "a;b", 1.5])).toBe(`'=1+1;'+998901234567;"a;b";1,5`);
    });
});
