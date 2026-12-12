import { describe, expect, test } from "vitest";
import { buildRow, groupByCategory, IMAGE_SEP, missingFields, skuCode, validateItem, type UzumFields } from "./fields";
import type { TemplateLists, UzumCategory } from "./template-lists";

const PADS: UzumCategory = {
    id: "16614", title: "Тормозные колодки", hasFilters: false,
    fullPath: "Автотовары > Автозапчасти > Тормозная система > Тормозные колодки",
};
const ORTHO: UzumCategory = { id: "15983", title: "Ортезы", fullPath: "Здоровье > Ортопедические изделия > Ортезы", hasFilters: true };
const LISTS: TemplateLists = {
    categories: [PADS, ORTHO],
    brands: ["General Motors (GM)", "ACDelco", "Chevrolet"],
    countries: ["США", "Мексика", "Южная Корея"],
};
const IMG = "https://www.forhumo.uz/uzum-img/abc123.jpg";
const GOOD: UzumFields = {
    article: "84847749", brand: "General Motors (GM)", categoryId: "16614", country: "США",
    nameRu: "Передние тормозные колодки GM 84847749", nameUz: "GM 84847749 old tormoz kolodkalari",
    descRu: "Оригинальные колодки.", descUz: "Original kolodkalar.", shortRu: "Оригинал GM", shortUz: "Original GM",
    mxik: "08708001001000000", price: 650000, oldPrice: 800000,
    weightG: 2100, heightMm: 70, widthMm: 130, lengthMm: 180, imageUrls: [IMG, IMG.replace("abc123", "def456")],
};

describe("fields", () => {
    test("skuCode", () => {
        expect(skuCode("General Motors (GM)", "84847749")).toBe("GM84847749");
        expect(skuCode("ACDelco", "12-345")).toBe("ACD12-345");
        expect(skuCode("Mobis", "58101 3S", "-2")).toBe("MOB581013S-2");
    });

    test("validateItem accepts the 84847749 example", () => {
        expect(validateItem(GOOD, LISTS)).toEqual([]);
    });

    test.each<[Partial<UzumFields>, string]>([
        [{ brand: "GM" }, "Brend"],
        [{ country: "Америка" }, "Mamlakat"],
        [{ categoryId: "15983" }, "filtr"],
        [{ categoryId: "99999" }, "Kategoriya"],
        [{ mxik: "123" }, "MXIK"],
        [{ mxik: "0870800100100000A" }, "MXIK"],
        [{ price: 900000, oldPrice: 800000 }, "narx"],
        [{ price: 650000.5 }, "narx"],
        [{ weightG: 0 }, "Og'irlik"],
        [{ lengthMm: -5 }, "O'lcham"],
        [{ imageUrls: [] }, "Rasm"],
        [{ imageUrls: ["http://x.uz/a.jpg"] }, "Rasm"],
        [{ nameRu: "" }, "Nom"],
    ])("validateItem rejects %o", (patch, word) => {
        expect(validateItem({ ...GOOD, ...patch } as UzumFields, LISTS).join(" ")).toContain(word);
    });

    test("buildRow maps columns", () => {
        const r = buildRow(GOOD, PADS);
        expect(r).toMatchObject({
            A: GOOD.nameRu, B: "GM84847749", C: GOOD.nameUz, D: "GM84847749", E: "Тормозные колодки", F: "16614",
            G: "General Motors (GM)", I: "США", J: GOOD.descRu, K: GOOD.descUz, L: GOOD.shortRu, M: GOOD.shortUz,
            T: GOOD.imageUrls.join(IMAGE_SEP), V: GOOD.mxik, Y: 650000, Z: 800000, AA: 2100, AB: 70, AC: 130, AD: 180,
        });
        expect(r.H).toBeUndefined();
    });

    test("missingFields lists empty required in order", () => {
        expect(missingFields({ article: "1", brand: "General Motors (GM)" })[0]).toBe("categoryId");
        expect(missingFields(GOOD)).toEqual([]);
        expect(missingFields({ ...GOOD, imageUrls: [] })).toEqual(["imageUrls"]);
    });

    test("groupByCategory keeps order inside group", () => {
        const g = groupByCategory([GOOD, { ...GOOD, categoryId: "16612", article: "2" }, { ...GOOD, article: "3" }]);
        expect([...g.keys()]).toEqual(["16614", "16612"]);
        expect(g.get("16614")!.map((x) => x.article)).toEqual(["84847749", "3"]);
    });
});
