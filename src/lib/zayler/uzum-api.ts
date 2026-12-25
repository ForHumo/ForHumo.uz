// Uzum Seller OpenAPI (api-seller.uzum.uz/api/seller-openapi) — o'z do'konimizdagi tovarlarni o'qish.
// Kalit: Uzum sotuvchi kabineti > "Ключи API" → Vercel env UZUM_SELLER_KEY.
import { itemsFromUzum, type UzumProduct } from "./uzum-file";
import type { ImportItem } from "./product";

const BASE = "https://api-seller.uzum.uz/api/seller-openapi";
const SIZE = 50, MAX_PAGES = 10;
// Vercel'ga qo'shtirnoq, bo'shliq yoki "Bearer " bilan qo'yilgan kalit ham ishlasin.
const key = () => (process.env.UZUM_SELLER_KEY ?? "").trim().replace(/^["']|["']$/g, "").replace(/^Bearer\s+/i, "").trim();
export const hasUzumKey = () => !!key();

async function get<T>(path: string): Promise<T> {
    const r = await fetch(`${BASE}${path}`, { headers: { Authorization: key(), Accept: "application/json" }, cache: "no-store", signal: AbortSignal.timeout(12_000) });
    if (!r.ok) throw new Error(`uzum ${r.status}`);
    return r.json() as Promise<T>;
}

export type UzumPull = { ok: true; items: ImportItem[] } | { ok: false; error: "no_key" | "bad_key" | "no_shop" | "uzum_down" };

export async function pullUzum(): Promise<UzumPull> {
    if (!hasUzumKey()) return { ok: false, error: "no_key" };
    try {
        const res = await get<{ id: number }[] | { payload?: { id: number }[] }>("/v1/shops");
        const shops = Array.isArray(res) ? res : res.payload ?? [];
        if (!shops.length) return { ok: false, error: "no_shop" };
        // ALL: tekshiruvdagi yoki qoldig'i tugagan tovar ham keladi; arxiv va bloklangani itemsFromUzum'da tushib qoladi.
        const all: UzumProduct[] = [];
        for (const s of shops) for (let page = 0; page < MAX_PAGES; page++) {
            const r = await get<{ productList?: UzumProduct[]; totalProductsAmount?: number }>(`/v1/product/shop/${s.id}?size=${SIZE}&page=${page}&filter=ALL`);
            all.push(...(r.productList ?? []));
            if ((r.productList?.length ?? 0) < SIZE) break;
        }
        return { ok: true, items: itemsFromUzum(all) };
    } catch (e) {
        console.error("[zayler] uzum api", e);
        return { ok: false, error: /uzum 40[13]/.test(String(e)) ? "bad_key" : "uzum_down" };
    }
}
