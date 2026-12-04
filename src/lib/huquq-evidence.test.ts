import { describe, expect, test } from "vitest";
import { receiptKeyPair, signReceipt, verifyReceipt, receiptHash, VAULT_ID_RE, hashAuth, type Receipt } from "./huquq-evidence";

const base: Omit<Receipt, "sig" | "keyId"> = {
  evidenceId: "ev1", seq: 0, sha256: "a".repeat(64), size: 1234, receivedAt: "2026-12-04T10:00:00.000Z", prev: null,
};

describe("kvitansiya kaliti", () => {
  test("bir xil secret → bir xil kalit va keyId", () => {
    const a = receiptKeyPair("s1"), b = receiptKeyPair("s1"), c = receiptKeyPair("s2");
    expect(a.publicKeyB64).toBe(b.publicKeyB64);
    expect(a.keyId).toMatch(/^[0-9a-f]{8}$/);
    expect(c.publicKeyB64).not.toBe(a.publicKeyB64);
  });
});

describe("imzo", () => {
  const k = receiptKeyPair("secret");
  const r = signReceipt({ ...base, keyId: k.keyId }, k.privateKey);

  test("imzolangan kvitansiya tekshiruvdan o'tadi", () => {
    expect(verifyReceipt(r, k.publicKeyB64)).toBe(true);
  });
  test("seq, sha256 yoki prev o'zgarsa rad etiladi", () => {
    expect(verifyReceipt({ ...r, seq: 1 }, k.publicKeyB64)).toBe(false);
    expect(verifyReceipt({ ...r, sha256: "b".repeat(64) }, k.publicKeyB64)).toBe(false);
    expect(verifyReceipt({ ...r, prev: "x" }, k.publicKeyB64)).toBe(false);
  });
  test("boshqa kalit bilan rad etiladi", () => {
    expect(verifyReceipt(r, receiptKeyPair("other").publicKeyB64)).toBe(false);
  });
  test("receiptHash deterministik va imzoga bog'liq", () => {
    expect(receiptHash(r)).toBe(receiptHash({ ...r }));
    expect(receiptHash(r)).toMatch(/^[0-9a-f]{64}$/);
    expect(receiptHash({ ...r, sig: "AA" })).not.toBe(receiptHash(r));
  });
});

test("vaultId formati: 32 kichik hex", () => {
  expect(VAULT_ID_RE.test("0".repeat(32))).toBe(true);
  expect(VAULT_ID_RE.test("0".repeat(31))).toBe(false);
  expect(VAULT_ID_RE.test("0".repeat(33))).toBe(false);
  expect(VAULT_ID_RE.test("A".repeat(32))).toBe(false);
});

test("hashAuth: sha256 hex", () => {
  expect(hashAuth("x")).toBe("2d711642b726b04401627ca9fbac32f5c8530fb1903cc4db02258717921a4881");
});
