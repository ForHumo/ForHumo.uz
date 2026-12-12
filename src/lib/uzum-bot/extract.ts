// Founder matnidan AI'siz ajratish: narx, gabarit, og'irlik, artikul, ro'yxatga moslash.
// AI bu qiymatlarni "o'ylab topmasligi" uchun raqamlar avval shu yerda aniqlanadi.

const SEP = "[ .,\\u00a0]";

/** "650 000 so'm" / "650.000" / "650k" / "650 ming" / "1.2 mln" → 650000; dollar → "usd"; topilmasa null. */
export function parsePrice(text: string): number | null | "usd" {
    if (/\$|dollar|usd|доллар|у\.е\./i.test(text)) return "usd";
    const m = text.match(new RegExp(`(\\d+(?:${SEP}\\d+)*)(?!\\d)(?:\\s*(k|ming|тыс\\w*|mln|million|млн)(?![a-zа-я]))?`, "i"));
    if (!m) return null;
    const raw = m[1].trim();
    const mult = m[2] ? (/^(mln|million|млн)/i.test(m[2]) ? 1_000_000 : 1000) : 1;
    const groups = raw.split(/[ ., ]/);
    let n: number;
    if (mult > 1 && groups.length === 2 && groups[1].length <= 2) n = Number(`${groups[0]}.${groups[1]}`);
    else if (groups.length === 1 || groups.slice(1).every((g) => g.length === 3)) n = Number(groups.join(""));
    else return null;
    const v = Math.round(n * mult);
    return Number.isFinite(v) && v > 0 ? v : null;
}

const num = (s: string) => Number(s.replace(",", "."));

/** "180x130x70 mm" / "18x13x7 sm" → mm (balandlik x kenglik x uzunlik tartibida). */
export function parseDims(text: string): { heightMm: number; widthMm: number; lengthMm: number } | null {
    const n = "(\\d+(?:[.,]\\d+)?)";
    const x = "\\s*[xх×*]\\s*";
    const m = text.match(new RegExp(`${n}${x}${n}${x}${n}\\s*(mm|мм|миллиметр\\w*|millimetr\\w*|sm|cm|см|сантиметр\\w*|santimetr\\w*|m|м)?(?![a-zа-я])`, "i"));
    if (!m) return null;
    const unit = (m[4] ?? "mm").toLowerCase();
    const k = /^(sm|cm|см|сантиметр|santimetr)/.test(unit) ? 10 : ["m", "м"].includes(unit) ? 1000 : 1;
    const [h, w, l] = [m[1], m[2], m[3]].map((s) => Math.round(num(s) * k));
    return h > 0 && w > 0 && l > 0 ? { heightMm: h, widthMm: w, lengthMm: l } : null;
}

/** "1.2 kg" → 1200, "850 g" → 850 (grammda). */
export function parseWeight(text: string): number | null {
    // "2015 г." — yil, og'irlik emas.
    const m = text.match(/(\d+(?:[.,]\d+)?)\s*(kg|кг|gr|гр|g|г)(?![a-zа-я.])/i);
    if (!m) return null;
    const v = Math.round(num(m[1]) * (/^(kg|кг)$/i.test(m[2]) ? 1000 : 1));
    return v > 0 ? v : null;
}

const clean = (tok: string) => tok.replace(/^[^A-Za-z0-9]+|[^A-Za-z0-9]+$/g, "");
const isArticleLike = (t: string) =>
    t.length >= 6 && t.length <= 20 && /^[A-Za-z0-9-]+$/.test(t) && (t.match(/\d/g)?.length ?? 0) >= 4
    && !/^\d{4}-\d{4}$/.test(t)          // yillar oralig'i (2015-2020)
    && !/^\d{16,17}$/.test(t);            // MXIK kodi

