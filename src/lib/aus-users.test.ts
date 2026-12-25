import { describe, test, expect } from "vitest";
import { normalizeRecruiter, parseUserPatch, userFieldError } from "./aus-users";

describe("normalizeRecruiter", () => {
  test("mavjud id", () => {
    expect(normalizeRecruiter("u2", ["u1", "u2"])).toBe("u2");
  });
  test("mavjud emas → null", () => {
    expect(normalizeRecruiter("zzz", ["u1"])).toBeNull();
  });
  test("bo'sh/boshqa tur → null", () => {
    expect(normalizeRecruiter(undefined, ["u1"])).toBeNull();
  });
});

describe("userFieldError", () => {
  test("qisqa parol va noto'g'ri Telegram ID jim o'tkazib yuborilmaydi", () => {
    expect(userFieldError({ password: "12345" })).toBe("password_short");
    expect(userFieldError({ telegramId: "@aziz" })).toBe("telegram_invalid");
    expect(userFieldError({ password: "", telegramId: "" })).toBeNull();
    expect(userFieldError({ password: "123456", telegramId: "8090445018" })).toBeNull();
  });
});

describe("parseUserPatch", () => {
  test("faollik va yangi parol", () => {
    expect(parseUserPatch({ active: false }, false)).toEqual({ active: false });
    expect(parseUserPatch({ resetPassword: true }, false)).toEqual({ resetPassword: true });
  });
  test("admin o'zini o'chira olmaydi", () => {
    expect(parseUserPatch({ active: false }, true)).toEqual({ error: "self_deactivate" });
    expect(parseUserPatch({ resetPassword: true }, true)).toEqual({ resetPassword: true });
  });
  test("bo'sh yoki begona maydon rad etiladi", () => {
    for (const b of [null, {}, { role: "admin" }, { active: "false" }]) expect(parseUserPatch(b, false)).toEqual({ error: "invalid" });
  });
});
