import { beforeEach, expect, test, vi } from "vitest";

vi.mock("@/lib/ai", () => ({ aiJSON: vi.fn(), aiVisionInline: vi.fn() }));
import { aiJSON, aiVisionInline } from "@/lib/ai";
import { aiExtractItem } from "./ai-extract";
import { aiAnalyzeUzumError } from "./uzum-errors-ai";
import { transcribeVoice } from "./voice";
import type { UzumCategory } from "./template-lists";

const CATS: UzumCategory[] = [{ id: "16614", title: "Тормозные колодки", fullPath: "Автотовары > Тормозные колодки", hasFilters: false }];
const BRANDS = ["General Motors (GM)"];
const IMG = { mime_type: "image/jpeg", data: "AAAA" };

beforeEach(() => { vi.mocked(aiJSON).mockReset(); vi.mocked(aiVisionInline).mockReset(); });

test("with images: ONE vision call reads the label, no text-only call", async () => {
    vi.mocked(aiVisionInline).mockResolvedValue(JSON.stringify({ article: "84847749", brand: "General Motors (GM)", country: "США" }));
    const r = await aiExtractItem({ notes: "", memo: null, categories: CATS, brands: BRANDS, images: [IMG, IMG] });
    expect(r).toMatchObject({ article: "84847749", brand: "General Motors (GM)", country: "США" });
    expect(vi.mocked(aiVisionInline)).toHaveBeenCalledTimes(1);
    expect(vi.mocked(aiJSON)).not.toHaveBeenCalled();
    const [prompt, imgs, opts] = vi.mocked(aiVisionInline).mock.calls[0];
    expect(prompt).toMatch(/yorliq|stiker/i);
    expect(imgs).toHaveLength(2);
    expect(opts).toMatchObject({ json: true, temperature: 0.2 });
});

test("vision output that is not JSON → {} (bot asks instead)", async () => {
    vi.mocked(aiVisionInline).mockResolvedValue("sorry");
    expect(await aiExtractItem({ notes: "x", memo: null, categories: CATS, brands: BRANDS, images: [IMG] })).toEqual({});
});

test("voice: one call, audio passed inline, result in current Latin", async () => {
    vi.mocked(aiVisionInline).mockResolvedValue("  Narxi 650000 so'm, şu Cheyenne uçun ");
    const t = await transcribeVoice(Buffer.from("ogg"), "audio/ogg");
    expect(t).toBe("Narxi 650000 so'm, shu Cheyenne uchun");
    const [prompt, parts] = vi.mocked(aiVisionInline).mock.calls[0];
    expect(prompt).toMatch(/raqam/i);
    expect(parts[0].mime_type).toBe("audio/ogg");
});

test("voice: AI failure → null", async () => {
    vi.mocked(aiVisionInline).mockRejectedValue(new Error("503"));
    expect(await transcribeVoice(Buffer.from("x"), "audio/ogg")).toBeNull();
});

test("uzum error: prompt lists batch articles; result sanitized", async () => {
    vi.mocked(aiJSON).mockResolvedValue({ explanation: "SKU band.", fixes: [{ article: "84847749", field: "skuSuffix", value: "-2" }, { article: "1", field: "price", value: "5" }], ask: [] });
    const r = await aiAnalyzeUzumError({ errorText: "SKU GM-84847749 уже существует", items: [{ article: "84847749", summary: "GM kolodka" }] });
    expect(r.fixes).toEqual([{ article: "84847749", field: "skuSuffix", value: "-2" }]);
    expect(vi.mocked(aiJSON).mock.calls[0][0]).toContain("84847749");
});

test("uzum error with screenshot uses one vision call", async () => {
    vi.mocked(aiVisionInline).mockResolvedValue(JSON.stringify({ explanation: "Rasm o'lchami kichik.", fixes: [], ask: [] }));
    const r = await aiAnalyzeUzumError({ errorText: "", image: IMG, items: [{ article: "84847749", summary: "x" }] });
    expect(r.explanation).toBe("Rasm o'lchami kichik.");
    expect(vi.mocked(aiVisionInline)).toHaveBeenCalledTimes(1);
});
