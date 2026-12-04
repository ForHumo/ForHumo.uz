// Huquqim — shifrlangan bo'lakni qabul qilish (imzolangan kvitansiya qaytadi) va qaytarib berish.
import { getChunk, putChunkAuthed } from "@/lib/huquq-evidence-service";
import { MAX_CHUNK_BYTES } from "@/lib/huquq-evidence";
import { NO_STORE, evFail, evJson, evKey, evStore, vaultFrom } from "@/lib/huquq-evidence-http";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

type Ctx = { params: Promise<{ id: string; seq: string }> };

export async function PUT(req: Request, { params }: Ctx) {
  const t0 = Date.now();
  const { id, seq } = await params;
  if (Number(req.headers.get("content-length") ?? 0) > MAX_CHUNK_BYTES) return evFail("TOO_LARGE");
  const bytes = new Uint8Array(await req.arrayBuffer());
  // Auth + bo'lak holati bitta parallel bosqichda (putChunkAuthed) — DB uzoq regionda.
  const r = await putChunkAuthed(evStore, req.headers.get("x-vault-id"), req.headers.get("x-vault-auth"), id, Number(seq), bytes, evKey());
  const res = r.ok ? evJson({ receipt: r.receipt }) : evFail(r.code);
  res.headers.set("Server-Timing", `app;dur=${Date.now() - t0}`); // faqat davomiylik (kontent/ID emas)
  return res;
}

export async function GET(req: Request, { params }: Ctx) {
  const v = await vaultFrom(req);
  if (!v.ok) return evFail(v.code);
  const { id, seq } = await params;
  const r = await getChunk(evStore, v.vault, id, Number(seq));
  if (!r.ok) return evFail(r.code);
  return new Response(Buffer.from(r.bytes), { headers: { ...NO_STORE, "Content-Type": "application/octet-stream" } });
}
