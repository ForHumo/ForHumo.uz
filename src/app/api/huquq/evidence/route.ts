// Huquqim — seyfdagi dalillar ro'yxati (kvitansiyalar bilan) va yangi dalil yaratish.
import { createEvidence, listEvidence } from "@/lib/huquq-evidence-service";
import { evFail, evJson, evStore, vaultFrom } from "@/lib/huquq-evidence-http";
import { VAULT_MAX_BYTES } from "@/lib/huquq-evidence";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const v = await vaultFrom(req);
  if (!v.ok) return evFail(v.code);
  return evJson({ items: await listEvidence(evStore, v.vault), vault: { bytes: v.vault.bytes, maxBytes: VAULT_MAX_BYTES } });
}

export async function POST(req: Request) {
  const v = await vaultFrom(req);
  if (!v.ok) return evFail(v.code);
  const body = (await req.json().catch(() => null)) as { id: string; kind: "audio" | "video"; wrappedKey: string; meta: string } | null;
  if (!body) return evFail("BAD_INPUT");
  const r = await createEvidence(evStore, v.vault, body);
  return r.ok ? evJson({ id: r.id }) : evFail(r.code);
}
