import { describe, it, expect } from "vitest";
import { isValidLeadStatus, LEAD_STATUSES, LEAD_STATUS_LABEL } from "./aus-leads";

describe("isValidLeadStatus", () => {
    it("haqiqiy holatlarni qabul qiladi", () => {
        expect(isValidLeadStatus("DEAL")).toBe(true);
        expect(isValidLeadStatus("NEW")).toBe(true);
        expect(isValidLeadStatus("DEAD")).toBe(true);
    });
    it("yaroqsiz qiymatlarni rad etadi", () => {
        expect(isValidLeadStatus("x")).toBe(false);
        expect(isValidLeadStatus("")).toBe(false);
        expect(isValidLeadStatus(null)).toBe(false);
        expect(isValidLeadStatus(5)).toBe(false);
        expect(isValidLeadStatus("new")).toBe(false); // katta-kichik sezgir
    });
    it("har bir holat uchun o'zbekcha yorliq bor", () => {
        for (const s of LEAD_STATUSES) {
            expect(typeof LEAD_STATUS_LABEL[s]).toBe("string");
            expect(LEAD_STATUS_LABEL[s].length).toBeGreaterThan(0);
        }
    });
});
