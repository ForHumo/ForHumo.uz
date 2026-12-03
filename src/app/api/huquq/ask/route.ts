// Huquqim — Humo AI maslahatchi. Anonim: sessiya yo'q, log yo'q, suhbat saqlanmaydi.
// MAXFIYLIK: bu route'da console.*, aiUsage yoki DB yozuvi QO'SHMA (faqat rate bucket).
import { NextResponse } from "next/server";
import { aiAvailable, aiChat } from "@/lib/ai";
import { huquqRateLimited } from "@/lib/huquq-rate";
import { searchLaw } from "@/lib/huquq-law";
import { buildAnswer, buildContext, HUQUQ_SYSTEM_PROMPT } from "@/lib/huquq-answer";
import { parseAskBody } from "@/lib/huquq-validate";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const NO_STORE = { "Cache-Control": "no-store" };
const fail = (status: number, code: string) => NextResponse.json({ code }, { status, headers: NO_STORE });

export async function POST(req: Request) {
  if (!aiAvailable()) return fail(503, "AI_UNAVAILABLE");
  if (await huquqRateLimited(req.headers.get("x-huquq-device"), "ask")) return fail(429, "RATE");

  const body = await req.json().catch(() => null);
  const parsed = parseAskBody(body);
  if (!parsed.ok) return fail(400, "BAD_INPUT");

  try {
    const question = parsed.messages[parsed.messages.length - 1].text;
    const chunks = await searchLaw(question);
    const raw = await aiChat(parsed.messages, {
      system: `${HUQUQ_SYSTEM_PROMPT}\n\nQONUN BO'LAKLARI:\n${buildContext(chunks)}`,
      temperature: 0.3,
      json: true,
    });
    let data: unknown = raw;
    try { data = JSON.parse(raw); } catch { /* xom matn */ }
    return NextResponse.json(buildAnswer(data, chunks), { headers: NO_STORE });
  } catch {
    return fail(503, "AI_UNAVAILABLE");
  }
}
