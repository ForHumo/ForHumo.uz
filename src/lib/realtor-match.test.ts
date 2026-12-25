import { describe, it, expect } from "vitest";
import type { RealtorBuyer, RealtorListing } from "@prisma/client";
import { extractDistrict, findMatches, scoreMatch } from "./realtor-match";

const L = (o: Partial<RealtorListing>) => ({ id: "l", dealType: "SALE", propertyType: "kvartira", price: 50000, currency: "y.e", rooms: 2, areaM2: null, district: "Chilonzor tumani", ...o }) as RealtorListing;
const B = (o: Partial<RealtorBuyer>) => ({ id: "b", dealType: "SALE", propertyType: "kvartira", budgetMin: null, budgetMax: null, currency: "y.e", rooms: null, areaMin: null, areaMax: null, district: null, ...o }) as RealtorBuyer;
const RATE = 12000;

describe("scoreMatch — tuman", () => {
    it("Shayxontoxur (Joymee yozuvi) = shayxontohur (mijoz)", () => {
        expect(scoreMatch(L({ district: "Shayxontoxur tumani" }), B({ district: "shayxontohur" }), RATE)?.reasons).toContain("tuman mos");
    });
    it("Yuqorichirchiq — Chirchiq emas", () => {
        expect(scoreMatch(L({ district: "Yuqorichirchiq tumani" }), B({ district: "chirchiq" }), RATE)).toBeNull();
        expect(extractDistrict("Yuqorichirchiqdan uy kerak")).not.toBe("chirchiq");
    });
    it("qo'shimchali nom hamon taniladi", () => {
        expect(extractDistrict("Яшнобод туманидан уй керак")).toBe("yashnobod");
        expect(extractDistrict("Chilonzordan kvartira")).toBe("chilonzor");
    });
    it("viloyat bo'yicha qidirgan mijozga viloyat tumani mos", () => {
        expect(scoreMatch(L({ district: "Chirchiq shahar" }), B({ district: "Toshkent viloyati" }), RATE)).not.toBeNull();
        expect(scoreMatch(L({ district: "Chilonzor tumani" }), B({ district: "Toshkent viloyati" }), RATE)).toBeNull();
    });
});

describe("scoreMatch — valyuta va maydon", () => {
    it("so'mdagi byudjet dollardagi narx bilan kurs orqali solishtiriladi", () => {
        const uzs = (budgetMax: number) => B({ currency: "so'm", budgetMax });
        expect(scoreMatch(L({}), uzs(600_000_000), RATE)?.reasons).toContain("narx byudjet ichida");
        expect(scoreMatch(L({}), uzs(300_000_000), RATE)).toBeNull();
    });
    it("hovli maydoni sotixda bo'lsa m² ga o'girib solishtiriladi", () => {
        const house = L({ propertyType: "uy", areaM2: 4 }); // 4 sotix = 400 m²
        expect(scoreMatch(house, B({ propertyType: "uy", areaMin: 300 }), RATE)?.reasons).toContain("maydon mos");
        expect(scoreMatch(house, B({ propertyType: "uy", areaMin: 600 }), RATE)).toBeNull();
    });
    it("sotuv va ijara aralashmaydi", () => {
        expect(scoreMatch(L({}), B({ dealType: "RENT", budgetMax: 60000 }), RATE)).toBeNull();
    });
});

describe("findMatches", () => {
    it("ko'p mos kelganda ham eng yaxshilarini qoldiradi", () => {
        const many = Array.from({ length: 5000 }, (_, i) => L({ id: `x${i}`, district: "Sergeli tumani" }));
        const best = L({ id: "best" });
        const r = findMatches([...many, best], [B({ budgetMax: 100000 }), B({ id: "b2", district: "chilonzor", budgetMax: 100000 })], 5, RATE);
        expect(r).toHaveLength(5);
        expect(r[0]).toMatchObject({ listing: { id: "best" }, buyer: { id: "b2" } });
    });
});
