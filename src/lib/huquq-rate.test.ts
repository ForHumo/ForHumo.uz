import { describe, it, expect } from "vitest";
import { deviceBucketKey, HUQUQ_ASK_DAILY_LIMIT } from "./huquq-rate";

describe("deviceBucketKey", () => {
  it("bir token va kun uchun barqaror, xom tokenni o'z ichiga olmaydi", () => {
    const a = deviceBucketKey("tok-123", "2026-12-03", "s");
    expect(a).toBe(deviceBucketKey("tok-123", "2026-12-03", "s"));
    expect(a).not.toContain("tok-123");
    expect(a).toMatch(/^[a-f0-9]{64}$/);
  });
  it("kun o'zgarsa kalit ham o'zgaradi", () => {
    expect(deviceBucketKey("t", "2026-12-03", "s")).not.toBe(deviceBucketKey("t", "2026-12-04", "s"));
  });
  it("kunlik limit 60", () => { expect(HUQUQ_ASK_DAILY_LIMIT).toBe(60); });
});

import { HUQUQ_GLOBAL_DAILY_LIMIT, globalBucketKey } from "./huquq-rate";
describe("umumiy kunlik chegara", () => {
  it("token almashtirib chetlab o'tishga qarshi global bucket", () => {
    expect(HUQUQ_GLOBAL_DAILY_LIMIT).toBeGreaterThan(0);
    expect(globalBucketKey("2026-12-03")).toBe("global:ask:2026-12-03");
  });
});

import { limitFor } from "./huquq-rate";
describe("kind bo'yicha limit", () => {
  it("ask 60, draft va review 20", () => {
    expect(limitFor("ask")).toBe(60);
    expect(limitFor("draft")).toBe(20);
    expect(limitFor("review")).toBe(20);
  });
  it("tezkor xabar tahlili 20", () => {
    expect(limitFor("analyze")).toBe(20);
  });
});
