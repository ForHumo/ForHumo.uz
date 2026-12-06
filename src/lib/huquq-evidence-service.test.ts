import { beforeEach, describe, expect, test, vi } from "vitest";
import { memoryStore, type EvidenceStore } from "./huquq-evidence-store";
import { openVault, createEvidence, extendEvidence, purgeExpired, putChunk, putChunkAuthed, listEvidence, getChunk, deleteEvidence, deleteVault, authVault } from "./huquq-evidence-service";
import { receiptKeyPair, verifyReceipt, receiptHash, sha256OfBytes } from "./huquq-evidence";

const V = "0123456789abcdef0123456789abcdef";
const AUTH = "auth-secret-value";
const key = receiptKeyPair("test-secret");
const bytes = (n: number, fill = 1) => new Uint8Array(n).fill(fill);
let eidN = 0;
const EID = () => (++eidN).toString(16).padStart(32, "0");

let store: EvidenceStore;
beforeEach(() => { store = memoryStore(); });

async function vault() {
  await openVault(store, { vaultId: V, auth: AUTH, mode: "create" });
  const v = await authVault(store, V, AUTH);
  if (!v.ok) throw new Error("auth");
  return v.vault;
}

describe("seyf ochish", () => {
  test("create → keyin verify OK", async () => {
    expect(await openVault(store, { vaultId: V, auth: AUTH, mode: "create" })).toEqual({ ok: true, created: true });
    expect(await openVault(store, { vaultId: V, auth: AUTH, mode: "verify" })).toEqual({ ok: true, created: false });
  });
  test("verify: yo'q seyf → NOT_FOUND va seyf YARATILMAYDI", async () => {
    expect(await openVault(store, { vaultId: V, auth: AUTH, mode: "verify" })).toEqual({ ok: false, code: "NOT_FOUND" });
    expect(await store.getVault(V)).toBeNull();
  });
  test("noto'g'ri auth → BAD_AUTH", async () => {
    await openVault(store, { vaultId: V, auth: AUTH, mode: "create" });
    expect(await openVault(store, { vaultId: V, auth: "boshqa-uzun-auth-qiymat", mode: "verify" })).toEqual({ ok: false, code: "BAD_AUTH" });
    expect((await authVault(store, V, "boshqa-uzun-auth-qiymat")).ok).toBe(false);
  });
  test("noto'g'ri vaultId → BAD_INPUT", async () => {
    expect(await openVault(store, { vaultId: "XYZ", auth: AUTH, mode: "create" })).toEqual({ ok: false, code: "BAD_INPUT" });
  });
});

