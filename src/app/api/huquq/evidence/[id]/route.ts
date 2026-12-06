// Huquqim — bitta dalilni o'chirish (serverdagi shifrlangan bo'laklar ham).
import { after } from "next/server";
import { deleteEvidence } from "@/lib/huquq-evidence-service";
import { evFail, evJson, evStore, vaultFrom } from "@/lib/huquq-evidence-http";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const v = await vaultFrom(req);
  if (!v.ok) return evFail(v.code);
  const r = await deleteEvidence(evStore, v.vault, (await params).id, run => after(run));
  return r.ok ? evJson(r) : evFail(r.code);
}
