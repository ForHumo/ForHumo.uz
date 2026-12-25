// AUS Realtor — xarita nuqtasini ixcham massivga siqish (32 ming nuqta: maydon nomlari har safar takrorlanmaydi).
// Server packPoint bilan yozadi, klient unpackPoint bilan ochadi — ustunlar tartibi shu faylda, bitta joyda.
import type { AusMapPoint } from "./aus-listings";

export type PackedPoint = [
    id: string, lat: number, lng: number, deal: string, type: string | null, price: number | null, currency: string | null,
    rooms: number | null, area: number | null, floor: string | null, district: string | null, listedSec: number | null, land: number | null,
];
const deg = (n: number) => Math.round(n * 1e5) / 1e5; // ~1 metr aniqlik

export function packPoint(p: Omit<AusMapPoint, "listedAt"> & { listedAt: string | Date | null }): PackedPoint {
    return [
        p.id, deg(p.lat), deg(p.lng), p.dealType, p.propertyType, p.price, p.currency, p.rooms, p.areaM2, p.floor, p.district,
        p.listedAt ? Math.floor(new Date(p.listedAt).getTime() / 1000) : null, p.landSotix ?? null,
    ];
}

export function unpackPoint(a: PackedPoint): AusMapPoint {
    const [id, lat, lng, dealType, propertyType, price, currency, rooms, areaM2, floor, district, sec, landSotix] = a;
    return {
        id, lat, lng, dealType, propertyType, price, currency, rooms, areaM2, floor, district,
        listedAt: sec == null ? null : new Date(sec * 1000).toISOString(), landSotix,
    };
}
