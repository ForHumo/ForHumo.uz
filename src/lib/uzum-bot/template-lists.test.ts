import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import JSZip from "jszip";
import { describe, expect, test } from "vitest";
import { parseTemplateLists } from "./template-lists";
import { readSheet, sheetPath } from "./xlsx-read";

const fixtureBytes = new Uint8Array(readFileSync(fileURLToPath(new URL("./__fixtures__/template.xlsm", import.meta.url))));

describe("template lists", () => {
    test("parses categories, brands, countries from 2026-12-12 template", async () => {
        const lists = await parseTemplateLists(fixtureBytes);
        const pads = lists.categories.find((c) => c.id === "16614")!;
        expect(pads.title).toBe("Тормозные колодки");
        expect(pads.fullPath).toBe("Автотовары > Автозапчасти > Тормозная система > Тормозные колодки");
        expect(pads.hasFilters).toBe(false);
        expect(lists.categories.find((c) => c.id === "15983")!.hasFilters).toBe(true);
        expect(lists.brands).toContain("General Motors (GM)");
        expect(lists.brands).toContain("ACDelco");
        expect(lists.countries).toEqual(expect.arrayContaining(["США", "Мексика", "Южная Корея", "Узбекистан"]));
    }, 30_000);

    test("sheetPath resolves Лист1 and throws for unknown sheet", async () => {
        const zip = await JSZip.loadAsync(fixtureBytes);
        expect(await sheetPath(zip, "Лист1")).toBe("xl/worksheets/sheet1.xml");
        await expect(sheetPath(zip, "Нет")).rejects.toThrow();
    });

    test("readSheet returns header row of Лист1", async () => {
        const rows = await readSheet(await JSZip.loadAsync(fixtureBytes), "Лист1");
        expect(rows[1][0]).toBe("Название товара RU*");
        expect(rows[1][29]).toBe("Длина (мм)*");
    });
});