describe("bo'laklar va zanjir", () => {
  test("seq 0,1,2: prev zanjiri mos, har imzo to'g'ri, sha256 = bayt hash'i", async () => {
    const v = await vault();
    const { id } = await createEvidence(store, v, { id: EID(), kind: "audio", wrappedKey: "AAAA", meta: "BBBB" }) as { id: string };
    const rs = [];
    for (let i = 0; i < 3; i++) {
      const r = await putChunk(store, v, id, i, bytes(100, i + 1), key);
      if (!r.ok) throw new Error(r.code);
      rs.push(r.receipt);
    }
    expect(rs[0].prev).toBeNull();
    expect(rs[1].prev).toBe(receiptHash(rs[0]));
    expect(rs[2].prev).toBe(receiptHash(rs[1]));
    for (const r of rs) expect(verifyReceipt(r, key.publicKeyB64)).toBe(true);
    expect(rs[1].sha256).toBe(sha256OfBytes(bytes(100, 2)));
  });
  test("seq 2 dan boshlash → OUT_OF_ORDER", async () => {
    const v = await vault();
    const { id } = await createEvidence(store, v, { id: EID(), kind: "audio", wrappedKey: "AAAA", meta: "BBBB" }) as { id: string };
    expect(await putChunk(store, v, id, 2, bytes(10), key)).toEqual({ ok: false, code: "OUT_OF_ORDER" });
  });
  test("bir xil bo'lak qayta → bir xil kvitansiya; boshqa bayt → CONFLICT", async () => {
    const v = await vault();
    const { id } = await createEvidence(store, v, { id: EID(), kind: "audio", wrappedKey: "AAAA", meta: "BBBB" }) as { id: string };
    const a = await putChunk(store, v, id, 0, bytes(10), key);
    const b = await putChunk(store, v, id, 0, bytes(10), key);
    expect(b).toEqual(a);
    expect(await putChunk(store, v, id, 0, bytes(10, 9), key)).toEqual({ ok: false, code: "CONFLICT" });
    expect((await store.getVault(V))!.bytes).toBe(10); // qayta yuborish hajmni ikki marta sanamaydi
  });
  test("kvota oshsa → QUOTA; juda katta bo'lak → TOO_LARGE", async () => {
    const v = await vault();
    const { id } = await createEvidence(store, v, { id: EID(), kind: "audio", wrappedKey: "AAAA", meta: "BBBB" }) as { id: string };
    expect(await putChunk(store, v, id, 0, bytes(1_048_577), key)).toEqual({ ok: false, code: "TOO_LARGE" });
    await store.addVaultBytes(V, 1_073_741_820);
    expect(await putChunk(store, v, id, 0, bytes(10), key)).toEqual({ ok: false, code: "QUOTA" });
  });
  test("boshqa seyfning dalili → NOT_FOUND", async () => {
    const v = await vault();
    const { id } = await createEvidence(store, v, { id: EID(), kind: "audio", wrappedKey: "AAAA", meta: "BBBB" }) as { id: string };
    const W = "f".repeat(32);
    await openVault(store, { vaultId: W, auth: "w-seyf-uzun-auth-qiymat", mode: "create" });
    const w = await authVault(store, W, "w-seyf-uzun-auth-qiymat");
    if (!w.ok) throw new Error();
    expect(await putChunk(store, w.vault, id, 0, bytes(10), key)).toEqual({ ok: false, code: "NOT_FOUND" });
    expect(await getChunk(store, w.vault, id, 0)).toEqual({ ok: false, code: "NOT_FOUND" });
  });
});

