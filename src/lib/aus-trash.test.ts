import { describe, it, expect } from "vitest";
import { listingKey, notTrashedWhere, cleanTrashReason, trashDaysLeft, purgeCutoff, listingSnapshot } from "./aus-trash";

describe("listingKey", () => {
    it("prefers the link because ids change on every import", () => {
        expect(listingKey({ id: "a", link: "https://joymee.uz/announcements/1", sourceId: "1" })).toBe("https://joymee.uz/announcements/1");
        expect(listingKey({ id: "a", link: null, sourceId: "1" })).toBe("src:1");
        expect(listingKey({ id: "a", link: " ", sourceId: null })).toBe("id:a");
    });
});
describe("notTrashedWhere", () => {
    it("is empty when nothing is trashed", () => expect(notTrashedWhere([])).toEqual({}));
    it("keeps rows whose link or sourceId is null (SQL NOT IN null tuzog'i)", () => {
        expect(notTrashedWhere(["https://x/1", "src:5", "id:abc"])).toEqual({
            AND: [
                { OR: [{ link: null }, { link: { notIn: ["https://x/1"] } }] },
                { OR: [{ sourceId: null }, { sourceId: { notIn: ["5"] } }] },
                { id: { notIn: ["abc"] } },
            ],
        });
    });
});
describe("cleanTrashReason", () => {
    it("requires a real reason", () => {
        expect(cleanTrashReason("  sotilgan  ekan ")).toBe("sotilgan ekan");
        expect(cleanTrashReason("  a ")).toBeNull();
        expect(cleanTrashReason(5)).toBeNull();
        expect(cleanTrashReason("x".repeat(900))).toHaveLength(300);
    });
});
describe("90 days", () => {
    const now = new Date("2026-12-25T10:00:00Z");
    it("counts days left and the purge cutoff", () => {
        expect(trashDaysLeft("2026-12-25T09:00:00Z", now)).toBe(90);
        expect(trashDaysLeft("2026-12-15T10:00:00Z", now)).toBe(80);
        expect(trashDaysLeft("2026-01-01T00:00:00Z", now)).toBe(0);
        expect(purgeCutoff(now).toISOString()).toBe("2026-09-26T10:00:00.000Z");
    });
});
describe("listingSnapshot", () => {
    it("keeps only what the card needs", () => {
        const s = listingSnapshot({
            id: "a", link: "l", sourceId: null, dealType: "SALE", propertyType: "uy", price: 1, currency: "y.e", rooms: 3, areaM2: 4, floor: null,
            district: "Olmazor", addressText: "x", description: "4 sotix " + "z".repeat(5000), photos: ["p1", "p2"], listedAt: new Date("2026-12-01T00:00:00Z"),
            phone: "+998", sellerName: "Ali",
        });
        expect(s).toEqual({
            dealType: "SALE", propertyType: "uy", price: 1, currency: "y.e", rooms: 3, areaM2: 4, landSotix: 4, floor: null,
            district: "Olmazor", addressText: "x", photo: "p1", listedAt: "2026-12-01T00:00:00.000Z",
        });
    });
});
