import { describe, it, expect } from "vitest";
import { UZ_REGIONS, UZ_REGION_NAMES, regionOfDistrict, districtsOfRegion } from "./uz-regions";
import { DISTRICTS } from "./realtor-i18n";

describe("uz-regions dataset", () => {
    it("har bir hududda nom va kamida bitta tuman bor", () => {
        expect(UZ_REGIONS.length).toBeGreaterThan(10);
        for (const r of UZ_REGIONS) {
            expect(r.name.trim().length).toBeGreaterThan(0);
            expect(r.districts.length).toBeGreaterThan(0);
        }
    });

    it("hudud ichida takror tuman yo'q", () => {
        for (const r of UZ_REGIONS) {
            expect(new Set(r.districts).size).toBe(r.districts.length);
        }
    });

    it("Toshkent shahri realtor-i18n DISTRICTS bilan mos (viloyatdan tashqari hammasi)", () => {
        const city = districtsOfRegion("Toshkent shahri");
        for (const d of DISTRICTS) {
            if (d === "Toshkent viloyati") continue;
            expect(city).toContain(d);
        }
    });

    it("regionOfDistrict tuman hududini topadi", () => {
        expect(regionOfDistrict("Chilonzor")).toBe("Toshkent shahri");
        expect(regionOfDistrict("Asaka")).toBe("Andijon viloyati");
        expect(regionOfDistrict("Yo'q-tuman")).toBeNull();
    });

    it("UZ_REGION_NAMES barcha hududlarni qamraydi", () => {
        expect(UZ_REGION_NAMES).toContain("Qoraqalpog'iston Respublikasi");
        expect(UZ_REGION_NAMES).toContain("Toshkent shahri");
        expect(UZ_REGION_NAMES.length).toBe(UZ_REGIONS.length);
    });
});
