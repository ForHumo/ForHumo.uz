// Uzum shablonining Лист1 varag'iga tovar qatorlarini yozadi — zip darajasida.
// Faqat Лист1 XML'idagi <sheetData> ichidagi tegishli qatorlar o'zgaradi; boshqa
// barcha zip yozuvlari (vbaProject.bin, sharedStrings, ro'yxatlar, uslublar) tegilmaydi.
import JSZip from "jszip";
import type { UzumCategory } from "./template-lists";
import { colIndex, sheetPath } from "./xlsx-read";

export type CellValue = string | number;
export type SheetRow = Record<string, CellValue>;

export const FIRST_ROW = 4;
export const MAX_ROWS = 1000;

export function escapeXml(s: string): string {
    return s
        // XML 1.0 da ruxsat etilmagan boshqaruv belgilari (tab/LF/CR dan tashqari)
        .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F￾￿]/g, "")
        .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;").replace(/'/g, "&apos;");
}

function cellXml(ref: string, style: string | null, v: CellValue): string {
    const s = style !== null ? ` s="${style}"` : "";
    if (typeof v === "number") {
        if (!Number.isFinite(v)) throw new Error(`${ref}: raqam emas`);
        return `<c r="${ref}"${s}><v>${v}</v></c>`;
    }
    return `<c r="${ref}"${s} t="inlineStr"><is><t xml:space="preserve">${escapeXml(v)}</t></is></c>`;
}

type Cell = { col: number; xml: string; style: string | null };
type Row = { num: number; attrs: string; xml: string; cells?: Cell[] };

const ROW_RE = /<row\s([^>]*?)(?:\/>|>([\s\S]*?)<\/row>)/g;
const CELL_RE = /<c\s([^>]*?)(?:\/>|>[\s\S]*?<\/c>)/g;

function attrOf(attrs: string, name: string): string | null {
    const m = attrs.match(new RegExp(`(?:^|\\s)${name}="([^"]*)"`));
    return m ? m[1] : null;
}

function parseCells(inner: string): Cell[] {
    return [...inner.matchAll(CELL_RE)].map((m) => ({
        col: colIndex((attrOf(m[1], "r") ?? "").replace(/\d+/g, "")),
        xml: m[0],
        style: attrOf(m[1], "s"),
    }));
}

function setCells(row: Row, values: [string, CellValue][]) {
    const cells = row.cells ?? [];
    for (const [letters, v] of values) {
        const col = colIndex(letters);
        const ref = `${letters}${row.num}`;
        const i = cells.findIndex((c) => c.col === col);
        const style = i >= 0 ? cells[i].style : null;
        const next = { col, style, xml: cellXml(ref, style, v) };
        if (i >= 0) cells[i] = next; else cells.push(next);
    }
    cells.sort((a, b) => a.col - b.col);
    row.cells = cells;
}

function clearCells(row: Row, pick: (col: number) => boolean) {
    row.cells = (row.cells ?? []).map((c) =>
        pick(c.col) && /<v>|<is>/.test(c.xml)
            ? { ...c, xml: `<c r="${c.xml.match(/r="([A-Z]+\d+)"/)![1]}"${c.style !== null ? ` s="${c.style}"` : ""}/>` }
            : c);
}

function renderRow(row: Row): string {
    if (!row.cells) return row.xml;
    // spans — faqat optimallashtirish ishorasi; yangi kataklar chegaradan chiqishi mumkin, shuning uchun qayta hisoblanadi.
    const min = row.cells[0]?.col ?? 0, max = row.cells[row.cells.length - 1]?.col ?? 0;
    let attrs = row.attrs.replace(/\s*spans="[^"]*"/, "");
    attrs = `${attrs} spans="${min + 1}:${max + 1}"`.trim();
    return `<row ${attrs}>${row.cells.map((c) => c.xml).join("")}</row>`;
}

export async function fillTemplate(bytes: Uint8Array, opts: { category: UzumCategory; rows: SheetRow[] }): Promise<Uint8Array> {
    const { category, rows } = opts;
    if (rows.length < 1 || rows.length > MAX_ROWS) throw new Error(`Qatorlar soni 1..${MAX_ROWS} bo'lishi kerak (${rows.length})`);

    const zip = await JSZip.loadAsync(bytes);
    const path = await sheetPath(zip, "Лист1");
    const xml = await zip.file(path)!.async("string");
    const start = xml.indexOf("<sheetData>");
    const end = xml.indexOf("</sheetData>");
    if (start < 0 || end < 0) throw new Error("Лист1: sheetData topilmadi");
    const inner = xml.slice(start + "<sheetData>".length, end);

    const byNum = new Map<number, Row>();
    for (const m of inner.matchAll(ROW_RE)) {
        const num = Number(attrOf(m[1], "r"));
        byNum.set(num, { num, attrs: m[1], xml: m[0] });
    }
    const touch = (num: number): Row => {
        let row = byNum.get(num);
        if (!row) { row = { num, attrs: `r="${num}"`, xml: "", cells: [] }; byNum.set(num, row); }
        if (!row.cells) {
            const body = row.xml.match(/^<row\s[^>]*?>([\s\S]*)<\/row>$/);
            row.cells = body ? parseCells(body[1]) : [];
        }
        return row;
    };

    // Kategoriya tanlovi — makros saqlaydigan ko'rinishda (C1 = "<yo'l> | <id>", D1 = id).
    setCells(touch(1), [["C", `${category.fullPath} | ${category.id}`], ["D", category.id]]);
    rows.forEach((values, i) => {
        const entries = Object.entries(values).filter(([, v]) => v !== "" && v !== undefined && v !== null);
        if (entries.some(([k]) => !/^[A-Z]{1,2}$/.test(k))) throw new Error("Ustun nomi noto'g'ri");
        setCells(touch(FIRST_ROW + i), entries);
    });

    // Shablon sifatida bot chiqargan fayl berilsa: eski tovar qatorlarini tozalash (uslub qoladi).
    const lastRow = FIRST_ROW + rows.length - 1;
    for (const row of byNum.values()) {
        if (row.num > lastRow && /<v>|<is>/.test(row.xml)) clearCells(touch(row.num), () => true);
    }
    // Filtrsiz kategoriya: oldingi tanlovdan qolgan filtr sarlavhalarini (AE2:AK3) tozalash — makros ham shunday qiladi.
    if (!category.hasFilters) {
        const ae = colIndex("AE"), ak = colIndex("AK");
        for (const n of [2, 3]) if (byNum.has(n)) clearCells(touch(n), (c) => c >= ae && c <= ak);
    }

    const body = [...byNum.values()].sort((a, b) => a.num - b.num).map(renderRow).join("");
    let head = xml.slice(0, start);
    head = head.replace(/<dimension ref="([A-Z]+)(\d+):([A-Z]+)(\d+)"\/>/, (_, c1, r1, c2, r2) =>
        `<dimension ref="${c1}${r1}:${c2}${Math.max(Number(r2), lastRow)}"/>`);
    zip.file(path, head + "<sheetData>" + body + xml.slice(end), { createFolders: false });
    return zip.generateAsync({ type: "uint8array", compression: "DEFLATE", compressionOptions: { level: 6 } });
}
