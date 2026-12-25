// joymee-import — joymee scraper chiqargan CSV'ni to'g'ridan-to'g'ri AUS bazasiga import qiladi.
//
// NEGA: scraper CSV'si ~60 MB bo'lishi mumkin; Telegram bot fayl chegarasi 20 MB — ya'ni
// to'liq to'plamni bot orqali import qilib BO'LMAYDI. Bu skript Telegram'ni chetlab o'tib,
// botning aynan o'sha `importCsv` sale-mapping mantig'i bilan bazaga yozadi (chunk'lab,
// Postgres parametr chegarasi sababli; hammasi bitta tranzaksiyada — atomik).
//
// ISHLATISH (loyiha ildizidan):
//   npx tsx scripts/joymee-import.mts                         # scripts/joymee-out/joymee-sale.csv
//   npx tsx scripts/joymee-import.mts scripts/joymee-out/joymee-rent.csv
//
// To'liq yangilash oqimi:
//   npx tsx scripts/joymee-scrape.mts --deal sale   # CSV yasaydi
//   npx tsx scripts/joymee-import.mts               # bazaga yozadi
import { readFileSync } from "node:fs";

const csvPath = process.argv[2] || "scripts/joymee-out/joymee-sale.csv";

// .env.local dan DATABASE_URL (prisma importidan OLDIN)
const env = readFileSync(".env.local", "utf8");
for (const line of env.split("\n")) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (!m) continue;
    let v = m[2];
    if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) v = v.slice(1, -1);
    if (!process.env[m[1]]) process.env[m[1]] = v;
}

const { parseCsv } = await import("../src/lib/realtor-bot");
const { prisma } = await import("../src/lib/prisma");

// ── realtor-bot.ts importCsv ichidagi privat yordamchilarning AYNAN nusxasi ──
function num(s?: string): number | null {
    if (!s) return null;
    const cleaned = s.replace(/[^\d.,-]/g, "").replace(/\s/g, "").replace(/,(?=\d{3}\b)/g, "").replace(",", ".");
    const n = parseFloat(cleaned);
    return isFinite(n) ? n : null;
}
function intOrNull(s?: string): number | null {
    const n = num(s);
    return n != null ? Math.round(n) : null;
}
function dateOrNull(s?: string): Date | null {
    const d = s ? new Date(s) : null;
    return d && !Number.isNaN(d.getTime()) ? d : null;
}
function photos(s?: string): string[] {
    if (!s) return [];
    return s.split(/[,;\s]+/).map((u) => u.trim()).filter((u) => /^https?:\/\//.test(u)).slice(0, 10);
}

const text = readFileSync(csvPath, "utf8");
const rows = parseCsv(text);
if (rows.length < 2) { console.error(`CSV bo'sh yoki faqat sarlavha: ${csvPath}`); process.exit(1); }

const h: Record<string, number> = {};
rows[0].forEach((c, i) => { h[c.trim().toLowerCase()] = i; });
const get = (r: string[], k: string) => (h[k] != null ? (r[h[k]] ?? "").trim() : "");

if (!("narx" in h)) { console.error("sale CSV emas (narx ustuni yo'q)"); process.exit(1); }

const body = rows.slice(1);
const data = body.map((r) => ({
    link: get(r, "link") || null,
    propertyType: get(r, "mulk_turi") || null,
    price: num(get(r, "narx") || get(r, "price")),
    currency: get(r, "valyuta") || null,
    rooms: intOrNull(get(r, "xonalar")),
    areaM2: num(get(r, "maydon_m2")),
    floor: get(r, "qavat") || null,
    district: get(r, "tuman") || null,
    addressText: get(r, "manzil_matn") || null,
    lat: num(get(r, "lat")),
    lng: num(get(r, "lng")),
    condition: get(r, "holati") || null,
    description: get(r, "tavsif") || null,
    sellerName: get(r, "sotuvchi_ismi") || null,
    phone: get(r, "telefon") || null,
    postedBy: get(r, "kim") || null,
    photos: photos(get(r, "rasmlar")),
    listedAt: dateOrNull(get(r, "sana")),
}));

const CHUNK = 2000; // 2000 × 18 ustun < Postgres 65535 bind-param chegarasi
const chunks: (typeof data)[] = [];
for (let i = 0; i < data.length; i += CHUNK) chunks.push(data.slice(i, i + CHUNK));
console.log(`Manba: ${csvPath}`);
console.log(`Yoziladi: ${data.length} e'lon, ${chunks.length} bo'lak (chunk=${CHUNK})`);

await prisma.$transaction(async (tx) => {
    const del = await tx.realtorListing.deleteMany({});
    console.log(`O'chirildi (eski snapshot): ${del.count}`);
    let done = 0;
    for (let i = 0; i < chunks.length; i++) {
        const res = await tx.realtorListing.createMany({ data: chunks[i] });
        done += res.count;
        process.stdout.write(`\r  yozildi: ${done}/${data.length} (bo'lak ${i + 1}/${chunks.length})`);
    }
    process.stdout.write("\n");
}, { timeout: 600000, maxWait: 30000 });

const total = await prisma.realtorListing.count();
const geo = await prisma.realtorListing.count({ where: { lat: { not: null }, lng: { not: null } } });
console.log(`\nTAYYOR. Bazada: ${total} e'lon, koordinatali: ${geo}`);
process.exit(0);
