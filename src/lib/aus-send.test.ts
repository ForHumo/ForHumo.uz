import { describe, it, expect } from "vitest";
import { buildSendPlan, eligibleRecipients, parseRecipientKey, type PlanListing } from "./aus-send";

const base: PlanListing = {
    photos: ["a", "b", "c"], lat: null, lng: null, price: 62000, currency: "y.e", dealType: "SALE",
    propertyType: "Kvartira", rooms: 3, areaM2: 72, floor: "5/9", district: "Yunusobod",
    addressText: "Bodomzor", condition: "Yevroremont", description: "Yorug' kvartira", sellerName: "Ali", phone: "+998901234567",
};

describe("buildSendPlan", () => {
    it("tanlangan rasmlarni oladi, koordinatasiz joylashuvni tashlaydi", () => {
        const p = buildSendPlan(base, { photos: true, location: true, full: true, phone: false }, [0, 2]);
        expect(p.photoUrls).toEqual(["a", "c"]);
        expect(p.location).toBeNull();
        expect(p.text).toContain("Yunusobod");
    });
    it("rasm o'chirilsa photoUrls bo'sh; indeks berilmasa hammasi", () => {
        expect(buildSendPlan(base, { photos: false, location: false, full: true, phone: false }).photoUrls).toEqual([]);
        expect(buildSendPlan(base, { photos: true, location: false, full: false, phone: false }).photoUrls).toEqual(["a", "b", "c"]);
    });
    it("bo'sh indeks massivi = hech qaysi rasm (hamma emas)", () => {
        expect(buildSendPlan(base, { photos: true, location: false, full: false, phone: false }, []).photoUrls).toEqual([]);
    });
    it("koordinata bo'lsa location qaytaradi", () => {
        const p = buildSendPlan({ ...base, lat: 41.3, lng: 69.2 }, { photos: false, location: true, full: false, phone: false });
        expect(p.location).toEqual({ lat: 41.3, lng: 69.2 });
    });
    it("egasi telefoni faqat phone yoqilsa qo'shiladi", () => {
        expect(buildSendPlan(base, { photos: false, location: false, full: true, phone: false }).text).not.toContain("+998901234567");
        expect(buildSendPlan(base, { photos: false, location: false, full: false, phone: true }).text).toContain("+998901234567");
    });
    it("hech narsa tanlanmasa text null", () => {
        expect(buildSendPlan(base, { photos: false, location: false, full: false, phone: false }).text).toBeNull();
    });
});

describe("eligibleRecipients", () => {
    it("chat id'si yo'qlarni tashlaydi", () => {
        const r = eligibleRecipients(
            [{ id: "ag1", name: "A", telegramId: "111" }, { id: "ag2", name: "B", telegramId: null }],
            [{ id: "b1", name: "Mijoz", telegramChatId: "222" }, { id: "b2", name: "X", telegramChatId: null }],
            { username: "me", telegramId: "999" },
        );
        expect(r.map((x) => x.key)).toEqual(["self:999", "agent:ag1", "buyer:b1"]);
        expect(r.find((x) => x.key === "agent:ag1")?.chatId).toBe("111");
    });
    it("self telegramId yo'q bo'lsa self chiqmaydi", () => {
        const r = eligibleRecipients([], [], { username: "me", telegramId: null });
        expect(r).toEqual([]);
    });
});

describe("parseRecipientKey", () => {
    it("self/agent/buyer ajratadi", () => {
        expect(parseRecipientKey("self:12345")).toEqual({ kind: "SELF", ref: "12345" });
        expect(parseRecipientKey("agent:ckxyz")).toEqual({ kind: "AGENT", ref: "ckxyz" });
        expect(parseRecipientKey("buyer:ckabc")).toEqual({ kind: "BUYER", ref: "ckabc" });
    });
    it("ref ichida ':' bo'lsa saqlanadi", () => {
        expect(parseRecipientKey("self:a:b")).toEqual({ kind: "SELF", ref: "a:b" });
    });
    it("noto'g'ri → null", () => {
        expect(parseRecipientKey("x:1")).toBeNull();
        expect(parseRecipientKey("agent:")).toBeNull();
        expect(parseRecipientKey("")).toBeNull();
    });
});
