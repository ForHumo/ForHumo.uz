import { describe, it, expect } from "vitest";
import { normalizeRealtorPhone, groupRealtors, type RealtorListingLite } from "./aus-realtors";

function L(phone: string | null, sellerName: string | null, district: string | null = null): RealtorListingLite {
    return { phone, sellerName, district, dealType: "SALE" };
}

describe("normalizeRealtorPhone", () => {
    it("faqat raqamlarni oladi va oxirgi 9 ta raqamni qaytaradi", () => {
        expect(normalizeRealtorPhone("+998 90 123 45 67")).toBe("901234567");
        expect(normalizeRealtorPhone("998901234567")).toBe("901234567");
        expect(normalizeRealtorPhone("901234567")).toBe("901234567");
    });
    it("bo'sh/yaroqsizda null", () => {
        expect(normalizeRealtorPhone(null)).toBeNull();
        expect(normalizeRealtorPhone("")).toBeNull();
        expect(normalizeRealtorPhone("abc")).toBeNull();
        expect(normalizeRealtorPhone("12")).toBeNull(); // juda qisqa
    });
});

describe("groupRealtors", () => {
    it("bir xil raqamli 3+ e'lonni guruhlaydi, 3 tadan kamini chiqarib tashlaydi", () => {
        const listings: RealtorListingLite[] = [
            L("+998901234567", "Aziz", "Yunusobod"),
            L("998 90 123 45 67", "Aziz R.", "Chilonzor"),
            L("901234567", "Aziz", "Yunusobod"),
            L("+998935555555", "Bek"), // faqat 1 ta — chiqib ketadi
        ];
        const groups = groupRealtors(listings, 3);
        expect(groups).toHaveLength(1);
        expect(groups[0].phone).toBe("901234567");
        expect(groups[0].count).toBe(3);
        expect(groups[0].districts).toEqual(expect.arrayContaining(["Yunusobod", "Chilonzor"]));
        expect(groups[0].names).toContain("Aziz");
    });
    it("telefonsiz e'lonlarni tashlaydi", () => {
        const groups = groupRealtors([L(null, "X"), L(null, "Y"), L(null, "Z")], 1);
        expect(groups).toHaveLength(0);
    });
    it("natijani e'lon soni bo'yicha kamayish tartibida qaytaradi", () => {
        const listings: RealtorListingLite[] = [
            L("900000001", "A"), L("900000001", "A"), L("900000001", "A"), L("900000001", "A"),
            L("900000002", "B"), L("900000002", "B"), L("900000002", "B"),
        ];
        const groups = groupRealtors(listings, 3);
        expect(groups.map((g) => g.count)).toEqual([4, 3]);
    });
});
