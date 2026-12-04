// Huquqim — foydalanuvchi o'zgartirgan murojaatdagi xavflarni topish. Anonim, log yo'q.
// MAXFIYLIK: bu route'da console.*, aiUsage yoki DB yozuvi QO'SHMA (faqat rate bucket).
import { NextResponse } from "next/server";
import { aiAvailable, aiChat } from "@/lib/ai";
import { huquqRateLimited } from "@/lib/huquq-rate";
import { buildReview, HUQUQ_REVIEW_PROMPT } from "@/lib/huquq-draft";
import { parseReviewBody } from "@/lib/huquq-validate";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const NO_STORE = { "Cache-Control": "no-store" };
const fail = (status: number, code: string) => NextResponse.json({ code }, { status, headers: NO_STORE });

export async function POST(req: Request) {
  if (!aiAvailable()) return fail(503, "AI_UNAVAILABLE");
  if (await huquqRateLimited(req.headers.get("x-huquq-device"), "review")) return fail(429, "RATE");

  const parsed = parseReviewBody(await req.json().catch(() => null));
  if (!parsed.ok) return fail(400, "BAD_INPUT");

  try {
    const raw = await aiChat(
      [{ role: "user", text: `AI_MATNI:\n${parsed.aiBody}\n\nFOYDALANUVCHI_MATNI:\n${parsed.userBody}` }],
      { system: HUQUQ_REVIEW_PROMPT, temperature: 0.2, json: true },
    );
    const out = buildReview(raw, parsed.userBody);
    if (!out) return fail(503, "AI_UNAVAILABLE");
    return NextResponse.json(out, { headers: NO_STORE });
  } catch {
    return fail(503, "AI_UNAVAILABLE");
  }
}
