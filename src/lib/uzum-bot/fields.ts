// Bitta tovarning Uzum maydonlari: majburiy ro'yxat, tekshiruv va Лист1 satriga aylantirish.
import type { TemplateLists, UzumCategory } from "./template-lists";
import type { SheetRow } from "./xlsm-fill";

export type UzumFields = {
    article: string; brand: string; categoryId: string; country: string; model?: string;
    nameRu: string; nameUz: string; descRu: string; descUz: string; shortRu: string; shortUz: string;
    mxik: string; price: number; oldPrice: number;
    weightG: number; heightMm: number; widthMm: number; lengthMm: number;
    imageUrls: string[]; skuSuffix?: string;
};

export const REQUIRED: (keyof UzumFields)[] = [
    "article", "brand", "categoryId", "country",
    "nameRu", "nameUz", "descRu", "descUz", "shortRu", "shortUz",
    "mxik", "price", "oldPrice", "weightG", "heightMm", "widthMm", "lengthMm", "imageUrls",
];

/** T ustunidagi rasm havolalari ajratgichi — erta sinov (Task 5) natijasiga ko'ra o'zgartiriladi. */
export const IMAGE_SEP = ",";
export const IMAGE_PREFIX = "https://www.forhumo.uz/uzum-img/";

const BRAND_CODES: Record<string, string> = {
    "General Motors (GM)": "GM", ACDelco: "ACD", Chevrolet: "CHV", GMC: "GMC", Cadillac: "CAD",
};

export function skuCode(brand: string, article: string, suffix = ""): string {
    const code = BRAND_CODES[brand] ?? brand.replace(/[^A-Za-z]/g, "").slice(0, 3).toUpperCase();
    return `${code}${article.replace(/\s+/g, "")}${suffix}`;
}

function isEmpty(v: unknown): boolean {
    if (v === undefined || v === null) return true;
    if (typeof v === "string") return v.trim() === "";
    if (Array.isArray(v)) return v.length === 0;
    if (typeof v === "number") return !Number.isFinite(v);
    return false;
}

export function missingFields(f: Partial<UzumFields>): (keyof UzumFields)[] {
    return REQUIRED.filter((k) => isEmpty(f[k]));
}

const posInt = (n: number) => Number.isInteger(n) && n > 0;

export function validateItem(f: UzumFields, lists: TemplateLists): string[] {
    const e: string[] = [];
    if (!lists.brands.includes(f.brand)) e.push(`Brend Uzum ro'yxatida yo'q: "${f.brand}"`);
    if (!lists.countries.includes(f.country)) e.push(`Mamlakat Uzum ro'yxatida yo'q: "${f.country}"`);
    const cat = lists.categories.find((c) => c.id === f.categoryId);
    if (!cat) e.push(`Kategoriya topilmadi: ${f.categoryId}`);
    else if (cat.hasFilters) e.push(`Kategoriya ${cat.id} filtrlarni talab qiladi — v1 qo'llamaydi`);
    if (!/^\d{16,17}$/.test(f.mxik ?? "")) e.push("MXIK kodi 16-17 ta raqam bo'lishi kerak");
    if (!posInt(f.price) || !posInt(f.oldPrice)) e.push("Sotuv narxi va eski narx butun musbat son bo'lishi kerak");
    else if (f.price > f.oldPrice) e.push("Sotuv narxi eski narxdan katta bo'lmasin");
    if (!posInt(f.weightG)) e.push("Og'irlik (g) butun musbat son bo'lishi kerak");
    if (![f.heightMm, f.widthMm, f.lengthMm].every(posInt)) e.push("O'lchamlar (mm) butun musbat son bo'lishi kerak");
    const imgs = f.imageUrls ?? [];
    if (imgs.length < 1 || imgs.length > 10 || imgs.some((u) => !u.startsWith(IMAGE_PREFIX)))
        e.push("Rasmlar 1-10 ta va bot yuklagan havolalar bo'lishi kerak");
    for (const [label, v] of [["RU", f.nameRu], ["UZ", f.nameUz]] as const)
        if (!v || v.trim().length < 1 || v.length > 255) e.push(`Nom ${label} 1-255 belgi bo'lishi kerak`);
    return e;
}

export function buildRow(f: UzumFields, cat: UzumCategory): SheetRow {
    const sku = skuCode(f.brand, f.article, f.skuSuffix);
    const row: SheetRow = {
        A: f.nameRu, B: sku, C: f.nameUz, D: sku, E: cat.title, F: cat.id, G: f.brand, I: f.country,
        J: f.descRu, K: f.descUz, L: f.shortRu, M: f.shortUz, T: f.imageUrls.join(IMAGE_SEP), V: f.mxik,
        Y: f.price, Z: f.oldPrice, AA: f.weightG, AB: f.heightMm, AC: f.widthMm, AD: f.lengthMm,
    };
    if (f.model?.trim()) row.H = f.model.trim();
    return row;
}

export function groupByCategory(items: UzumFields[]): Map<string, UzumFields[]> {
    const m = new Map<string, UzumFields[]>();
    for (const it of items) {
        const list = m.get(it.categoryId) ?? [];
        list.push(it);
        m.set(it.categoryId, list);
    }
    return m;
}
