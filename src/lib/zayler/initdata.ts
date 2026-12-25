// Telegram Mini App initData tekshiruvi (server).
// secret = HMAC_SHA256(key="WebAppData", bot_token); hash = HMAC_SHA256(key=secret, saralangan "k=v" qatorlar).
import { createHmac, timingSafeEqual } from "crypto";

export type TgWebUser = { id: number; first_name?: string; last_name?: string; username?: string };

export const INIT_MAX_AGE_S = 24 * 3600;

export function verifyInitData(raw: string | null, botToken: string | undefined, nowS = Math.floor(Date.now() / 1000)): TgWebUser | null {
    if (!raw || !botToken || raw.length > 8192) return null;
    const p = new URLSearchParams(raw);
    const hash = p.get("hash") ?? "";
    if (!/^[0-9a-f]{64}$/.test(hash)) return null;
    p.delete("hash");
    const check = [...p.entries()].map(([k, v]) => `${k}=${v}`).sort().join("\n");
    const secret = createHmac("sha256", "WebAppData").update(botToken).digest();
    const want = createHmac("sha256", secret).update(check).digest();
    if (!timingSafeEqual(want, Buffer.from(hash, "hex"))) return null;
    const at = Number(p.get("auth_date"));
    if (!Number.isInteger(at) || nowS - at > INIT_MAX_AGE_S || at - nowS > 300) return null;
    try {
        const u = JSON.parse(p.get("user") ?? "null") as TgWebUser | null;
        return u && Number.isSafeInteger(u.id) && u.id > 0 ? u : null;
    } catch {
        return null;
    }
}
