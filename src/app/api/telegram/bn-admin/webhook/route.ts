// Bozor Narxida kanal agenti — admin bot webhook. Logika: src/lib/bn-channel-agent.ts.
// Setup: node scripts/bn-admin-setup.mjs (secret_token tokendan hosil qilinadi).

import { NextResponse, after } from "next/server";
import { handleUpdate, webhookSecret, type TgUpdate } from "@/lib/bn-channel-agent";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function POST(req: Request) {
    const secret = webhookSecret();
    if (!secret) return NextResponse.json({ error: "not_configured" }, { status: 503 });
    if (req.headers.get("x-telegram-bot-api-secret-token") !== secret) {
        return NextResponse.json({ error: "forbidden" }, { status: 401 });
    }
    const update = (await req.json().catch(() => null)) as TgUpdate | null;
    if (update) after(() => handleUpdate(update).catch((e) => console.error("[bn-admin]", e)));
    return NextResponse.json({ ok: true });
}
