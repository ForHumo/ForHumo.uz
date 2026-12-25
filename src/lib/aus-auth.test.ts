import { describe, it, expect, vi } from "vitest";
import { hashPassword, verifyPassword, passwordStamp, signAusToken, verifyAusToken, normalizeLoginInput } from "./aus-auth";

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

describe("normalizeLoginInput", () => {
  it("username'ni trim+lowercase qiladi, to'g'ri kiritmani qabul qiladi", () => {
    expect(normalizeLoginInput({ username: "  A.Rustamov ", password: "Secret1" }))
      .toEqual({ username: "a.rustamov", password: "Secret1" });
  });
  it("bo'sh/yaroqsiz kiritmani rad etadi", () => {
    expect(normalizeLoginInput({ username: "", password: "x" })).toBeNull();
    expect(normalizeLoginInput({ username: "ok", password: "" })).toBeNull();
    expect(normalizeLoginInput({ username: "a b", password: "x" })).toBeNull();
    expect(normalizeLoginInput(null)).toBeNull();
    expect(normalizeLoginInput({ username: "ok", password: "x".repeat(201) })).toBeNull();
  });
});

describe("sessiya xavfsizligi", () => {
  it("parol almashsa belgi o'zgaradi — eski sessiya yopiladi", () => {
    const a = hashPassword("Secret123"), b = hashPassword("Secret456");
    expect(passwordStamp(a)).toBe(passwordStamp(a));
    expect(passwordStamp(a)).not.toBe(passwordStamp(b));
    expect(a).not.toContain(passwordStamp(a));
  });
  it("productionda maxfiy kalit bo'lmasa token yasalmaydi", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("NEXTAUTH_SECRET", "");
    expect(() => signAusToken({ uid: "u", username: "a", role: "admin", humoId: "UZ1234567" })).toThrow();
    vi.unstubAllEnvs();
  });
});
