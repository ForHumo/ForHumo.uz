// Huquqim — seyf ochish (create) / tiklashda tekshirish (verify) va butun seyfni o'chirish.
import { huquqRateLimited } from "@/lib/huquq-rate";
import { deleteVault, openVault } from "@/lib/huquq-evidence-service";
import { evFail, evJson, evStore, vaultFrom } from "@/lib/huquq-evidence-http";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as { vaultId?: unknown; auth?: unknown; mode?: unknown } | null;
  const mode = body?.mode === "verify" ? "verify" : body?.mode === "create" ? "create" : null;
  if (!body || !mode || typeof body.vaultId !== "string" || typeof body.auth !== "string") return evFail("BAD_INPUT");
  if (await huquqRateLimited(req.headers.get("x-huquq-device"), "vault")) return evFail("RATE");
  const r = await openVault(evStore, { vaultId: body.vaultId, auth: body.auth, mode });
  return r.ok ? evJson(r) : evFail(r.code);
}

export async function DELETE(req: Request) {
  const v = await vaultFrom(req);
  if (!v.ok) return evFail(v.code);
  return evJson(await deleteVault(evStore, v.vault));
}
