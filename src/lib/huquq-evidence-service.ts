// Huquqim — dalil seyfi biznes qoidalari (store'ga qarshi; route'lar faqat HTTP o'ramlari).
// Akkaunt yo'q: seyf = vaultId + sha256(vaultAuth). Server kontentni ko'rmaydi (zero-knowledge).
import type { KeyObject } from "node:crypto";
import { createHmac, timingSafeEqual } from "node:crypto";
import type { ChunkRow, EvidenceStore, VaultRow } from "./huquq-evidence-store";
import {
  ACTIVE_WINDOW_MS, CHUNKS_PER_DAY, MAX_CHUNK_BYTES, RETENTION_DAYS, RETENTION_MAX_AHEAD_DAYS, VAULT_ID_RE, VAULT_MAX_BYTES,
  hashAuth, receiptHash, sha256OfBytes, signReceipt, type Receipt,
} from "./huquq-evidence";

export type EvCode = "BAD_INPUT" | "BAD_AUTH" | "NOT_FOUND" | "OUT_OF_ORDER" | "CONFLICT" | "TOO_LARGE" | "QUOTA" | "RATE";
type Fail = { ok: false; code: EvCode };
const fail = (code: EvCode): Fail => ({ ok: false, code });

export const HTTP_STATUS: Record<EvCode, number> = {
  BAD_INPUT: 400, BAD_AUTH: 401, NOT_FOUND: 404, OUT_OF_ORDER: 409, CONFLICT: 409, TOO_LARGE: 413, RATE: 429, QUOTA: 507,
};

const B64_RE = /^[A-Za-z0-9+/_-]+={0,2}$/;
const MAX_FIELD = 4096;
// Dalil ID'sini mijoz yaratadi: o'ralgan kalit va meta shu ID'ga (AES-GCM aad) bog'langan.
export const EVIDENCE_ID_RE = /^[0-9a-f]{32}$/;
const KINDS = new Set(["audio", "video"]);
const DAY = 86_400_000;