/** Artikul: avval "artikul: X" belgisi bilan, bo'lmasa birinchi mos token (yil, MXIK, narx emas). */
export function parseArticle(text: string): string | null {
    const lab = text.match(/(?:artikul|артикул|article|art\.?)\s*[:#№-]?\s*([A-Za-z0-9][A-Za-z0-9-]{4,19})/i);
    if (lab && isArticleLike(clean(lab[1]))) return clean(lab[1]);
    const toks = text.split(/[\s,;:()]+/);
    for (let i = 0; i < toks.length; i++) {
        const t = clean(toks[i]);
        if (!isArticleLike(t)) continue;
        if (/^(so['‘’`ʻ]?m|sum|сум|uzs|ming|k|mln|млн)/i.test(toks[i + 1] ?? "") || /(so['‘’`ʻ]?m|sum|сум)$/i.test(toks[i])) continue;
        return t;
    }
    return null;
}

export const BRAND_ALIASES: Record<string, string> = {
    gm: "General Motors (GM)", "general motors": "General Motors (GM)", "gm genuine": "General Motors (GM)",
    "gm original": "General Motors (GM)", "jeneral motors": "General Motors (GM)", "дженерал моторс": "General Motors (GM)",
    "ac delco": "ACDelco", "ас делко": "ACDelco", chevy: "Chevrolet", shevrolet: "Chevrolet", шевроле: "Chevrolet",
    kadillak: "Cadillac", кадиллак: "Cadillac",
};

export const COUNTRY_ALIASES: Record<string, string> = {
    usa: "США", us: "США", "united states": "США", америка: "США", amerika: "США", aqsh: "США", "amerika qo'shma shtatlari": "США",
    mexico: "Мексика", meksika: "Мексика", мексика: "Мексика",
    korea: "Южная Корея", koreya: "Южная Корея", "south korea": "Южная Корея", "janubiy koreya": "Южная Корея",
    uzbekistan: "Узбекистан", "o'zbekiston": "Узбекистан", ozbekiston: "Узбекистан", uzb: "Узбекистан",
    china: "Китай", xitoy: "Китай", turkey: "Турция", turkiya: "Турция", japan: "Япония", yaponiya: "Япония",
    germany: "Германия", germaniya: "Германия", canada: "Канада", kanada: "Канада",
};

const norm = (s: string) => s.toLowerCase().replace(/[‘’`ʻʼ]/g, "'").replace(/\s+/g, " ").trim();

function lev(a: string, b: string): number {
    const d = Array.from({ length: b.length + 1 }, (_, j) => j);
    for (let i = 1; i <= a.length; i++) {
        let prev = d[0];
        d[0] = i;
        for (let j = 1; j <= b.length; j++) {
            const tmp = d[j];
            d[j] = Math.min(d[j] + 1, d[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1));
            prev = tmp;
        }
    }
    return d[b.length];
}

/** Ro'yxatdagi AYNAN qiymatni topadi; topilmasa <=4 nomzod (hech qachon o'ylab topmaydi). */
export function normalizeToList(value: string, list: string[], aliases: Record<string, string> = {}): { exact: string } | { candidates: string[] } {
    const q = norm(value);
    if (!q) return { candidates: [] };
    const hit = list.find((x) => norm(x) === q);
    if (hit) return { exact: hit };
    const target = Object.entries(aliases).find(([k]) => norm(k) === q)?.[1];
    if (target && list.includes(target)) return { exact: target };

    const sub = list.filter((x) => { const n = norm(x); return n.includes(q) || (q.length >= 3 && q.includes(n)); });
    const scored = list
        .filter((x) => !sub.includes(x))
        .map((x) => { const n = norm(x); return { x, s: Math.min(lev(q, n), lev(q, n.slice(0, q.length + 2))) }; })
        .filter((c) => c.s <= Math.max(2, Math.floor(q.length * 0.4)))
        .sort((a, b) => a.s - b.s)
        .map((c) => c.x);
    return { candidates: [...sub.sort((a, b) => a.length - b.length), ...scored].slice(0, 4) };
}

/** Telegram transkripsiyasi yangi alifboda keladi (ş ç ó ǵ ñ) — hozirgi lotinga (AI'siz, bepul). */
const NEW_ALPHABET: [RegExp, string][] = [
    [/Ş/g, "Sh"], [/ş/g, "sh"], [/Ç/g, "Ch"], [/ç/g, "ch"],
    [/Ǵ/g, "G'"], [/ǵ/g, "g'"], [/Ğ/g, "G'"], [/ğ/g, "g'"],
    [/Ó/g, "O'"], [/ó/g, "o'"], [/Ñ/g, "Ng"], [/ñ/g, "ng"],
    [/([oOgG])[ʻʼ‘’`]/g, "$1'"], [/’/g, "'"],
];
export function normalizeUzLatin(text: string): string {
    return NEW_ALPHABET.reduce((t, [re, to]) => t.replace(re, to), text);
}
