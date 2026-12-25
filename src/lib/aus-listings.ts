// AUS Realtor — uylar ro'yxati filtri (sof, test qilinadigan). Prisma'ni faqat TIP sifatida import qiladi.
import type { Prisma } from "@prisma/client";
import { districtWhere } from "./aus-district";
import { usdUzsRate } from "./money";
import { listingKey } from "./aus-trash";

/** Klient uchun e'lon DTO (JSON ustida — sana string). */
export interface AusListingDTO {
    id: string;
    dealType: string;
    propertyType: string | null;
    price: number | null;
    prevPrice: number | null;
    currency: string | null;
    rooms: number | null;
    areaM2: number | null;
    floor: string | null;
    district: string | null;
    addressText: string | null;
    lat: number | null;
    lng: number | null;
    condition: string | null;
    description: string | null;
    sellerName: string | null;
    phone: string | null;
    photos: string[];
    listedAt: string | null; // e'lon chiqqan sana (manbadan); noma'lum bo'lsa null
    saved: boolean;          // shu xodimning Saqlanganlarida bormi
}

/** DTO uchun kerakli ustunlar (link/sourceId — faqat saqlangan/chiqitdon kaliti uchun, klientga ketmaydi). */
export const LISTING_SELECT = {
    id: true, dealType: true, propertyType: true, price: true, prevPrice: true,
    currency: true, rooms: true, areaM2: true, floor: true, district: true,
    addressText: true, lat: true, lng: true, condition: true, description: true,
    sellerName: true, phone: true, photos: true, listedAt: true, link: true, sourceId: true,
} as const;

/** Eng yangi e'lon birinchi; sanasi yo'qlar oxirida; id — sahifalash barqaror bo'lishi uchun. */
export const NEWEST_FIRST: Prisma.RealtorListingOrderByWithRelationInput[] = [
    { listedAt: { sort: "desc", nulls: "last" } }, { importedAt: "desc" }, { id: "asc" },
];

type ListingRow = Omit<AusListingDTO, "listedAt" | "saved"> & { listedAt: Date | null; link: string | null; sourceId: string | null };

export function toListingDTO(l: ListingRow, savedKeys: Set<string>): AusListingDTO {
    return {
        id: l.id, dealType: l.dealType, propertyType: l.propertyType, price: l.price, prevPrice: l.prevPrice,
        currency: l.currency, rooms: l.rooms, areaM2: l.areaM2, floor: l.floor, district: l.district,
        addressText: l.addressText, lat: l.lat, lng: l.lng, condition: l.condition, description: l.description,
        sellerName: l.sellerName, phone: l.phone, photos: l.photos,
        listedAt: l.listedAt?.toISOString() ?? null, saved: savedKeys.has(listingKey(l)),
    };
}

/** Xarita uchun yengil nuqta (koordinatali e'lonlar; faqat pin + tezkor karta maydonlari). */
export interface AusMapPoint {
    id: string;
    lat: number;
    lng: number;
    dealType: string;
    propertyType: string | null;
    price: number | null;
    currency: string | null;
    rooms: number | null;
    areaM2: number | null;
    floor: string | null;
    district: string | null;
    listedAt: string | null;
    landSotix?: number | null; // tavsifdagi yer sotixi (tavsifning o'zi xaritaga yuborilmaydi)
}

/** Rieltor narxini ko'rsatish: y.e → "$62 000", so'm → "5 000 000 so'm", null → kelishiladi. */
export function formatRealtorPrice(price: number | null | undefined, currency: string | null | undefined): string {
    if (price == null || Number.isNaN(price)) return "Narx kelishiladi";
    const n = Math.round(price).toLocaleString("ru-RU");
    return currency === "y.e" ? `$${n}` : `${n} so'm`;
}

export interface ListingFilters {
    deal?: string | null;      // SALE | RENT
    district?: string | null;
    propertyType?: string | null; // kvartira | uy | tijorat | yer ...
    floor?: string | null;        // qavat (string — "3" yoki "3/9")
    minPrice?: string | null;
    maxPrice?: string | null;
    rooms?: string | null;     // "2,3"; "6" = 6 va undan ko'p
    q?: string | null;         // matn qidiruv (manzil/tavsif/tuman/sotuvchi)
}

