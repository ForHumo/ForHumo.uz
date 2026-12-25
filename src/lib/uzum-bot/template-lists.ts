// Uzum shablonidagi ma'lumotnomalar: kategoriyalar (Лист2), brend/mamlakat (Лист3).
import JSZip from "jszip";
import { templateColumns, type TemplateColumn } from "@/lib/zayler/uzum-file";
import { readSheet } from "./xlsx-read";

export type UzumCategory = { id: string; title: string; fullPath: string; hasFilters: boolean };
export type TemplateLists = { categories: UzumCategory[]; brands: string[]; countries: string[]; columns?: TemplateColumn[] };

export async function parseTemplateLists(bytes: Uint8Array): Promise<TemplateLists> {
    const zip = await JSZip.loadAsync(bytes);
    const cats = await readSheet(zip, "Лист2");
    const byId = new Map<string, UzumCategory>();
    const withFilters = new Set<string>();
    for (let r = 1; r < cats.length; r++) {
        const row = cats[r] ?? [];
        const id = (row[0] ?? "").trim();
        if (!id) continue;
        if ((row[3] ?? "").trim()) { withFilters.add(id); continue; }
        if (!byId.has(id)) byId.set(id, { id, title: (row[1] ?? "").trim(), fullPath: (row[2] ?? "").trim(), hasFilters: false });
    }
    for (const id of withFilters) {
        const c = byId.get(id);
        if (c) c.hasFilters = true;
        else {
            const row = cats.find((x) => (x?.[0] ?? "").trim() === id) ?? [];
            byId.set(id, { id, title: (row[1] ?? "").trim(), fullPath: (row[2] ?? "").trim(), hasFilters: true });
        }
    }
    const refs = await readSheet(zip, "Лист3");
    const col = (i: number) => refs.slice(1).map((row) => (row?.[i] ?? "").trim()).filter(Boolean);
    return { categories: [...byId.values()], brands: col(2), countries: col(3), columns: templateColumns(await readSheet(zip, "Лист1")) };
}
