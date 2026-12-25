import { describe, it, expect } from "vitest";
import { formatListedDate, isFreshListing } from "./aus-date";

const now = new Date("2026-12-25T10:00:00Z");
describe("formatListedDate", () => {
    it("uses Tashkent calendar days", () => {
        expect(formatListedDate("2026-12-25T03:00:00Z", now)).toEqual({ rel: "Bugun", date: "25.12.2026" });
        expect(formatListedDate("2026-12-23T20:00:00Z", now)).toEqual({ rel: "Kecha", date: "24.12.2026" });
        expect(formatListedDate("2026-12-11T09:19:38Z", now)).toEqual({ rel: null, date: "11.12.2026" });
    });
    it("is null when the date is unknown or broken", () => {
        expect(formatListedDate(null, now)).toBeNull();
        expect(formatListedDate("x", now)).toBeNull();
    });
});
describe("isFreshListing", () => {
    it("is true only within 48 hours of the real publish date", () => {
        expect(isFreshListing("2026-12-24T09:00:00Z", now)).toBe(true);
        expect(isFreshListing("2026-12-20T09:00:00Z", now)).toBe(false);
        expect(isFreshListing(null, now)).toBe(false);
    });
});
