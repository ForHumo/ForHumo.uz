// AUS Realtor — umumiy Chiqitdon va shaxsiy Saqlanganlar uchun sof qoidalar.
// ⚠️ E'lon id'si har importda O'ZGARADI (import hammasini o'chirib qayta yozadi), shuning uchun
// chiqitdon/saqlanganlar manba havolasiga (listingKey) bog'lanadi, id'ga emas.
import type { Prisma } from "@prisma/client";
import { parseSotix } from "./aus-area";

export const TRASH_DAYS = 90;
const DAY = 86_400_000;

type KeySource = { id: string; link: string | null; sourceId: string | null };

export function listingKey(l: KeySource): string {
    if (l.link?.trim()) return l.link.trim();
    return l.sourceId ? `src:${l.sourceId}` : `id:${l.id}`;
}

/** Kalitlarni ustunlarga ajratadi: havola / sourceId / id. */
export function splitKeys(keys: string[]) {
    return {
        links: keys.filter((k) => !/^(src|id):/.test(k)),
        sources: keys.filter((k) => k.startsWith("src:")).map((k) => k.slice(4)),
        ids: keys.filter((k) => k.startsWith("id:")).map((k) => k.slice(3)),
    };
}

/** Chiqitdondagi e'lonlarni chiqarib tashlaydigan where. `NOT IN` null qatorlarni ham yo'qotadi — OR null shart. */
export function notTrashedWhere(keys: string[]): Prisma.RealtorListingWhereInput {
    const { links, sources, ids } = splitKeys(keys);
    const and: Prisma.RealtorListingWhereInput[] = [];
    if (links.length) and.push({ OR: [{ link: null }, { link: { notIn: links } }] });
    if (sources.length) and.push({ OR: [{ sourceId: null }, { sourceId: { notIn: sources } }] });
    if (ids.length) and.push({ id: { notIn: ids } });
    return and.length ? { AND: and } : {};
}

/** Shu kalitlarga mos e'lonlar. */
export function keysWhere(keys: string[]): Prisma.RealtorListingWhereInput {
    const { links, sources, ids } = splitKeys(keys);
    return { OR: [{ link: { in: links } }, { sourceId: { in: sources } }, { id: { in: ids } }] };
}

/** Sabab majburiy: kamida 3 belgi, ko'pi bilan 300. */
export function cleanTrashReason(v: unknown): string | null {
    if (typeof v !== "string") return null;
    const s = v.replace(/\s+/g, " ").trim();
    return s.length >= 3 ? s.slice(0, 300) : null;
}

export function trashDaysLeft(trashedAt: string | Date, now = new Date()): number {
    const passed = Math.floor((now.getTime() - new Date(trashedAt).getTime()) / DAY);
    return Math.max(0, TRASH_DAYS - passed);
}

export function purgeCutoff(now = new Date()): Date {
    return new Date(now.getTime() - TRASH_DAYS * DAY);
}

export interface ListingSnapshot {
    dealType: string;
    propertyType: string | null;
    price: number | null;
    currency: string | null;
    rooms: number | null;
    areaM2: number | null;
    landSotix: number | null;
    floor: string | null;
    district: string | null;
    addressText: string | null;
    photo: string | null;
    listedAt: string | null;
}

type SnapshotSource = KeySource & Omit<ListingSnapshot, "landSotix" | "photo" | "listedAt"> & {
    description: string | null; photos: string[]; listedAt: Date | null;
    phone?: string | null; sellerName?: string | null;
};

/** Kartani chizishga yetadigan nusxa — e'lon bazadan ketsa ham ko'rinadi. Telefon/ism SAQLANMAYDI. */
export function listingSnapshot(l: SnapshotSource): ListingSnapshot {
    return {
        dealType: l.dealType, propertyType: l.propertyType, price: l.price, currency: l.currency, rooms: l.rooms,
        areaM2: l.areaM2, landSotix: parseSotix(l.description), floor: l.floor, district: l.district,
        addressText: l.addressText, photo: l.photos[0] ?? null, listedAt: l.listedAt?.toISOString() ?? null,
    };
}
