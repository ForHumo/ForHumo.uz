// joymee → AUS "native" CSV scraper (ALOHIDA, mustaqil — hozirgi Browse AI
// scraper'ga tegmaydi). joymee ochiq JSON API'dan tortadi va importCsv kutgan
// native formatli CSV chiqaradi. CSV'ni odatdagidek AUS import orqali yuklaysiz
// (snapshot almashtiriladi: eski e'lonlar o'rniga shu to'plam qo'yiladi).
//
// Ishga tushirish:
//   npx tsx scripts/joymee-scrape.mts [--deal sale|rent|daily] [--max N]
//        [--out path.csv] [--concurrency N] [--delay MS] [--region ID] [--geo-only]
//
// Misollar:
//   npx tsx scripts/joymee-scrape.mts --deal sale --max 50        (tez sinov: 50 ta)
//   npx tsx scripts/joymee-scrape.mts --deal sale                 (barcha sotuv e'lonlari)
//   npx tsx scripts/joymee-scrape.mts --deal rent --geo-only      (faqat koordinatasi borlari)
//
// Sof mantiq (mapping/CSV) src/lib/joymee-scrape.ts da + vitest test bilan qoplangan.

import { mkdirSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
// Dinamik import — repo scriptlarining tsx bilan ishlaydigan patterni:
const { joymeeToRow, toCsv } = await import("../src/lib/joymee-scrape");
type JoymeeDetail = import("../src/lib/joymee-scrape").JoymeeDetail;
type JoymeeRow = import("../src/lib/joymee-scrape").JoymeeRow;

const API = "https://api.joymee.uz/api/v1";
const DEAL: Record<string, number> = { sale: 3, rent: 2, daily: 1 };

function arg(name: string, def?: string): string | undefined {
    const i = process.argv.indexOf(`--${name}`);
    if (i >= 0 && i + 1 < process.argv.length) return process.argv[i + 1];
    return def;
}
function flag(name: string): boolean {
    return process.argv.includes(`--${name}`);
}

const dealName = (arg("deal", "sale") || "sale").toLowerCase();
const dealType = DEAL[dealName];
if (!dealType) { console.error(`Noma'lum --deal: ${dealName} (sale|rent|daily)`); process.exit(1); }
const max = Number(arg("max", "0")) || 0;           // 0 = cheksiz
const concurrency = Math.max(1, Number(arg("concurrency", "4")) || 4);
const delayMs = Math.max(0, Number(arg("delay", "250")) || 250);
const region = arg("region");                        // ixtiyoriy region id
const geoOnly = flag("geo-only");
const out = arg("out", `scripts/joymee-out/joymee-${dealName}.csv`)!;

/** Terminalda bitta qatorda yangilanadi; log faylga (kunlik vazifa) faqat har 5 daqiqada yoziladi. */
let lastLog = 0;
function progress(text: string) {
    if (process.stdout.isTTY) { process.stdout.write(`\r${text}`); return; }
    if (Date.now() - lastLog < 300_000) return;
    lastLog = Date.now();
    console.log(text);
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** null = e'lon yo'q (404). Boshqa xatoda 4 marta urinadi, keyin throw. */
async function getJson<T>(url: string): Promise<T | null> {
    for (let i = 1; ; i++) {
        try {
            const r = await fetch(url, { headers: { accept: "application/json" }, signal: AbortSignal.timeout(20_000) });
            if (r.status === 404) return null;
            if (!r.ok) throw new Error(`HTTP ${r.status}`);
            return (await r.json()) as T;
        } catch (e) {
            if (i >= 4) throw e;
            await sleep(1500 * i);
        }
    }
}

interface ListResp { results?: Array<{ id: number }>; total_pages?: number; total_count?: number }

// 1-bosqich: id'larni ro'yxat sahifalaridan yig'
async function collectIds(): Promise<number[]> {
    const ids: number[] = [];
    const seen = new Set<number>();
    let page = 1;
    let totalPages = Infinity;
    while (page <= totalPages) {
        const q = new URLSearchParams({ deal_type: String(dealType), ordering: "newest", page: String(page) });
        if (region) q.set("region", region);
        const data = await getJson<ListResp>(`${API}/announcement/?${q.toString()}`);
        if (!data || !Array.isArray(data.results) || data.results.length === 0) {
            // Oxirgi sahifalar yo'lda siljishi mumkin; undan erta tugasa ro'yxat chala — import bazani kamaytirib qo'yardi
            if (!Number.isFinite(totalPages) || page < totalPages * 0.98) throw new Error(`ro'yxat chala: ${page}/${totalPages} sahifada uzildi`);
            break;
        }
        if (data.total_pages) totalPages = data.total_pages;
        for (const it of data.results) {
            if (it && typeof it.id === "number" && !seen.has(it.id)) { seen.add(it.id); ids.push(it.id); }
        }
        progress(`  ro'yxat: ${page}/${Number.isFinite(totalPages) ? totalPages : "?"} sahifa, ${ids.length} id`);
        if (max && ids.length >= max) break;
        page++;
        await sleep(delayMs);
    }
    if (process.stdout.isTTY) process.stdout.write("\n");
    return max ? ids.slice(0, max) : ids;
}

// 2-bosqich: har id uchun to'liq detalь (koordinata shu yerda keladi)
async function fetchDetails(ids: number[]): Promise<{ rows: JoymeeRow[]; withGeo: number; errors: number }> {
    const rows: JoymeeRow[] = [];
    let withGeo = 0, errors = 0, done = 0;
    let idx = 0;

    async function worker() {
        while (idx < ids.length) {
            const id = ids[idx++];
            let d: JoymeeDetail | null = null;
            try { d = await getJson<JoymeeDetail>(`${API}/announcement/${id}/`); } catch { errors++; }
            done++;
            if (!d) { /* o'chirilgan yoki xato */ }
            else {
                const hasGeo = d.location?.latitude != null && d.location?.longitude != null;
                if (hasGeo) withGeo++;
                if (!geoOnly || hasGeo) rows.push(joymeeToRow(d));
            }
            if (done % 25 === 0 || done === ids.length) {
                progress(`  detal: ${done}/${ids.length}  (geo: ${withGeo}, xato: ${errors})`);
            }
            await sleep(delayMs);
        }
    }

    await Promise.all(Array.from({ length: Math.min(concurrency, ids.length) }, () => worker()));
    if (process.stdout.isTTY) process.stdout.write("\n");
    return { rows, withGeo, errors };
}

async function main() {
    console.log(`joymee scraper — deal=${dealName} (deal_type=${dealType})${region ? `, region=${region}` : ""}${max ? `, max=${max}` : ""}${geoOnly ? ", faqat-geo" : ""}`);
    const ids = await collectIds();
    if (ids.length === 0) { console.error("Hech qanday e'lon topilmadi."); process.exit(1); }
    const { rows, withGeo, errors } = await fetchDetails(ids);

    // Chala to'plam import qilinsa, bazadagi yaxshi e'lonlar o'chib ketardi — fayl yozilmaydi.
    if (errors > ids.length * 0.02) { console.error(`To'xtatildi: ${errors}/${ids.length} e'lon olinmadi. CSV yozilmadi.`); process.exit(1); }

    const csv = toCsv(rows);
    mkdirSync(dirname(out), { recursive: true });
    writeFileSync(out, "﻿" + csv, "utf8"); // BOM — Excel kirill/lotin to'g'ri ochsin

    const geoPct = rows.length ? Math.round((withGeo / rows.length) * 100) : 0;
    console.log("");
    console.log(`Tayyor: ${rows.length} e'lon → ${out}`);
    console.log(`  koordinatali: ${withGeo} (${geoPct}%)  |  xato (o'tkazib yuborildi): ${errors}`);
    console.log(`  Keyingi qadam: shu CSV'ni AUS import orqali yuklang (native "sotuv" formati — lat/lng avtomatik o'qiladi).`);
}

main().catch((e) => { console.error(e); process.exit(1); });
