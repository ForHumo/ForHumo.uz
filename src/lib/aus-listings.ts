// AUS Realtor — uylar ro'yxati filtri (sof, test qilinadigan). Prisma'ni faqat TIP sifatida import qiladi.
import type { Prisma } from "@prisma/client";
import { districtTokens } from "./aus-geo";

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
    importedAt: string;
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
    rooms?: string | null;
    q?: string | null;         // matn qidiruv (manzil/tavsif/tuman/sotuvchi)
}

/** Query filtrlarini Prisma where'ga aylantiradi. Yaroqsiz qiymatlar e'tiborsiz qoldiriladi. */
export function buildListingWhere(f: ListingFilters): Prisma.RealtorListingWhereInput {
    const where: Prisma.RealtorListingWhereInput = {};
    const and: Prisma.RealtorListingWhereInput[] = [];
    if (f.deal === "SALE" || f.deal === "RENT") where.dealType = f.deal;

    // Tuman: UZ label'ni DB'dagi UZ+RU qiymatlarga token orqali moslaymiz (scraper aralash yozadi).
    // Bir nechta tuman vergul bilan: "Chilonzor,Olmazor" — har biri OR'ga qo'shiladi.
    if (f.district && f.district.trim()) {
        const labels = f.district.split(",").map((s) => s.trim()).filter(Boolean);
        const or: Prisma.RealtorListingWhereInput[] = [];
        for (const label of labels) {
            for (const tk of districtTokens(label)) {
                or.push({ district: { contains: tk, mode: "insensitive" } });
                or.push({ addressText: { contains: tk, mode: "insensitive" } });
            }
        }
        if (or.length) and.push({ OR: or });
    }

    if (f.propertyType && f.propertyType.trim()) where.propertyType = { equals: f.propertyType.trim(), mode: "insensitive" };

    // Qavat: ANIQ joriy qavat. "3" => floor "3" yoki "3/9"; lekin "13"/"10/13" EMAS (ilgari contains edi).
    if (f.floor && f.floor.trim()) {
        const fl = f.floor.trim();
        and.push({ OR: [{ floor: fl }, { floor: { startsWith: `${fl}/` } }] });
    }

    const rooms = f.rooms ? parseInt(f.rooms, 10) : NaN;
    if (!Number.isNaN(rooms)) where.rooms = rooms;

    const min = f.minPrice ? Number(f.minPrice) : NaN;
    const max = f.maxPrice ? Number(f.maxPrice) : NaN;
    const price: Prisma.FloatNullableFilter = {};
    if (!Number.isNaN(min)) price.gte = min;
    if (!Number.isNaN(max)) price.lte = max;
    if (Object.keys(price).length > 0) where.price = price;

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
