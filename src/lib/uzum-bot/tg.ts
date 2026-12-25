// Uzum listing bot — Telegram API yordamchilari (BN admin bot naqshi).
import { createHash, timingSafeEqual } from "crypto";
import { OWNER_ID } from "./access";

export const TOKEN = () => process.env.ZAYLER_BOT || process.env.UZUM_BOT_TOKEN;
export const MAX_TG_DOWNLOAD = 20 * 1024 * 1024; // Bot API getFile chegarasi

/** Webhook secret tokendan hosil qilinadi — alohida env shart emas. */
export function webhookSecret(): string | null {
    const t = TOKEN();
    if (!t) return null;
    return createHash("sha256").update(`uzum-bot:${t}`).digest("hex").slice(0, 48);
}

/** Webhook kalitini doimiy vaqtda taqqoslash (timing hujumiga qarshi). */
export function safeEqual(a: string | null, b: string): boolean {
    if (a === null) return false;
    const x = Buffer.from(a), y = Buffer.from(b);
    return x.length === y.length && timingSafeEqual(x, y);
}

/** Kodda/env'da ruxsatli (ega + UZUM_BOT_ALLOWED_IDS). DB a'zolari agent.ts canUse() da. */
export function envAllowedIds(): string[] {
    return (process.env.UZUM_BOT_ALLOWED_IDS || "").split(",").map((s) => s.trim()).filter(Boolean);
}

export function isStaticAllowed(userId: number): boolean {
    return [OWNER_ID, ...envAllowedIds()].includes(String(userId));
}

type TgResp<T = unknown> = { ok: boolean; result?: T; description?: string };

export async function tg<T = unknown>(method: string, body: Record<string, unknown>): Promise<TgResp<T>> {
    const t = TOKEN();
    if (!t) return { ok: false, description: "no_token" };
    try {
        const r = await fetch(`https://api.telegram.org/bot${t}/${method}`, {
            method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
        });
        return (await r.json().catch(() => ({ ok: false, description: "bad_json" }))) as TgResp<T>;
    } catch (e) {
        return { ok: false, description: String(e).slice(0, 200) };
    }
}

export function esc(s: string): string {
    return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

export async function say(chatId: number | string, text: string, extra: Record<string, unknown> = {}) {
    return tg<{ message_id: number }>("sendMessage", { chat_id: chatId, text, parse_mode: "HTML", disable_web_page_preview: true, ...extra });
}

export async function sendDocument(chatId: number | string, bytes: Uint8Array, filename: string, caption?: string) {
    const t = TOKEN();
    if (!t) return { ok: false, description: "no_token" } as TgResp;
    const form = new FormData();
    form.append("chat_id", String(chatId));
    if (caption) { form.append("caption", caption); form.append("parse_mode", "HTML"); }
    form.append("document", new Blob([new Uint8Array(bytes)], { type: "application/vnd.ms-excel.sheet.macroEnabled.12" }), filename);
    try {
        const r = await fetch(`https://api.telegram.org/bot${t}/sendDocument`, { method: "POST", body: form });
        return (await r.json().catch(() => ({ ok: false, description: "bad_json" }))) as TgResp;
    } catch (e) {
        return { ok: false, description: String(e).slice(0, 200) } as TgResp;
    }
}

/** Xotiradagi faylni (chek rasmi/PDF) istalgan metod bilan yuborish. */
export async function sendFile<T = unknown>(method: "sendPhoto" | "sendDocument", chatId: number | string, field: string, bytes: Uint8Array, filename: string, mime: string, extra: Record<string, unknown> = {}): Promise<TgResp<T>> {
    const t = TOKEN();
    if (!t) return { ok: false, description: "no_token" };
    const form = new FormData();
    form.append("chat_id", String(chatId));
    for (const [k, v] of Object.entries(extra)) form.append(k, typeof v === "string" ? v : JSON.stringify(v));
    form.append(field, new Blob([new Uint8Array(bytes)], { type: mime }), filename);
    try {
        const r = await fetch(`https://api.telegram.org/bot${t}/${method}`, { method: "POST", body: form });
        return (await r.json().catch(() => ({ ok: false, description: "bad_json" }))) as TgResp<T>;
    } catch (e) {
        return { ok: false, description: String(e).slice(0, 200) };
    }
}

/** Telegram'dan fayl yuklab olish (Bot API: <= 20 MB). */
export async function downloadFile(fileId: string): Promise<Buffer | null> {
    const t = TOKEN();
    if (!t) return null;
    const f = await tg<{ file_path?: string; file_size?: number }>("getFile", { file_id: fileId });
    if (!f.ok || !f.result?.file_path || (f.result.file_size ?? 0) > MAX_TG_DOWNLOAD) return null;
    try {
        const r = await fetch(`https://api.telegram.org/file/bot${t}/${f.result.file_path}`);
        return r.ok ? Buffer.from(await r.arrayBuffer()) : null;
    } catch {
        return null;
    }
}
