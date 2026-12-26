import { describe, expect, it } from "vitest";
import { MAX_LINKED, packCart, unpackCart } from "./cart-link";

const p = (article: string, max = 9, soldOut = false) => ({ article, max, soldOut });

describe("savat havolasi", () => {
    it("tovar va soni o'zgarmay qaytadi, nuqta va harfli artikul ham", () => {
        const code = packCart([["52111713", 2], ["XITOY84847749", 1], ["GM-96.626/075", 9]]);
        expect(unpackCart(code, [p("52111713"), p("84847749"), p("XITOY84847749"), p("GM-96.626/075")])).toEqual({ "52111713": 2, XITOY84847749: 1, "GM-96.626/075": 9 });
    });
    it("Telegram start chegarasiga sig'adi", () => {
        const code = packCart(Array.from({ length: 30 }, (_, i) => [`A${i}`, 9]));
        expect(`c_${code}`).toMatch(/^[\w-]{1,64}$/);
        expect(Object.keys(unpackCart(code, Array.from({ length: 30 }, (_, i) => p(`A${i}`))))).toHaveLength(MAX_LINKED);
    });
    it("tugagan va yo'q tovar tushadi, soni omborga moslanadi", () => {
        const code = packCart([["A", 5], ["B", 1], ["C", 1]]);
        expect(unpackCart(code, [p("A", 2), p("B", 0, true)])).toEqual({ A: 2 });
    });
    it("buzilgan havola bo'sh savat beradi", () => {
        for (const bad of ["", "abc", "abcd0", "abcd1x", "<b>x1", packCart([["A", 1]]).repeat(13)]) expect(unpackCart(bad, [p("A")])).toEqual({});
    });
    it("200 ta ketma-ket artikul to'qnashmaydi", () => {
        const all = Array.from({ length: 200 }, (_, i) => String(52111700 + i));
        expect(new Set(all.map((a) => packCart([[a, 1]]))).size).toBe(200);
    });
});
