// Uzum yuklash xatosini tahlil: AI javobini qattiq tozalash (faqat partiyadagi artikullar va tahrirlanadigan maydonlar).
import type { UzumFields } from "./fields";

export const FIXABLE: (keyof UzumFields)[] = [
    "brand", "country", "categoryId", "nameRu", "nameUz", "descRu", "descUz", "shortRu", "shortUz", "model",
    "mxik", "price", "oldPrice", "weightG", "heightMm", "widthMm", "lengthMm", "skuSuffix", "article",
];

export type UzumFix = { article: string; field: keyof UzumFields; value: string };
export type UzumAsk = { article: string; field: keyof UzumFields };

export function sanitizeUzumFixes(raw: unknown, articles: string[]): { explanation: string; fixes: UzumFix[]; ask: UzumAsk[] } {
    const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
    const known = new Set(articles);
    const ok = (a: unknown, f: unknown): f is keyof UzumFields => typeof a === "string" && known.has(a) && FIXABLE.includes(f as keyof UzumFields);
    const fixes: UzumFix[] = [];
    for (const x of Array.isArray(r.fixes) ? r.fixes : []) {
        const o = (x ?? {}) as Record<string, unknown>;
        if (!ok(o.article, o.field)) continue;
        if (typeof o.value !== "string" && typeof o.value !== "number") continue;
        fixes.push({ article: o.article as string, field: o.field as keyof UzumFields, value: String(o.value).trim().slice(0, 3000) });
    }
    const ask: UzumAsk[] = [];
    for (const x of Array.isArray(r.ask) ? r.ask : []) {
        const o = (x ?? {}) as Record<string, unknown>;
        if (ok(o.article, o.field)) ask.push({ article: o.article as string, field: o.field as keyof UzumFields });
    }
    const explanation = typeof r.explanation === "string" ? r.explanation.trim().slice(0, 1500) : "";
    return { explanation, fixes, ask };
}
