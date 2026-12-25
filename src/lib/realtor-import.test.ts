import { describe, it, expect } from "vitest";
import { joymeeId, planImport, reuseBuyerIds, type ExistingListing, type ImportRow } from "./realtor-import";

const NOW = new Date("2026-12-25T10:00:00Z");
const OLD = new Date("2026-12-01T10:00:00Z");
const ex = (id: string, n: number | null, o: Partial<ExistingListing> = {}): ExistingListing => ({
    id, link: n ? `https://joymee.uz/announcements/${n}` : null, sourceId: null, dealType: "SALE", price: 100, currency: "y.e",
    prevPrice: null, priceChangedAt: null, importedAt: OLD, ownerChatId: null, ausOwnerId: null, ...o,
});
const row = (n: number, o: Partial<ImportRow> = {}): ImportRow =>
    ({ link: `https://joymee.uz/announcements/${n}`, dealType: "SALE", price: 100, currency: "y.e", ...o }) as ImportRow;
const plan = (e: ExistingListing[], r: ImportRow[], keep: string[] = []) => planImport(e, r, new Set(keep), NOW);

describe("joymeeId", () => {
    it("eski va yangi havola ko'rinishidan bir xil raqamni oladi", () => {
        expect(joymeeId("https://joymee.uz/announcement/616424")).toBe("616424");
        expect(joymeeId("https://joymee.uz/announcements/616424")).toBe("616424");
        expect(joymeeId("https://joymee.uz/announcement/2-xonali-kvartira-616424")).toBe("616424");
        expect(joymeeId("https://boshqa.uz/1")).toBeNull();
        expect(joymeeId(null)).toBeNull();
    });
});

describe("planImport", () => {
    it("bazada bor e'lonning id'si saqlanadi — bitim uzilmaydi", () => {
        const p = plan([ex("a", 1), ex("b", 2)], [row(1), row(3)]);
        expect(p.create[0]).toMatchObject({ id: "a", importedAt: OLD });
        expect(p.create[1].id).toBeUndefined();
        expect(p.deleteIds.sort()).toEqual(["a", "b"]);
    });
    it("yig'uvchi topgan (sourceId) e'lonni ham taniydi, takror yaratmaydi", () => {
        const p = plan([ex("a", null, { sourceId: "7" })], [row(7)]);
        expect(p.create).toHaveLength(1);
        expect(p.create[0].id).toBe("a");
    });
    it("mijoz yoki xodim qo'shgan e'lon o'chmaydi va ustidan yozilmaydi", () => {
        const p = plan([ex("own", null, { ownerChatId: "5" }), ex("staff", 9, { ausOwnerId: "u1" })], [row(9), row(1)]);
        expect(p.deleteIds).toEqual([]);
        expect(p.create).toHaveLength(1);
    });
    it("faol bitimdagi e'lon yangi ro'yxatda bo'lmasa ham qoladi", () => {
        expect(plan([ex("deal", 1), ex("b", 2)], [row(2), row(3)], ["deal"]).deleteIds).toEqual(["b"]);
    });
    it("sotuv importi ijara e'lonlariga tegmaydi", () => {
        expect(plan([ex("r", 1, { dealType: "RENT" }), ex("s", 2)], [row(2)]).deleteIds).toEqual(["s"]);
    });
    it("narx tushsa oldingi narx yoziladi, o'zgarmasa tarix saqlanadi", () => {
        const p = plan([ex("a", 1), ex("b", 2, { prevPrice: 150, priceChangedAt: OLD }), ex("c", 3)],
            [row(1, { price: 80 }), row(2), row(3, { price: 90, currency: "so'm" })]);
        expect(p.create[0]).toMatchObject({ prevPrice: 100, priceChangedAt: NOW });
        expect(p.create[1]).toMatchObject({ prevPrice: 150, priceChangedAt: OLD });
        expect(p.create[2].prevPrice ?? null).toBeNull();
    });
    it("chala fayl (yarmidan kam) bazani o'chirib yubormaydi", () => {
        const p = plan([ex("a", 1), ex("b", 2), ex("c", 3), ex("d", 4)], [row(1)]);
        expect(p.partial).toBe(true);
        expect(p.deleteIds).toEqual(["a"]);
    });
    it("bitta faylda takrorlangan havola bir marta yoziladi", () => {
        expect(plan([ex("a", 1)], [row(1), row(1)]).create).toHaveLength(1);
    });
    it("havolasiz qatorlar takror deb hisoblanmaydi", () => {
        expect(plan([], [row(1, { link: null }), row(1, { link: null })]).create).toHaveLength(2);
    });
});

describe("reuseBuyerIds", () => {
    it("telefoni bir xil mijoz id'sini saqlaydi, bitta id ikki marta ishlatilmaydi", () => {
        const r = reuseBuyerIds([{ id: "a", phone: "+998 90 123-45-67" }, { id: "b", phone: null }],
            [{ phone: "998901234567", name: "Ali" }, { phone: "998901234567", name: "Vali" }, { phone: null, name: "Nomsiz" }]);
        expect(r.map((x) => x.id)).toEqual(["a", undefined, undefined]);
    });
});
