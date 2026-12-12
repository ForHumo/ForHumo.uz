import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import JSZip from "jszip";
import { describe, expect, test } from "vitest";
import { fillTemplate } from "./xlsm-fill";
import type { UzumCategory } from "./template-lists";
import { readSheet, sheetPath } from "./xlsx-read";

const fixtureBytes = new Uint8Array(readFileSync(fileURLToPath(new URL("./__fixtures__/template.xlsm", import.meta.url))));
const PADS: UzumCategory = {
    id: "16614", title: "Тормозные колодки", hasFilters: false,
    fullPath: "Автотовары > Автозапчасти > Тормозная система > Тормозные колодки",
};

describe("fillTemplate", () => {
    test("writes values from row 4, leaves rows 2-3 and other parts untouched", async () => {
        const out = await fillTemplate(fixtureBytes, { category: PADS, rows: [{ A: "Колодки", C: "Kolodka", Y: 650000, AA: 1200 }] });
        const zin = await JSZip.loadAsync(fixtureBytes), zout = await JSZip.loadAsync(out);
        const p1 = await sheetPath(zin, "Лист1");
        expect(Object.keys(zout.files).sort()).toEqual(Object.keys(zin.files).sort());
        for (const name of Object.keys(zin.files)) {
            if (name === p1) continue;
            const h = async (z: JSZip) => createHash("sha256").update(await z.file(name)!.async("uint8array")).digest("hex");
            expect(await h(zout), name).toBe(await h(zin));
        }
        const rows = await readSheet(zout, "Лист1"), before = await readSheet(zin, "Лист1");
        // A..AD sarlavhalari o'zgarmaydi (AE..AK filtr sarlavhalari filtrsiz kategoriyada tozalanadi).
        expect(rows[1].slice(0, 30)).toEqual(before[1].slice(0, 30));
        expect(rows[2].slice(0, 30)).toEqual(before[2].slice(0, 30));
        expect(rows[3][0]).toBe("Колодки");
        expect(rows[3][2]).toBe("Kolodka");
        expect(rows[3][24]).toBe("650000");
        expect(rows[3][26]).toBe("1200");
        expect(rows[0][2]).toBe("Автотовары > Автозапчасти > Тормозная система > Тормозные колодки | 16614");
        expect(rows[0][3]).toBe("16614");
    }, 30_000);

    test("numbers are written as numeric cells, text as inline strings keeping style", async () => {
        const out = await fillTemplate(fixtureBytes, { category: PADS, rows: [{ G: "General Motors (GM)", Y: 650000, V: "08708001001000000" }] });
        const zout = await JSZip.loadAsync(out);
        const xml = await zout.file(await sheetPath(zout, "Лист1"))!.async("string");
        expect(xml).toContain('<c r="Y4"><v>650000</v></c>');
        expect(xml).toMatch(/<c r="G4" s="1" t="inlineStr"><is><t xml:space="preserve">General Motors \(GM\)<\/t><\/is><\/c>/);
        expect(xml).toMatch(/<c r="V4" s="29" t="inlineStr"><is><t xml:space="preserve">08708001001000000<\/t><\/is><\/c>/);
    });

    test("cells inside a row stay in column order", async () => {
        const out = await fillTemplate(fixtureBytes, { category: PADS, rows: [{ AD: 70, A: "x", H: "m" }] });
        const zout = await JSZip.loadAsync(out);
        const xml = await zout.file(await sheetPath(zout, "Лист1"))!.async("string");
        const row4 = xml.match(/<row r="4"[^>]*>([\s\S]*?)<\/row>/)![1];
        const refs = [...row4.matchAll(/<c r="([A-Z]+)4"/g)].map((m) => m[1]);
        const idx = (s: string) => s.split("").reduce((n, ch) => n * 26 + ch.charCodeAt(0) - 64, 0);
        expect(refs).toEqual([...refs].sort((a, b) => idx(a) - idx(b)));
        expect(refs).toEqual(expect.arrayContaining(["A", "H", "AD"]));
    });

    test("rows beyond the template's existing rows are created in order", async () => {
        const rows = Array.from({ length: 800 }, (_, i) => ({ A: `t${i}` }));
        const out = await fillTemplate(fixtureBytes, { category: PADS, rows });
        const read = await readSheet(await JSZip.loadAsync(out), "Лист1");
        expect(read[3][0]).toBe("t0");
        expect(read[802][0]).toBe("t799");
        const xml = await (await JSZip.loadAsync(out)).file("xl/worksheets/sheet1.xml")!.async("string");
        const nums = [...xml.matchAll(/<row r="(\d+)"/g)].map((m) => Number(m[1]));
        expect(nums).toEqual([...nums].sort((a, b) => a - b));
    });

    test("escapes XML special characters and keeps newlines", async () => {
        const txt = `A & B <C> "q" 'x'\nВторая строка`;
        const out = await fillTemplate(fixtureBytes, { category: PADS, rows: [{ J: txt }] });
        expect((await readSheet(await JSZip.loadAsync(out), "Лист1"))[3][9]).toBe(txt);
    });

    test("keeps data validations and extLst in Лист1 xml", async () => {
        const zin = await JSZip.loadAsync(fixtureBytes);
        const p = await sheetPath(zin, "Лист1");
        const orig = await zin.file(p)!.async("string");
        const xml = await (await JSZip.loadAsync(await fillTemplate(fixtureBytes, { category: PADS, rows: [{ A: "x" }] }))).file(p)!.async("string");
        expect(xml.match(/<dataValidation[ >]/g)?.length).toBe(orig.match(/<dataValidation[ >]/g)?.length);
        expect(xml.match(/<x14:dataValidation[ >]/g)?.length).toBe(orig.match(/<x14:dataValidation[ >]/g)?.length);
        expect(xml.slice(xml.indexOf("</sheetData>"))).toBe(orig.slice(orig.indexOf("</sheetData>")));
    });

    test("rejects 0 and 1001 rows", async () => {
        await expect(fillTemplate(fixtureBytes, { category: PADS, rows: [] })).rejects.toThrow();
        await expect(fillTemplate(fixtureBytes, { category: PADS, rows: Array(1001).fill({ A: "x" }) })).rejects.toThrow();
    });
});

describe("fillTemplate review fixes", () => {
    test("using a filled output as template does not keep old rows", async () => {
        const first = await fillTemplate(fixtureBytes, { category: PADS, rows: [{ A: "old1" }, { A: "old2" }, { A: "old3" }] });
        const second = await fillTemplate(first, { category: PADS, rows: [{ A: "new1" }] });
        const rows = await readSheet(await JSZip.loadAsync(second), "Лист1");
        expect(rows[3][0]).toBe("new1");
        expect(rows[4]?.[0] ?? "").toBe("");
        expect(rows[5]?.[0] ?? "").toBe("");
    });
    test("clears filter headers AE2:AK3 for a category without filters and extends dimension", async () => {
        const rows = Array.from({ length: 900 }, () => ({ A: "x" }));
        const out = await fillTemplate(fixtureBytes, { category: PADS, rows });
        const zout = await JSZip.loadAsync(out);
        const sheet = await readSheet(zout, "Лист1");
        for (const r of [1, 2]) for (let c = 30; c <= 36; c++) expect(sheet[r]?.[c] ?? "").toBe("");
        const xml = await zout.file("xl/worksheets/sheet1.xml")!.async("string");
        expect(xml).toMatch(/<dimension ref="A1:AK903"\/>/);
    });
});