describe("ro'yxat va o'chirish", () => {
  test("ro'yxat kvitansiyalar bilan; o'qish baytlarni qaytaradi; deleteVault hammasini o'chiradi", async () => {
    const v = await vault();
    const { id } = await createEvidence(store, v, { id: EID(), kind: "audio", wrappedKey: "AAAA", meta: "BBBB" }) as { id: string };
    await putChunk(store, v, id, 0, bytes(5, 7), key);
    const list = await listEvidence(store, v);
    expect(list).toHaveLength(1);
    expect(list[0]).toMatchObject({ id, kind: "audio", wrappedKey: "AAAA", meta: "BBBB" });
    expect(list[0].chunks).toHaveLength(1);
    expect(list[0].chunks[0]).not.toHaveProperty("blobUrl");
    const c = await getChunk(store, v, id, 0);
    expect(c.ok && Array.from(c.bytes)).toEqual([7, 7, 7, 7, 7]);
    await deleteVault(store, v);
    expect(await store.getVault(V)).toBeNull();
    expect(await store.listEvidence(V)).toEqual([]);
  });
  test("deleteEvidence hajmni kamaytiradi", async () => {
    const v = await vault();
    const { id } = await createEvidence(store, v, { id: EID(), kind: "audio", wrappedKey: "AAAA", meta: "BBBB" }) as { id: string };
    await putChunk(store, v, id, 0, bytes(50), key);
    expect(await deleteEvidence(store, v, id)).toEqual({ ok: true });
    expect((await store.getVault(V))!.bytes).toBe(0);
  });
  test("deleteEvidence: qator darhol o'chadi, bloblar keyinga (after) qoldiriladi", async () => {
    const v = await vault();
    const { id } = await createEvidence(store, v, { id: EID(), kind: "video", wrappedKey: "AAAA", meta: "BBBB" }) as { id: string };
    await putChunk(store, v, id, 0, bytes(50), key);
    await putChunk(store, v, id, 1, bytes(50), key);
    const spy = vi.spyOn(store, "deleteBlobs");
    const later: Array<() => Promise<void>> = [];
    expect(await deleteEvidence(store, v, id, run => { later.push(run); })).toEqual({ ok: true });
    expect(await store.listEvidence(V)).toEqual([]);
    expect((await store.getVault(V))!.bytes).toBe(0);
    expect(spy).not.toHaveBeenCalled();
    expect(later).toHaveLength(1);
    await later[0]();
    expect(spy).toHaveBeenCalledTimes(1);
    expect(spy.mock.calls[0][0]).toHaveLength(2);
  });
  test("createEvidence: mijoz ID'si ishlatiladi; noto'g'ri yoki takror ID rad etiladi", async () => {
    const v = await vault();
    const id = "a".repeat(32);
    expect(await createEvidence(store, v, { id, kind: "audio", wrappedKey: "AAAA", meta: "BBBB" })).toEqual({ ok: true, id });
    expect(await createEvidence(store, v, { id, kind: "audio", wrappedKey: "AAAA", meta: "BBBB" })).toEqual({ ok: false, code: "CONFLICT" });
    expect(await createEvidence(store, v, { id: "../x", kind: "audio", wrappedKey: "AAAA", meta: "BBBB" })).toEqual({ ok: false, code: "BAD_INPUT" });
  });
  test("createEvidence: noto'g'ri kind yoki juda uzun meta → BAD_INPUT", async () => {
    const v = await vault();
    expect(await createEvidence(store, v, { id: EID(), kind: "x" as "audio", wrappedKey: "AAAA", meta: "BBBB" })).toEqual({ ok: false, code: "BAD_INPUT" });
    expect(await createEvidence(store, v, { id: EID(), kind: "audio", wrappedKey: "AAAA", meta: "A".repeat(4100) })).toEqual({ ok: false, code: "BAD_INPUT" });
  });
});

describe("putChunkAuthed (auth + bo'lak bitta bosqichda)", () => {
  test("noto'g'ri auth → BAD_AUTH, bo'lak yozilmaydi", async () => {
    const v = await vault();
    const { id } = await createEvidence(store, v, { id: EID(), kind: "audio", wrappedKey: "AAAA", meta: "BBBB" }) as { id: string };
    expect(await putChunkAuthed(store, V, "boshqa-uzun-auth-qiymat", id, 0, bytes(10), key)).toEqual({ ok: false, code: "BAD_AUTH" });
    expect(await putChunkAuthed(store, null, AUTH, id, 0, bytes(10), key)).toEqual({ ok: false, code: "BAD_AUTH" });
    expect(await store.getChunk(id, 0)).toBeNull();
  });
  test("to'g'ri auth → zanjirli kvitansiya, seyf hajmi bir marta oshadi (qayta yuborishda ham)", async () => {
    const v = await vault();
    const { id } = await createEvidence(store, v, { id: EID(), kind: "audio", wrappedKey: "AAAA", meta: "BBBB" }) as { id: string };
    const a = await putChunkAuthed(store, V, AUTH, id, 0, bytes(10), key);
    const b = await putChunkAuthed(store, V, AUTH, id, 1, bytes(20, 2), key);
    const again = await putChunkAuthed(store, V, AUTH, id, 1, bytes(20, 2), key);
    if (!a.ok || !b.ok || !again.ok) throw new Error("put");
    expect(b.receipt.prev).toBe(receiptHash(a.receipt));
    expect(again.receipt).toEqual(b.receipt);
    expect((await store.getVault(V))!.bytes).toBe(30);
    expect(await putChunkAuthed(store, V, AUTH, id, 3, bytes(5), key)).toEqual({ ok: false, code: "OUT_OF_ORDER" });
  });
});

