import { describe, it, expect } from "vitest";
import { districtCentroid, listingGeo, jitter, geoWithJitter } from "./aus-geo";

describe("districtCentroid", () => {
    it("matches Uzbek district names", () => {
        expect(districtCentroid("Olmazor tumani")?.level).toBe("district");
        expect(districtCentroid("Sergeli tumani")?.lat).toBeCloseTo(41.23, 2);
    });
    it("matches Russian district names (scraper beradi)", () => {
        expect(districtCentroid("город Ташкент, Юнусабадский район")?.level).toBe("district");
        expect(districtCentroid("Яккасарайский район")?.level).toBe("district");
    });
    it("Joymee yozuvi 'Shayxontoxur' ham tuman markaziga tushadi", () => {
        expect(districtCentroid("Shayxontoxur tumani")).toEqual(districtCentroid("Shayxontohur"));
        expect(districtCentroid("Shayxontoxur tumani")?.level).toBe("district");
    });
    it("falls back to city when only Tashkent is named", () => {
        expect(districtCentroid("город Ташкент")?.level).toBe("city");
    });
    it("returns null for unknown text", () => {
        expect(districtCentroid("Samarqand")).toBeNull();
        expect(districtCentroid(null)).toBeNull();
    });
});

describe("listingGeo", () => {
    it("uses exact coordinates when present", () => {
        const g = listingGeo({ lat: 41.4, lng: 69.5, district: "Olmazor" });
        expect(g).toEqual({ lat: 41.4, lng: 69.5, level: "exact" });
    });
    it("falls back to district centroid", () => {
        const g = listingGeo({ lat: null, lng: null, district: "Chilonzor tumani", addressText: "город Ташкент" });
        expect(g?.level).toBe("district");
        expect(g?.lat).toBeCloseTo(41.2758, 2);
    });
    it("returns null when nothing matches", () => {
        expect(listingGeo({ district: "Buxoro", addressText: null })).toBeNull();
    });
});

describe("jitter", () => {
    it("is deterministic for the same id", () => {
        expect(jitter("abc")).toEqual(jitter("abc"));
    });
    it("stays within the amount bound", () => {
        const j = jitter("some-listing-id", 0.01);
        expect(Math.abs(j.dLat)).toBeLessThanOrEqual(0.01);
        expect(Math.abs(j.dLng)).toBeLessThanOrEqual(0.01);
    });
});

describe("geoWithJitter", () => {
    it("does not move exact points", () => {
        expect(geoWithJitter("x", { lat: 41, lng: 69, level: "exact" })).toEqual({ lat: 41, lng: 69, level: "exact" });
    });
    it("moves district points", () => {
        const out = geoWithJitter("x", { lat: 41, lng: 69, level: "district" });
        expect(out.lat).not.toBe(41);
        expect(out.level).toBe("district");
    });
});
