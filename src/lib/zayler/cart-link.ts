// Zayler do'koni — brauzerda yig'ilgan savatni botga o'tkazish (client + server, DB'siz).
// Telegram start parametri 64 belgigacha, shuning uchun har tovar 5 belgi: artikul izi (4) + soni (1).
import { MAX_QTY, type ShopProduct } from "./catalog";

export type Cart = Record<string, number>;
export const MAX_LINKED = 12;
const ABC = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";

/** FNV-1a, 24 bitga yig'ilgan. */
function mark(article: string): string {
    let h = 0x811c9dc5;
    for (const b of new TextEncoder().encode(article)) h = Math.imul(h ^ b, 0x01000193) >>> 0;
    h = (h >>> 24) ^ (h & 0xffffff);
    return [18, 12, 6, 0].map((s) => ABC[(h >>> s) & 63]).join("");
}

export const packCart = (items: [article: string, qty: number][]): string => items.slice(0, MAX_LINKED).map(([a, n]) => mark(a) + Math.min(MAX_QTY, Math.max(1, n))).join("");

/** Sotuvda yo'q yoki tugagan tovar tushib qoladi, soni omborga moslanadi. */
export function unpackCart(code: string, products: Pick<ShopProduct, "article" | "soldOut" | "max">[]): Cart {
    const cart: Cart = {};
    if (!/^(?:[\w-]{4}[1-9]){1,12}$/.test(code)) return cart;
    const by = new Map(products.map((p) => [mark(p.article), p]));
    for (let i = 0; i < code.length; i += 5) {
        const p = by.get(code.slice(i, i + 4));
        if (p && !p.soldOut) cart[p.article] = Math.min(Number(code[i + 4]), p.max);
    }
    return cart;
}
