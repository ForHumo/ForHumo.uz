import { describe, it, expect } from "vitest";
import { canonDistrict, districtFromAddress, districtLabel, districtWhere } from "./aus-district";
import { regionOfDistrict, UZ_REGIONS } from "./uz-regions";

type Cond = { district?: { equals?: string; startsWith?: string } };
/** Postgres ILIKE xulqini taqlid qiladi: shart berilgan tuman yozuvini ushlaydimi? */
function hits(label: string, raw: string): boolean {
    const s = raw.toLowerCase();
    return (districtWhere(label) as Cond[]).some((c) => {
        const d = c.district;
        if (d?.equals) return s === d.equals.toLowerCase();
        return d?.startsWith ? s.startsWith(d.startsWith.toLowerCase()) : false;
    });
}

describe("districtWhere", () => {
    it.each([
        ["Shayxontohur", "Shayxontoxur tumani"], ["Yangi Toshkent", "Yangi toshkent"], ["Marhamat", "Marxamat tumani"],
        ["Ohangaron", "Oxongaron tumani"], ["Shahrisabz", "Shaxrisabz shahar"], ["Bo'z", "Bo'ston tumani"],
        ["Piskent", "Pskent tumani"], ["Xo'jaobod", "Ho'jaobod tumani"], ["Shahrixon", "Shaxrixon tumani"],
        ["Toyloq", "Tayloq tumani"], ["Bag'dod", "Bog'dod tumani"], ["Navbahor", "Navbaxor tumani"],
        ["Toshkent tumani", "Toshkent tumani"], ["Yangi Namangan", "Yangi Namangan tumani"],
        ["Mirzo Ulug'bek", "Мирзо-Улугбекский район"], ["Yunusobod", "Юнусабадский район"], ["Olmazor", "olmazor"],
        ["Mirzo Ulug'bek", "mirzo-ulugbek"], ["Yuqorichirchiq", "Верхнечирчикский район"],
    ])("%s filtri bazadagi '%s' ni topadi", (label, raw) => expect(hits(label, raw)).toBe(true));

    it.each([
        ["Chirchiq", "Yuqorichirchiq tumani"], ["Chirchiq", "Верхнечирчикский район"], ["Koson", "Kosonsoy tumani"],
        ["Quva", "Quvasoy shahar"], ["Namangan", "Yangi Namangan tumani"], ["Toshkent tumani", "Toshkent viloyati"],
    ])("%s filtri '%s' ni qo'shib yubormaydi", (label, raw) => expect(hits(label, raw)).toBe(false));

    it("viloyat tanlansa faqat o'z tumanlari chiqadi", () => {
        expect(hits("Toshkent viloyati", "Chirchiq shahar")).toBe(true);
        expect(hits("Toshkent viloyati", "Toshkent tumani")).toBe(true);
        expect(hits("Toshkent viloyati", "Samarqand shahar")).toBe(false);
        expect(hits("Toshkent viloyati", "Chilonzor tumani")).toBe(false);
    });
});

describe("districtFromAddress", () => {
    it("ko'cha emas, tuman qismini oladi", () => {
        expect(districtFromAddress("город Ташкент, Юнусабадский район, улица Амира Темура")).toBe("Yunusobod tumani");
        expect(districtFromAddress("Ташкентская область, Чирчик")).toBe("Chirchiq shahar");
        expect(districtFromAddress("Dubai, Marina")).toBe("Marina");
        expect(districtFromAddress("")).toBeNull();
    });
});

describe("districtLabel / canonDistrict", () => {
    it("har xil yozuvni bitta nomga keltiradi", () => {
        expect(districtLabel("Shayxontoxur tumani")).toBe("Shayxontohur");
        expect(districtLabel("Верхнечирчикский район")).toBe("Yuqorichirchiq");
        expect(districtLabel("Ташкентский район")).toBe("Toshkent tumani");
        expect(districtLabel("Dubai")).toBeNull();
        expect(districtLabel(null)).toBeNull();
    });
    it("ruscha yozuvni o'zbekcha ko'rinishga o'giradi, notanishini o'zgartirmaydi", () => {
        expect(canonDistrict("Юнусабадский район")).toBe("Yunusobod tumani");
        expect(canonDistrict("Чирчик")).toBe("Chirchiq shahar");
        expect(canonDistrict("Янги ташкент")).toBe("Yangi Toshkent");
        expect(canonDistrict("Dubai")).toBe("Dubai");
    });
    it("har tuman nomi o'ziga qaytadi", () => {
        for (const r of UZ_REGIONS) for (const d of r.districts) {
            expect(districtLabel(d)).toBe(d);
            expect(regionOfDistrict(d)).toBe(r.name);
        }
    });
});