function sameHash(a: string, b: string): boolean {
  const x = Buffer.from(a), y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

function tashkentDay(d = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Tashkent" }).format(d);
}

export async function openVault(
  store: EvidenceStore, p: { vaultId: string; auth: string; mode: "create" | "verify" },
): Promise<{ ok: true; created: boolean } | Fail> {
  if (!VAULT_ID_RE.test(p.vaultId) || typeof p.auth !== "string" || p.auth.length < 16 || p.auth.length > 128) return fail("BAD_INPUT");
  const v = await store.getVault(p.vaultId);
  if (!v) {
    if (p.mode === "verify") return fail("NOT_FOUND"); // tiklashda xato kod yangi bo'sh seyf ochmasin
    await store.createVault(p.vaultId, hashAuth(p.auth));
    return { ok: true, created: true };
  }
  return sameHash(v.authHash, hashAuth(p.auth)) ? { ok: true, created: false } : fail("BAD_AUTH");
}

export async function authVault(store: EvidenceStore, vaultId: string | null, auth: string | null): Promise<{ ok: true; vault: VaultRow } | Fail> {
  if (!vaultId || !auth || !VAULT_ID_RE.test(vaultId)) return fail("BAD_AUTH");
  const v = await store.getVault(vaultId);
  if (!v || !sameHash(v.authHash, hashAuth(auth))) return fail("BAD_AUTH");
  return { ok: true, vault: v };
}

export async function createEvidence(
  store: EvidenceStore, vault: VaultRow, p: { id: string; kind: "audio" | "video"; wrappedKey: string; meta: string },
  now = new Date(),
): Promise<{ ok: true; id: string } | Fail> {
  const okField = (s: unknown) => typeof s === "string" && s.length > 0 && s.length <= MAX_FIELD && B64_RE.test(s);
  if (typeof p?.id !== "string" || !EVIDENCE_ID_RE.test(p.id)) return fail("BAD_INPUT");
  if (!KINDS.has(p.kind) || !okField(p.wrappedKey) || !okField(p.meta)) return fail("BAD_INPUT");
  const expiresAt = new Date(+now + RETENTION_DAYS * DAY);
  const created = await store.createEvidence({ id: p.id, vaultId: vault.id, kind: p.kind, wrappedKey: p.wrappedKey, meta: p.meta, expiresAt });
  return created ? { ok: true, id: p.id } : fail("CONFLICT");
}

async function owned(store: EvidenceStore, vault: VaultRow, id: string) {
  const e = await store.getEvidence(id);
  return e && e.vaultId === vault.id ? e : null;
}

const stripUrl = ({ blobUrl: _u, ...r }: Receipt & { blobUrl: string }): Receipt => r;

type ChunkKey = { privateKey: KeyObject; keyId: string };
const defaultSecret = () => process.env.HUQUQ_RATE_SECRET ?? process.env.NEXTAUTH_SECRET ?? "";

export async function putChunk(
  store: EvidenceStore, vault: VaultRow, id: string, seq: number, bytes: Uint8Array, key: ChunkKey, secret = defaultSecret(),
): Promise<{ ok: true; receipt: Receipt } | Fail> {
  if (!Number.isInteger(seq) || seq < 0 || seq > 1_000_000) return fail("BAD_INPUT");
  const [ev, existing, prevRow] = await readChunkState(store, id, seq);
  return putChunkCore(store, vault, ev, existing, prevRow, id, seq, bytes, key, secret);
}

/**
 * Tez yo'l (prod route): seyf auth va bo'lak holatini BITTA parallel bosqichda o'qiydi.
 * Funksiya DB'dan uzoq regionda ishlaydi — har ketma-ket so'rov ~yuzlab ms, shuning uchun bosqichlar soni muhim.
 * Javob faqat auth tekshirilgandan keyin boshqa ma'lumotga bog'liq bo'ladi (mavjudlik sizib chiqmaydi).
 */
export async function putChunkAuthed(
  store: EvidenceStore, vaultId: string | null, auth: string | null, id: string, seq: number, bytes: Uint8Array, key: ChunkKey,
  secret = defaultSecret(),
): Promise<{ ok: true; receipt: Receipt } | Fail> {
  if (!vaultId || !auth || !VAULT_ID_RE.test(vaultId)) return fail("BAD_AUTH");
  const okSeq = Number.isInteger(seq) && seq >= 0 && seq <= 1_000_000;
  const [v, state] = await Promise.all([store.getVault(vaultId), okSeq ? readChunkState(store, id, seq) : null]);
  if (!v || !sameHash(v.authHash, hashAuth(auth))) return fail("BAD_AUTH");
  if (!state) return fail("BAD_INPUT");
  return putChunkCore(store, v, state[0], state[1], state[2], id, seq, bytes, key, secret);
}

function readChunkState(store: EvidenceStore, id: string, seq: number) {
  return Promise.all([
    store.getEvidence(id),
    store.getChunk(id, seq),
    seq > 0 ? store.getChunk(id, seq - 1) : Promise.resolve(null),
  ]);
}

async function putChunkCore(
  store: EvidenceStore, vault: VaultRow, ev: Awaited<ReturnType<EvidenceStore["getEvidence"]>>,
  existing: ChunkRow | null, prevRow: ChunkRow | null,
  id: string, seq: number, bytes: Uint8Array, key: ChunkKey, secret: string,
): Promise<{ ok: true; receipt: Receipt } | Fail> {
  if (!ev || ev.vaultId !== vault.id) return fail("NOT_FOUND");
  if (bytes.length === 0) return fail("BAD_INPUT");
  if (bytes.length > MAX_CHUNK_BYTES) return fail("TOO_LARGE");
  const sha256 = sha256OfBytes(bytes);

  // Qayta yuborish (javob yo'qolgan bo'lsa): o'sha kvitansiya, hajm qayta sanalmaydi.
  if (existing) return existing.sha256 === sha256 ? { ok: true, receipt: stripUrl(existing) } : fail("CONFLICT");
  if (seq > 0 && !prevRow) return fail("OUT_OF_ORDER");
  if (vault.bytes + bytes.length > VAULT_MAX_BYTES) return fail("QUOTA");

  const day = tashkentDay();
  const dayKey = `ev:${createHmac("sha256", secret).update(`${vault.id}:${day}`).digest("hex")}`;
  // Limit hisobi va blob yozish parallel; limit oshsa blob darhol o'chiriladi.
  const [count, blobUrl] = await Promise.all([store.bumpDay(dayKey, day), store.putBlob(id, seq, bytes)]);
  if (count > CHUNKS_PER_DAY) { await store.deleteBlobs([blobUrl]); return fail("RATE"); }

  const receipt = signReceipt({
    evidenceId: id, seq, sha256, size: bytes.length, receivedAt: new Date().toISOString(),
    prev: prevRow ? receiptHash(stripUrl(prevRow)) : null, keyId: key.keyId,
  }, key.privateKey);

  // Qator + seyf hajmi bitta atomik yozuvda.
  if (!(await store.insertChunk({ ...receipt, blobUrl }, vault.id))) {
    // Parallel so'rov ulgurdi: bizning blob ortiqcha, g'olib qatorni qaytaramiz.
    await store.deleteBlobs([blobUrl]);
    const won = await store.getChunk(id, seq);
    return won && won.sha256 === sha256 ? { ok: true, receipt: stripUrl(won) } : fail("CONFLICT");
  }
  return { ok: true, receipt };
}

export async function listEvidence(store: EvidenceStore, vault: VaultRow) {
  const evs = await store.listEvidence(vault.id);
  return Promise.all(evs.map(async e => ({
    id: e.id, kind: e.kind, wrappedKey: e.wrappedKey, meta: e.meta, createdAt: e.createdAt.toISOString(), expiresAt: e.expiresAt.toISOString(),
    chunks: (await store.listChunks(e.id)).map(stripUrl),
  })));
}

export async function getChunk(store: EvidenceStore, vault: VaultRow, id: string, seq: number): Promise<{ ok: true; bytes: Uint8Array } | Fail> {
  if (!(await owned(store, vault, id))) return fail("NOT_FOUND");
  const c = await store.getChunk(id, seq);
  if (!c) return fail("NOT_FOUND");
  return { ok: true, bytes: await store.readBlob(c.blobUrl) };
}

/** Muddatni +90 kun uzaytiradi; natija hech qachon now + 180 kundan oshmaydi. */
export async function extendEvidence(store: EvidenceStore, vault: VaultRow, id: string, now = new Date()): Promise<{ ok: true; expiresAt: string } | Fail> {
  const e = await owned(store, vault, id);
  if (!e) return fail("NOT_FOUND");
  const base = Math.max(+e.expiresAt, +now);
  const at = new Date(Math.min(base + RETENTION_DAYS * DAY, +now + RETENTION_MAX_AHEAD_DAYS * DAY));
  await store.setExpiry(id, at);
  return { ok: true, expiresAt: at.toISOString() };
}

/** Kunlik cron: muddati o'tgan dalillarni butunlay o'chiradi (bloblar, qatorlar, seyf hajmi). Yozilayotganiga tegmaydi. */
export async function purgeExpired(store: EvidenceStore, now = new Date(), limit = 200): Promise<{ deleted: number; skippedActive: number }> {
  let deleted = 0, skippedActive = 0;
  for (const e of await store.listExpired(now, limit)) {
    const last = await store.lastChunkAt(e.id);
    if (last && +now - +last < ACTIVE_WINDOW_MS) { skippedActive++; continue; }
    const vault = await store.getVault(e.vaultId);
    if (vault) await deleteEvidence(store, vault, e.id);
    else { await store.deleteBlobs((await store.listChunks(e.id)).map(c => c.blobUrl)); await store.deleteEvidence(e.id); }
    deleted++;
  }
  return { deleted, skippedActive };
}

/** `defer` berilsa (route'da Next `after`), bloblar javobdan keyin o'chiriladi: uzun video minglab bo'lak —
 *  ularni kutish mijozning 20 s chegarasidan oshardi. Qator va hajm baribir darhol o'chadi. */
export async function deleteEvidence(
  store: EvidenceStore, vault: VaultRow, id: string,
  defer?: (run: () => Promise<void>) => void,
): Promise<{ ok: true } | Fail> {
  if (!(await owned(store, vault, id))) return fail("NOT_FOUND");
  const chunks = await store.listChunks(id);
  await store.deleteEvidence(id);
  const freed = chunks.reduce((s, c) => s + c.size, 0);
  if (freed) await store.addVaultBytes(vault.id, -freed);
  const urls = chunks.map(c => c.blobUrl);
  const run = () => store.deleteBlobs(urls);
  if (defer) defer(run); else await run();
  return { ok: true };
}

export async function deleteVault(store: EvidenceStore, vault: VaultRow): Promise<{ ok: true }> {
  for (const e of await store.listEvidence(vault.id)) await deleteEvidence(store, vault, e.id);
  await store.deleteVault(vault.id);
  return { ok: true };
}
