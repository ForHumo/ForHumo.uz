import { describe, it, expect } from "vitest";
import { packPoint, unpackPoint } from "./aus-map-points";
import type { AusMapPoint } from "./aus-listings";

const P: AusMapPoint = {
    id: "a1", lat: 41.311234567, lng: 69.27, dealType: "SALE", propertyType: "uy", price: 90000, currency: "y.e", rooms: 4,
    areaM2: 120, floor: null, district: "Sergeli tumani", listedAt: "2026-12-25T10:20:30.000Z", landSotix: 6,
};

describe("xarita nuqtasi", () => {
    it("siqilib, yana o'sha ma'lumotga ochiladi", () => {
        const back = unpackPoint(JSON.parse(JSON.stringify(packPoint(P))));
        expect(back).toMatchObject({ ...P, lat: 41.31123, listedAt: expect.any(String) });
        expect(new Date(back.listedAt!).getTime()).toBe(new Date("2026-12-25T10:20:30.000Z").getTime());
    });
    it("bo'sh maydonlar null bo'lib qaytadi", () => {
        const back = unpackPoint(JSON.parse(JSON.stringify(packPoint({ ...P, price: null, listedAt: null, landSotix: undefined }))));
        expect(back.price).toBeNull();
        expect(back.listedAt).toBeNull();
        expect(back.landSotix).toBeNull();
    });
});
