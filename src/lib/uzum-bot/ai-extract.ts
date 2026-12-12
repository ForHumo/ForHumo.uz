// Bitta tovar uchun BITTA Gemini chaqiruvi: founder qatorlaridan Uzum maydonlari (nom/tavsif RU+UZ,
// kategoriya, brend, mamlakat...). Natija qattiq tozalanadi: ro'yxatda yo'q brend/mamlakat/kategoriya
// qaytarilmaydi (bot keyin so'raydi), raqamlar faqat haqiqiy musbat son bo'lsa olinadi.
import { aiJSON, aiVisionInline } from "@/lib/ai";
import { BRAND_ALIASES, COUNTRY_ALIASES, normalizeToList } from "./extract";
import type { UzumFields } from "./fields";
import type { UzumCategory } from "./template-lists";

const SYSTEM = `Sen Uzum Market uchun avtoehtiyot qism kartochkasini to'ldiruvchi yordamchisan.
Faqat JSON qaytar. Qoidalar:
- Moslik (qaysi mashinaga), ishlab chiqarilgan mamlakat, MXIK, og'irlik, gabarit, narx — FAQAT foydalanuvchi qatorlaridan (notes) yoki "known" dan ol. Topilmasa maydonni umuman yozma. O'ylab topma.
- categoryId faqat berilgan ro'yxatdagi id bo'lsin; mos kelmasa yozma.
- nameRu: ruscha, 120 belgigacha, brend + artikul + nima ekanligi. nameUz: o'zbekcha LOTIN alifbosida.
- descRu/descUz: 2-4 gap, faktlar notes'dan. "Original/Оригинал" so'zi faqat notes'da original deyilgan bo'lsa.
- shortRu/shortUz: 1 qisqa gap (80 belgigacha).
- brand va country: notes'da qanday yozilgan bo'lsa shunday.
- Rasmlar berilgan bo'lsa: qutidagi yorliq/stikerdan artikul (OEM/Part No), brend, mamlakat ("Made in ..." / "Сделано в"), tovar nomini o'qi. Notes bilan zid bo'lsa notes ustun. Rasmda o'qib bo'lmasa yozma.
- Raqamlar (price, oldPrice, weightG gramm, heightMm/widthMm/lengthMm mm) — butun son.
Kalitlar: article, brand, model, country, categoryId, nameRu, nameUz, descRu, descUz, shortRu, shortUz, mxik, price, oldPrice, weightG, heightMm, widthMm, lengthMm.`;

const TEXT_KEYS = ["article", "model", "nameRu", "nameUz", "descRu", "descUz", "shortRu", "shortUz"] as const;
const NUM_KEYS = ["price", "oldPrice", "weightG", "heightMm", "widthMm", "lengthMm"] as const;
const MAX_LEN: Partial<Record<(typeof TEXT_KEYS)[number], number>> = { nameRu: 120, nameUz: 120, shortRu: 200, shortUz: 200, descRu: 3000, descUz: 3000 };

export type AiExtractInput = {
    notes: string;
    memo: Partial<UzumFields> | null;
    categories: UzumCategory[];
    brands: string[];
    countries?: string[];
    /** Kichraytirilgan tovar rasmlari (yorliqni o'qish uchun) — bo'lsa bitta vision chaqiruvi. */
    images?: { mime_type: string; data: string }[];
};

export async function aiExtractItem(input: AiExtractInput): Promise<Partial<UzumFields>> {
    const allowed = input.categories.filter((c) => c.fullPath.startsWith("Автотовары") && !c.hasFilters);
    const prompt = [
        SYSTEM,
        "",
        "Kategoriyalar (id | yo'l):",
        ...allowed.map((c) => `${c.id} | ${c.fullPath}`),
        "",
        `known: ${JSON.stringify(input.memo ?? {})}`,
        "",
        "notes:",
        input.notes,
    ].join("\n");

    let raw: Record<string, unknown> | null = null;
    try {
        if (input.images?.length) {
            const txt = await aiVisionInline(prompt, input.images, { json: true, temperature: 0.2 });
            raw = parseJsonLoose(txt);
        } else {
            raw = await aiJSON<Record<string, unknown>>(prompt, { temperature: 0.2 });
        }
    } catch {
        return {};
    }
    if (!raw || typeof raw !== "object") return {};

    const out: Partial<UzumFields> = {};
    for (const k of TEXT_KEYS) {
        const v = raw[k];
        if (typeof v === "string" && v.trim()) out[k] = v.trim().slice(0, MAX_LEN[k] ?? 255);
    }
    for (const k of NUM_KEYS) {
        const v = raw[k];
        if (typeof v === "number" && Number.isFinite(v) && v > 0) out[k] = Math.round(v);
    }
    if (typeof raw.mxik === "string" || typeof raw.mxik === "number") {
        const d = String(raw.mxik).replace(/\D/g, "");
        if (/^\d{16,17}$/.test(d)) out.mxik = d;
    }
    if (typeof raw.categoryId === "string" || typeof raw.categoryId === "number") {
        const id = String(raw.categoryId).trim();
        if (allowed.some((c) => c.id === id)) out.categoryId = id;
    }
    if (typeof raw.brand === "string") {
        const r = normalizeToList(raw.brand, input.brands, BRAND_ALIASES);
        if ("exact" in r) out.brand = r.exact;
    }
    if (typeof raw.country === "string") {
        const list = input.countries ?? [...new Set(Object.values(COUNTRY_ALIASES))];
        const r = normalizeToList(raw.country, list, COUNTRY_ALIASES);
        if ("exact" in r) out.country = r.exact;
    }
    return out;
}

export function parseJsonLoose(txt: string): Record<string, unknown> | null {
    const m = txt.match(/\{[\s\S]*\}/);
    if (!m) return null;
    try {
        const v = JSON.parse(m[0]);
        return v && typeof v === "object" ? v : null;
    } catch {
        return null;
    }
}
