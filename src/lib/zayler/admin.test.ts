import { readFileSync } from "fs";
import JSZip from "jszip";
import { describe, expect, it } from "vitest";
import { readSheet } from "@/lib/uzum-bot/xlsx-read";
import { findCars, guessCars } from "./cars";
import { bannerTarget, parseBanners, parseProduct, thumbImg, uzumImg } from "./product";
import { uzumUrl } from "@/components/zayler/telegram";
import { newItems } from "./uzum-sync";
import { articleOf, countryUz, itemsFromSheet, itemsFromUzum, templateColumns } from "./uzum-file";

const sheet = async () => readSheet(await JSZip.loadAsync(readFileSync("src/lib/uzum-bot/__fixtures__/template.xlsm")), "Лист1");

describe("mashina nomlari", () => {
    it("nomdan modelni topadi, taxmin qilmaydi", () => {
        expect(guessCars("Old tormoz kolodkasi Chevrolet Cobalt, Gentra")).toEqual(["Chevrolet Cobalt", "Chevrolet Gentra"]);
        expect(guessCars("Колодки Кобальт")).toEqual(["Chevrolet Cobalt"]);
        expect(guessCars("Filtr Captiva 5 uchun")).toEqual(["Chevrolet Captiva 5"]);
        expect(guessCars("BYD Han tormoz")).toEqual(["BYD Han"]);
        expect(guessCars("GM 84847749 old tormoz kolodkasi")).toEqual([]);
        expect(guessCars("Sealion rezina 5 dona")).toEqual([]);
    });
    it("qidiruv boshqa nomlarni ham biladi", () => {
        expect(findCars("daewoo nexia").map((c) => c.id)).toEqual(["nexia-2", "nexia-1"]);
        expect(findCars("byd").length).toBe(14);
    });
});

describe("Uzum fayli", () => {
    it("shablon ustunlaridan qo'shimcha maydonlar", async () => {
        const c = templateColumns(await sheet());
        expect(c.map((x) => x.label)).toEqual(["Model", "Ishlab chiqarilgan", "Tavsif", "Tarkibi", "Ishlatish", "Rangi", "O'lchami", "Og'irligi, g", "Balandligi, mm", "Eni, mm", "Uzunligi, mm"]);
        expect(c[1]).toMatchObject({ required: true, kind: "country" });
    });
    it("yangi ustun formada o'z nomi bilan chiqadi, surilgan ustun ham o'qiladi", async () => {
        const [a, h, help] = await sheet();
        const moved = ["Сторона установки*", ...h];
        const row = moved.map((t) => ({ "Название товара UZ*": "Old kolodka Cobalt", "Идентификатор от продавца": "GM95231012", "Бренд*": "General Motors (GM)", "Страна производства*": "Южная Корея", "Цена продажи (som)*": "285000", "Ссылки на фото*": "https://a.uz/1.jpg,https://a.uz/2.jpg", "Сторона установки*": "Old" })[t] ?? "");
        expect(templateColumns([a, moved, help])[0]).toMatchObject({ title: "Сторона установки", required: true });
        expect(itemsFromSheet([a, moved, help, row, []])).toEqual([{
            article: "95231012", name: "Old kolodka Cobalt", brand: "General Motors (GM)", price: 285000, category: "tormoz", cars: ["Chevrolet Cobalt"],
            images: ["https://a.uz/1.jpg", "https://a.uz/2.jpg"], specs: [["Сторона установки", "Old"], ["Ishlab chiqarilgan", "Janubiy Koreya"]],
        }]);
    });
    it("bo'sh shablonda tovar yo'q", async () => { expect(itemsFromSheet(await sheet())).toEqual([]); });
    it("davlat va artikul", () => {
        expect(countryUz("Китай")).toBe("Xitoy");
        expect(countryUz("СНГ")).toBe("СНГ");
        expect(articleOf("GMC 123")).toBe("123");
        expect(articleOf("Кобальт")).toBe("");
    });
    it("Uzum API: arxiv va bloklangan o'tmaydi", () => {
        const r = itemsFromUzum([{ title: "Moy filtri", image: "https://images.uzum.uz/x/original.jpg", skuList: [{ sellerItemCode: "GM111", price: 90000 }, { sellerItemCode: "GM222", archived: true }, { sellerItemCode: "GM333", blocked: true }] }]);
        expect(r).toHaveLength(1);
        expect(r[0]).toMatchObject({ article: "111", price: 90000, category: "filtr" });
    });
});

