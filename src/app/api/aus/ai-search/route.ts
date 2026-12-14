// AUS Realtor — "Humo AI" xarita yordamchisi: erkin matn → filtr + POI qatlam (1 ta Gemini chaqiruvi).
import { NextRequest, NextResponse } from "next/server";
import { requireAusAuth } from "@/lib/aus-session";
import { aiAvailable, aiJSON } from "@/lib/ai";
import { normalizeAiFilters, ausAiSystem, type AusAiRaw } from "@/lib/aus-ai";
import { DISTRICTS } from "@/lib/realtor-i18n";

export async function POST(req: NextRequest) {
    const auth = await requireAusAuth();
    if (auth instanceof NextResponse) return auth;
    if (!aiAvailable()) return NextResponse.json({ error: "AI hozircha mavjud emas" }, { status: 503 });

    const body = (await req.json().catch(() => null)) as { text?: string } | null;
    const text = (body?.text || "").trim().slice(0, 500);
    if (!text) return NextResponse.json({ error: "Matn bo'sh" }, { status: 400 });

    let raw: AusAiRaw | null = null;
    try {
        raw = await aiJSON<AusAiRaw>(text, { system: ausAiSystem(DISTRICTS), temperature: 0 });
    } catch {
        raw = null;
    }
    if (!raw) return NextResponse.json({ error: "Tushunolmadim — boshqacharoq yozib ko'ring" }, { status: 502 });

    return NextResponse.json(normalizeAiFilters(raw, DISTRICTS));
}
