// AUS Realtor — Humo AI faoliyat tahlili. Faqat tugma bosilganda (1 ta Gemini chaqiruvi).
// AI'ga faqat anonymizeStats chiqishi boradi; ismlar javobga shu yerda qayta qo'yiladi.
import { NextResponse } from "next/server";
import { requireAusAuth } from "@/lib/aus-session";
import { aiAvailable } from "@/lib/ai";
import { loadReport } from "@/lib/aus-report-data";
import { analyzePerformance, anonymizeStats, insightLabels, restoreNames } from "@/lib/aus-ai-insight";

const COOLDOWN_MS = 60_000;
// Server nusxasi xotirasida — sovuq startda tozalanadi, xarajat cheklovi uchun yetarli.
const lastCall = new Map<string, number>();

export async function POST(req: Request) {
    const auth = await requireAusAuth();
    if (auth instanceof NextResponse) return auth;
    if (!aiAvailable()) return NextResponse.json({ error: "ai_unavailable" }, { status: 503 });

    const now = Date.now();
    if (now - (lastCall.get(auth.uid) ?? 0) < COOLDOWN_MS) return NextResponse.json({ error: "rate" }, { status: 429 });

    const body = (await req.json().catch(() => null)) as { period?: unknown } | null;
    const { rows } = await loadReport(typeof body?.period === "string" ? body.period : "month");
    // Tahlil qiladigan narsa yo'q — pullik chaqiruv qilinmaydi.
    if (!rows.some((r) => r.sends > 0 || r.salesCount > 0)) return NextResponse.json({ error: "no_data" }, { status: 422 });

    lastCall.set(auth.uid, now);
    const result = await analyzePerformance(anonymizeStats(rows));
    if (!result) return NextResponse.json({ error: "ai_unavailable" }, { status: 503 });
    return NextResponse.json({ result: restoreNames(result, insightLabels(rows)) });
}
