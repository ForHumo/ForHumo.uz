// Huquqim — EvidenceStore: shifrlangan dalil bo'laklari ombori (spec §6). Almashtiriladigan qatlam:
// hozir Prisma qatorlari + Vercel Blob baytlari; ommaga chiqishdan oldin O'zbekistondagi serverga ko'chiriladi.
import type { Receipt } from "./huquq-evidence";

export type VaultRow = { id: string; authHash: string; bytes: number };
export type EvidenceRow = { id: string; vaultId: string; kind: string; wrappedKey: string; meta: string; createdAt: Date; expiresAt: Date };
export type ChunkRow = Receipt & { blobUrl: string };

export interface EvidenceStore {
  getVault(id: string): Promise<VaultRow | null>;
  createVault(id: string, authHash: string): Promise<void>;
  addVaultBytes(id: string, delta: number): Promise<void>;
  deleteVault(id: string): Promise<void>;
  /** Mijoz yaratgan ID (o'ralgan kalit aad'i shu ID). false = ID band. */
  createEvidence(row: Omit<EvidenceRow, "createdAt">): Promise<boolean>;
  getEvidence(id: string): Promise<EvidenceRow | null>;
  listEvidence(vaultId: string): Promise<EvidenceRow[]>;
  deleteEvidence(id: string): Promise<void>;
  setExpiry(id: string, at: Date): Promise<void>;
  /** Muddati `before`dan oldin tugagan dalillar (eng eskisi birinchi). */
  listExpired(before: Date, limit: number): Promise<EvidenceRow[]>;
  /** Oxirgi bo'lak kelgan vaqt (bo'lak yo'q → null). */
  lastChunkAt(evidenceId: string): Promise<Date | null>;
  getChunk(evidenceId: string, seq: number): Promise<ChunkRow | null>;
  listChunks(evidenceId: string): Promise<ChunkRow[]>;
  /** Qatorni yozadi VA seyf hajmini row.size'ga oshiradi (atomik). false = shu (evidenceId, seq) allaqachon bor — hech narsa o'zgarmaydi. */
  insertChunk(row: ChunkRow, vaultId: string): Promise<boolean>;
  putBlob(evidenceId: string, seq: number, bytes: Uint8Array): Promise<string>;
  readBlob(url: string): Promise<Uint8Array>;
  deleteBlobs(urls: string[]): Promise<void>;
  /** Kunlik hisoblagichni oshiradi va yangi qiymatni qaytaradi. */
  bumpDay(key: string, day: string): Promise<number>;
}

export function memoryStore(): EvidenceStore {
  const vaults = new Map<string, VaultRow>();
  const evs = new Map<string, EvidenceRow>();
  const chunks = new Map<string, ChunkRow>();
  const blobs = new Map<string, Uint8Array>();
  const days = new Map<string, number>();
  let n = 0;
  const ck = (e: string, s: number) => `${e}#${s}`;
  return {
    async getVault(id) { return vaults.get(id) ?? null; },
    async createVault(id, authHash) { vaults.set(id, { id, authHash, bytes: 0 }); },
    async addVaultBytes(id, d) { const v = vaults.get(id); if (v) v.bytes += d; },
    async deleteVault(id) {
      vaults.delete(id);
      for (const e of [...evs.values()].filter(x => x.vaultId === id)) await this.deleteEvidence(e.id);
    },
    async createEvidence(row) { if (evs.has(row.id)) return false; evs.set(row.id, { ...row, createdAt: new Date(Date.now() + ++n) }); return true; },
    async getEvidence(id) { return evs.get(id) ?? null; },
    async setExpiry(id, at) { const e = evs.get(id); if (e) e.expiresAt = at; },
    async listExpired(before, limit) { return [...evs.values()].filter(e => e.expiresAt < before).sort((a, b) => +a.expiresAt - +b.expiresAt).slice(0, limit); },
    async lastChunkAt(evidenceId) {
      const cs = [...chunks.values()].filter(c => c.evidenceId === evidenceId).sort((a, b) => b.seq - a.seq);
      return cs[0] ? new Date(cs[0].receivedAt) : null;
    },
    async listEvidence(vaultId) { return [...evs.values()].filter(e => e.vaultId === vaultId).sort((a, b) => +b.createdAt - +a.createdAt); },
    async deleteEvidence(id) { evs.delete(id); for (const k of [...chunks.keys()]) if (k.startsWith(`${id}#`)) chunks.delete(k); },
    async getChunk(e, s) { return chunks.get(ck(e, s)) ?? null; },
    async listChunks(e) { return [...chunks.values()].filter(c => c.evidenceId === e).sort((a, b) => a.seq - b.seq); },
    async insertChunk(row, vaultId) {
      const k = ck(row.evidenceId, row.seq);
      if (chunks.has(k)) return false;
      chunks.set(k, row);
      const v = vaults.get(vaultId); if (v) v.bytes += row.size;
      return true;
    },
    async putBlob(e, s, b) { const url = `mem://${e}/${s}/${++n}`; blobs.set(url, b); return url; },
    async readBlob(url) { const b = blobs.get(url); if (!b) throw new Error("blob"); return b; },
    async deleteBlobs(urls) { for (const u of urls) blobs.delete(u); },
    async bumpDay(key) { const c = (days.get(key) ?? 0) + 1; days.set(key, c); return c; },
  };
}

