// Vaqtinchalik — bir xil koordinatada turgan e'lonlarni sanaydi (faqat o'qish).
import { readFileSync } from "node:fs";
const env = readFileSync(".env.local", "utf8");
for (const line of env.split("\n")) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (!m) continue;
    let v = m[2];
    if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) v = v.slice(1, -1);
    if (!process.env[m[1]]) process.env[m[1]] = v;
}
const { prisma } = await import("../src/lib/prisma");

const geo = await prisma.realtorListing.count({ where: { lat: { not: null }, lng: { not: null } } });
const top = await prisma.realtorListing.groupBy({
    by: ["lat", "lng"],
    where: { lat: { not: null }, lng: { not: null } },
    _count: { _all: true },
    orderBy: { _count: { lat: "desc" } },
    take: 8,
});
console.log(`Koordinatali jami: ${geo}`);
let dup = 0;
for (const t of top) { console.log(`  ${t._count._all}\t@ ${t.lat}, ${t.lng}`); dup += t._count._all; }
console.log(`Yuqori 8 nuqtada: ${dup} (${Math.round((dup / geo) * 100)}%)`);
process.exit(0);
