// Kuryer narxi: Yandex Delivery ulangan bo'lsa uning narxi, aks holda yo'l masofasi x tarif.
// Mijozga ko'rsatilgan narx imzolanadi: buyurtmada aynan o'sha summa olinadi, qayta hisoblanmaydi.
import { createHmac, timingSafeEqual } from "crypto";

export type Point = { lat: number; lng: number };
export type Tariff = { base: number; baseKm: number; perKm: number; maxKm: number };
export type Quote = { km: number; fee: number };

/** Tovar shu yerdan chiqadi: 41°13'54.2"N 69°12'48.8"E (founder, 2026-12-25). */
export const ORIGIN: Point = { lat: 41.231722, lng: 69.213556 };
export const DEFAULT_TARIFF: Tariff = { base: 15_000, baseKm: 3, perKm: 2_000, maxKm: 40 };
const TTL_MS = 2 * 60 * 60_000;

/** To'g'ri chiziq bo'yicha masofa, km. */
export function straightKm(a: Point, b: Point): number {
    const r = Math.PI / 180, h = Math.sin(((b.lat - a.lat) * r) / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(((b.lng - a.lng) * r) / 2) ** 2;
    return 12_742 * Math.asin(Math.sqrt(h));
}

const upTo1000 = (n: number) => Math.ceil(n / 1000) * 1000;
export const feeFor = (km: number, t: Tariff): number => upTo1000(t.base + Math.max(0, km - t.baseKm) * t.perKm);

export function parseTariff(x: unknown): Tariff | null {
    const o = (x ?? {}) as Record<string, unknown>;
    const int = (v: unknown, min: number, max: number) => typeof v === "number" && Number.isInteger(v) && v >= min && v <= max;
    if (!int(o.base, 0, 1_000_000) || !int(o.baseKm, 0, 100) || !int(o.perKm, 0, 100_000) || !int(o.maxKm, 1, 300)) return null;
    return { base: o.base as number, baseKm: o.baseKm as number, perKm: o.perKm as number, maxKm: o.maxKm as number };
}

/** Mashina yo'li bo'yicha masofa (OSRM). Xizmat javob bermasa to'g'ri chiziq x 1.35. */
async function roadKm(to: Point): Promise<number> {
    const guess = straightKm(ORIGIN, to) * 1.35;
    try {
        const r = await fetch(`https://router.project-osrm.org/route/v1/driving/${ORIGIN.lng},${ORIGIN.lat};${to.lng.toFixed(5)},${to.lat.toFixed(5)}?overview=false`, { signal: AbortSignal.timeout(4000), cache: "no-store" });
        const m = ((await r.json()) as { routes?: { distance?: number }[] }).routes?.[0]?.distance;
        return typeof m === "number" && m > 0 ? m / 1000 : guess;
    } catch {
        return guess;
    }
}

/** Yandex Delivery narxi (check-price). Token yo'q, xato yoki so'mda bo'lmasa null. */
async function yandexQuote(to: Point): Promise<Quote | null> {
    const token = process.env.YANDEX_DELIVERY_TOKEN;
    if (!token) return null;
    try {
        const r = await fetch("https://b2b.taxi.yandex.net/b2b/cargo/integration/v2/check-price", {
            method: "POST", signal: AbortSignal.timeout(6000), cache: "no-store",
            headers: { Authorization: `Bearer ${token}`, "Accept-Language": "ru", "Content-Type": "application/json" },
            body: JSON.stringify({ route_points: [{ id: 1, coordinates: [ORIGIN.lng, ORIGIN.lat] }, { id: 2, coordinates: [to.lng, to.lat] }], requirements: { taxi_class: "express" } }),
        });
        const b = (await r.json()) as { price?: string; currency_rules?: { code?: string }; distance_meters?: number };
        const price = Number(b.price);
        if (!r.ok || !(price > 0) || b.currency_rules?.code !== "UZS") { console.error("[zayler] yandex narxi", r.status, b.currency_rules?.code); return null; }
        return { km: Math.round((b.distance_meters ?? straightKm(ORIGIN, to) * 1350) / 100) / 10, fee: upTo1000(price) };
    } catch (e) {
        console.error("[zayler] yandex narxi", e instanceof Error ? e.name : "xato");
        return null;
    }
}

/** null = kuryer hududidan tashqarida. */
export async function quoteTo(to: Point, t: Tariff): Promise<Quote | null> {
    if (straightKm(ORIGIN, to) > t.maxKm) return null;
    const km = Math.round((await roadKm(to)) * 10) / 10;
    if (km > t.maxKm) return null;
    return (await yandexQuote(to)) ?? { km, fee: feeFor(km, t) };
}

const mac = (body: string, p: Point, secret: string) => createHmac("sha256", `zayler-quote:${secret}`).update(`${body}|${p.lat.toFixed(5)}|${p.lng.toFixed(5)}`).digest("hex").slice(0, 32);

export function signQuote(q: Quote, p: Point, secret: string, now = Date.now()): string {
    const body = `${now + TTL_MS}_${q.km}_${q.fee}`;
    return `${body}_${mac(body, p, secret)}`;
}

/** Imzo shu joy uchun va muddati o'tmagan bo'lsa — narx, aks holda null. */
export function readQuote(token: string, p: Point, secret: string, now = Date.now()): Quote | null {
    const m = token.match(/^((\d{13})_(\d+(?:\.\d)?)_(\d{1,9}))_([0-9a-f]{32})$/);
    if (!m || Number(m[2]) < now) return null;
    return timingSafeEqual(Buffer.from(m[5]), Buffer.from(mac(m[1], p, secret))) ? { km: Number(m[3]), fee: Number(m[4]) } : null;
}
