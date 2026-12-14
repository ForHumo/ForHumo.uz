// AUS Realtor — geolokatsiya yordamchilari.
// E'lonlarning faqat ~3% da aniq koordinata bor; qolgani uchun Toshkent tuman
// markazlariga (taxminiy) joylashtiramiz. Tuman markazlari OMMAVIY ma'lumot —
// Geocoding API chaqirilmaydi (xarajat tejaladi). Aniq koordinata kelsa, pin o'zi aniqlashadi.

export type GeoLevel = "exact" | "district" | "city";
export type ListingGeo = { lat: number; lng: number; level: GeoLevel };

// Toshkent shahri tumanlari markazlari (taxminiy). Kalit tokenlar UZ + RU (scraper ikkalasini ham beradi).
const DISTRICT_CENTROIDS: { tokens: string[]; lat: number; lng: number }[] = [
    { tokens: ["olmazor", "алмазар"], lat: 41.35, lng: 69.203 },
    { tokens: ["yunusobod", "yunusabad", "юнусабад", "юнусобод"], lat: 41.37, lng: 69.29 },
    { tokens: ["yakkasaroy", "yakkasaray", "яккасарай"], lat: 41.285, lng: 69.23 },
    { tokens: ["mirzo", "ulug'bek", "ulugbek", "улугбек", "мирзо-улугбек"], lat: 41.327, lng: 69.339 },
    { tokens: ["chilonzor", "чиланзар"], lat: 41.2758, lng: 69.2041 },
    { tokens: ["sergeli", "сергели"], lat: 41.23, lng: 69.22 },
    { tokens: ["yangihayot", "янгихаёт", "янгихает"], lat: 41.21, lng: 69.214 },
    { tokens: ["uchtepa", "учтепин"], lat: 41.29, lng: 69.17 },
    { tokens: ["shayxontohur", "shayhantohur", "шайхантахур", "шайхонтохур"], lat: 41.325, lng: 69.23 },
    { tokens: ["mirobod", "мирабад"], lat: 41.29, lng: 69.26 },
    { tokens: ["bektemir", "бектемир"], lat: 41.2086, lng: 69.3347 },
    { tokens: ["yashnobod", "яшнабад", "хамзин"], lat: 41.29, lng: 69.32 },
];
const CITY = { lat: 41.3111, lng: 69.2797 }; // Toshkent markazi (oxirgi fallback)
const CITY_TOKENS = ["toshkent", "ташкент", "tashkent"];

/** Tuman label'i (UZ) uchun DB'da mos keladigan qidiruv tokenlari (UZ + RU).
 *  Scraper tuman nomini goh UZ, goh RU yozadi — shuning uchun ikkala shaklni ham qaytaramiz. */
export function districtTokens(label: string | null | undefined): string[] {
    if (!label) return [];
    const s = label.toLowerCase();
    for (const d of DISTRICT_CENTROIDS) if (d.tokens.some((t) => s.includes(t) || t.includes(s))) return d.tokens;
    if (s.includes("viloyat") || s.includes("област")) return ["viloyat", "ташкентск", "област"];
    return [label.trim()];
}

/** Matndan (tuman nomi yoki manzil) markaziy nuqtani topadi. */
export function districtCentroid(text: string | null | undefined): { lat: number; lng: number; level: "district" | "city" } | null {
    if (!text) return null;
    const s = text.toLowerCase();
    for (const d of DISTRICT_CENTROIDS) if (d.tokens.some((t) => s.includes(t))) return { lat: d.lat, lng: d.lng, level: "district" };
    if (CITY_TOKENS.some((t) => s.includes(t))) return { lat: CITY.lat, lng: CITY.lng, level: "city" };
    return null;
}

/** E'lon uchun xarita nuqtasi: aniq koordinata > tuman markazi > shahar markazi > null. */
export function listingGeo(l: { lat?: number | null; lng?: number | null; district?: string | null; addressText?: string | null }): ListingGeo | null {
    if (l.lat != null && l.lng != null) return { lat: l.lat, lng: l.lng, level: "exact" };
    const c = districtCentroid(l.district) ?? districtCentroid(l.addressText);
    if (c) return { lat: c.lat, lng: c.lng, level: c.level };
    return null;
}

/** Deterministik kichik siljish — bir tuman markazidagi pinlar ustma-ust tushmasligi uchun. */
export function jitter(id: string, amount = 0.012): { dLat: number; dLng: number } {
    let h = 0;
    for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) | 0;
    const a = (h & 0xffff) / 0xffff;
    const b = ((h >> 16) & 0xffff) / 0xffff;
    return { dLat: (a - 0.5) * 2 * amount, dLng: (b - 0.5) * 2 * amount };
}

/** Siljish qo'llangan nuqta (district/city darajasida; exact uchun siljish yo'q). */
export function geoWithJitter(id: string, g: ListingGeo): { lat: number; lng: number; level: GeoLevel } {
    if (g.level === "exact") return g;
    const j = jitter(id);
    return { lat: g.lat + j.dLat, lng: g.lng + j.dLng, level: g.level };
}
