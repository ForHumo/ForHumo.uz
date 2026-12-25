import { beforeEach, describe, expect, it, vi } from "vitest";

const db = vi.hoisted(() => ({ rows: [] as Record<string, unknown>[], created: [] as Record<string, unknown>[][], updated: [] as unknown[] }));
vi.mock("@/lib/realtor-bot", () => ({ typeFromTitle: () => null, roomsFromTitle: () => null, areaFromTitle: () => null }));
vi.mock("@/lib/prisma", () => ({
    prisma: {
        realtorListing: {
            findMany: async (q: { where?: { sourceId?: { in?: string[] } } }) => (q.where?.sourceId?.in ? [] : db.rows),
            createMany: async ({ data }: { data: Record<string, unknown>[] }) => { db.created.push(data); return { count: data.length }; },
            update: async (u: unknown) => { db.updated.push(u); return {}; },
        },
    },
}));
import { scrapeNewPartials } from "./realtor-scrape";

const item = (id: number, price = "100") => ({ id, title: "uy", address_line: "город Ташкент, Юнусабадский район, улица X", pricing: { price, currency_display: "y.e" } });
const known = (n: number, o = {}) => ({ id: `k${n}`, sourceId: null, link: `https://joymee.uz/announcements/${n}`, price: 100, currency: "y.e", ...o });
/** pages[oqim][sahifa-1] */
function api(pages: Record<string, unknown[][]>) {
    return vi.fn(async (url: string) => {
        const q = new URL(url).searchParams;
        const results = pages[`${q.get("deal_type")}-${q.get("region")}`]?.[Number(q.get("page")) - 1] ?? [];
        return { ok: true, json: async () => ({ results }) };
    });
}
beforeEach(() => { db.rows = []; db.created = []; db.updated = []; });

describe("scrapeNewPartials", () => {
    it("import qilingan e'lonni havolasidan taniydi: takror yozmaydi va to'xtaydi", async () => {
        db.rows = [known(1), known(2), known(3)];
        const f = api({ "3-59": [[item(9), item(1)], [item(2)], [item(3)], [item(4)]] });
        vi.stubGlobal("fetch", f);
        await scrapeNewPartials({ region: 59, streams: [["SALE", 3]] });
        expect(db.created.flat().map((r) => r.sourceId)).toEqual(["9"]);
        expect(f).toHaveBeenCalledTimes(3); // ikki tanish sahifadan keyin to'xtadi
    });
    it("havola import bilan bir xil ko'rinishda, tuman o'zbekcha yoziladi", async () => {
        vi.stubGlobal("fetch", api({ "3-59": [[item(9)]] }));
        await scrapeNewPartials({ region: 59, streams: [["SALE", 3]] });
        expect(db.created[0][0]).toMatchObject({ link: "https://joymee.uz/announcements/9", district: "Yunusobod tumani" });
    });
    it("har oqim alohida saqlanadi — vaqt tugasa ham topilgani yo'qolmaydi", async () => {
        vi.stubGlobal("fetch", api({ "3-59": [[item(1)]], "2-59": [[item(2)]] }));
        await scrapeNewPartials({ region: 59 });
        expect(db.created).toHaveLength(2);
    });
    it("vaqt byudjeti tugagan bo'lsa yangi sahifa so'ralmaydi", async () => {
        const f = api({ "3-59": [[item(1)]] });
        vi.stubGlobal("fetch", f);
        await scrapeNewPartials({ region: 59, deadline: Date.now() - 1 });
        expect(f).not.toHaveBeenCalled();
    });
    it("valyutasi almashgan narx 'tushdi' deb hisoblanmaydi", async () => {
        db.rows = [known(1, { price: 900_000_000, currency: "so'm" }), known(2)];
        vi.stubGlobal("fetch", api({ "3-59": [[item(1), item(2, "80")]] }));
        await scrapeNewPartials({ region: 59, streams: [["SALE", 3]] });
        expect(db.updated).toHaveLength(1);
        expect(db.updated[0]).toMatchObject({ where: { id: "k2" }, data: { prevPrice: 100, price: 80 } });
    });
});
