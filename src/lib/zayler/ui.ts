// Zayler do'koni — bot tugmalari. Rang (Bot API style): success=yashil, danger=qizil, primary=ko'k.
import { REJECT_REASONS, type OrderStatus } from "./order";

type Btn = { text: string; style?: "primary" | "success" | "danger"; callback_data?: string; url?: string; web_app?: { url: string } };
type Kb = { reply_markup: { inline_keyboard: Btn[][] } };
const kb = (rows: Btn[][]): Kb => ({ reply_markup: { inline_keyboard: rows } });

/** Mini App manzili (founder qarori: forhumo.uz/zayler qoladi). */
export const appUrl = (query = "") => `${process.env.ZAYLER_APP_URL || "https://www.forhumo.uz/zayler"}${query}`;
const app = (text: string, query = "", style?: Btn["style"]): Btn => ({ text, web_app: { url: appUrl(query) }, ...(style && { style }) });

export const shopBtn = (): Btn => app("🛒 Do'kon", "", "success");

export const customerKb = (uzumShop: string | null): Kb => kb([
    [app("🛒 Do'konni ochish", "", "success")],
    [app("📦 Buyurtmalarim", "?s=order"), ...(uzumShop ? [{ text: "🟣 Uzum do'konimiz", url: uzumShop }] : [])],
]);

export const productKb = (article: string, uzumUrl: string | null): Kb => kb([
    [app("🛒 Botda sotib olish", `?p=${encodeURIComponent(article)}`, "success")],
    ...(uzumUrl ? [[{ text: "🟣 Uzum Market'da olish", url: uzumUrl }]] : []),
]);

export const cartKb = (code: string): Kb => kb([[app("🛒 Savatni ochish", `?c=${code}`, "success")]]);

export const customerOrderKb = (to: OrderStatus): Kb => kb([[app(to === "REJECTED" ? "🧾 Chekni qayta yuborish" : "📦 Buyurtmani ko'rish", "?s=order", to === "REJECTED" ? "danger" : "primary")]]);

export const decideKb = (id: string): Kb => kb([[{ text: "✅ Tasdiqlash", callback_data: `zo:ok:${id}`, style: "success" }, { text: "❌ Rad etish", callback_data: `zo:no:${id}`, style: "danger" }]]);

export const reasonKb = (id: string): Kb => kb([
    ...Object.entries(REJECT_REASONS).map(([k, t]) => [{ text: t, callback_data: `zo:r-${k}:${id}`, style: "danger" as const }]),
    [{ text: "↩️ Ortga", callback_data: `zo:back:${id}` }],
]);

export const nextStepKb = (id: string, at: OrderStatus): Kb => kb(
    at === "PAID" ? [[{ text: "🚚 Yo'lga chiqdi", callback_data: `zo:ship:${id}`, style: "primary" }]]
        : at === "SHIPPED" ? [[{ text: "📦 Topshirildi", callback_data: `zo:done:${id}`, style: "success" }]] : [],
);

export const adminKb = (): Kb => kb([[app("⚙️ Do'kon boshqaruvi", "?s=admin", "primary")]]);

/** Fayldan yoki Uzum'dan o'qilgan ro'yxatni tasdiqlash. */
export const importKb = (id: string): Kb => kb([[{ text: "🛒 Do'konga qo'yish", callback_data: `zi:ok:${id}`, style: "success" }, { text: "✖️ Kerak emas", callback_data: `zi:no:${id}` }]]);
