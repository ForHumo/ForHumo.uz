// joymee-import — joymee scraper chiqargan CSV'ni to'g'ridan-to'g'ri AUS bazasiga import qiladi.
//
// NEGA: scraper CSV'si ~60 MB bo'lishi mumkin; Telegram bot fayl chegarasi 20 MB — ya'ni
// to'liq to'plamni bot orqali import qilib BO'LMAYDI. Bu skript Telegram'ni chetlab o'tib,
// botning aynan o'sha importi (lib/realtor-import.ts) bilan yozadi: e'lon id'lari saqlanadi, mijoz/xodim
// qo'shgani va bitimdagisi o'chmaydi, chala fayl esa bazani o'chirib yubormaydi. Bitta tranzaksiya.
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

const { parseSaleCsv } = await import("../src/lib/realtor-bot");
const { applyImport } = await import("../src/lib/realtor-import");
const { prisma } = await import("../src/lib/prisma");

const data = parseSaleCsv(readFileSync(csvPath, "utf8"));
if (!data) { console.error("sotuv/ijara CSV emas (narx ustuni yo'q)"); process.exit(1); }
if (!data.length) { console.error(`CSV bo'sh yoki faqat sarlavha: ${csvPath}`); process.exit(1); }
console.log(`Manba: ${csvPath} — ${data.length} e'lon`);

const plan = await prisma.$transaction((tx) => applyImport(tx, data), { timeout: 600000, maxWait: 30000 });
if (plan.partial) console.log("DIQQAT: fayl bazadagining yarmidan kichik — faqat yangilandi/qo'shildi, eskilari o'chirilmadi.");

const total = await prisma.realtorListing.count();
const geo = await prisma.realtorListing.count({ where: { lat: { not: null }, lng: { not: null } } });
console.log(`TAYYOR. Yozildi: ${plan.create.length}, almashtirildi/o'chirildi: ${plan.deleteIds.length}. Bazada: ${total}, koordinatali: ${geo}`);
process.exit(0);
