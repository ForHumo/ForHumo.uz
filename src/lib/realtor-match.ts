// Rieltor matching — sotuv e'loni ↔ xaridor so'rovi. Deterministik (Gemini'siz).
// Mezonlar QATTIQ filtr: mulk turi, tuman, valyuta+narx(byudjet ichida), xona soni.
// Har bir mezon (ikkala tomonda ham bor bo'lsa) mos kelishi SHART; mos bo'lmasa juftlik tashlanadi.
// Score = nechta mezon tekshirilib mos kelgani (ko'proq data rozi = ishonch yuqori).

import type { RealtorListing, RealtorBuyer } from "@prisma/client";
import { listingArea } from "./aus-area";
import { districtLabel } from "./aus-district";
import { usdUzsRate } from "./money";
import { UZ_REGION_NAMES, regionOfDistrict } from "./uz-regions";

/** Moslash uchun yetadigan ustunlar — butun bazani (45 ming) yengil o'qish mumkin. */
export const MATCH_SELECT = {
    id: true, dealType: true, propertyType: true, price: true, currency: true, rooms: true, areaM2: true, district: true,
} as const;
export type MatchListing = Pick<RealtorListing, keyof typeof MATCH_SELECT>;

// Mulk turi sinonimlari (uz/ru/en) → yagona kalit
const PROPERTY_SYNONYMS: Record<string, string> = {
    kvartira: "kvartira", kvartera: "kvartira", apartment: "kvartira", flat: "kvartira",
    uy: "uy", hovli: "uy", house: "uy", dom: "uy",
    tijorat: "tijorat", kommersiya: "tijorat", commercial: "tijorat", ofis: "tijorat", office: "tijorat",
    yer: "yer", uchastka: "yer", land: "yer", plot: "yer",
    // kirill
    "квартира": "kvartira",
    "дом": "uy",
    "коммерческая": "tijorat",
    "участок": "yer",
};

function normType(s?: string | null): string | null {
    if (!s) return null;
    const k = s.toLowerCase().trim();
    if (PROPERTY_SYNONYMS[k]) return PROPERTY_SYNONYMS[k];
    for (const [key, val] of Object.entries(PROPERTY_SYNONYMS)) {
        if (k.includes(key)) return val;
    }
    return k;
}

