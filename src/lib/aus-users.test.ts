import { describe, test, expect } from "vitest";
import { normalizeRecruiter } from "./aus-users";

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
