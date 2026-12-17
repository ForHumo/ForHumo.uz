import { describe, it, expect } from "vitest";
import { clusterPoints } from "./aus-cluster";

type P = { id: string; lat: number; lng: number };

describe("clusterPoints", () => {
    it("bo'sh massiv → bo'sh natija", () => {
        expect(clusterPoints<P>([], 12)).toEqual([]);
    });

    it("bitta nuqta → bitta point (klaster emas)", () => {
        const pts: P[] = [{ id: "a", lat: 41.3, lng: 69.2 }];
        const out = clusterPoints(pts, 12);
        expect(out).toHaveLength(1);
        expect(out[0]).toEqual({ type: "point", item: pts[0] });
    });

    it("yaqin ikki nuqta past zoomda → bitta klaster (count 2)", () => {
        const pts: P[] = [
            { id: "a", lat: 41.3000, lng: 69.2000 },
            { id: "b", lat: 41.3005, lng: 69.2005 },
        ];
        const out = clusterPoints(pts, 10);
        expect(out).toHaveLength(1);
        const c = out[0];
        expect(c.type).toBe("cluster");
        if (c.type === "cluster") {
            expect(c.count).toBe(2);
            expect(c.items).toHaveLength(2);
            // markaz — o'rtacha
            expect(c.lat).toBeCloseTo(41.30025, 5);
            expect(c.lng).toBeCloseTo(69.20025, 5);
        }
    });

    it("o'sha ikki nuqta yuqori zoomda → ikki alohida point", () => {
        const pts: P[] = [
            { id: "a", lat: 41.3000, lng: 69.2000 },
            { id: "b", lat: 41.3005, lng: 69.2005 },
        ];
        const out = clusterPoints(pts, 18);
        expect(out).toHaveLength(2);
        expect(out.every((o) => o.type === "point")).toBe(true);
    });

    it("uzoqdagi nuqtalar har doim alohida", () => {
        const pts: P[] = [
            { id: "a", lat: 41.3, lng: 69.2 },
            { id: "b", lat: 39.6, lng: 66.9 }, // Samarqand
        ];
        const out = clusterPoints(pts, 10);
        expect(out).toHaveLength(2);
    });
});
