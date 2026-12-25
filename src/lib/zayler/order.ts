// Zayler buyurtma mantig'i — sof funksiyalar (DB va Telegram'siz).
import { MAX_QTY } from "./catalog";

export const STATUSES = ["AWAIT_RECEIPT", "CHECKING", "PAID", "SHIPPED", "DONE", "REJECTED", "CANCELED"] as const;
export type OrderStatus = (typeof STATUSES)[number];

/** Yangi holatga qaysi holatlardan o'tish mumkin. */
export const FROM: Record<Exclude<OrderStatus, "AWAIT_RECEIPT">, OrderStatus[]> = {
    CHECKING: ["AWAIT_RECEIPT", "REJECTED"],
    PAID: ["CHECKING"],
    REJECTED: ["CHECKING"],
    SHIPPED: ["PAID"],
    DONE: ["SHIPPED"],
    CANCELED: ["AWAIT_RECEIPT", "REJECTED"],
};

export const REJECT_REASONS: Record<string, string> = {
    pul: "Pul kartaga tushmagan",
    summa: "O'tkazilgan summa buyurtma summasiga teng emas",
    chek: "Chek o'qilmayapti",
};

export type OrderItem = { article: string; name: string; price: number; qty: number };
/** Kuryer haqi buyurtma ro'yxatida alohida qator. Tovar artikulida ":" bo'lmaydi, shuning uchun adashmaydi. */
const COURIER = "kuryer:";
export const courierLine = (q: { km: number; fee: number }): OrderItem => ({ article: `${COURIER}${q.km}`, name: "Kuryer", price: q.fee, qty: 1 });
export function splitItems(all: OrderItem[]): { items: OrderItem[]; courier: { km: number; fee: number } | null } {
    const c = all.find((i) => i.article.startsWith(COURIER));
    return { items: all.filter((i) => i !== c), courier: c ? { km: Number(c.article.slice(COURIER.length)), fee: c.price } : null };
}

export type OrderInput = {
    clientKey: string; items: { article: string; qty: number }[]; delivery: "KURYER" | "POCHTA";
    phone: string; lat: number; lng: number; address: string; quote: string;
};

/** O'zbekiston chegarasi (taxminiy to'rtburchak): tasodifiy 0,0 nuqta o'tmasin. */
export const inUzbekistan = (lat: unknown, lng: unknown): boolean => typeof lat === "number" && typeof lng === "number" && lat > 37 && lat < 45.7 && lng > 55.9 && lng < 73.3;

/** O'zbek raqami → +998XXXXXXXXX. Boshqasi → null. */
export function normalizePhone(s: string): string | null {
    let d = s.replace(/\D/g, "");
    if (d.length === 9) d = `998${d}`;
    return /^998\d{9}$/.test(d) ? `+${d}` : null;
}

export const formatPhone = (p: string): string => p.replace(/^\+998(\d\d)(\d{3})(\d\d)(\d\d)$/, "+998 $1 $2 $3 $4");

export function parseOrderInput(x: unknown): { ok: true; value: OrderInput } | { ok: false; error: string } {
    const bad = (error: string) => ({ ok: false as const, error });
    if (!x || typeof x !== "object") return bad("bad_request");
    const o = x as Record<string, unknown>;
    if (typeof o.clientKey !== "string" || !/^[\w-]{16,64}$/.test(o.clientKey)) return bad("bad_request");
    if (!Array.isArray(o.items) || !o.items.length || o.items.length > 20) return bad("empty_cart");
    const items = new Map<string, number>();
    for (const i of o.items as { article?: unknown; qty?: unknown }[]) {
        if (typeof i?.article !== "string" || !Number.isInteger(i.qty) || (i.qty as number) < 1 || (i.qty as number) > MAX_QTY) return bad("bad_request");
        if (items.has(i.article)) return bad("bad_request");
        items.set(i.article, i.qty as number);
    }
    if (o.delivery !== "KURYER" && o.delivery !== "POCHTA") return bad("bad_request");
    const phone = typeof o.phone === "string" ? normalizePhone(o.phone) : null;
    if (!phone) return bad("bad_phone");
    if (!inUzbekistan(o.lat, o.lng)) return bad("bad_location");
    const address = typeof o.address === "string" ? o.address.trim().slice(0, 200) : "";
    return { ok: true, value: { clientKey: o.clientKey, items: [...items].map(([article, qty]) => ({ article, qty })), delivery: o.delivery, phone, lat: o.lat as number, lng: o.lng as number, address, quote: typeof o.quote === "string" ? o.quote.slice(0, 120) : "" } };
}

export type Priced = { article: string; name: string; price: number; stock: number | null; active: boolean };

/** Narx faqat bazadan. Topilmagan, yashirin yoki qoldig'i yetmagan tovar → xato. */
export function priceItems(want: { article: string; qty: number }[], db: Priced[]): { ok: true; items: OrderItem[]; total: number } | { ok: false; error: string; article: string } {
    const by = new Map(db.map((p) => [p.article, p]));
    const items: OrderItem[] = [];
    for (const w of want) {
        const p = by.get(w.article);
        if (!p || !p.active || p.price <= 0) return { ok: false, error: "unavailable", article: w.article };
        if (p.stock !== null && p.stock < w.qty) return { ok: false, error: "out_of_stock", article: w.article };
        items.push({ article: p.article, name: p.name, price: p.price, qty: w.qty });
    }
    return { ok: true, items, total: items.reduce((s, i) => s + i.price * i.qty, 0) };
}

/** "8600 1234 ... ISM FAMILIYA" → karta. 16 raqam bo'lmasa null. */
export function parseCard(s: string): { number: string; name: string } | null {
    const m = s.trim().match(/^((?:\d[ -]?){16})(?!\d)\s*(.*)$/);
    if (!m || !m[2].trim()) return null;
    return { number: m[1].replace(/\D/g, "").replace(/(\d{4})(?=\d)/g, "$1 "), name: m[2].trim().slice(0, 60) };
}
