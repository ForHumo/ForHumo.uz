import { createHash } from "node:crypto";
import { afterEach, expect, test } from "vitest";
import { webhookSecret } from "./tg";

afterEach(() => { delete process.env.ZAYLER_BOT; delete process.env.UZUM_BOT_TOKEN; });

test("secret derives from ZAYLER_BOT token", () => {
    process.env.ZAYLER_BOT = "123:abc";
    expect(webhookSecret()).toBe(createHash("sha256").update("uzum-bot:123:abc").digest("hex").slice(0, 48));
});
test("falls back to UZUM_BOT_TOKEN; none → null", () => {
    expect(webhookSecret()).toBeNull();
    process.env.UZUM_BOT_TOKEN = "9:z";
    expect(webhookSecret()).not.toBeNull();
});

import { safeEqual } from "./tg";
test("safeEqual compares secrets in constant time and handles length mismatch", () => {
    expect(safeEqual("abc", "abc")).toBe(true);
    expect(safeEqual("abc", "abd")).toBe(false);
    expect(safeEqual("abc", "ab")).toBe(false);
    expect(safeEqual(null, "abc")).toBe(false);
});
