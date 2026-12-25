// joymee → AUS "native" CSV mapping (sof mantiq).
//
// Alohida, mustaqil scraper uchun. Hozirgi (Browse AI) scraper'ga TEGMAYDI.
// Chiqarilgan CSV realtor-bot.ts ichidagi MAVJUD "native sale" import yo'liga
// mos tushadi (deleteMany + createMany snapshot). Shu sababli ustun nomlari
// aynan importCsv kutgan kalitlar: link / mulk_turi / narx / valyuta / xonalar /
// maydon_m2 / qavat / tuman / manzil_matn / lat / lng / holati / tavsif /
// sotuvchi_ismi / telefon / kim / rasmlar.
//
// Manba: joymee ochiq JSON API (api.joymee.uz/api/v1), browser orqali tekshirildi
// (2026-12-16). property_type/deal_type dictionary:
//   deal_type: 1=Kunlik ijara, 2=Ijara, 3=Sotish, 101/102=so'rov
//   property_type: 1=Kvartira, 2=Hovli/dacha/yer, 3=Mehmonxona, 4=Tijorat

export interface JoymeeSeller {
    first_name?: string | null;
    last_name?: string | null;
    username?: string | null;
    agency?: { name?: string | null } | null;
}

export interface JoymeeDetail {
    id: number;
    deal_type?: number | null;
    property_type?: number | null;
    category?: number | null;
    description?: string | null;
    address_line?: string | null;
    phone_number?: string | null;
    ads_at?: string | null; // e'lon chiqqan (yoki yangilangan) sana
    location?: { latitude?: number | null; longitude?: number | null } | null;
    district?: { id?: number; name?: string | null } | null;
    region?: { id?: number; name?: string | null } | null;
    media?: Array<{ file?: { url?: string | null } | null } | null> | null;
    pricing?: { price?: string | number | null; currency?: number | null; currency_display?: string | null } | null;
    seller?: JoymeeSeller | null;
    detail?: {
        area_m2?: string | number | null;
        room_quantity?: number | null;
        floor_number?: number | null;
        floors_count?: number | null;
        repair?: number | null;
    } | null;
}

// importCsv "native sale" yo'li o'qiydigan ustunlar (tartib muhim emas, nom muhim).
export const JOYMEE_CSV_HEADER = [
    "link",
    "mulk_turi",
    "narx",
    "valyuta",
    "xonalar",
    "maydon_m2",
    "qavat",
    "tuman",
    "manzil_matn",
    "lat",
    "lng",
    "holati",
    "tavsif",
    "sotuvchi_ismi",
    "telefon",
    "kim",
    "rasmlar",
    "sana",
    "bitim",
] as const;

export type JoymeeCsvKey = (typeof JOYMEE_CSV_HEADER)[number];
export type JoymeeRow = Record<JoymeeCsvKey, string>;

export function listingUrl(id: number): string {
    return `https://joymee.uz/announcements/${id}`;
}

export function propTypeLabel(pt?: number | null): string {
    switch (pt) {
        case 1: return "kvartira";
        case 2: return "uy";       // joymee: Hovli / dacha / yer
        case 3: return "tijorat";  // Mehmonxona — bizда alohida tur yo'q
        case 4: return "tijorat";
        default: return "";
    }
}

export function floorLabel(floor?: number | null, total?: number | null): string {
    if (floor == null) return "";
    return total != null ? `${floor}/${total}` : `${floor}`;
}

export function sellerName(s?: JoymeeSeller | null): string {
    if (!s) return "";
    const full = [s.first_name, s.last_name].filter((x) => x && String(x).trim()).join(" ").trim();
    if (full) return full;
    return (s.username || "").trim();
}

function str(v: unknown): string {
    if (v == null) return "";
    return String(v).trim();
}

function photoUrls(media?: JoymeeDetail["media"]): string {
    if (!Array.isArray(media)) return "";
    return media
        .map((m) => m?.file?.url || "")
        .filter((u) => /^https?:\/\//.test(u))
        .slice(0, 10)
        .join(" "); // importCsv `photos()` bo'sh joy/vergul bo'yicha bo'ladi — bo'sh joy xavfsiz
}

export function joymeeToRow(d: JoymeeDetail): JoymeeRow {
    const det = d.detail || {};
    return {
        link: listingUrl(d.id),
        mulk_turi: propTypeLabel(d.property_type),
        narx: str(d.pricing?.price),
        valyuta: str(d.pricing?.currency_display),
        xonalar: det.room_quantity != null ? String(det.room_quantity) : "",
        maydon_m2: str(det.area_m2),
        qavat: floorLabel(det.floor_number, det.floors_count),
        tuman: str(d.district?.name),
        manzil_matn: str(d.address_line),
        lat: d.location?.latitude != null ? String(d.location.latitude) : "",
        lng: d.location?.longitude != null ? String(d.location.longitude) : "",
        holati: "", // joymee `repair` id — ishonchli matn mapping yo'q, bo'sh qoldiramiz
        tavsif: str(d.description),
        sotuvchi_ismi: sellerName(d.seller),
        telefon: str(d.phone_number),
        kim: str(d.seller?.agency?.name),
        rasmlar: photoUrls(d.media),
        sana: str(d.ads_at),
        bitim: d.deal_type === 1 || d.deal_type === 2 ? "RENT" : "SALE",
    };
}

// ── CSV serializatsiya (RFC-4180; parseCsv bilan mos) ──
export function csvEscape(v: string): string {
    if (/[",\n]/.test(v)) return `"${v.replace(/"/g, '""')}"`;
    return v;
}

export function toCsv(
    rows: JoymeeRow[],
    header: readonly string[] = JOYMEE_CSV_HEADER,
): string {
    const lines = [header.map((h) => csvEscape(h)).join(",")];
    for (const row of rows) {
        lines.push(header.map((h) => csvEscape((row as Record<string, string>)[h] ?? "")).join(","));
    }
    return lines.join("\n") + "\n";
}