// Tuman alias-jadvali — bir joy ko'p imloda yoziladi (uz lotin / alt / kirill).
// Barcha variant yagona kalitga keltiriladi, aks holda "Chilonzor" va "Chilanzar"
// boshqa tuman deb hisoblanib mos juftlik o'tkazib yuboriladi.
const DISTRICT_ALIASES: Record<string, string> = {
    // Toshkent shahri
    "bektemir": "bektemir", "бектемир": "bektemir",
    "chilonzor": "chilonzor", "chilanzar": "chilonzor", "chilonzar": "chilonzor", "chilanzor": "chilonzor",
    "чиланзар": "chilonzor", "чилонзор": "chilonzor", "чиланзор": "chilonzor",
    "mirobod": "mirobod", "mirabad": "mirobod", "mirabod": "mirobod",
    "мирабад": "mirobod", "миробод": "mirobod",
    "mirzo ulugbek": "mirzo-ulugbek", "mirzoulugbek": "mirzo-ulugbek", "ulugbek": "mirzo-ulugbek",
    "mirzo-ulugbek": "mirzo-ulugbek", "мирзо улугбек": "mirzo-ulugbek", "мирзоулугбек": "mirzo-ulugbek", "улугбек": "mirzo-ulugbek",
    "sergeli": "sergeli", "сергели": "sergeli",
    "shayxontohur": "shayxontohur", "shayxontoxur": "shayxontohur", "shayhontohur": "shayxontohur", "shaykhontohur": "shayxontohur",
    "shaykhantakhur": "shayxontohur", "шайхантахур": "shayxontohur", "шайхонтохур": "shayxontohur",
    "olmazor": "olmazor", "almazar": "olmazor", "олмазор": "olmazor", "алмазар": "olmazor",
    "uchtepa": "uchtepa", "учтепа": "uchtepa",
    "yakkasaroy": "yakkasaroy", "yakkasaray": "yakkasaroy", "яккасарай": "yakkasaroy", "яккасарой": "yakkasaroy",
    "yashnobod": "yashnobod", "yashnabad": "yashnobod", "yashnobad": "yashnobod", "яшнабад": "yashnobod", "яшнобод": "yashnobod",
    "yunusobod": "yunusobod", "yunusabad": "yunusobod", "yunusabod": "yunusobod", "юнусабад": "yunusobod", "юнусобод": "yunusobod",
    "yangihayot": "yangihayot", "yangi hayot": "yangihayot", "янгихаёт": "yangihayot", "янгиҳаёт": "yangihayot",
    // Toshkent viloyati (ko'p uchraydi)
    "qibray": "qibray", "kibray": "qibray", "кибрай": "qibray", "қибрай": "qibray",
    "zangiota": "zangiota", "зангиата": "zangiota", "зангиота": "zangiota",
    "yangiyol": "yangiyol", "yangiyul": "yangiyol", "янгиюль": "yangiyol",
    "chirchiq": "chirchiq", "chirchik": "chirchiq", "чирчик": "chirchiq", "чирчиқ": "chirchiq",
    "bekobod": "bekobod", "bekabad": "bekobod", "бекабад": "bekobod",
    "olmaliq": "olmaliq", "almalyk": "olmaliq", "алмалык": "olmaliq",
    "angren": "angren", "ангрен": "angren",
    "ohangaron": "ohangaron", "ахангаран": "ohangaron", "оҳангарон": "ohangaron",
    "parkent": "parkent", "паркент": "parkent",
    "piskent": "piskent", "пискент": "piskent",
    "boka": "boka", "бука": "boka",
    "nurafshon": "nurafshon", "tuytepa": "nurafshon", "нурафшон": "nurafshon", "туйтепа": "nurafshon",
    // Rus sifat shakllari (Joymee manzillarida: "Яккасарайский район")
    "бектемирский": "bektemir",
    "чиланзарский": "chilonzor", "чилонзорский": "chilonzor",
    "мирабадский": "mirobod", "мирободский": "mirobod",
    "мирзо-улугбекский": "mirzo-ulugbek", "мирзоулугбекский": "mirzo-ulugbek",
    "сергелийский": "sergeli", "сергелинский": "sergeli",
    "шайхантахурский": "shayxontohur", "шайхонтохурский": "shayxontohur",
    "алмазарский": "olmazor", "олмазорский": "olmazor",
    "учтепин": "uchtepa", "учтепинский": "uchtepa",
    "яккасарайский": "yakkasaroy",
    "яшнабадский": "yashnobod", "яшнободский": "yashnobod",
    "юнусабадский": "yunusobod", "юнусободский": "yunusobod",
    "янгихаётский": "yangihayot", "янгихаетский": "yangihayot",
    "кибрайский": "qibray",
    "зангиатинский": "zangiota", "зангиотинский": "zangiota",
    "янгиюльский": "yangiyol",
    "чирчикский": "chirchiq",
    "бекабадский": "bekobod",
    "ахангаранский": "ohangaron",
    "паркентский": "parkent",
    "пискентский": "piskent",
    "букинский": "boka",
    "бостанлык": "bostanliq", "бостанлыкский": "bostanliq", "boʻstonliq": "bostanliq", "bostonliq": "bostanliq",
};
// Uzun kalit avval tekshirilsin ("mirzo ulugbek" > "ulugbek")
const DISTRICT_KEYS = Object.keys(DISTRICT_ALIASES).sort((a, b) => b.length - a.length);

