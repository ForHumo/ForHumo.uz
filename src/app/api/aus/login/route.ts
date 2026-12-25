// AUS Realtor — QULF 1 kirish: login+parol → imzolangan aus_session cookie.
// QULF 2 (Humo ID) layout/route guard'larida tekshiriladi (aus-session.ts).
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { normalizeLoginInput, verifyPassword, hashPassword, passwordStamp, signAusToken, AUS_COOKIE, AUS_TTL_MS } from "@/lib/aus-auth";

// Topilmagan foydalanuvchida ham verify chaqirib timingni tenglashtiramiz (enumeration yo'q).
const DUMMY_HASH = hashPassword("aus-dummy-timing-guard");

// Best-effort in-memory rate-limit (serverless cold-start'da nollanadi — ichki asbob uchun yetarli).
const attempts = new Map<string, { n: number; resetAt: number }>();
const WINDOW_MS = 15 * 60 * 1000;
const MAX_ATTEMPTS = 10;
function rateLimited(key: string): boolean {
    const now = Date.now();
    const rec = attempts.get(key);
    if (!rec || rec.resetAt < now) {
        attempts.set(key, { n: 1, resetAt: now + WINDOW_MS });
        return false;
    }
    rec.n++;
    return rec.n > MAX_ATTEMPTS;
}

export async function POST(req: NextRequest) {
    let body: unknown;
    try {
        body = await req.json();
    } catch {
        return NextResponse.json({ error: "invalid" }, { status: 400 });
    }
    const input = normalizeLoginInput(body);
    if (!input) return NextResponse.json({ error: "invalid" }, { status: 400 });

    const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
    if (rateLimited(`${input.username}:${ip}`)) {
        return NextResponse.json({ error: "too_many" }, { status: 429 });
    }

    const user = await prisma.ausUser.findUnique({
        where: { username: input.username },
        select: { id: true, username: true, role: true, humoId: true, active: true, passwordHash: true },
    });
    // verifyPassword'ni doim chaqiramiz (topilmaganda DUMMY) — faol/nofaolni ham
    // qisqa-tutashuvsiz tekshiramiz, timing orqali holat sizib chiqmasin.
    const pwOk = verifyPassword(input.password, user?.passwordHash ?? DUMMY_HASH);
    if (!user || !user.active || !pwOk) return NextResponse.json({ error: "invalid" }, { status: 401 });

    const token = signAusToken({ uid: user.id, username: user.username, role: user.role, humoId: user.humoId, pv: passwordStamp(user.passwordHash) });
    const res = NextResponse.json({ ok: true, humoId: user.humoId });
    res.cookies.set(AUS_COOKIE, token, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        path: "/",
        maxAge: Math.floor(AUS_TTL_MS / 1000),
    });
    return res;
}
