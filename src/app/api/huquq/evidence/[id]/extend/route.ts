// Huquqim — dalil saqlash muddatini +90 kun uzaytirish (bugundan ko'pi bilan 180 kun oldinga).
import { extendEvidence } from "@/lib/huquq-evidence-service";
import { evFail, evJson, evStore, vaultFrom } from "@/lib/huquq-evidence-http";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

export async function POST(req: Request, { params }: Ctx) {
  const v = await vaultFrom(req);
  if (!v.ok) return evFail(v.code);
  const { id } = await params;
  const r = await extendEvidence(evStore, v.vault, id);
  return r.ok ? evJson({ expiresAt: r.expiresAt }) : evFail(r.code);
}
