import sharp from "sharp";
import { describe, expect, test } from "vitest";
import { checkImage } from "./image-check";

const img = (width: number, height: number, format: "jpeg" | "png" | "webp") =>
    sharp({ create: { width, height, channels: 3, background: "#fff" } }).toFormat(format).toBuffer();

describe("checkImage", () => {
    test("accepts 1080x1440 jpeg", async () => {
        expect(await checkImage(await img(1080, 1440, "jpeg"))).toMatchObject({ ok: true, width: 1080, height: 1440, format: "jpeg", ext: "jpg" });
    });
    test("accepts 2160x2880 webp", async () => {
        expect(await checkImage(await img(2160, 2880, "webp"))).toMatchObject({ ok: true, ext: "webp" });
    });
    test("accepts ratio within 1% (1080x1450)", async () => {
        expect((await checkImage(await img(1080, 1450, "png"))).ok).toBe(true);
    });
    test("rejects square with reason naming size", async () => {
        const r = await checkImage(await img(1500, 1500, "jpeg"));
        expect(r).toMatchObject({ ok: false });
        expect(!r.ok && r.reason).toContain("1500x1500");
    });
    test("rejects too small 3:4", async () => {
        expect(await checkImage(await img(600, 800, "jpeg"))).toMatchObject({ ok: false });
    });
    test("rejects > 5 MB", async () => {
        expect(await checkImage(Buffer.concat([await img(1080, 1440, "png"), Buffer.alloc(5_300_000)]))).toMatchObject({ ok: false });
    });
    test("rejects gif", async () => {
        const gif = await sharp({ create: { width: 1080, height: 1440, channels: 3, background: "#fff" } }).gif().toBuffer();
        expect(await checkImage(gif)).toMatchObject({ ok: false });
    });
    test("rejects garbage", async () => {
        expect(await checkImage(Buffer.from("not an image"))).toMatchObject({ ok: false });
    });
});
