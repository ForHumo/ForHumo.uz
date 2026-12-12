// Bot suhbatining sof (DB/tarmoqsiz) qismlari: xabar turi, keyingi savol, javobni maydonga qo'yish.
import { BRAND_ALIASES, COUNTRY_ALIASES, normalizeToList, parseDims, parsePrice, parseWeight } from "./extract";
import { missingFields, type UzumFields } from "./fields";
import type { TemplateLists } from "./template-lists";

export type TgDoc = { file_id: string; file_unique_id: string; file_name?: string; mime_type?: string; file_size?: number };
export type TgMsg = {
    message_id: number;
    chat: { id: number; type?: string };
    from?: { id: number };
    text?: string;
    caption?: string;
    photo?: unknown[];
    document?: TgDoc;
    media_group_id?: string;
    voice?: { file_id: string; file_unique_id: string; duration: number; mime_type?: string; file_size?: number };
    audio?: { file_id: string; file_unique_id: string; duration: number; mime_type?: string; file_size?: number };
    reply_to_message?: { message_id: number };
};

export type MsgKind = "command" | "photo_compressed" | "image_file" | "template_file" | "text" | "voice" | "other";

export function classifyMessage(m: TgMsg): MsgKind {
    if (m.voice || m.audio) return "voice";
    if (m.photo?.length) return "photo_compressed";
    if (m.document) {
        const name = m.document.file_name ?? "";
        if (/\.xlsm$/i.test(name)) return "template_file";
        if ((m.document.mime_type ?? "").startsWith("image/") || /\.(jpe?g|png|webp)$/i.test(name)) return "image_file";
        return "other";
    }
    const t = m.text?.trim() ?? "";
    if (t.startsWith("/")) return "command";
    if (t) return "text";
    return "other";
}

const BRAND_BUTTONS = [["General Motors (GM)", "ACDelco"], ["Chevrolet", "GMC", "Cadillac"]];
const COUNTRY_BUTTONS = [["США", "Мексика"], ["Южная Корея", "Китай"], ["Узбекистан", "Германия"]];

const QUESTIONS: Record<keyof UzumFields, string> = {
    article: "Artikul (zavod raqami) qanday?",
    brand: "Brend qaysi? (Uzum ro'yxatidagi nom bilan)",
    categoryId: "Kategoriya qaysi? Id raqamini (masalan 16614) yoki nomini yozing.",
    country: "Ishlab chiqarilgan mamlakat?",
    model: "Model (ixtiyoriy)?",
    nameRu: "Tovar nomi ruscha?",
    nameUz: "Tovar nomi o'zbekcha?",
    descRu: "Tavsif ruscha?",
    descUz: "Tavsif o'zbekcha?",
    shortRu: "Qisqa tavsif ruscha?",
    shortUz: "Qisqa tavsif o'zbekcha?",
    mxik: "MXIK (IKPU) kodi? 16-17 ta raqam.",
    price: "Sotuv narxi (so'mda)?",
    oldPrice: "Chegirmagacha narx (so'mda)? Chegirma bo'lmasa sotuv narxining o'zini yozing.",
    weightG: "Qadoq bilan og'irligi? (masalan 2.1 kg yoki 850 g)",
    heightMm: "Qadoq o'lchami: balandlik x kenglik x uzunlik (masalan 7x13x18 sm)?",
    widthMm: "Qadoq kengligi (mm yoki sm)?",
    lengthMm: "Qadoq uzunligi (mm yoki sm)?",
    imageUrls: "Rasm yo'q. Kamida bitta rasmni Fayl qilib yuboring (1080x1440, 3:4).",
    skuSuffix: "SKU qo'shimchasi (masalan -2)?",
};

export function nextQuestion(f: Partial<UzumFields>): { field: keyof UzumFields; text: string; buttons?: string[][] } | null {
    const field = missingFields(f)[0];
    if (!field) return null;
    const buttons = field === "brand" ? BRAND_BUTTONS : field === "country" ? COUNTRY_BUTTONS : undefined;
    return { field, text: QUESTIONS[field], ...(buttons ? { buttons } : {}) };
}

