// Huquqim — tezkor xabar tahlili. Anonim, log yo'q, rasm saqlanmaydi.
// MAXFIYLIK: bu route'da console.*, aiUsage yoki DB yozuvi QO'SHMA (faqat rate bucket).
import { NextResponse } from "next/server";
import { aiAvailable, aiVisionInline } from "@/lib/ai";
import { huquqRateLimited } from "@/lib/huquq-rate";
import { buildAnalysis, HUQUQ_ANALYZE_PROMPT } from "@/lib/huquq-analyze";
import { parseAnalyzeBody } from "@/lib/huquq-validate";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const NO_STORE = { "Cache-Control": "no-store" };
const fail = (status: number, code: string) => NextResponse.json({ code }, { status, headers: NO_STORE });

export async function POST(req: Request) {
  if (!aiAvailable()) return fail(503, "AI_UNAVAILABLE");
  if (await huquqRateLimited(req.headers.get("x-huquq-device"), "analyze")) return fail(429, "RATE");

  const parsed = parseAnalyzeBody(await req.json().catch(() => null));
  if (!parsed.ok) return fail(400, "BAD_INPUT");

  try {
    const prompt = `${HUQUQ_ANALYZE_PROMPT}\n\nFUQARO IZOHI: ${parsed.text || "(izoh yo'q)"}`;
    const images = parsed.image ? [{ mime_type: "image/jpeg", data: parsed.image }] : [];
    const raw = await aiVisionInline(prompt, images, { temperature: 0.2, json: true });
    const out = buildAnalysis(raw);
    if (!out) return fail(503, "AI_UNAVAILABLE");
    return NextResponse.json(out, { headers: NO_STORE });
  } catch {
    return fail(503, "AI_UNAVAILABLE");
  }
}
