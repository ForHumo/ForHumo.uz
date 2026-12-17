// AUS Realtor — xarita uchun yengil grid-klasterlash (sof funksiya, Google Maps'ga bog'liq emas).
// Ko'p ming koordinatali e'lonni oddiy marker bilan chizib bo'lmaydi (brauzer qotadi) — shuning
// uchun joriy zoom darajasidagi piksel-katakka (cell) guruhlaymiz: katakda 1 nuqta bo'lsa — point,
// ko'p bo'lsa — count'li klaster. Zoom oshsa katak kichrayadi → klasterlar bo'linadi.

export type ClusterOrPoint<T> =
    | { type: "point"; item: T }
    | { type: "cluster"; lat: number; lng: number; count: number; items: T[] };

// Web-merkator: butun dunyo zoom 0 da 256 px. Katak ~cellPx piksel bo'lsin — shunga teng daraja (gradus).
function stepDegrees(zoom: number, cellPx: number): number {
    return (360 * cellPx) / 256 / Math.pow(2, zoom);
}

export function clusterPoints<T extends { lat: number; lng: number }>(
    points: T[],
    zoom: number,
    cellPx = 60,
): ClusterOrPoint<T>[] {
    if (points.length === 0) return [];
    const step = stepDegrees(zoom, cellPx);
    const buckets = new Map<string, T[]>();
    for (const p of points) {
        const key = `${Math.floor(p.lng / step)}:${Math.floor(p.lat / step)}`;
        const b = buckets.get(key);
        if (b) b.push(p);
        else buckets.set(key, [p]);
    }
    const out: ClusterOrPoint<T>[] = [];
    for (const items of buckets.values()) {
        if (items.length === 1) {
            out.push({ type: "point", item: items[0] });
        } else {
            let sumLat = 0, sumLng = 0;
            for (const it of items) { sumLat += it.lat; sumLng += it.lng; }
            out.push({ type: "cluster", lat: sumLat / items.length, lng: sumLng / items.length, count: items.length, items });
        }
    }
    return out;
}