function parseLen(text: string): number | null {
    const m = text.match(/(\d+(?:[.,]\d+)?)\s*(mm|мм|sm|cm|см|m|м)?(?![a-zа-я])/i);
    if (!m) return null;
    const u = (m[2] ?? "mm").toLowerCase();
    const k = ["sm", "cm", "см"].includes(u) ? 10 : ["m", "м"].includes(u) ? 1000 : 1;
    const v = Math.round(Number(m[1].replace(",", ".")) * k);
    return v > 0 ? v : null;
}

const listErr = (label: string, c: { candidates: string[] }) =>
    `${label} Uzum ro'yxatida topilmadi.${c.candidates.length ? ` Shulardan birini yozing: ${c.candidates.join(", ")}` : " Ro'yxatdagi aniq nomini yozing."}`;

export function applyAnswer(
    f: Partial<UzumFields>, field: keyof UzumFields, text: string, lists: TemplateLists,
): { fields: Partial<UzumFields>; error?: string } {
    const t = text.trim();
    const out: Partial<UzumFields> = { ...f };
    const fail = (error: string) => ({ fields: { ...f }, error });
    switch (field) {
        case "price":
        case "oldPrice": {
            const p = parsePrice(t);
            if (p === "usd") return fail("Narxni so'mda yozing (masalan 650 000).");
            if (p === null) return fail("Narxni tushunmadim. So'mda yozing, masalan 650 000.");
            out[field] = p;
            return { fields: out };
        }
        case "weightG": {
            const w = parseWeight(t) ?? (/^\d+$/.test(t.replace(/\s/g, "")) ? Number(t.replace(/\s/g, "")) : null);
            if (!w || w <= 0) return fail("Og'irlikni tushunmadim. Masalan: 2.1 kg yoki 850 g.");
            out.weightG = w;
            return { fields: out };
        }
        case "heightMm":
        case "widthMm":
        case "lengthMm": {
            const d = parseDims(t);
            if (d) return { fields: { ...out, ...d } };
            const v = parseLen(t);
            if (!v) return fail("O'lchamni tushunmadim. Masalan: 7x13x18 sm yoki 130 mm.");
            out[field] = v;
            return { fields: out };
        }
        case "mxik": {
            const d = t.replace(/[\s-]/g, "");
            if (!/^\d{16,17}$/.test(d)) return fail("MXIK kodi 16-17 ta raqamdan iborat bo'lishi kerak.");
            out.mxik = d;
            return { fields: out };
        }
        case "brand": {
            const r = normalizeToList(t, lists.brands, BRAND_ALIASES);
            if (!("exact" in r)) return fail(listErr("Brend", r));
            out.brand = r.exact;
            return { fields: out };
        }
        case "country": {
            const r = normalizeToList(t, lists.countries, COUNTRY_ALIASES);
            if (!("exact" in r)) return fail(listErr("Mamlakat", r));
            out.country = r.exact;
            return { fields: out };
        }
        case "categoryId": {
            const usable = lists.categories.filter((c) => !c.hasFilters);
            const byId = lists.categories.find((c) => c.id === t);
            if (byId?.hasFilters) return fail(`Kategoriya ${byId.id} filtrlarni talab qiladi — hozircha qo'llanmaydi. Boshqa kategoriya tanlang.`);
            if (byId) { out.categoryId = byId.id; return { fields: out }; }
            const r = normalizeToList(t, usable.map((c) => c.title));
            if (!("exact" in r)) {
                const cands = r.candidates.map((title) => `${usable.find((c) => c.title === title)!.id} ${title}`);
                return fail(listErr("Kategoriya", { candidates: cands }));
            }
            out.categoryId = usable.find((c) => c.title === r.exact)!.id;
            return { fields: out };
        }
        case "imageUrls":
            return fail("Rasmni Fayl qilib yuboring (skrepka > Fayl).");
        case "nameRu":
        case "nameUz":
            if (!t || t.length > 255) return fail("Nom 1-255 belgi bo'lishi kerak.");
            out[field] = t;
            return { fields: out };
        default:
            if (!t) return fail("Bo'sh javob.");
            out[field] = t as never;
            return { fields: out };
    }
}

