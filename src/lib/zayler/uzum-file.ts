// Uzum fayli/kabineti → do'kon tovari (sof funksiyalar, testli). Ustunlar HARFI bilan emas, SARLAVHASI bilan topiladi:
// Uzum shablonni yangilab ustunlarni surib qo'ysa ham o'qiladi.
import { guessCategory } from "./catalog";
import { guessCars } from "./cars";
import { cleanArticle, imageUrl, type ImportItem } from "./product";

export type TemplateColumn = { title: string; required: boolean; label: string; kind: "text" | "country" | "number" | "long" };

const clean = (s: string | undefined) => (s ?? "").replace(/\s+/g, " ").trim();
const bare = (s: string | undefined) => clean(s).replace(/\*+$/, "").replace(/\s*\((до|som|сум|г|мм)[^)]*\)\s*$/i, "").trim();
const NAME_RU = "Название товара RU";

export const headerRow = (rows: string[][]): number => rows.slice(0, 6).findIndex((r) => (r ?? []).some((c) => bare(c) === NAME_RU));

// Do'konda o'z maydoni bor yoki faqat Uzum'ga kerak ustunlar: qo'shimcha maydon sifatida so'ralmaydi.
const SKIP = /^(Название товара|Идентификатор от продавца|Группировка SKU|Название категории|id категории|Бренд|Описание товара RU|Краткое описание|Состав RU|Инструкция.* RU|Размерная сетка|Ссылки на фото|Штрихкод|ИКПУ|Цена)/i;
const LABEL: [RegExp, string, TemplateColumn["kind"]][] = [
    [/^Модель/i, "Model", "text"], [/^Страна/i, "Ishlab chiqarilgan", "country"], [/^Описание товара UZ/i, "Tavsif", "long"],
    [/^Состав UZ/i, "Tarkibi", "text"], [/^Инструкция.* UZ/i, "Ishlatish", "long"], [/^Цвет/i, "Rangi", "text"], [/^Размер$/i, "O'lchami", "text"],
    [/^Вес/i, "Og'irligi, g", "number"], [/^Высота/i, "Balandligi, mm", "number"], [/^Ширина/i, "Eni, mm", "number"], [/^Длина/i, "Uzunligi, mm", "number"],
];

/** Faol shablondan boshqaruv formasidagi qo'shimcha maydonlar. Yangi ustun o'z nomi bilan chiqadi. */
export function templateColumns(rows: string[][]): TemplateColumn[] {
    const h = headerRow(rows);
    if (h < 0) return [];
    return rows[h].map((raw) => ({ raw: clean(raw), title: bare(raw) })).filter((c) => c.title && !SKIP.test(c.title)).map(({ raw, title }) => {
        const known = LABEL.find(([re]) => re.test(title));
        return { title, required: raw.endsWith("*"), label: known?.[1] ?? title, kind: known?.[2] ?? "text" };
    });
}

const ALIAS: Record<string, string> = { "Корея": "KR", "Южная Корея": "KR", "США": "US", "ОАЭ": "AE", "Голландия": "NL", "Англия": "GB", "Великобритания": "GB", "Чехия": "CZ", "Тайвань": "TW", "Гонконг": "HK", "ЮАР": "ZA", "Кыргызстан": "KG", "Киргизия": "KG" };
let codes: Map<string, string> | null = null;
/** "Южная Корея" → "Janubiy Koreya". Notanish yozuv o'zgarmaydi. */
export function countryUz(ru: string): string {
    if (!codes) {
        codes = new Map();
        const n = new Intl.DisplayNames(["ru"], { type: "region" });
        for (let a = 65; a < 91; a++) for (let b = 65; b < 91; b++) {
            const c = String.fromCharCode(a, b), t = n.of(c);
            if (t && t !== c && !codes.has(t)) codes.set(t, c);
        }
    }
    const code = ALIAS[ru.trim()] ?? codes.get(ru.trim());
    const uz = code && new Intl.DisplayNames(["uz-Latn"], { type: "region" }).of(code);
    return uz && uz !== code ? uz.replace(/[ʻʼ‘’]/g, "'") : ru.trim();
}

/** "GM95231012" → "95231012": bot SKU boshiga brend kodini qo'shadi. */
export const articleOf = (sku: string): string => cleanArticle(clean(sku).replace(/\s/g, "").replace(/^(GMC|CHV|CAD|ACD|GM)(?=\d)/, ""));

const num = (s: string | undefined) => { const n = Math.round(Number(clean(s).replace(/\s/g, "").replace(",", "."))); return Number.isFinite(n) && n > 0 ? n : 0; };

/** To'ldirilgan Uzum faylidagi tovarlar. */
export function itemsFromSheet(rows: string[][]): ImportItem[] {
    const h = headerRow(rows);
    if (h < 0) return [];
    const at = new Map(rows[h].map((c, i) => [bare(c), i] as const).filter(([t]) => t));
    const extra = templateColumns(rows).filter((c) => c.kind !== "long");
    const out = new Map<string, ImportItem>();
    // Sarlavhadan keyingi satr shablonning izohi ("Обязательно ..."), tovar emas.
    for (const r of rows.slice(h + 2)) {
        const v = (t: string) => clean(r?.[at.get(t) ?? -1]);
        const name = (v("Название товара UZ") || v(NAME_RU)).slice(0, 160), article = articleOf(v("Идентификатор от продавца") || v("Группировка SKU"));
        if (!name || !article) continue;
        out.set(article, {
            article, name, brand: v("Бренд").slice(0, 60), price: num(v("Цена продажи")), category: guessCategory(name),
            cars: guessCars(`${name} ${v(NAME_RU)}`), images: v("Ссылки на фото").split(/[,;\s]+/).map(imageUrl).filter((x): x is string => !!x).slice(0, 10),
            specs: extra.map((c): [string, string] => [c.label, c.kind === "country" ? countryUz(v(c.title)) : v(c.title).slice(0, 200)]).filter(([, t]) => t),
        });
    }
    return [...out.values()];
}

type UzumSku = { skuId?: number; skuFullTitle?: string; productTitle?: string; price?: number; article?: string; sellerItemCode?: string; previewImage?: string; archived?: boolean; blocked?: boolean };
export type UzumProduct = { productId?: number; title?: string; image?: string; previewImg?: string; skuTitle?: string; skuList?: UzumSku[] };

/** Uzum Seller API javobi → tovarlar. Arxiv va bloklangan SKU'lar o'tmaydi. */
export function itemsFromUzum(list: UzumProduct[]): ImportItem[] {
    const out = new Map<string, ImportItem>();
    for (const p of list) for (const s of p.skuList ?? []) {
        if (s.archived || s.blocked) continue;
        // Artikul kirillcha yoki bo'sh bo'lsa ham tovar yo'qolmaydi: Uzum SKU raqami olinadi.
        const article = [s.sellerItemCode, s.article, s.skuFullTitle].map((c) => articleOf(c ?? "")).find(Boolean) ?? (s.skuId ? `UZ${s.skuId}` : ""), name = clean(p.title || s.productTitle).slice(0, 160);
        if (!article || !name || out.has(article)) continue;
        out.set(article, {
            article, name, brand: "", price: Math.max(0, Math.round(s.price ?? 0)), category: guessCategory(name), cars: guessCars(name), specs: [],
            images: [s.previewImage, p.image, p.previewImg].map(imageUrl).filter((x): x is string => !!x).slice(0, 1),
        });
    }
    return [...out.values()];
}