describe("saqlash muddati", () => {
  const D = 86_400_000;
  const t0 = new Date("2026-12-04T10:00:00.000Z");
  const mk = async (now = t0) => {
    const v = await vault();
    const r = await createEvidence(store, v, { id: EID(), kind: "audio", wrappedKey: "AAAA", meta: "BBBB" }, now);
    if (!r.ok) throw new Error(r.code);
    return { v, id: r.id };
  };
  test("yaratishda expiresAt = now + 90 kun; ro'yxatda qaytadi", async () => {
    const { v, id } = await mk();
    expect(+(await store.getEvidence(id))!.expiresAt).toBe(+t0 + 90 * D);
    expect((await listEvidence(store, v))[0].expiresAt).toBe(new Date(+t0 + 90 * D).toISOString());
  });
  test("uzaytirish: +90 kun, lekin now + 180 kundan oshmaydi", async () => {
    const { v, id } = await mk();
    const now = new Date(+t0 + 10 * D);
    expect(await extendEvidence(store, v, id, now)).toEqual({ ok: true, expiresAt: new Date(+t0 + 180 * D).toISOString() });
    expect(await extendEvidence(store, v, id, now)).toEqual({ ok: true, expiresAt: new Date(+t0 + 190 * D).toISOString() });
    expect(await extendEvidence(store, v, id, now)).toEqual({ ok: true, expiresAt: new Date(+t0 + 190 * D).toISOString() });
  });
  test("muddati o'tganni uzaytirish → now + 90 kun", async () => {
    const { v, id } = await mk();
    const now = new Date(+t0 + 91 * D);
    expect(await extendEvidence(store, v, id, now)).toEqual({ ok: true, expiresAt: new Date(+now + 90 * D).toISOString() });
  });
  test("boshqa seyf dalilini uzaytirish → NOT_FOUND", async () => {
    const { id } = await mk();
    await openVault(store, { vaultId: "f".repeat(32), auth: AUTH, mode: "create" });
    const w = await authVault(store, "f".repeat(32), AUTH);
    if (!w.ok) throw new Error("auth");
    expect(await extendEvidence(store, w.vault, id, t0)).toEqual({ ok: false, code: "NOT_FOUND" });
  });
  test("purgeExpired: o'tgan → o'chadi (blob + hajm); yozilayotgan va muddati bor → qoladi", async () => {
    const v = await vault();
    const now = new Date();
    const old = await createEvidence(store, v, { id: EID(), kind: "audio", wrappedKey: "AAAA", meta: "BBBB" }, new Date(+now - 100 * D)) as { id: string };
    const active = await createEvidence(store, v, { id: EID(), kind: "video", wrappedKey: "AAAA", meta: "BBBB" }, new Date(+now - 100 * D)) as { id: string };
    const fresh = await createEvidence(store, v, { id: EID(), kind: "audio", wrappedKey: "AAAA", meta: "BBBB" }, now) as { id: string };
    await putChunk(store, v, old.id, 0, bytes(40), key);
    await putChunk(store, v, active.id, 0, bytes(30), key);
    // eski dalilning oxirgi bo'lagi 1 soat oldin kelgan deb hisoblaymiz
    const purgeAt = new Date(+now + 60 * 60_000);
    const oldBlob = (await store.getChunk(old.id, 0))!.blobUrl;
    await putChunk(store, v, active.id, 1, bytes(5), key); // shu payt yozilmoqda
    const timed: EvidenceStore = Object.assign(Object.create(store), {
      lastChunkAt: async (id: string) => id === active.id ? new Date(+purgeAt - 5 * 60_000) : new Date(+purgeAt - 60 * 60_000),
    });
    const r = await purgeExpired(timed, purgeAt, 200);
    expect(r).toEqual({ deleted: 1, skippedActive: 1 });
    expect(await store.getEvidence(old.id)).toBeNull();
    expect(await store.getEvidence(active.id)).not.toBeNull();
    expect(await store.getEvidence(fresh.id)).not.toBeNull();
    await expect(store.readBlob(oldBlob)).rejects.toThrow();
    expect((await store.getVault(V))!.bytes).toBe(35);
  });
});
