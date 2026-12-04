// Huquqim — muhrlangan dalil yadrosi (pure). Server faqat shifrlangan bo'laklarning hash/o'lcham/vaqtini ko'radi.
// Har bo'lakka Ed25519 bilan imzolangan kvitansiya: server vaqti + oldingi kvitansiya hash'i (zanjir) — tahrirlanmaganini isbotlaydi.
import { createHash, createPrivateKey, createPublicKey, hkdfSync, sign, verify, type KeyObject } from "node:crypto";

export const VAULT_ID_RE = /^[0-9a-f]{32}$/;
export const MAX_CHUNK_BYTES = 1_048_576; // 4b video bo'lagi ham sig'adi
export const VAULT_MAX_BYTES = Number(process.env.HUQUQ_VAULT_MAX_BYTES) || 1_073_741_824; // ~60 daq video
export const CHUNKS_PER_DAY = 3000;
export const RETENTION_DAYS = 90; // har yozuv saqlanish muddati (founder 2026-12-04)
export const RETENTION_MAX_AHEAD_DAYS = 180; // uzaytirish: muddat bugundan bundan oshmaydi
export const ACTIVE_WINDOW_MS = 10 * 60_000; // oxirgi bo'lak shu oraliqda kelgan bo'lsa — yozilmoqda, o'chirilmaydi

export type Receipt = {
  evidenceId: string;
  seq: number;
  sha256: string;
  size: number;
  receivedAt: string;
  prev: string | null;
  keyId: string;
  sig: string;
};

// Ed25519 xom 32 baytli seed → PKCS#8 DER.
const PKCS8_ED25519_PREFIX = Buffer.from("302e020100300506032b657004220420", "hex");

const sha256Hex = (s: string | Buffer) => createHash("sha256").update(s).digest("hex");

export function receiptKeyPair(secret: string): { privateKey: KeyObject; publicKeyB64: string; keyId: string } {
  const seed = Buffer.from(hkdfSync("sha256", secret, "huquqim-receipt-v1", "ed25519", 32));
  const privateKey = createPrivateKey({ key: Buffer.concat([PKCS8_ED25519_PREFIX, seed]), format: "der", type: "pkcs8" });
  // SPKI DER oxirgi 32 bayti = xom ochiq kalit.
  const raw = createPublicKey(privateKey).export({ format: "der", type: "spki" }).subarray(-32);
  return { privateKey, publicKeyB64: raw.toString("base64"), keyId: sha256Hex(raw).slice(0, 8) };
}

export function receiptPayload(r: Omit<Receipt, "sig">): string {
  return ["v1", r.evidenceId, r.seq, r.sha256, r.size, r.receivedAt, r.prev ?? "", r.keyId].join("|");
}

export function signReceipt(r: Omit<Receipt, "sig">, key: KeyObject): Receipt {
  return { ...r, sig: sign(null, Buffer.from(receiptPayload(r)), key).toString("base64") };
}

export function verifyReceipt(r: Receipt, publicKeyB64: string): boolean {
  try {
    const raw = Buffer.from(publicKeyB64, "base64");
    const spki = Buffer.concat([Buffer.from("302a300506032b6570032100", "hex"), raw]);
    const pub = createPublicKey({ key: spki, format: "der", type: "spki" });
    return verify(null, Buffer.from(receiptPayload(r)), pub, Buffer.from(r.sig, "base64"));
  } catch {
    return false;
  }
}

export function receiptHash(r: Receipt): string {
  return sha256Hex(`${receiptPayload(r)}|${r.sig}`);
}

export function hashAuth(vaultAuth: string): string {
  return sha256Hex(vaultAuth);
}

export function sha256OfBytes(b: Uint8Array): string {
  return createHash("sha256").update(b).digest("hex");
}
