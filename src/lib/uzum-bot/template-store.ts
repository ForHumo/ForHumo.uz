// Faol Uzum shabloni: Blob'dagi fayl + ro'yxatlar. Bot ham, Mini App boshqaruvi ham shu yerdan oladi.
import { put } from "@vercel/blob";
import type { UzumTemplate } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { parseTemplateLists, type TemplateLists } from "./template-lists";

const listsCache = new Map<string, TemplateLists>();

export async function activeTemplate(): Promise<{ tpl: UzumTemplate; lists: TemplateLists } | null> {
    const tpl = await prisma.uzumTemplate.findFirst({ orderBy: { uploadedAt: "desc" } });
    if (!tpl) return null;
    let lists = listsCache.get(tpl.id);
    if (!lists) {
        const r = await fetch(tpl.listsUrl);
        if (!r.ok) return null;
        lists = (await r.json()) as TemplateLists;
        listsCache.set(tpl.id, lists);
    }
    return { tpl, lists };
}

export async function storeTemplate(buf: Buffer, lists: TemplateLists): Promise<void> {
    const stamp = Date.now();
    const file = await put(`uzum/template/${stamp}.xlsm`, buf, { access: "public", addRandomSuffix: true });
    const json = await put(`uzum/template/${stamp}-lists.json`, JSON.stringify(lists), { access: "public", addRandomSuffix: true, contentType: "application/json" });
    const tpl = await prisma.uzumTemplate.create({ data: { blobUrl: file.url, listsUrl: json.url } });
    listsCache.set(tpl.id, lists);
}

/** Boshqaruv formasi uchun: sana, ustunlar, brend va mamlakatlar. */
export async function templateInfo() {
    const t = await activeTemplate();
    if (!t) return null;
    if (!t.lists.columns) { // 2026-12-25 dan oldin saqlangan shablonda ustunlar yozilmagan
        const r = await fetch(t.tpl.blobUrl);
        t.lists.columns = r.ok ? (await parseTemplateLists(new Uint8Array(await r.arrayBuffer()))).columns : [];
    }
    return { date: t.tpl.uploadedAt.toISOString(), columns: t.lists.columns ?? [], brands: t.lists.brands, countries: t.lists.countries };
}
