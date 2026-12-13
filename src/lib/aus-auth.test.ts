import { describe, it, expect } from "vitest";
import { hashPassword, verifyPassword } from "./aus-auth";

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
