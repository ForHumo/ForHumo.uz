// Uzum .xlsm shablonini zip darajasida o'qish (exceljs/openpyxl'siz — ular makros va
// data validation kengaytmalarini buzadi). Faqat o'qish uchun kerakli minimal parser.
import JSZip from "jszip";

export function unescapeXml(s: string): string {
    return s.replace(/&(lt|gt|quot|apos|amp|#\d+|#x[0-9a-fA-F]+);/g, (_, e: string) => {
        if (e === "lt") return "<";
        if (e === "gt") return ">";
        if (e === "quot") return '"';
        if (e === "apos") return "'";
        if (e === "amp") return "&";
        if (e.startsWith("#x")) return String.fromCodePoint(parseInt(e.slice(2), 16));
        return String.fromCodePoint(parseInt(e.slice(1), 10));
    });
}

/** "A" → 0, "AD" → 29 */
export function colIndex(letters: string): number {
    let n = 0;
    for (const ch of letters.toUpperCase()) n = n * 26 + (ch.charCodeAt(0) - 64);
    return n - 1;
}

/** 0 → "A", 29 → "AD" */
export function colLetters(index: number): string {
    let n = index + 1, s = "";
    while (n > 0) { const r = (n - 1) % 26; s = String.fromCharCode(65 + r) + s; n = Math.floor((n - 1) / 26); }
    return s;
}

function attr(attrs: string, name: string): string | null {
    const m = attrs.match(new RegExp(`(?:^|\\s)${name}="([^"]*)"`));
    return m ? m[1] : null;
}

/** <t> bo'laklarini (rich text run'lar ham) birlashtirib matn qaytaradi. */
function textOf(xml: string): string {
    let out = "";
    for (const m of xml.matchAll(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>|<t(?:\s[^>]*)?\/>/g)) out += m[1] ? unescapeXml(m[1]) : "";
    return out;
}

/** Varaq nomi → zip ichidagi yo'l (masalan "xl/worksheets/sheet1.xml"). */
export async function sheetPath(zip: JSZip, sheetName: string): Promise<string> {
    const wb = await zip.file("xl/workbook.xml")?.async("string");
    const rels = await zip.file("xl/_rels/workbook.xml.rels")?.async("string");
    if (!wb || !rels) throw new Error("workbook.xml topilmadi");
    for (const m of wb.matchAll(/<sheet\s([^>]*?)\/?>/g)) {
        if (unescapeXml(attr(m[1], "name") ?? "") !== sheetName) continue;
        const rid = attr(m[1], "r:id");
        for (const r of rels.matchAll(/<Relationship\s([^>]*?)\/?>/g)) {
            if (attr(r[1], "Id") !== rid) continue;
            const target = attr(r[1], "Target") ?? "";
            return target.startsWith("/") ? target.slice(1) : `xl/${target}`;
        }
    }
    throw new Error(`Varaq topilmadi: ${sheetName}`);
}

const sharedCache = new WeakMap<JSZip, Promise<string[]>>();
function sharedStrings(zip: JSZip): Promise<string[]> {
    let p = sharedCache.get(zip);
    if (!p) {
        p = (async () => {
            const xml = await zip.file("xl/sharedStrings.xml")?.async("string");
            if (!xml) return [];
            return [...xml.matchAll(/<si>([\s\S]*?)<\/si>/g)].map((m) => textOf(m[1]));
        })();
        sharedCache.set(zip, p);
    }
    return p;
}

/** Varaqni string[][] qilib o'qiydi: rows[0] = 1-satr, rows[r][0] = A ustun. Bo'sh katak = "". */
export async function readSheet(zip: JSZip, sheetName: string): Promise<string[][]> {
    const xml = await zip.file(await sheetPath(zip, sheetName))?.async("string");
    if (!xml) throw new Error(`Varaq XML yo'q: ${sheetName}`);
    const ss = await sharedStrings(zip);
    const rows: string[][] = [];
    for (const rm of xml.matchAll(/<row\s([^>]*?)(?:\/>|>([\s\S]*?)<\/row>)/g)) {
        const r = Number(attr(rm[1], "r")) - 1;
        const row: string[] = [];
        for (const cm of (rm[2] ?? "").matchAll(/<c\s([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
            const ref = attr(cm[1], "r") ?? "";
            const c = colIndex(ref.replace(/\d+/g, ""));
            const t = attr(cm[1], "t");
            const inner = cm[2] ?? "";
            let v = "";
            if (t === "inlineStr") v = textOf(inner);
            else {
                const vm = inner.match(/<v>([\s\S]*?)<\/v>/);
                const raw = vm ? unescapeXml(vm[1]) : "";
                v = t === "s" ? (ss[Number(raw)] ?? "") : raw;
            }
            while (row.length < c) row.push("");
            row[c] = v;
        }
        while (rows.length < r) rows.push([]);
        rows[r] = row;
    }
    return rows;
}
