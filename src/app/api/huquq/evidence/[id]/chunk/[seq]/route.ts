// Huquqim — shifrlangan bo'lakni qabul qilish (imzolangan kvitansiya qaytadi) va qaytarib berish.
import { getChunk, putChunk } from "@/lib/huquq-evidence-service";
import { MAX_CHUNK_BYTES } from "@/lib/huquq-evidence";
import { NO_STORE, evFail, evJson, evKey, evStore, vaultFrom } from "@/lib/huquq-evidence-http";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

type Ctx = { params: Promise<{ id: string; seq: string }> };

export async function PUT(req: Request, { params }: Ctx) {
  const v = await vaultFrom(req);
  if (!v.ok) return evFail(v.code);
  const { id, seq } = await params;
  if (Number(req.headers.get("content-length") ?? 0) > MAX_CHUNK_BYTES) return evFail("TOO_LARGE");
  const bytes = new Uint8Array(await req.arrayBuffer());
  const r = await putChunk(evStore, v.vault, id, Number(seq), bytes, evKey());
  return r.ok ? evJson({ receipt: r.receipt }) : evFail(r.code);
}

export async function GET(req: Request, { params }: Ctx) {
  const v = await vaultFrom(req);
  if (!v.ok) return evFail(v.code);
  const { id, seq } = await params;
  const r = await getChunk(evStore, v.vault, id, Number(seq));
  if (!r.ok) return evFail(r.code);
  return new Response(Buffer.from(r.bytes), { headers: { ...NO_STORE, "Content-Type": "application/octet-stream" } });
}