// Narx filtri DOLLARDA kiritiladi. Valyutasi dollar emas (yoki noma'lum) e'lon so'mda — ilova narxni ham shunday ko'rsatadi.
const IS_USD = { in: ["y.e", "$", "USD"], mode: "insensitive" as const };
const ROOMS_MORE = 6;

/** Query filtrlarini Prisma where'ga aylantiradi. rate — 1 USD necha so'm. Yaroqsiz qiymatlar e'tiborsiz qoldiriladi. */
export function buildListingWhere(f: ListingFilters, rate = usdUzsRate()): Prisma.RealtorListingWhereInput {
    const where: Prisma.RealtorListingWhereInput = {};
    const and: Prisma.RealtorListingWhereInput[] = [];
    if (f.deal === "SALE" || f.deal === "RENT") where.dealType = f.deal;

    // Tuman: filtr nomini bazadagi har xil yozuvlarga lib/aus-district.ts moslaydi.
    // Bir nechta tuman vergul bilan: "Chilonzor,Olmazor" — har biri OR'ga qo'shiladi.
    if (f.district && f.district.trim()) {
        const labels = f.district.split(",").map((s) => s.trim()).filter(Boolean);
        const or = labels.flatMap(districtWhere);
        if (or.length) and.push({ OR: or });
    }

    // Uy turi: bitta yoki bir nechta (vergul). Katta-kichik harfga sezgirsiz.
    if (f.propertyType && f.propertyType.trim()) {
        const types = f.propertyType.split(",").map((s) => s.trim()).filter(Boolean);
        if (types.length === 1) where.propertyType = { equals: types[0], mode: "insensitive" };
        else if (types.length > 1) and.push({ OR: types.map((t) => ({ propertyType: { equals: t, mode: "insensitive" as const } })) });
    }

    // Qavat: ANIQ joriy qavat. "3" => floor "3" yoki "3/9"; lekin "13"/"10/13" EMAS (ilgari contains edi).
    if (f.floor && f.floor.trim()) {
        const fl = f.floor.trim();
        and.push({ OR: [{ floor: fl }, { floor: { startsWith: `${fl}/` } }] });
    }

    // Xonalar: bitta yoki bir nechta (vergul).
    if (f.rooms && f.rooms.trim()) {
        const nums = f.rooms.split(",").map((s) => parseInt(s, 10)).filter((n) => !Number.isNaN(n));
        const exact = nums.filter((n) => n < ROOMS_MORE);
        if (nums.length > exact.length) {
            and.push({ OR: [...(exact.length ? [{ rooms: { in: exact } }] : []), { rooms: { gte: ROOMS_MORE } }] });
        } else if (exact.length === 1) where.rooms = exact[0];
        else if (exact.length > 1) where.rooms = { in: exact };
    }

    const min = f.minPrice ? Number(f.minPrice) : NaN;
    const max = f.maxPrice ? Number(f.maxPrice) : NaN;
    if (!Number.isNaN(min) || !Number.isNaN(max)) {
        const range = (k: number) => ({ ...(Number.isNaN(min) ? {} : { gte: min * k }), ...(Number.isNaN(max) ? {} : { lte: max * k }) });
        and.push({ OR: [
            { currency: IS_USD, price: range(1) },
            { NOT: { currency: IS_USD }, price: range(rate) },
            { currency: null, price: range(rate) }, // SQL'da NOT (NULL) mos kelmaydi
        ] });
    }

    if (f.q && f.q.trim()) {
        const q = f.q.trim();
        where.OR = [
            { addressText: { contains: q, mode: "insensitive" } },
            { description: { contains: q, mode: "insensitive" } },
            { district: { contains: q, mode: "insensitive" } },
            { sellerName: { contains: q, mode: "insensitive" } },
        ];
    }

    if (and.length) where.AND = and;
    return where;
}
