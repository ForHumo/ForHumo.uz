import { describe, it, expect } from "vitest";
import { formatBudget } from "./aus-buyers";

describe("formatBudget", () => {
    it("min–max oralig'ini formatlaydi (y.e → $)", () => {
        const s = formatBudget(40000, 70000, "y.e");
        expect(s).toContain("$");
        expect(s).toContain("–");
    });
    it("faqat max → 'gacha', faqat min → 'dan', ikkalasi yo'q → ko'rsatilmagan", () => {
        expect(formatBudget(null, 5000000, "so'm")).toContain("gacha");
        expect(formatBudget(1000, null, "so'm")).toContain("dan");
        expect(formatBudget(null, null, "so'm")).toBe("Byudjet ko'rsatilmagan");
    });
});
