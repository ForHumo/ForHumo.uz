// AUS Realtor — "Humo AI" qidiruvi: erkin matn yoki OVOZ → filtr + POI qatlam (har ikkisi 1 ta Gemini chaqiruvi).
import { NextRequest, NextResponse } from "next/server";
import { requireAusAuth } from "@/lib/aus-session";
import { aiAvailable, aiJSON, aiVisionInline } from "@/lib/ai";
import { normalizeAiFilters, ausAiSystem, parseVoiceJson, type AusAiLang, type AusAiRaw } from "@/lib/aus-ai";
import { UZ_REGION_NAMES, districtsOfRegion } from "@/lib/uz-regions";

export const maxDuration = 60;

const MAX_AUDIO = 4_000_000; // Vercel so'rov chegarasi 4.5 MB
// Filtr ro'yxatidagi nomlar: Toshkent shahri va viloyati tumanlari + viloyatlarning o'zi (hammasi emas — so'rov arzon bo'lsin).
const DISTRICTS = [...districtsOfRegion("Toshkent shahri"), ...districtsOfRegion("Toshkent viloyati"), ...UZ_REGION_NAMES];
const asLang = (v: unknown): AusAiLang => (v === "ru" || v === "en" ? v : "uz");

export async function POST(req: NextRequest) {
    const auth = await requireAusAuth();
    if (auth instanceof NextResponse) return auth;
    if (!aiAvailable()) return NextResponse.json({ error: "ai_unavailable" }, { status: 503 });

    let raw: AusAiRaw | null = null;
    if (req.headers.get("content-type")?.startsWith("multipart/form-data")) {
        const form = await req.formData().catch(() => null);
        const audio = form?.get("audio");
        if (!(audio instanceof Blob) || audio.size < 1000) return NextResponse.json({ error: "empty" }, { status: 400 });
        const mime = audio.type.split(";")[0];
        if (audio.size > MAX_AUDIO || !mime.startsWith("audio/")) return NextResponse.json({ error: "invalid" }, { status: 400 });
        const data = Buffer.from(await audio.arrayBuffer()).toString("base64");
        try {
            raw = parseVoiceJson(await aiVisionInline(
                "Ovozdagi so'rovni tingla va ko'rsatmadagi JSON'ni qaytar. Ovozda gap bo'lmasa heard bo'sh bo'lsin.",
                [{ mime_type: mime, data }],
                { system: ausAiSystem(DISTRICTS, asLang(form?.get("lang")), true), temperature: 0, json: true },
            ));
        } catch (e) {
            console.error("[aus/ai-search] ovoz", e instanceof Error ? e.message : e);
            raw = null;
        }
    } else {
        const body = (await req.json().catch(() => null)) as { text?: string; lang?: string } | null;
        const text = (body?.text || "").trim().slice(0, 500);
        if (!text) return NextResponse.json({ error: "empty" }, { status: 400 });
        try {
            raw = await aiJSON<AusAiRaw>(text, { system: ausAiSystem(DISTRICTS, asLang(body?.lang)), temperature: 0 });
        } catch (e) {
            console.error("[aus/ai-search] matn", e instanceof Error ? e.message : e);
            raw = null;
        }
    }
    if (!raw) return NextResponse.json({ error: "not_understood" }, { status: 502 });

    return NextResponse.json({ ...normalizeAiFilters(raw, DISTRICTS), heard: String(raw.heard ?? "").trim().slice(0, 500) });
}
