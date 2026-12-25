import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { listingAreaBit } from "./realtor-i18n";

describe("listingAreaBit (bot xabarlari)", () => {
    const house = { propertyType: "uy", areaM2: 4, description: null };
    it("hovli: Joymee sotixi m² ga o'giriladi, birlik xabar tilida", () => {
        expect(listingAreaBit("uz", house)).toBe("400 m² · 4 sotix");
        expect(listingAreaBit("ru", house)).toBe("400 m² · 4 сот.");
        expect(listingAreaBit("en", house)).toBe("400 m² · 4 sotix");
    });
    it("kvartira m² da qoladi, maydon yo'q bo'lsa null", () => {
        expect(listingAreaBit("uz", { propertyType: "kvartira", areaM2: 94 })).toBe("94 m² · 0,94 sotix");
        expect(listingAreaBit("uz", { propertyType: "uy", areaM2: null })).toBeNull();
    });
    it("bot kodi xom areaM2 ni m² deb chiqarmaydi", () => {
        const src = readFileSync("src/lib/realtor-bot.ts", "utf8");
        expect(src).not.toMatch(/areaM2\} m²/);
        expect(src).not.toMatch(/maydon: l\.areaM2/);
    });
});
