import { beforeEach, describe, expect, test, vi } from "vitest";

vi.mock("@/lib/ai", () => ({ aiJSON: vi.fn() }));
import { aiJSON } from "@/lib/ai";
import { aiExtractItem } from "./ai-extract";
import type { UzumCategory } from "./template-lists";

const CATS: UzumCategory[] = [
    { id: "16614", title: "Тормозные колодки", fullPath: "Автотовары > Автозапчасти > Тормозная система > Тормозные колодки", hasFilters: false },
    { id: "15983", title: "Ортезы", fullPath: "Здоровье > Ортезы", hasFilters: true },
    { id: "777", title: "Чехлы", fullPath: "Автотовары > Аксессуары > Чехлы", hasFilters: true },
];
const BRANDS = ["General Motors (GM)", "ACDelco"];

describe("aiExtractItem", () => {
    beforeEach(() => { vi.mocked(aiJSON).mockReset(); });

    test("drops non-list brand, normalizes country, keeps numbers", async () => {
        vi.mocked(aiJSON).mockResolvedValue({ brand: "GM Corp", country: "USA", nameRu: "Колодки", price: 650000, categoryId: "16614" });
        const r = await aiExtractItem({ notes: "84847749 ...", memo: null, categories: CATS, brands: BRANDS });
        expect(r.brand).toBeUndefined();
        expect(r.country).toBe("США");
        expect(r.price).toBe(650000);
        expect(r.categoryId).toBe("16614");
        expect(vi.mocked(aiJSON)).toHaveBeenCalledTimes(1);
    });

    test("prompt lists only auto categories without filters; temperature 0.2", async () => {
        vi.mocked(aiJSON).mockResolvedValue({});
        await aiExtractItem({ notes: "x", memo: null, categories: CATS, brands: BRANDS });
        const [prompt, opts] = vi.mocked(aiJSON).mock.calls[0];
        expect(prompt).toContain("16614");
        expect(prompt).not.toContain("15983");
        expect(prompt).not.toContain("777");
        expect(opts).toMatchObject({ temperature: 0.2 });
    });

    test("rejects category id not in the allowed list and bad numbers", async () => {
        vi.mocked(aiJSON).mockResolvedValue({ categoryId: "15983", price: "650 000", weightG: -1, mxik: "0870 8001 0010 00000" });
        const r = await aiExtractItem({ notes: "x", memo: null, categories: CATS, brands: BRANDS });
        expect(r.categoryId).toBeUndefined();
        expect(r.price).toBeUndefined();
        expect(r.weightG).toBeUndefined();
        expect(r.mxik).toBe("08708001001000000");
    });

    test("truncates nameRu to 120 chars", async () => {
        vi.mocked(aiJSON).mockResolvedValue({ nameRu: "К".repeat(200) });
        const r = await aiExtractItem({ notes: "x", memo: null, categories: CATS, brands: BRANDS });
        expect(r.nameRu!.length).toBeLessThanOrEqual(120);
    });

    test("AI null or throw → {}", async () => {
        vi.mocked(aiJSON).mockResolvedValue(null);
        expect(await aiExtractItem({ notes: "x", memo: null, categories: CATS, brands: BRANDS })).toEqual({});
        vi.mocked(aiJSON).mockRejectedValue(new Error("503"));
        expect(await aiExtractItem({ notes: "x", memo: null, categories: CATS, brands: BRANDS })).toEqual({});
    });
});
