// Huquqim — suhbatdan murojaat yozish. Anonim: sessiya yo'q, log yo'q, matn saqlanmaydi.
// MAXFIYLIK: bu route'da console.*, aiUsage yoki DB yozuvi QO'SHMA (faqat rate bucket).
import { NextResponse } from "next/server";
import { aiAvailable, aiChat } from "@/lib/ai";
import { huquqRateLimited } from "@/lib/huquq-rate";
import { searchLaw } from "@/lib/huquq-law";
import { buildContext } from "@/lib/huquq-answer";
import { buildDraft, HUQUQ_DRAFT_PROMPT } from "@/lib/huquq-draft";
import { publicCatalog } from "@/lib/huquq-catalog";
import { parseDraftBody } from "@/lib/huquq-validate";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const NO_STORE = { "Cache-Control": "no-store" };
const fail = (status: number, code: string) => NextResponse.json({ code }, { status, headers: NO_STORE });

export async function POST(req: Request) {
  if (!aiAvailable()) return fail(503, "AI_UNAVAILABLE");
  if (await huquqRateLimited(req.headers.get("x-huquq-device"), "draft")) return fail(429, "RATE");

  const parsed = parseDraftBody(await req.json().catch(() => null));
  if (!parsed.ok) return fail(400, "BAD_INPUT");

  try {
    const userTexts = parsed.messages.filter(m => m.role === "user").map(m => m.text);
    const chunks = await searchLaw(userTexts.slice(-2).join("\n"));
    const organs = publicCatalog().organs;
    const catalog = organs.map(o => `${o.id}: ${o.name}`).join("\n");
    const raw = await aiChat(
      [...parsed.messages, { role: "user", text: "Shu vaziyat bo'yicha rasmiy murojaat matnini tayyorla." }],
      {
        system: `${HUQUQ_DRAFT_PROMPT}\n\nKATALOG:\n${catalog}\n\nQONUN BO'LAKLARI:\n${buildContext(chunks)}`,
        temperature: 0.3,
        json: true,
      },
    );
    const out = buildDraft(raw, organs.map(o => o.id));
    if (!out) return fail(503, "AI_UNAVAILABLE");
    return NextResponse.json(out, { headers: NO_STORE });
  } catch {
    return fail(503, "AI_UNAVAILABLE");
  }
}
