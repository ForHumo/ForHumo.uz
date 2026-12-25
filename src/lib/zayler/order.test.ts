import { createHmac } from "node:crypto";
import { describe, expect, test } from "vitest";
import { guessCategory, som, uzumLink } from "./catalog";
import { verifyInitData } from "./initdata";
import { FROM, formatPhone, normalizePhone, parseCard, parseOrderInput, priceItems, courierLine, splitItems } from "./order";

const TOKEN = "1:test";
const sign = (f: Record<string, string>, token = TOKEN) => {
    const check = Object.entries(f).map(([k, v]) => `${k}=${v}`).sort().join("\n");
    const hash = createHmac("sha256", createHmac("sha256", "WebAppData").update(token).digest()).update(check).digest("hex");
    return new URLSearchParams({ ...f, hash }).toString();
};
const NOW = 1_800_000_000;
const good = { auth_date: String(NOW - 10), query_id: "q", signature: "abc", user: JSON.stringify({ id: 42, first_name: "Ali" }) };

describe("initData", () => {
    test("to'g'ri imzo → foydalanuvchi", () => expect(verifyInitData(sign(good), TOKEN, NOW)?.id).toBe(42));
    test("boshqa token, o'zgartirilgan user, eski sana, bo'sh → null", () => {
        expect(verifyInitData(sign(good, "2:x"), TOKEN, NOW)).toBeNull();
        expect(verifyInitData(sign(good).replace("42", "43"), TOKEN, NOW)).toBeNull();
        expect(verifyInitData(sign({ ...good, auth_date: String(NOW - 90000) }), TOKEN, NOW)).toBeNull();
        expect(verifyInitData(sign({ auth_date: String(NOW) }), TOKEN, NOW)).toBeNull();
        expect(verifyInitData("", TOKEN, NOW)).toBeNull();
        expect(verifyInitData(sign(good), undefined, NOW)).toBeNull();
    });
});

const input = { clientKey: "a".repeat(20), items: [{ article: "95231012", qty: 2 }], delivery: "KURYER", phone: "90 123 45 67", lat: 41.3, lng: 69.2, address: " Chilonzor ", quote: "q" };
describe("buyurtma kirishi", () => {
    test("tozalaydi", () => {
        const r = parseOrderInput(input);
        expect(r.ok && r.value.phone).toBe("+998901234567");
        expect(r.ok && r.value.address).toBe("Chilonzor");
    });
    test.each([
        [{ items: [] }, "empty_cart"], [{ phone: "123" }, "bad_phone"], [{ lat: 0, lng: 0 }, "bad_location"], [{ lat: NaN }, "bad_location"],
        [{ items: [{ article: "1", qty: -1 }] }, "bad_request"], [{ items: [{ article: "1", qty: 1.5 }] }, "bad_request"],
        [{ items: [{ article: "1", qty: 1 }, { article: "1", qty: 9 }] }, "bad_request"], [{ delivery: "X" }, "bad_request"], [{ clientKey: "" }, "bad_request"],
    ])("rad etadi %j", (patch, error) => expect(parseOrderInput({ ...input, ...patch })).toEqual({ ok: false, error }));
});

test("narx bazadan, yashirin/narxsiz/qoldiqsiz tovar o'tmaydi", () => {
    const p = { article: "a", name: "A", price: 100, stock: 2, active: true };
    expect(priceItems([{ article: "a", qty: 2 }], [p])).toMatchObject({ ok: true, total: 200 });
    expect(priceItems([{ article: "a", qty: 3 }], [p])).toMatchObject({ error: "out_of_stock" });
    expect(priceItems([{ article: "a", qty: 1 }], [{ ...p, price: 0 }])).toMatchObject({ error: "unavailable" });
    expect(priceItems([{ article: "a", qty: 1 }], [{ ...p, active: false }])).toMatchObject({ error: "unavailable" });
    expect(priceItems([{ article: "b", qty: 1 }], [p])).toMatchObject({ error: "unavailable" });
});

test("holatlar: faqat tekshiruvdagi buyurtma to'langan bo'ladi", () => {
    expect(FROM.PAID).toEqual(["CHECKING"]);
    expect(FROM.CANCELED).not.toContain("CHECKING");
});

test("yordamchilar", () => {
    expect(normalizePhone("+998 (90) 123-45-67")).toBe("+998901234567");
    expect(normalizePhone("+7 900 123 45 67")).toBeNull();
    expect(formatPhone("+998901234567")).toBe("+998 90 123 45 67");
    expect(parseCard("0000 1111 2222 3333 ALI VALIYEV")).toEqual({ number: "0000 1111 2222 3333", name: "ALI VALIYEV" });
    expect(parseCard("0000111122223333")).toBeNull();
    expect(parseCard("000011112222333 ALI")).toBeNull();
    expect(som(1285000)).toBe("1\u00a0285\u00a0000");
    expect(guessCategory("Old tormoz kolodkalari")).toBe("tormoz");
    expect(guessCategory("Rul")).toBe("boshqa");
    expect(uzumLink("https://uzum.uz/uz/product/x-1")).toContain("uzum.uz");
    expect(uzumLink("https://uzum.uz.evil.com/x")).toBeNull();
    expect(uzumLink("javascript:alert(1)")).toBeNull();
});

describe("kuryer qatori", () => {
    const goods = [{ article: "95231012", name: "Kolodka", price: 285_000, qty: 2 }];
    test("ro'yxatdan ajraladi", () => {
        expect(splitItems([...goods, courierLine({ km: 13.2, fee: 36_000 })])).toEqual({ items: goods, courier: { km: 13.2, fee: 36_000 } });
        expect(splitItems(goods)).toEqual({ items: goods, courier: null });
    });
});
