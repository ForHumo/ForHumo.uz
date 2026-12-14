// AUS Realtor — valyuta ko'rsatish yordamchilari ($ ↔ so'm almashtirgich uchun).
// E'lon valyutasi DB'da "y.e" (dollar) yoki "so'm". Foydalanuvchi tanlagan ko'rsatish
// valyutasiga (USD/UZS) jonli kurs (CBU, /api/fx/rate) bilan o'giriladi.

export type AusCur = "USD" | "UZS";

export function listingCurToCode(currency: string | null | undefined): AusCur {
    const c = (currency || "").trim().toLowerCase();
    if (c === "y.e" || c === "ye" || c === "$" || c === "usd") return "USD";
    return "UZS";
}

// rate = 1 USD necha so'm (CBU). Bir valyutada bo'lsa yoki kurs yo'q bo'lsa — o'zgarishsiz.
export function convertAusPrice(
    price: number | null | undefined,
    listingCurrency: string | null | undefined,
    target: AusCur,
    rate: number,
): number | null {
    if (price == null || Number.isNaN(price)) return null;
    const from = listingCurToCode(listingCurrency);
    if (from === target || !rate || rate <= 0) return Math.round(price);
    if (from === "USD" && target === "UZS") return Math.round(price * rate);
    return Math.round(price / rate); // UZS -> USD
}

export function formatAusPrice(amount: number | null | undefined, cur: AusCur): string {
    if (amount == null || Number.isNaN(amount)) return "Narx kelishiladi";
    const n = Math.round(amount).toLocaleString("ru-RU");
    return cur === "USD" ? `$${n}` : `${n} so'm`;
}
