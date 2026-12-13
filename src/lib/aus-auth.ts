// AUS Realtor ichki web — sof auth yordamchilari (NextAuth/Prisma'siz, test qilinadigan).
// Parol: Node scrypt. Sessiya token (Task 2): HMAC-SHA256. Yangi dependency YO'Q.
// Sessiya guard'lari (getServerSession/prisma kerak) alohida: src/lib/aus-session.ts.

import { scryptSync, randomBytes, timingSafeEqual } from "node:crypto";

const SCRYPT_KEYLEN = 64;

/** Parolni scrypt bilan hash qiladi. Format: `scrypt$<saltB64>$<hashB64>`. */
export function hashPassword(plain: string): string {
    const salt = randomBytes(16);
    const hash = scryptSync(plain, salt, SCRYPT_KEYLEN);
    return `scrypt$${salt.toString("base64")}$${hash.toString("base64")}`;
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
