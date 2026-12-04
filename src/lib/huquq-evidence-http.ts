// Huquqim dalil route'lari uchun umumiy HTTP o'ramlari. MAXFIYLIK: console.* yo'q, javob no-store.
import { NextResponse } from "next/server";
import { prismaBlobStore } from "./huquq-evidence-store";
import { authVault, HTTP_STATUS, type EvCode } from "./huquq-evidence-service";
import { receiptKeyPair } from "./huquq-evidence";

export const NO_STORE = { "Cache-Control": "no-store" };
export const evStore = prismaBlobStore();
export const evKey = () => receiptKeyPair(process.env.HUQUQ_RECEIPT_SECRET ?? process.env.NEXTAUTH_SECRET ?? "");

export const evFail = (code: EvCode) => NextResponse.json({ code }, { status: HTTP_STATUS[code], headers: NO_STORE });
export const evJson = (body: unknown) => NextResponse.json(body, { headers: NO_STORE });

export function vaultFrom(req: Request) {
  return authVault(evStore, req.headers.get("x-vault-id"), req.headers.get("x-vault-auth"));
}
