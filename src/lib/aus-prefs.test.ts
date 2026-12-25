import { describe, it, expect } from "vitest";
import { parseAusPrefs, prefCookie } from "./aus-prefs";

describe("aus prefs", () => {
    it("defaults to dark, open rail, motion on", () => {
        expect(parseAusPrefs(() => undefined)).toEqual({ theme: "dark", rail: "open", motion: "on" });
    });
    it("reads known values and ignores junk", () => {
        const c: Record<string, string> = { "aus-theme": "light", "aus-rail": "mini", "aus-motion": "<x>" };
        expect(parseAusPrefs((k) => c[k])).toEqual({ theme: "light", rail: "mini", motion: "on" });
    });
    it("writes a year-long site cookie", () => {
        expect(prefCookie("theme", "light")).toBe("aus-theme=light; path=/; max-age=31536000; samesite=lax");
    });
});
