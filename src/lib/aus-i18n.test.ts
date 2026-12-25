import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { AUS_DICT, ausT } from "./aus-i18n";

describe("ausT", () => {
    it("o'zbekchada manba matnni qaytaradi va {0} ni to'ldiradi", () => {
        expect(ausT("uz", "{0} xona", [3])).toBe("3 xona");
    });
    it("ruscha va inglizchaga o'giradi", () => {
        expect(ausT("ru", "Uylar", [])).toBe("Дома");
        expect(ausT("en", "{0} uy · {1} mijoz", [2, 5])).toBe("2 homes · 5 clients");
    });
    it("lug'atda yo'q matn (ism, tuman) o'zicha qoladi", () => {
        expect(ausT("ru", "Aziz Karimov", [])).toBe("Aziz Karimov");
    });
});

function sources(dir: string): string[] {
    return readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
        e.isDirectory() ? sources(join(dir, e.name)) : e.name.endsWith(".tsx") ? [readFileSync(join(dir, e.name), "utf8")] : []);
}

describe("lug'at to'liqligi", () => {
    const code = sources(join(process.cwd(), "src/components/aus")).join("\n");
    const used = new Set<string>();
    for (const re of [/\btr\(("(?:[^"\\]|\\.)*")/g, /\blabel: ("(?:[^"\\]|\\.)*")/g, /^\s+\w+: ("[A-Z][^"\\]*\.")/gm]) {
        for (const m of code.matchAll(re)) used.add(JSON.parse(m[1]) as string);
    }
    const NO_TR = new Set(["", "O'zbekcha", "Русский", "English", "USD ($)"]);

    it("ekrandagi har matnning ru va en tarjimasi bor", () => {
        expect(used.size).toBeGreaterThan(250);
        expect([...used].filter((k) => !NO_TR.has(k) && !AUS_DICT[k])).toEqual([]);
    });
    it("tarjimalarda {n} o'rinlari manbadagi bilan bir xil", () => {
        const slots = (s: string) => (s.match(/\{\d\}/g) ?? []).sort().join();
        expect(Object.entries(AUS_DICT).filter(([k, v]) => v.some((x) => slots(x) !== slots(k))).map(([k]) => k)).toEqual([]);
    });
});
