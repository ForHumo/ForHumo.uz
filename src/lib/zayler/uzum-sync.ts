// Uzum kabineti → do'kon, o'zi: jamoa ilovani ochganda va kuniga bir marta (cron).
// Faqat YANGI tovar qo'shiladi. Borining narxi va sozlamasi o'zgarmaydi, do'kondan o'chirilgani qaytmaydi.
import { prisma } from "@/lib/prisma";
import type { ImportItem } from "./product";
import { saveImported, type Saved } from "./admin";
import { getSetting, setSetting } from "./shop";
import { pullUzum, type UzumPull } from "./uzum-api";

type State = { at: number; seen: string[]; total: number; error: string | null };
export type SyncResult = { added: Saved[]; total: number; error: Extract<UzumPull, { ok: false }>["error"] | null; at: number };
const FRESH_MS = 10 * 60_000, KEY = "uzumSync";

/** Do'konda yo'q va ilgari ko'rilmagan tovarlar. */
export const newItems = (items: ImportItem[], have: Iterable<string>, seen: Iterable<string>): ImportItem[] => {
    const known = new Set([...have, ...seen]);
    return items.filter((i) => !known.has(i.article));
};

/** O'chirilgan tovar keyingi sinxronda qayta tushmasin. */
async function forget(article: string) {
    const s = (await getSetting<State>(KEY)) ?? { at: 0, seen: [], total: 0, error: null };
    if (!s.seen.includes(article)) await setSetting(KEY, { ...s, seen: [...s.seen, article].slice(-3000) });
}

/** Butunlay o'chiradi (buyurtmalarda nomi va narxi qoladi). Uzum sinxroni uni qaytarmaydi. */
export async function deleteProduct(article: string): Promise<boolean> {
    await forget(article);
    return (await prisma.zaylerProduct.deleteMany({ where: { article } })).count > 0;
}

/** null = yaqinda tekshirilgan. */
export async function syncUzum(force = false): Promise<SyncResult | null> {
    const old = await getSetting<State>(KEY);
    if (!force && old && !old.error && Date.now() - old.at < FRESH_MS) return null;
    const r = await pullUzum(), at = Date.now();
    if (!r.ok) {
        await setSetting(KEY, { at, seen: old?.seen ?? [], total: old?.total ?? 0, error: r.error });
        return { added: [], total: 0, error: r.error, at };
    }
    const have = await prisma.zaylerProduct.findMany({ where: { article: { in: r.items.map((i) => i.article) } }, select: { article: true } });
    const added = await saveImported(newItems(r.items, have.map((h) => h.article), old?.seen ?? []));
    await setSetting(KEY, { at, seen: [...new Set([...(old?.seen ?? []), ...r.items.map((i) => i.article)])].slice(-3000), total: r.items.length, error: null });
    return { added, total: r.items.length, error: null, at };
}
