// AUS Realtor — maydonni m² VA sotixda ko'rsatish (sof, test qilinadigan).
// ⚠️ Manba (joymee) "uy" turida areaM2 maydoniga SOTIX yozadi ("4.00" = 4 sotix), kvartira/tijoratda esa m².
// Ayrim hovlilarda esa bino m² i yozilib, yer sotixi faqat tavsifda bo'ladi. DB o'zgartirilmaydi —
// faqat ko'rsatishda to'g'ri birlikka keltiriladi.

export interface AreaInput {
    propertyType?: string | null;
    areaM2?: number | null;
    description?: string | null;
    landSotix?: number | null; // tavsif yuborilmaydigan joylar (xarita, snapshot) uchun tayyor qiymat
}
export interface ListingArea { m2: number; sotix: number }

// Bundan kichik "uy" maydoni m² bo'la olmaydi — bu sotix.
const HOUSE_SOTIX_MAX = 30;

const SOTIX_RE = /(\d+(?:[.,]\d+)?)\s*[-–]?\s*(?:sot(?:ix|ih|ik|iq|ka|ok|ki|ux|ox)|сот(?:их|иҳ|ик|иқ|ка|ок|ки|ох|ых)|(?:sot|сот)(?![\p{L}\p{N}]))/iu;

const round2 = (n: number) => Math.round(n * 100) / 100;

/** Tavsifdagi birinchi "N sotix" ni topadi (lotin/kirill/ruscha yozilishlar). */
export function parseSotix(text: string | null | undefined): number | null {
    const m = text ? SOTIX_RE.exec(text) : null;
    if (!m) return null;
    const n = parseFloat(m[1].replace(",", "."));
    return n > 0 && n <= 1000 ? n : null;
}

export function listingArea(l: AreaInput): ListingArea | null {
    const a = l.areaM2;
    if (!a || a <= 0) return null;
    const type = (l.propertyType ?? "").toLowerCase();
    const plain = { m2: round2(a), sotix: round2(a / 100) };
    if (type === "kvartira") return plain;

    const land = l.landSotix ?? parseSotix(l.description);
    if (type === "uy" && (a <= HOUSE_SOTIX_MAX || (land != null && Math.abs(land - a) < 0.01))) {
        return { m2: round2(a * 100), sotix: round2(a) };
    }
    return land != null ? { m2: round2(a), sotix: land } : plain;
}

const num = (n: number) => String(n).replace(".", ",");

/** "94 m² · 0,94 sotix" — maydon yo'q bo'lsa null. */
export function areaText(l: AreaInput, sotixLabel = "sotix"): string | null {
    const a = listingArea(l);
    return a ? `${num(a.m2)} m² · ${num(a.sotix)} ${sotixLabel}` : null;
}