const EDIT_KEYS: [RegExp, keyof UzumFields][] = [
    [/^eski\s*narx|^old\s*price|^chegirmagacha/i, "oldPrice"],
    [/^narx|^price|^цена/i, "price"],
    [/^mxik|^ikpu|^икпу/i, "mxik"],
    [/^brend|^brand|^бренд/i, "brand"],
    [/^mamlakat|^davlat|^country|^страна/i, "country"],
    [/^kategoriya|^category|^категория/i, "categoryId"],
    [/^og'?irlik|^vazn|^weight|^вес/i, "weightG"],
    [/^o'?lcham|^gabarit|^размер/i, "heightMm"],
    [/^balandlik/i, "heightMm"], [/^kenglik/i, "widthMm"], [/^uzunlik/i, "lengthMm"],
    [/^nom\s*ru|^название\s*ru/i, "nameRu"], [/^nom\s*uz/i, "nameUz"],
    [/^tavsif\s*ru|^описание/i, "descRu"], [/^tavsif\s*uz/i, "descUz"],
    [/^qisqa\s*ru/i, "shortRu"], [/^qisqa\s*uz/i, "shortUz"],
    [/^artikul|^article|^артикул/i, "article"], [/^model/i, "model"],
];

/** "narx: 700 000" → { field: "price", value: "700 000" }; erkin ko'rsatma → null. */
export function parseEditCommand(text: string): { field: keyof UzumFields; value: string } | null {
    const m = text.trim().match(/^([^:=\-–]{2,30}?)\s*[:=\-–]\s*([\s\S]+)$/);
    if (!m) return null;
    const key = m[1].trim().replace(/[‘’`ʻʼ]/g, "'");
    const hit = EDIT_KEYS.find(([re]) => re.test(key));
    return hit ? { field: hit[1], value: m[2].trim() } : null;
}

/** Maydon manbalari ustuvorligi: SKU xotirasi < AI (joriy qatorlardan) < oldin javob berilgan < matndagi aniq raqamlar. */
export function mergeExtracted(p: {
    memo: Partial<UzumFields>; ai: Partial<UzumFields>; prev: Partial<UzumFields>; det: Partial<UzumFields>; imageUrls: string[];
}): Partial<UzumFields> {
    return { ...p.memo, ...p.ai, ...p.prev, ...p.det, imageUrls: p.imageUrls };
}

// Erkin tuzatishda AI faqat matn/kategoriya maydonlarini o'zgartira oladi; raqam, narx, MXIK, artikul,
// brend, mamlakat faqat "maydon: qiymat" bilan o'zgaradi (AI ularni noto'g'ri qayta yozmasin).
const FREE_EDIT_KEYS: (keyof UzumFields)[] = ["nameRu", "nameUz", "descRu", "descUz", "shortRu", "shortUz", "model", "categoryId"];

export function mergeFreeEdit(f: Partial<UzumFields>, ai: Partial<UzumFields>): Partial<UzumFields> {
    const out = { ...f };
    for (const k of FREE_EDIT_KEYS) if (ai[k] !== undefined) (out as Record<string, unknown>)[k] = ai[k];
    return out;
}

/** Лист1'da 4-satrdan pastda tovar ma'lumoti bormi (bot chiqargan fayl shablon emas). */
export function hasDataRows(rows: string[][]): boolean {
    return rows.slice(3).some((r) => (r ?? []).slice(0, 30).some((v) => (v ?? "").trim() !== ""));
}
