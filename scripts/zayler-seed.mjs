// Zayler do'koni — birinchi tovar (narxsiz, shuning uchun mijozga ko'rinmaydi). Narx: botda /narx 95231012 <so'm>.
// Ishga tushirish: DATABASE_URL="..." node scripts/zayler-seed.mjs   (qayta ishga tushirish narx/qoldiqqa tegmaydi)
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();
const img = (n) => `/zayler/95231012/${n}.webp`;
const data = {
    name: "Old tormoz kolodkalari", note: "Original GM, komplektda 4 dona", brand: "GM Genuine Parts", category: "tormoz",
    cars: ["Chevrolet Cobalt"], specs: [["O'rni", "Old o'q, ikkala g'ildirak"], ["Komplekt", "4 dona"]],
    images: ["pads4", "pads", "g03", "g06", "g07", "g08"].map(img), cutout: true, sort: 1,
};
const p = await prisma.zaylerProduct.upsert({ where: { article: "95231012" }, create: { article: "95231012", ...data }, update: data });
console.log(`${p.article}: narx ${p.price}, ${p.price > 0 && p.active ? "ko'rinadi" : "yashirin (narx kiriting)"}`);
await prisma.$disconnect();
