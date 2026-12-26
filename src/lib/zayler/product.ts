// Zayler do'koni — boshqaruvdan keladigan tovar va banner tekshiruvi (sof funksiyalar, testli).
import { CATEGORIES, uzumLink } from "./catalog";

export type ProductInput = {
    article: string; name: string; note: string; brand: string; category: string; cars: string[]; specs: [string, string][];
    price: number; stock: number | null; images: string[]; cutout: boolean; uzumUrl: string | null; active: boolean;
};
export type Banner = { id: string; image: string | null; title: string; text: string; link: string; active: boolean };
/** Fayl yoki Uzum'dan o'qilgan tovar: saqlashdan oldin ko'rsatiladi. */
export type ImportItem = Pick<ProductInput, "article" | "name" | "brand" | "price" | "images" | "specs" | "cars" | "category">;

const MAX_PRICE = 500_000_000;
const str = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "");
const int = (v: unknown, max: number) => (typeof v === "number" && Number.isInteger(v) && v >= 0 && v <= max ? v : null);

export const cleanArticle = (v: unknown): string => {
    const a = typeof v === "string" ? v.replace(/\s+/g, "") : "";
    return /^[\w.-]{1,60}$/.test(a) ? a : "";
};

/** Uzum API rasmni faqat kaliti bilan beradi (https://images.uzum.uz/<kalit>): fayl nomisiz u 404 qaytaradi. */
export const uzumImg = (u: string): string => u.replace(/^(https:\/\/images\.uzum\.uz\/[\w-]+)\/?$/, "$1/original.jpg");
/** Ro'yxat uchun kichik nusxa (Uzum rasmida 540 px); qolgan rasm o'zgarmaydi. */
export const thumbImg = (u: string): string => u.replace(/^(https:\/\/images\.uzum\.uz\/[\w-]+)\/original\.jpg$/, "$1/t_product_540_high.jpg");

/** Rasm: https havola yoki public/zayler ichidagi fayl. */
export const imageUrl = (v: unknown): string | null => {
    if (typeof v !== "string" || v.length > 600) return null;
    if (/^\/zayler\/[\w./-]+$/.test(v) && !v.includes("..")) return v;
    try { const u = new URL(v); return u.protocol === "https:" ? uzumImg(u.toString()) : null; } catch { return null; }
};
const images = (v: unknown) => (Array.isArray(v) ? [...new Set(v.map(imageUrl).filter((x): x is string => !!x))].slice(0, 10) : []);
const specs = (v: unknown): [string, string][] => (Array.isArray(v) ? v : [])
    .map((x): [string, string] => (Array.isArray(x) ? [str(x[0], 40), str(x[1], 200)] : ["", ""])).filter(([k, t]) => k && t).slice(0, 30);
const cars = (v: unknown) => (Array.isArray(v) ? [...new Set(v.map((c) => str(c, 40)).filter(Boolean))].slice(0, 90) : []);
const category = (v: unknown) => (CATEGORIES.some((c) => c.id === v) ? (v as string) : "boshqa");

type Parsed<T> = { ok: true; value: T } | { ok: false; error: string };

export function parseProduct(raw: unknown): Parsed<ProductInput> {
    const r = (raw ?? {}) as Record<string, unknown>;
    const article = cleanArticle(r.article), name = str(r.name, 160), price = int(r.price, MAX_PRICE);
    if (!article) return { ok: false, error: "bad_article" };
    if (name.length < 3) return { ok: false, error: "bad_name" };
    if (price === null) return { ok: false, error: "bad_price" };
    const stock = r.stock === null || r.stock === undefined ? null : int(r.stock, 99_999);
    if (stock === null && r.stock !== null && r.stock !== undefined) return { ok: false, error: "bad_stock" };
    const link = str(r.uzumUrl, 400), uzumUrl = link ? uzumLink(link) : null;
    if (link && !uzumUrl) return { ok: false, error: "bad_link" };
    return {
        ok: true, value: {
            article, name, price, stock, uzumUrl, note: str(r.note, 160), brand: str(r.brand, 60), category: category(r.category),
            cars: cars(r.cars), specs: specs(r.specs), images: images(r.images), cutout: r.cutout === true, active: r.active !== false,
        },
    };
}

export function parseBanners(raw: unknown): Parsed<Banner[]> {
    if (!Array.isArray(raw) || raw.length > 10) return { ok: false, error: "bad_request" };
    const out: Banner[] = [];
    for (const x of raw as Record<string, unknown>[]) {
        const image = x?.image ? imageUrl(x.image) : null, title = str(x?.title, 70), link = str(x?.link, 400);
        if (!image && !title) return { ok: false, error: "empty_banner" };
        if (link && !bannerTarget(link)) return { ok: false, error: "bad_link" };
        out.push({ id: str(x.id, 40) || `b${out.length}`, image, title, text: str(x.text, 140), link, active: x.active !== false });
    }
    return { ok: true, value: out };
}

/** Banner bosilganda: https havola, tovar artikuli yoki "qidiruv". */
export function bannerTarget(link: string): { url: string } | { article: string } | { find: true } | null {
    if (link === "qidiruv") return { find: true };
    if (/^https:\/\//.test(link)) { const url = imageUrl(link); return url ? { url } : null; }
    const article = cleanArticle(link);
    return article ? { article } : null;
}
