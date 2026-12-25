import { describe, it, expect } from "vitest";
import { normalizeAiFilters, ausAiSystem, parseVoiceJson } from "./aus-ai";

const DISTRICTS = ["Chilonzor", "Yunusobod", "Mirzo Ulug'bek", "Sergeli"];

describe("normalizeAiFilters", () => {
    it("Chilonzor + $80k + maktab/bog'cha misolini to'g'ri o'giradi", () => {
        const r = normalizeAiFilters(
            { deal: "SALE", districts: ["Chilonzor"], maxPrice: 80000, poi: ["school"], reply: "Topdim" },
            DISTRICTS,
        );
        expect(r.query.deal).toBe("SALE");
        expect(r.query.district).toBe("Chilonzor");
        expect(r.query.maxPrice).toBe("80000");
        expect(r.poi).toEqual(["school"]);
        expect(r.reply).toBe("Topdim");
    });

    it("ro'yxatda yo'q tumanni tashlaydi, mavjudlarni vergul bilan qo'shadi", () => {
        const r = normalizeAiFilters({ districts: ["Chilonzor", "Olmazor", "Sergeli"] }, DISTRICTS);
        expect(r.query.district).toBe("Chilonzor,Sergeli");
    });

    it("tuman nomini katta-kichik harfdan qat'i nazar kanonik shaklga keltiradi", () => {
        const r = normalizeAiFilters({ districts: ["chilonzor", "MIRZO ULUG'BEK"] }, DISTRICTS);
        expect(r.query.district).toBe("Chilonzor,Mirzo Ulug'bek");
    });

    it("faqat ruxsat etilgan uy turi va xonalarni oladi", () => {
        const r = normalizeAiFilters({ propertyTypes: ["kvartira", "qasr"], rooms: [2, "3", 99] }, DISTRICTS);
        expect(r.query.propertyType).toBe("kvartira");
        expect(r.query.rooms).toBe("2,3");
    });

    it("faqat haqiqiy POI kalitlarini saqlaydi", () => {
        const r = normalizeAiFilters({ poi: ["school", "transit", "kosmodrom"] }, DISTRICTS);
        expect(r.poi).toEqual(["school", "transit"]);
    });

    it("bo'sh/yaroqsiz qiymatlarda toza natija qaytaradi", () => {
        const r = normalizeAiFilters({ deal: "MAYBE", maxPrice: -5, rooms: [], districts: [] }, DISTRICTS);
        expect(r.query.deal).toBeUndefined();
        expect(r.query.maxPrice).toBeUndefined();
        expect(r.query.district).toBeUndefined();
        expect(r.poi).toEqual([]);
    });

    it("floor'ni aniq butun songa aylantiradi", () => {
        expect(normalizeAiFilters({ floor: 3 }, DISTRICTS).query.floor).toBe("3");
        expect(normalizeAiFilters({ floor: "4" }, DISTRICTS).query.floor).toBe("4");
        expect(normalizeAiFilters({ floor: 0 }, DISTRICTS).query.floor).toBeUndefined();
    });
});

describe("ausAiSystem", () => {
    it("asks for the reply in the interface language", () => {
        expect(ausAiSystem(DISTRICTS)).toContain("o'zbekcha jumla");
        expect(ausAiSystem(DISTRICTS, "ru")).toContain("ruscha jumla");
        expect(ausAiSystem(DISTRICTS, "en")).toContain("inglizcha jumla");
    });
    it("asks for a transcript only for voice", () => {
        expect(ausAiSystem(DISTRICTS)).not.toContain('"heard"');
        expect(ausAiSystem(DISTRICTS, "uz", true)).toContain('"heard"');
    });
});

describe("parseVoiceJson", () => {
    it("reads json with or without a code fence", () => {
        expect(parseVoiceJson('```json\n{"heard":"salom","rooms":[2]}\n```')).toEqual({ heard: "salom", rooms: [2] });
        expect(parseVoiceJson("nimadir")).toBeNull();
        expect(parseVoiceJson("[1]")).toBeNull();
    });
});
