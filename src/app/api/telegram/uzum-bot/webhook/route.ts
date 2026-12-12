// Uzum listing bot (Zayler) webhook. Logika: src/lib/uzum-bot/agent.ts.
// Setup: node scripts/uzum-bot-setup.mjs (secret_token tokendan hosil qilinadi).
import { NextResponse } from "next/server";
import { handleUpdate, type TgUpdate } from "@/lib/uzum-bot/agent";
import { safeEqual, webhookSecret } from "@/lib/uzum-bot/tg";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function POST(req: Request) {
    const secret = webhookSecret();
    if (!secret) return NextResponse.json({ error: "not_configured" }, { status: 503 });
    if (!safeEqual(req.headers.get("x-telegram-bot-api-secret-token"), secret)) {
        return NextResponse.json({ error: "forbidden" }, { status: 401 });
    }
    const update = (await req.json().catch(() => null)) as TgUpdate | null;
    // Javobdan OLDIN to'liq ishlanadi: after() bilan javob keyingi xabar kelguncha kechikayotgan edi (2026-12-12).
    // Telegram qayta yuborsa — handleUpdate update_id bo'yicha takrorni o'tkazib yuboradi.
    if (update) await handleUpdate(update).catch((e) => console.error("[uzum-bot]", e));
    return NextResponse.json({ ok: true });
}
