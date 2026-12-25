// AUS Realtor ichki web — sof auth yordamchilari (NextAuth/Prisma'siz, test qilinadigan).
// Parol: Node scrypt. Sessiya token (Task 2): HMAC-SHA256. Yangi dependency YO'Q.
// Sessiya guard'lari (getServerSession/prisma kerak) alohida: src/lib/aus-session.ts.

import { scryptSync, randomBytes, timingSafeEqual, createHmac, createHash } from "node:crypto";

const SCRYPT_KEYLEN = 64;

/** `aus_session` cookie nomi va amal muddati. */
export const AUS_COOKIE = "aus_session";
export const AUS_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 kun

/** Parolni scrypt bilan hash qiladi. Format: `scrypt$<saltB64>$<hashB64>`. */
export function hashPassword(plain: string): string {
    const salt = randomBytes(16);
    const hash = scryptSync(plain, salt, SCRYPT_KEYLEN);
    return `scrypt$${salt.toString("base64")}$${hash.toString("base64")}`;
}

/** Parol hashining qisqa belgisi — tokenga yoziladi: parol almashsa eski sessiyalar yopiladi. */
export function passwordStamp(passwordHash: string): string {
    return createHash("sha256").update(passwordHash).digest("base64url").slice(0, 12);
}

/** Parolni saqlangan hashga qarab tekshiradi (timing-safe). Noto'g'ri format → false. */
export function verifyPassword(plain: string, stored: string): boolean {
    if (typeof stored !== "string") return false;
    const parts = stored.split("$");
    if (parts.length !== 3 || parts[0] !== "scrypt") return false;
    try {
        const salt = Buffer.from(parts[1], "base64");
        const expected = Buffer.from(parts[2], "base64");
        if (salt.length === 0 || expected.length === 0) return false;
        const actual = scryptSync(plain, salt, expected.length);
        if (actual.length !== expected.length) return false;
        return timingSafeEqual(actual, expected);
    } catch {
        return false;
    }
}

/** Login so'rovi tanasini tozalaydi/tekshiradi. Yaroqsiz → null (route 400/401 qaytaradi). */
// Username normalizatsiyasi (trim + kichik harf) + tekshiruv. Yagona manba (login + admin yaratish).
export function normalizeUsername(raw: unknown): string | null {
    const u = typeof raw === "string" ? raw.trim().toLowerCase() : "";
    if (u.length < 2 || u.length > 40) return null;
    if (!/^[a-z0-9._-]+$/.test(u)) return null;
    return u;
}

export function normalizeLoginInput(raw: unknown): { username: string; password: string } | null {
    if (!raw || typeof raw !== "object") return null;
    const r = raw as Record<string, unknown>;
    const username = normalizeUsername(r.username);
    const password = typeof r.password === "string" ? r.password : "";
    if (!username) return null;
    if (password.length < 1 || password.length > 200) return null;
    return { username, password };
}

// ── Sessiya token (HMAC-SHA256 imzolangan) — aus_session cookie qiymati ──

export interface AusTokenPayload {
    uid: string;        // AusUser.id
    username: string;
    role: string;       // manager | dealer | admin
    humoId: string;     // 2-qulf mosligi uchun
    pv?: string;        // passwordStamp; 2026-12-25 dan oldingi tokenlarda yo'q
    exp: number;        // tugash vaqti (ms epoch)
}

function b64url(buf: Buffer): string {
    return buf.toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
function fromB64url(s: string): Buffer {
    return Buffer.from(s.replace(/-/g, "+").replace(/_/g, "/"), "base64");
}
function ausSecret(): string {
    const s = process.env.NEXTAUTH_SECRET;
    if (s) return s;
    if (process.env.NODE_ENV === "production") throw new Error("NEXTAUTH_SECRET yo'q"); // ochiq kalit bilan token yasab bo'lardi
    return "aus-dev-insecure-secret";
}
function signPart(payloadB64: string): string {
    return b64url(createHmac("sha256", ausSecret()).update(payloadB64).digest());
}

/** Payloadni imzolab token qaytaradi: `<payloadB64url>.<hmacB64url>`. */
export function signAusToken(
    p: { uid: string; username: string; role: string; humoId: string; pv?: string },
    ttlMs: number = AUS_TTL_MS,
): string {
    const payload: AusTokenPayload = { ...p, exp: Date.now() + ttlMs };
    const payloadB64 = b64url(Buffer.from(JSON.stringify(payload), "utf8"));
    return `${payloadB64}.${signPart(payloadB64)}`;
}

/** Tokenni tekshiradi (imzo timing-safe + muddat). Yaroqsiz → null. */
export function verifyAusToken(token: string): AusTokenPayload | null {
    if (typeof token !== "string" || !token.includes(".")) return null;
    const [payloadB64, sig] = token.split(".");
    if (!payloadB64 || !sig) return null;
    try {
        const expected = signPart(payloadB64);
        const a = Buffer.from(sig);
        const b = Buffer.from(expected);
        if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
        const payload = JSON.parse(fromB64url(payloadB64).toString("utf8")) as AusTokenPayload;
        if (!payload || typeof payload.exp !== "number" || payload.exp <= Date.now()) return null;
        if (!payload.uid || !payload.humoId) return null;
        return payload;
    } catch {
        return null;
    }
}
