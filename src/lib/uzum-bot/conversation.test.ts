import { describe, expect, test } from "vitest";
import { applyAnswer, classifyMessage, nextQuestion, parseEditCommand, type TgMsg } from "./conversation";
import type { UzumFields } from "./fields";
import type { TemplateLists } from "./template-lists";

const LISTS: TemplateLists = {
    categories: [
        { id: "16614", title: "Тормозные колодки", fullPath: "Автотовары > Автозапчасти > Тормозная система > Тормозные колодки", hasFilters: false },
        { id: "15983", title: "Ортезы", fullPath: "Здоровье > Ортезы", hasFilters: true },
    ],
    brands: ["General Motors (GM)", "ACDelco", "Chevrolet"],
    countries: ["США", "Мексика", "Южная Корея"],
};
const GOOD: UzumFields = {
    article: "84847749", brand: "General Motors (GM)", categoryId: "16614", country: "США",
    nameRu: "Колодки GM 84847749", nameUz: "GM 84847749 kolodka", descRu: "Описание", descUz: "Tavsif",
    shortRu: "Кратко", shortUz: "Qisqa", mxik: "08708001001000000", price: 650000, oldPrice: 800000,
    weightG: 2100, heightMm: 70, widthMm: 130, lengthMm: 180, imageUrls: ["https://www.forhumo.uz/uzum-img/a.jpg"],
};

describe("classifyMessage", () => {
    test("compressed photo", () => expect(classifyMessage({ photo: [{}] } as TgMsg)).toBe("photo_compressed"));
    test("image document", () => expect(classifyMessage({ document: { file_id: "1", file_unique_id: "u", mime_type: "image/jpeg", file_name: "1.jpg" } } as TgMsg)).toBe("image_file"));
    test("image document without mime but with extension", () => expect(classifyMessage({ document: { file_id: "1", file_unique_id: "u", file_name: "1.WEBP" } } as TgMsg)).toBe("image_file"));
    test("template document", () => expect(classifyMessage({ document: { file_id: "1", file_unique_id: "u", file_name: "template_210826.xlsm" } } as TgMsg)).toBe("template_file"));
    test("command", () => expect(classifyMessage({ text: "/tugadi" } as TgMsg)).toBe("command"));
    test("text", () => expect(classifyMessage({ text: "84847749 old kolodka" } as TgMsg)).toBe("text"));
    test("other", () => expect(classifyMessage({ document: { file_id: "1", file_unique_id: "u", file_name: "a.pdf", mime_type: "application/pdf" } } as TgMsg)).toBe("other"));
});

describe("nextQuestion", () => {
    test("country buttons", () => {
        const q = nextQuestion({ ...GOOD, country: undefined } as Partial<UzumFields>)!;
        expect(q.field).toBe("country");
        expect(q.buttons?.flat()).toContain("США");
    });
    test("first missing in REQUIRED order", () => expect(nextQuestion({ article: "1" })!.field).toBe("brand"));
    test("complete → null", () => expect(nextQuestion(GOOD)).toBeNull());
});

describe("applyAnswer", () => {
    test("rejects dollars", () => expect(applyAnswer({}, "price", "$40", LISTS).error).toMatch(/so'm/));
    test("parses price with spaces", () => expect(applyAnswer({}, "price", "650 000 so'm", LISTS).fields.price).toBe(650000));
    test("never stores non-list country", () => {
        const r = applyAnswer({}, "country", "Amerikaa", LISTS);
        expect(r.fields.country).toBeUndefined();
        expect(r.error).toBeTruthy();
    });
    test("country alias", () => expect(applyAnswer({}, "country", "Amerika", LISTS).fields.country).toBe("США"));
    test("brand exact", () => expect(applyAnswer({}, "brand", "gm", LISTS).fields.brand).toBe("General Motors (GM)"));
    test("mxik digits only 16-17", () => {
        expect(applyAnswer({}, "mxik", "0870 8001 0010 00000", LISTS).fields.mxik).toBe("08708001001000000");
        expect(applyAnswer({}, "mxik", "123", LISTS).error).toMatch(/MXIK/);
    });
    test("weight kg and plain grams", () => {
        expect(applyAnswer({}, "weightG", "2.1 kg", LISTS).fields.weightG).toBe(2100);
        expect(applyAnswer({}, "weightG", "850", LISTS).fields.weightG).toBe(850);
    });
    test("dims answer fills all three", () => {
        expect(applyAnswer({}, "heightMm", "7x13x18 sm", LISTS).fields).toMatchObject({ heightMm: 70, widthMm: 130, lengthMm: 180 });
    });
    test("single dim with sm", () => expect(applyAnswer({}, "widthMm", "13 sm", LISTS).fields.widthMm).toBe(130));
    test("category by id; filtered category rejected", () => {
        expect(applyAnswer({}, "categoryId", "16614", LISTS).fields.categoryId).toBe("16614");
        expect(applyAnswer({}, "categoryId", "15983", LISTS).error).toBeTruthy();
    });
    test("category by title", () => expect(applyAnswer({}, "categoryId", "тормозные колодки", LISTS).fields.categoryId).toBe("16614"));
    test("name over 255 rejected", () => expect(applyAnswer({}, "nameRu", "a".repeat(256), LISTS).error).toBeTruthy());
    test("does not mutate input", () => {
        const f = { price: 1 };
        applyAnswer(f, "price", "650000", LISTS);
        expect(f.price).toBe(1);
    });
});

describe("parseEditCommand", () => {
    test("narx: 700000", () => expect(parseEditCommand("narx: 700 000")).toEqual({ field: "price", value: "700 000" }));
    test("eski narx", () => expect(parseEditCommand("Eski narx - 900000")).toEqual({ field: "oldPrice", value: "900000" }));
    test("mamlakat", () => expect(parseEditCommand("mamlakat: Meksika")).toEqual({ field: "country", value: "Meksika" }));
    test("free text → null", () => expect(parseEditCommand("nomini qisqaroq qil")).toBeNull());
});

import { mergeExtracted, mergeFreeEdit, hasDataRows } from "./conversation";
describe("merge rules", () => {
    test("current notes (ai) beat memo; answered fields beat both; det beats all", () => {
        const r = mergeExtracted({ memo: { country: "США", mxik: "1".repeat(17) }, ai: { country: "Мексика" }, prev: { price: 5 }, det: { weightG: 900 }, imageUrls: ["u"] });
        expect(r).toMatchObject({ country: "Мексика", mxik: "1".repeat(17), price: 5, weightG: 900, imageUrls: ["u"] });
    });
    test("free edit only takes text/category fields from AI", () => {
        const r = mergeFreeEdit({ ...GOOD }, { price: 50, nameRu: "Новое", article: "X1", categoryId: "16614" });
        expect(r.price).toBe(650000);
        expect(r.article).toBe("84847749");
        expect(r.nameRu).toBe("Новое");
    });
    test("hasDataRows detects product rows from row 4", () => {
        expect(hasDataRows([[], [], [], []])).toBe(false);
        expect(hasDataRows([[], [], [], ["Колодки"]])).toBe(true);
    });
});
