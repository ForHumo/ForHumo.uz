// AUS Realtor — "Humo AI" xarita yordamchisi. Erkin matn → filtr + POI qatlam.
// Parsing (normalizeAiFilters) SOF — test qilinadi. Gemini chaqiruvi route'da (fail-open).

export const AUS_AI_POI = ["school", "transit", "medical", "park", "worship"] as const;
export const AUS_AI_TYPES = ["kvartira", "uy", "tijorat", "yer"] as const;

/** Gemini qaytaradigan xom shakl (hamma maydon ixtiyoriy — model to'liq bo'lmasligi mumkin). */
export interface AusAiRaw {
    deal?: string | null;
    districts?: string[] | null;
    propertyTypes?: string[] | null;
    rooms?: (number | string)[] | null;
    floor?: number | string | null;
    minPrice?: number | null;
    maxPrice?: number | null;
    poi?: string[] | null;
    reply?: string | null;
    heard?: string | null; // faqat ovozli so'rovda
}

export interface AusAiResult {
    query: Record<string, string>; // /api/aus/listings parametrlari
    poi: string[];                 // AusMap POI kalitlari
    reply: string;                 // qisqa o'zbekcha tasdiq
}

function toInt(v: unknown): number | null {
    const n = typeof v === "number" ? v : parseInt(String(v ?? "").trim(), 10);
    return Number.isFinite(n) ? n : null;
}

/** Xom AI natijasini xavfsiz filtr parametrlariga + POI kalitlariga o'giradi (SOF). */
export function normalizeAiFilters(raw: AusAiRaw, allowedDistricts: string[]): AusAiResult {
    const query: Record<string, string> = {};

    const deal = String(raw.deal ?? "").toUpperCase();
    if (deal === "SALE" || deal === "RENT") query.deal = deal;

    // Tuman: faqat ruxsat etilgan ro'yxatdan, kanonik shaklda (katta-kichik harf farqsiz).
    if (Array.isArray(raw.districts)) {
        const canon = new Map(allowedDistricts.map((d) => [d.toLowerCase(), d]));
        const picked: string[] = [];
        for (const d of raw.districts) {
            const hit = canon.get(String(d ?? "").trim().toLowerCase());
            if (hit && !picked.includes(hit)) picked.push(hit);
        }
        if (picked.length) query.district = picked.join(",");
    }

    if (Array.isArray(raw.propertyTypes)) {
        const types = raw.propertyTypes
            .map((t) => String(t ?? "").trim().toLowerCase())
            .filter((t): t is (typeof AUS_AI_TYPES)[number] => (AUS_AI_TYPES as readonly string[]).includes(t));
        const uniq = [...new Set(types)];
        if (uniq.length) query.propertyType = uniq.join(",");
    }

    if (Array.isArray(raw.rooms)) {
        const nums = raw.rooms.map(toInt).filter((n): n is number => n !== null && n >= 1 && n <= 20);
        const uniq = [...new Set(nums)];
        if (uniq.length) query.rooms = uniq.join(",");
    }

    const floor = toInt(raw.floor);
    if (floor !== null && floor >= 1 && floor <= 200) query.floor = String(floor);

    const min = toInt(raw.minPrice);
    if (min !== null && min > 0) query.minPrice = String(min);
    const max = toInt(raw.maxPrice);
    if (max !== null && max > 0) query.maxPrice = String(max);

    const poi = Array.isArray(raw.poi)
        ? [...new Set(raw.poi.map((p) => String(p ?? "").trim().toLowerCase()))].filter((p): p is (typeof AUS_AI_POI)[number] =>
              (AUS_AI_POI as readonly string[]).includes(p))
        : [];

    const reply = String(raw.reply ?? "").trim();

    return { query, poi, reply };
}

/** Gemini uchun system ko'rsatmasi — ruxsat etilgan qiymatlar bilan. */
const REPLY_LANG = { uz: "o'zbekcha", ru: "ruscha", en: "inglizcha" } as const;
export type AusAiLang = keyof typeof REPLY_LANG;

export function ausAiSystem(allowedDistricts: string[], lang: AusAiLang = "uz", voice = false): string {
    return `Sen "Humo AI" — AUS Realtor ko'chmas mulk platformasining xarita yordamchisisan.
Rieltor ishchi erkin matn (o'zbek/rus) yozadi, sen uni qidiruv filtriga aylantirasan.
FAQAT JSON qaytar, boshqa matn yo'q:
{
  "deal": "SALE" | "RENT" | "",          // sotiladi=SALE, ijara=RENT, aniq bo'lmasa ""
  "districts": [],                        // FAQAT shu ro'yxatdan: ${allowedDistricts.join(", ")}
  "propertyTypes": [],                    // kvartira | uy | tijorat | yer
  "rooms": [],                            // xonalar soni (son)
  "floor": null,                          // aniq qavat (son) aytilsa
  "minPrice": null,                       // eng kam narx (son, valyutasiz)
  "maxPrice": null,                       // eng ko'p narx/byudjet (son). "pulim 80000$" => 80000
  "poi": [],                              // yaqinida nima: school(maktab/bog'cha/univer), transit(transport/metro/bekat), medical(shifoxona), park(bog'/park), worship(masjid)
  "reply": ""                             // 1 qisqa ${REPLY_LANG[lang]} jumla: nima topilganini tasdiqla${voice ? `,
  "heard": ""                             // ovozda aynan nima deyilgani (o'zbekcha bo'lsa lotin yozuvida)` : ""}
}
Qoidalar: tumanni yuqoridagi ro'yxatdagi AYNAN yozilishiga moslashtir (masalan "chilonzordan" => "Chilonzor").
Narx raqamini valyutasiz ber. Agar biror maydon aytilmagan bo'lsa, uni bo'sh/null qoldir.`;
}

/** Ovozli so'rov javobi xom matn bo'lib keladi (ba'zan ```json ichida). Obyekt bo'lmasa null. */
export function parseVoiceJson(txt: string): AusAiRaw | null {
    const m = /\{[\s\S]*\}/.exec(txt);
    if (!m) return null;
    try {
        return JSON.parse(m[0]) as AusAiRaw;
    } catch {
        return null;
    }
}
