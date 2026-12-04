// Huquqim — kvitansiya imzosining ochiq kaliti (ilova zanjirni tekshiradi). Maxfiy emas.
import { evJson, evKey } from "@/lib/huquq-evidence-http";

export const dynamic = "force-dynamic";

export async function GET() {
  const k = evKey();
  return evJson({ keyId: k.keyId, publicKey: k.publicKeyB64, alg: "ed25519" });
}
