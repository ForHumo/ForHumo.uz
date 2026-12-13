import { describe, it, expect } from "vitest";
import { hashPassword, verifyPassword, signAusToken, verifyAusToken } from "./aus-auth";

describe("aus-auth parol hash (scrypt)", () => {
  it("round-trip qiladi va noto'g'ri parolni rad etadi", () => {
    const h = hashPassword("Secret123");
    expect(h).toMatch(/^scrypt\$/);
    expect(verifyPassword("Secret123", h)).toBe(true);
    expect(verifyPassword("nope", h)).toBe(false);
  });
  it("buzilgan/noto'g'ri formatdagi hashga false qaytaradi", () => {
    expect(verifyPassword("x", "garbage")).toBe(false);
    expect(verifyPassword("x", "")).toBe(false);
    expect(verifyPassword("x", "scrypt$onlyonepart")).toBe(false);
  });
  it("har safar boshqa salt — bir xil parol har xil hash beradi", () => {
    expect(hashPassword("same")).not.toBe(hashPassword("same"));
  });
});

describe("aus-auth sessiya token (HMAC)", () => {
  it("imzolaydi va o'qiydi (payloadni saqlaydi)", () => {
    const tok = signAusToken({ uid: "u1", username: "alisher", role: "admin", humoId: "UZ6889574" });
    const p = verifyAusToken(tok);
    expect(p?.humoId).toBe("UZ6889574");
    expect(p?.username).toBe("alisher");
    expect(p?.role).toBe("admin");
    expect(p?.uid).toBe("u1");
  });
  it("buzilgan imzoni rad etadi", () => {
    const tok = signAusToken({ uid: "u1", username: "a", role: "manager", humoId: "UZ1" });
    expect(verifyAusToken(tok + "x")).toBeNull();
    expect(verifyAusToken("abc")).toBeNull();
    expect(verifyAusToken("")).toBeNull();
  });
  it("muddati o'tgan tokenni rad etadi", () => {
    const expired = signAusToken({ uid: "u1", username: "a", role: "manager", humoId: "UZ1" }, -1);
    expect(verifyAusToken(expired)).toBeNull();
  });
});