function normDistrict(s?: string | null): string | null {
    if (!s) return null;
    const c = s.toLowerCase()
        .replace(/tumani|tuman|туман|район|р-н|r-n|district|shahri|shahar|город/g, " ")
        .replace(/['''ʻ`ʼ]/g, "")
        .replace(/[^a-zЀ-ӿ\s-]/g, " ")
        .replace(/\s+/g, " ")
        .trim();
    if (!c) return null;
    if (DISTRICT_ALIASES[c]) return DISTRICT_ALIASES[c];
    const padded = ` ${c} `;
    for (const k of DISTRICT_KEYS) {
        if (padded.includes(` ${k} `)) return DISTRICT_ALIASES[k];
    }
    // Deklinatsiya/qo'shimcha (masalan "сергелийский" ⊃ "сергели") — so'z BOSHIDAN ("yuqorichirchiq" ≠ "chirchiq")
    for (const k of DISTRICT_KEYS) {
        if (k.length >= 6 && padded.includes(` ${k}`)) return DISTRICT_ALIASES[k];
    }
    return districtLabel(s) ?? c;
}

// Bir xil matn minglab juftlikda qaytariladi — natija eslab qolinadi.
function memo<T>(fn: (s?: string | null) => T): (s?: string | null) => T {
    const cache = new Map<string, T>();
    return (s) => {
        const k = s ?? "";
        const hit = cache.get(k);
        if (hit !== undefined) return hit;
        const v = fn(s);
        if (cache.size < 5000) cache.set(k, v);
        return v;
    };
}
const typeOf = memo(normType);
const districtOf = memo(normDistrict);
const currencyOf = memo(normCurrency);

/** Tuman mosmi? Mijoz butun viloyatni so'ragan bo'lsa — shu viloyatning har tumani mos. */
function sameDistrict(listing: string | null | undefined, buyer: string | null | undefined): boolean {
    if (buyer && UZ_REGION_NAMES.includes(buyer)) return regionOfDistrict(districtLabel(listing) ?? "") === buyer;
    return districtOf(listing) === districtOf(buyer);
}

/** E'lon narxini mijoz byudjeti valyutasiga o'giradi (valyuta noma'lum bo'lsa — o'zgarishsiz). */
function priceIn(price: number, from: string | null, to: string | null, rate: number): number {
    const a = currencyOf(from), b = currencyOf(to);
    if (!a || !b || a === b) return price;
    return a === "USD" ? price * rate : price / rate;
}

// Erkin matndan (masalan joymee xaridor sarlavhasi "...яшнобод туманидан") istalgan tumanni
// ajratadi — tanish tuman aliasi topilsa uni, aks holda null. Xaridorning STRUKTURAVIY tumani
// ko'pincha uning JOYLASHUVI (istagi emas), shuning uchun istalgan tumanni sarlavhadan olamiz.
export function extractDistrict(text?: string | null): string | null {
    if (!text) return null;
    const c = text.toLowerCase()
        .replace(/['''ʻ`ʼ]/g, "")
        .replace(/[^a-zЀ-ӿ\s-]/g, " ")
        .replace(/\s+/g, " ")
        .trim();
    if (!c) return null;
    const padded = ` ${c} `;
    for (const k of DISTRICT_KEYS) { if (padded.includes(` ${k} `)) return DISTRICT_ALIASES[k]; }
    for (const k of DISTRICT_KEYS) { if (k.length >= 6 && padded.includes(` ${k}`)) return DISTRICT_ALIASES[k]; }
    return null;
}

function normCurrency(s?: string | null): "USD" | "UZS" | null {
    if (!s) return null;
    const k = s.toLowerCase().replace(/[.\s'ʻ]/g, "");
    if (k.includes("ye") || k.includes("уе") || k.includes("usd") || k.includes("$") || k.includes("dollar")) return "USD";
    if (k.includes("som") || k.includes("sum") || k.includes("сум") || k.includes("uzs")) return "UZS";
    return null;
}

export interface Match<L = RealtorListing> {
    listing: L;
    buyer: RealtorBuyer;
    score: number;        // 0..1 — mos-kuch (nechta mezon), BELGI uchun
    reasons: string[];
    rank: number;         // TARTIB uchun — mezon soni + narx-yaqinligi (sort kaliti)
}

// Narx byudjet ichida qanchalik "markazda"? 1 = byudjet o'rtasida (ideal), 0 = chekkada.
// Tartiblashda ishlatiladi — o'rtaga tushgan e'lon chekkasidagidan yuqori chiqadi.
function priceCloseness(price: number, min: number | null, max: number | null): number {
    if (min != null && max != null && max > min) {
        const mid = (min + max) / 2;
        const half = (max - min) / 2;
        return Math.max(0, 1 - Math.abs(price - mid) / half);
    }
    if (max != null && max > 0) return price <= max ? 0.5 + 0.5 * Math.max(0, (max - price) / max) : 0;
    return 0.3;
}

// Bitta juftlik mosmi? mos bo'lsa {score, reasons}, aks holda null.
export function scoreMatch(listing: MatchListing, buyer: RealtorBuyer, rate = usdUzsRate()): { score: number; reasons: string[]; rank: number } | null {
    // 0) Deal turi — sotuv/ijara HECH QACHON aralashmasin (qattiq darvoza, mezon sifatida sanalmaydi)
    if ((listing.dealType || "SALE") !== (buyer.dealType || "SALE")) return null;

    const reasons: string[] = [];
    let closeness = 0;

    // 1) Mulk turi — ikkala tomonda bor bo'lsa, mos kelishi shart
    const lt = typeOf(listing.propertyType);
    const bt = typeOf(buyer.propertyType);
    if (lt && bt) {
        if (lt !== bt) return null;
        reasons.push("mulk turi mos");
    }

    // 2) Tuman — bor bo'lsa, mos bo'lishi shart
    if (listing.district && buyer.district) {
        if (!sameDistrict(listing.district, buyer.district)) return null;
        reasons.push("tuman mos");
    }

    // 3+4) Narx byudjet ichida — narx va byudjet bor bo'lsa (valyuta boshqa bo'lsa kurs bilan)
    if (listing.price != null && (buyer.budgetMin != null || buyer.budgetMax != null)) {
        const price = priceIn(listing.price, listing.currency, buyer.currency, rate);
        const min = buyer.budgetMin ?? 0;
        const max = buyer.budgetMax ?? Infinity;
        const tol = 0.05;                              // ±5% chegara tolerantligi
        if (price < min * (1 - tol) || price > max * (1 + tol)) return null;
        reasons.push("narx byudjet ichida");
        closeness = priceCloseness(price, buyer.budgetMin, buyer.budgetMax);
    }

    // 5) Xona soni — bor bo'lsa, ±1 tolerant
    if (listing.rooms != null && buyer.rooms != null) {
        if (Math.abs(listing.rooms - buyer.rooms) > 1) return null;
        reasons.push(listing.rooms === buyer.rooms ? "xona mos" : "xona ~mos");
    }

    // 6) Maydon (m²) — e'lon maydoni xaridor istagan oraliqda (±10% tolerant)
    if (listing.areaM2 != null && (buyer.areaMin != null || buyer.areaMax != null)) {
        const area = listingArea(listing)?.m2 ?? listing.areaM2; // hovlida Joymee sotix yozadi
        const amin = buyer.areaMin ?? 0;
        const amax = buyer.areaMax ?? Infinity;
        const tol = 0.10;
        if (area < amin * (1 - tol) || area > amax * (1 + tol)) return null;
        reasons.push("maydon mos");
    }

    // Kamida 2 mezon tekshirilib mos kelgan bo'lsin (faqat bitta umumiy maydon = shovqin)
    if (reasons.length < 2) return null;
    const score = Math.min(1, reasons.length / 4);
    const rank = reasons.length + 0.5 * closeness;   // asosiy: mezon soni; ichki tartib: narx-yaqinligi
    return { score, reasons, rank };
}

// Prelim filtr — LIST'dan kelgan PARTIAL e'lon (narx+tuman ishonchli; tur/xona title'dan,
// ba'zan null) xaridorga nomzod bo'la oladimi? Ishonchli maydon (tuman/narx) bo'yicha kamida
// 1 "anchor" mos + (anchor + noma'lum-lekin-mos-bo'lishi-mumkin) >= 2 bo'lsa nomzod → detal
// (telefon) olishga arziydi. Ma'lum maydon qarama-qarshi bo'lsa — darhol rad. Shunda faqat
// kam sonli e'lon detal oladi (60s limitiga sig'adi), lekin mos e'lon o'tkazib yuborilmaydi.
export function prelimCandidate(listing: RealtorListing, buyer: RealtorBuyer, rate = usdUzsRate()): boolean {
    if ((listing.dealType || "SALE") !== (buyer.dealType || "SALE")) return false;  // sotuv/ijara darvozasi
    let anchored = 0;   // ishonchli maydon aniq mos
    let potential = 0;  // noma'lum (detaldan keladigan) — mos bo'lishi mumkin

    // Mulk turi
    const lt = typeOf(listing.propertyType);
    const bt = typeOf(buyer.propertyType);
    if (lt && bt) { if (lt !== bt) return false; potential++; }
    else if (bt && !lt) potential++;

    // Tuman (ishonchli — address_line'dan)
    if (listing.district && buyer.district) { if (!sameDistrict(listing.district, buyer.district)) return false; anchored++; }
    else if (buyer.district && !listing.district) potential++;

    // Narx (ishonchli — pricing'dan)
    if (listing.price != null && (buyer.budgetMin != null || buyer.budgetMax != null)) {
        const price = priceIn(listing.price, listing.currency, buyer.currency, rate);
        const min = buyer.budgetMin ?? 0;
        const max = buyer.budgetMax ?? Infinity;
        if (price < min * 0.95 || price > max * 1.05) return false;
        anchored++;
    } else if ((buyer.budgetMin != null || buyer.budgetMax != null) && listing.price == null) potential++;

    // Xona
    if (listing.rooms != null && buyer.rooms != null) { if (Math.abs(listing.rooms - buyer.rooms) > 1) return false; potential++; }
    else if (buyer.rooms != null && listing.rooms == null) potential++;

    // Maydon (title'dan — ishonchsiz, potensial; qarama-qarshi bo'lsa rad)
    if (listing.areaM2 != null && (buyer.areaMin != null || buyer.areaMax != null)) {
        const amin = buyer.areaMin ?? 0, amax = buyer.areaMax ?? Infinity;
        if (listing.areaM2 < amin * 0.9 || listing.areaM2 > amax * 1.1) return false;
        potential++;
    } else if ((buyer.areaMin != null || buyer.areaMax != null) && listing.areaM2 == null) potential++;

    return anchored >= 1 && anchored + potential >= 2;
}

// Berilgan e'lonlar ro'yxatida biror xaridorga nomzod bo'lganlarini qaytaradi.
export function prelimCandidates(listings: RealtorListing[], buyers: RealtorBuyer[]): RealtorListing[] {
    return listings.filter((l) => buyers.some((b) => prelimCandidate(l, b)));
}

// Barcha e'lon × xaridor juftliklaridan eng yaxshi `limit` tasini qaytaradi. Butun baza (45 ming × yuzlab
// mijoz) uchun: oraliq natija vaqti-vaqti bilan qirqiladi, xotira to'lib ketmaydi.
export function findMatches<L extends MatchListing>(listings: L[], buyers: RealtorBuyer[], limit = 100, rate = usdUzsRate()): Match<L>[] {
    const byRank = (a: Match<L>, b: Match<L>) => b.rank - a.rank;
    let matches: Match<L>[] = [];
    for (const listing of listings) {
        for (const buyer of buyers) {
            const r = scoreMatch(listing, buyer, rate);
            if (r) matches.push({ listing, buyer, ...r });
        }
        if (matches.length > limit * 4 + 1000) matches = matches.sort(byRank).slice(0, limit);
    }
    return matches.sort(byRank).slice(0, limit);
}