describe("boshqaruv tekshiruvi", () => {
    const ok = { article: "95 23", name: "Kolodka", price: 1000, stock: null };
    it("tovar", () => {
        expect(parseProduct(ok)).toMatchObject({ ok: true, value: { article: "9523", stock: null, active: true, category: "boshqa" } });
        for (const bad of [{ article: "a/b" }, { name: "ab" }, { price: 1.5 }, { price: -1 }, { price: "5" }, { stock: -1 }, { uzumUrl: "https://uzum.uz.evil.com/x" }]) expect(parseProduct({ ...ok, ...bad }).ok).toBe(false);
        const p = parseProduct({ ...ok, images: ["javascript:alert(1)", "http://a.uz/1.jpg", "/zayler/../x", "/zayler/a/b.webp"] });
        expect(p.ok && p.value.images).toEqual(["/zayler/a/b.webp"]);
        expect(parseProduct(null).ok).toBe(false);
    });
    it("banner", () => {
        expect(parseBanners([{ title: "Aksiya", link: "qidiruv" }]).ok).toBe(true);
        expect(parseBanners([{ title: "" }]).ok).toBe(false);
        expect(parseBanners([{ title: "x", link: "javascript:alert(1)" }]).ok).toBe(false);
        expect(bannerTarget("https://uzum.uz/ru/shop/zayler")).toEqual({ url: "https://uzum.uz/ru/shop/zayler" });
        expect(bannerTarget("95231012")).toEqual({ article: "95231012" });
    });
});

describe("Uzum sinxroni", () => {
    it("faqat yangi tovar tushadi: borini va o'chirilganini qaytarmaydi", () => {
        const r = itemsFromUzum([{ title: "Filtr", skuList: [{ sellerItemCode: "A1", price: 1000 }, { sellerItemCode: "A2", price: 1000 }, { sellerItemCode: "A3", price: 1000 }] }]);
        expect(newItems(r, ["A1"], ["A2"]).map((i) => i.article)).toEqual(["A3"]);
    });
    it("artikuli o'qilmaydigan SKU yo'qolmaydi", () => {
        expect(itemsFromUzum([{ title: "Kolodka", skuList: [{ skuId: 77, sellerItemCode: "КОЛОДКА", price: 5000 }] }])[0]).toMatchObject({ article: "UZ77", price: 5000 });
    });
    it("Uzum rasmi fayl nomi bilan ochiladi, ro'yxatda kichigi", () => {
        const [i] = itemsFromUzum([{ title: "Kolodka", image: "https://images.uzum.uz/dcna3dltssac73efqsn0", skuList: [{ sellerItemCode: "A1", price: 1 }] }]);
        expect(i.images).toEqual(["https://images.uzum.uz/dcna3dltssac73efqsn0/original.jpg"]);
        expect(uzumImg(i.images[0])).toBe(i.images[0]);
        expect(uzumImg("/zayler/a/b.webp")).toBe("/zayler/a/b.webp");
        expect(thumbImg(i.images[0])).toBe("https://images.uzum.uz/dcna3dltssac73efqsn0/t_product_540_high.jpg");
    });
    it("havola tilsiz ochiladi", () => {
        expect(uzumUrl("https://uzum.uz/uz/shop/zayler")).toBe("https://uzum.uz/shop/zayler");
        expect(uzumUrl("https://uzum.uz/shop/zayler")).toBe("https://uzum.uz/shop/zayler");
    });
});
