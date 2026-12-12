// Uzum bot — tugmalar va matnlar (emoji ruxsat: founder qarori 2026-12-12, diniy-sezgir emoji yo'q).
import { OWNER_ID } from "./access";
import { esc } from "./tg";

type Btn = { text: string; callback_data: string };
type Kb = { reply_markup: { inline_keyboard: Btn[][] } };
const kb = (rows: Btn[][]): Kb => ({ reply_markup: { inline_keyboard: rows } });
const b = (text: string, callback_data: string): Btn => ({ text, callback_data });

/** Monobo'shliq: Telegram'da bir bosishda nusxa olinadi. */
export const code = (s: string | number) => `<code>${esc(String(s))}</code>`;

export const menuKb = (owner: boolean): Kb =>
    kb([[b("🆕 Yangi partiya", "a:yangi"), b("📄 Shablon", "a:shablon")], [b("🛠 Uzum xatosi", "a:xato"), ...(owner ? [b("👥 Ruxsatlar", "u:list")] : [])]]);

export const batchKb = (): Kb =>
    kb([[b("➡️ Keyingi tovar", "a:keyingi"), b("✅ Tugatish", "a:tugadi")], [b("✖️ Bekor qilish", "a:bekor")]]);

export const cardKb = (itemId: string): Kb => kb([[b("✅ Tasdiqlash", `ok:${itemId}`), b("✏️ Tahrirlash", `ed:${itemId}`)]]);

/** Boshqa admin uchun karta: to'g'ri / xato bor. */
export const reviewKb = (itemId: string): Kb => kb([[b("✅ To'g'ri", `ok:${itemId}`), b("❌ Xato bor", `ed:${itemId}`)]]);

export const newItemKb = (itemId: string): Kb => kb([[b("🆕 Ha, yangi tovar", `n:${itemId}:y`), b("↩️ Yo'q, shu tovar", `n:${itemId}:n`)]]);

export const cancelConfirmKb = (): Kb => kb([[b("🗑 Ha, bekor qilish", "a:bekorok"), b("↩️ Yo'q", "a:qoldir")]]);

export const removeConfirmKb = (id: string): Kb => kb([[b("🗑 Ha, olib tashlash", `u:rmok:${id}`), b("↩️ Yo'q", "u:list")]]);

export function memberListText(users: { tgId: string; name: string | null }[]): { text: string; extra: Kb } {
    const lines = [
        "👥 <b>Ruxsatli odamlar</b>",
        "",
        `👑 Ega: ${code(OWNER_ID)} (@AbduvorisKakhramonov)`,
        ...users.map((u, i) => `${i + 1}. ${code(u.tgId)}${u.name ? ` — ${esc(u.name)}` : ""}`),
    ];
    if (!users.length) lines.push("Boshqa a'zo yo'q.");
    lines.push("", "➕ Qo'shish: <code>/qosh ID Ism</code>");
    const rows = users.map((u) => [b(`🗑 ${(u.name ?? u.tgId).slice(0, 30)} — olib tashlash`, `u:rm:${u.tgId}`)]);
    return { text: lines.join("\n"), extra: kb(rows) };
}

export function publicReply(userId: number): string {
    return [
        "👋 Assalomu alaykum! Bu <b>Zayler</b> avtoehtiyot qismlar do'konining boti.",
        "",
        "🔒 Hozircha bot faqat Zayler jamoasi uchun ishlaydi. Tez orada shu yerda mahsulotlarni ko'rib, buyurtma berish mumkin bo'ladi.",
        "",
        `🆔 Sizning ID: ${code(userId)}`,
    ].join("\n");
}

const ACTIONS = new Set(["xato", "yangi", "shablon", "keyingi", "tugadi", "bekor", "bekorok", "qoldir", "start"]);
const USER_OPS = new Set(["list", "rm", "rmok"]);

/** "a:<amal>" yoki "u:<list|rm|rmok>[:id]". Noma'lum → null. */
export function parseAction(data: string): { kind: "a" | "u"; arg: string; arg2: string | undefined } | null {
    const [kind, arg, arg2] = data.split(":");
    if (kind === "a" && ACTIONS.has(arg)) return { kind, arg, arg2: undefined };
    if (kind === "u" && USER_OPS.has(arg)) {
        if (arg !== "list" && !/^\d{5,15}$/.test(arg2 ?? "")) return null;
        return { kind, arg, arg2 };
    }
    return null;
}

export function isPrivateChat(chat: { id: number; type?: string }): boolean {
    return chat.type === "private";
}
