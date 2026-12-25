import { afterEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_TARIFF as T, ORIGIN, feeFor, parseTariff, quoteTo, readQuote, signQuote, straightKm } from "./delivery";

const CHORSU = { lat: 41.3264, lng: 69.2343 }, SAMARQAND = { lat: 39.6542, lng: 66.9597 };
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status });
afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

describe("yetkazish narxi", () => {
    it("tarif: boshlang'ich km ichida o'zgarmaydi, keyin har km, mingga yaxlitlanadi", () => {
        expect(feeFor(0, T)).toBe(15_000);
        expect(feeFor(3, T)).toBe(15_000);
        expect(feeFor(3.1, T)).toBe(16_000);
        expect(feeFor(13, T)).toBe(35_000);
    });
    it("masofa", () => {
        expect(straightKm(ORIGIN, ORIGIN)).toBe(0);
        expect(straightKm(ORIGIN, CHORSU)).toBeCloseTo(10.7, 0);
    });
    it("yo'l masofasidan hisoblaydi", async () => {
        vi.stubGlobal("fetch", vi.fn(async () => json({ routes: [{ distance: 13_040 }] })));
        expect(await quoteTo(CHORSU, T)).toEqual({ km: 13, fee: 35_000 });
    });
    it("xarita xizmati ishlamasa ham narx chiqadi", async () => {
        vi.stubGlobal("fetch", vi.fn(async () => { throw new Error("x"); }));
        const q = await quoteTo(CHORSU, T);
        expect(q!.km).toBeGreaterThan(13);
        expect(q!.km).toBeLessThan(16);
    });
    it("uzoq joy: kuryer yo'q", async () => {
        const f = vi.fn(async () => json({ routes: [{ distance: 41_000 }] }));
        vi.stubGlobal("fetch", f);
        expect(await quoteTo(SAMARQAND, T)).toBeNull();
        expect(f).not.toHaveBeenCalled();
        expect(await quoteTo(CHORSU, T)).toBeNull();
    });
    it("Yandex: so'mdagi narx olinadi, boshqasi yoki xato → o'z tarifimiz", async () => {
        vi.stubEnv("YANDEX_DELIVERY_TOKEN", "t");
        let y = json({ price: "27350.5", currency_rules: { code: "UZS" }, distance_meters: 12_900 });
        vi.stubGlobal("fetch", vi.fn(async (u: string) => (u.includes("yandex") ? y : json({ routes: [{ distance: 13_000 }] }))));
        expect(await quoteTo(CHORSU, T)).toEqual({ km: 12.9, fee: 28_000 });
        y = json({ price: "300", currency_rules: { code: "RUB" } });
        expect((await quoteTo(CHORSU, T))!.fee).toBe(35_000);
        y = json({ code: "x" }, 401);
        expect((await quoteTo(CHORSU, T))!.fee).toBe(35_000);
    });
    it("imzo: faqat o'sha joy, o'sha narx, 2 soat", () => {
        const s = signQuote({ km: 13, fee: 35_000 }, CHORSU, "k", 1_800_000_000_000);
        const at = 1_800_000_000_000 + 60_000;
        expect(readQuote(s, CHORSU, "k", at)).toEqual({ km: 13, fee: 35_000 });
        expect(readQuote(s, SAMARQAND, "k", at)).toBeNull();
        expect(readQuote(s.replace("_35000_", "_1000_"), CHORSU, "k", at)).toBeNull();
        expect(readQuote(s, CHORSU, "boshqa", at)).toBeNull();
        expect(readQuote(s, CHORSU, "k", at + 3 * 3_600_000)).toBeNull();
        expect(readQuote("", CHORSU, "k", at)).toBeNull();
    });
    it("tarif tekshiruvi", () => {
        expect(parseTariff({ ...T, x: 1 })).toEqual(T);
        for (const bad of [null, {}, { ...T, base: -1 }, { ...T, perKm: 1.5 }, { ...T, maxKm: 0 }, { ...T, base: "15000" }]) expect(parseTariff(bad)).toBeNull();
    });
});