/** Prod: Prisma (qatorlar) + Vercel Blob (shifrlangan baytlar). */
export function prismaBlobStore(): EvidenceStore {
  // Lazy import: test muhitida prisma/blob yuklanmasin.
  const db = async () => (await import("@/lib/prisma")).prisma;
  const blob = async () => await import("@vercel/blob");
  const toChunk = (c: { evidenceId: string; seq: number; blobUrl: string; size: number; sha256: string; receivedAt: Date; prev: string | null; sig: string; keyId: string }): ChunkRow =>
    ({ ...c, receivedAt: c.receivedAt.toISOString() });
  return {
    async getVault(id) {
      const v = await (await db()).huquqVault.findUnique({ where: { id } });
      return v ? { id: v.id, authHash: v.authHash, bytes: Number(v.bytes) } : null;
    },
    async createVault(id, authHash) { await (await db()).huquqVault.create({ data: { id, authHash } }); },
    async addVaultBytes(id, d) { await (await db()).huquqVault.update({ where: { id }, data: { bytes: { increment: BigInt(d) } } }); },
    async deleteVault(id) {
      const p = await db();
      const evs = await p.huquqEvidence.findMany({ where: { vaultId: id }, select: { id: true } });
      for (const e of evs) await this.deleteEvidence(e.id);
      await p.huquqVault.delete({ where: { id } }).catch(() => {});
    },
    async createEvidence(row) {
      try { await (await db()).huquqEvidence.create({ data: row, select: { id: true } }); return true; }
      catch (e) { if ((e as { code?: string })?.code === "P2002") return false; throw e; }
    },
    async getEvidence(id) { return (await db()).huquqEvidence.findUnique({ where: { id } }); },
    async setExpiry(id, at) { await (await db()).huquqEvidence.update({ where: { id }, data: { expiresAt: at } }); },
    async listExpired(before, limit) {
      return (await db()).huquqEvidence.findMany({ where: { expiresAt: { lt: before } }, orderBy: { expiresAt: "asc" }, take: limit });
    },
    async lastChunkAt(evidenceId) {
      const c = await (await db()).huquqEvidenceChunk.findFirst({ where: { evidenceId }, orderBy: { seq: "desc" }, select: { receivedAt: true } });
      return c?.receivedAt ?? null;
    },
    async listEvidence(vaultId) { return (await db()).huquqEvidence.findMany({ where: { vaultId }, orderBy: { createdAt: "desc" } }); },
    async deleteEvidence(id) {
      const p = await db();
      await p.huquqEvidenceChunk.deleteMany({ where: { evidenceId: id } });
      await p.huquqEvidence.delete({ where: { id } }).catch(() => {});
    },
    async getChunk(evidenceId, seq) {
      const c = await (await db()).huquqEvidenceChunk.findUnique({ where: { evidenceId_seq: { evidenceId, seq } } });
      return c ? toChunk(c) : null;
    },
    async listChunks(evidenceId) {
      return (await (await db()).huquqEvidenceChunk.findMany({ where: { evidenceId }, orderBy: { seq: "asc" } })).map(toChunk);
    },
    async insertChunk(row, vaultId) {
      // Bitta so'rov (CTE): qator ON CONFLICT DO NOTHING + faqat yozilgan bo'lsa seyf hajmi. Uzoq DB'ga 1 round-trip.
      const p = await db();
      const r = await p.$queryRaw<{ n: number }[]>`
        WITH ins AS (
          INSERT INTO "HuquqEvidenceChunk" ("evidenceId", "seq", "blobUrl", "size", "sha256", "receivedAt", "prev", "sig", "keyId")
          VALUES (${row.evidenceId}, ${row.seq}, ${row.blobUrl}, ${row.size}, ${row.sha256}, ${row.receivedAt}::timestamptz AT TIME ZONE 'UTC', ${row.prev}, ${row.sig}, ${row.keyId})
          ON CONFLICT ("evidenceId", "seq") DO NOTHING
          RETURNING "size"
        ), upd AS (
          UPDATE "HuquqVault" SET "bytes" = "bytes" + (SELECT "size" FROM ins) WHERE "id" = ${vaultId} AND EXISTS (SELECT 1 FROM ins)
          RETURNING 1
        )
        SELECT (SELECT count(*) FROM ins)::int AS n`;
      return (r[0]?.n ?? 0) > 0;
    },
    async putBlob(evidenceId, seq, bytes) {
      const { put } = await blob();
      const r = await put(`huquq-ev/${evidenceId}/${seq}`, Buffer.from(bytes), { access: "public", addRandomSuffix: true, contentType: "application/octet-stream" });
      return r.url;
    },
    async readBlob(url) {
      const res = await fetch(url, { cache: "no-store" });
      if (!res.ok) throw new Error("blob");
      return new Uint8Array(await res.arrayBuffer());
    },
    async deleteBlobs(urls) {
      if (!urls.length) return;
      const { del } = await blob();
      // Bo'laklab: bitta so'rovda minglab URL yuborilmasin.
      for (let i = 0; i < urls.length; i += 500) await del(urls.slice(i, i + 500)).catch(() => {});
    },
    async bumpDay(key, day) {
      const r = await (await db()).huquqRateBucket.upsert({
        where: { key }, create: { key, day, count: 1 }, update: { count: { increment: 1 } }, select: { count: true },
      });
      return r.count;
    },
  };
}
