// Huquqim — data/huquq/laws/* qonun matnlarini HuquqLawChunk jadvaliga yuklaydi va embed qiladi.
// Idempotent: bo'laklar upsert qilinadi, faqat embedding'i NULL bo'laklar embed qilinadi.
// Matn o'zgargan bo'lak uchun embedding NULL'ga qaytariladi (qayta embed bo'ladi).
// Ishga tushirish: npx tsx scripts/huquq-ingest.mts
import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";

// .env.local ni yuklash (dotenv yo'q) — ai.ts modul yuklanganda kalitni o'qiydi, shuning uchun import'dan OLDIN.
if (existsSync(".env.local")) {
  for (const line of readFileSync(".env.local", "utf8").split(/\r?\n/)) {
    const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^"(.*)"$/, "$1");
  }
}

const { PrismaClient } = await import("@prisma/client");
const { aiEmbed } = await import("../src/lib/ai");
const { splitArticles } = await import("../src/lib/huquq-chunk");
type LawDocMeta = { code: string; title: string; edition: string; url: string };

const DIR = join("data", "huquq", "laws");
const prisma = new PrismaClient();
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms));

const manifest: LawDocMeta[] = JSON.parse(readFileSync(join(DIR, "manifest.json"), "utf8"));

for (const doc of manifest) {
  const chunks = splitArticles(readFileSync(join(DIR, `${doc.code}.txt`), "utf8"), doc);
  // Paketli upsert (har qator alohida so'rov tarmoqda juda sekin).
  for (let i = 0; i < chunks.length; i += 200) {
    const b = chunks.slice(i, i + 200);
    await prisma.$executeRawUnsafe(
      `INSERT INTO "HuquqLawChunk" (id, "docCode", "docTitle", article, edition, url, text, "updatedAt")
       SELECT u.id, u.dc, u.dt, u.ar, u.ed, u.url, u.tx, now()
       FROM unnest($1::text[], $2::text[], $3::text[], $4::text[], $5::text[], $6::text[], $7::text[])
         AS u(id, dc, dt, ar, ed, url, tx)
       ON CONFLICT (id) DO UPDATE SET
         "docTitle" = EXCLUDED."docTitle", article = EXCLUDED.article, edition = EXCLUDED.edition,
         url = EXCLUDED.url, "updatedAt" = now(),
         embedding = CASE WHEN "HuquqLawChunk".text = EXCLUDED.text THEN "HuquqLawChunk".embedding ELSE NULL END,
         text = EXCLUDED.text`,
      b.map(c => c.id), b.map(c => c.docCode), b.map(c => c.docTitle), b.map(c => c.article),
      b.map(c => c.edition), b.map(c => c.url), b.map(c => c.text),
    );
  }
  // Manbada endi yo'q bo'laklarni o'chirish (modda raqami o'zgargan/olib tashlangan).
  await prisma.$executeRawUnsafe(
    `DELETE FROM "HuquqLawChunk" WHERE "docCode" = $1 AND NOT (id = ANY($2::text[]))`,
    doc.code, chunks.map(c => c.id),
  );
  console.log(`${doc.code}: ${chunks.length} bo'lak yozildi`);
}

const todo = await prisma.$queryRaw<{ id: string; docTitle: string; article: string; text: string }[]>`
  SELECT id, "docTitle", article, text FROM "HuquqLawChunk" WHERE embedding IS NULL`;
console.log(`Embed qilinadi: ${todo.length}`);

let done = 0;
async function worker(queue: typeof todo) {
  for (let item = queue.shift(); item; item = queue.shift()) {
    let vec: number[] | null = null;
    for (let attempt = 0; attempt < 5 && !vec; attempt++) {
      vec = await aiEmbed(`${item.docTitle} ${item.article}-modda. ${item.text}`);
      if (!vec) await sleep(2000);
    }
    if (vec) {
      await prisma.$executeRawUnsafe(`UPDATE "HuquqLawChunk" SET embedding = $1::vector WHERE id = $2`, `[${vec.join(",")}]`, item.id);
    }
    if (++done % 200 === 0) console.log(`  ${done}/${todo.length}`);
  }
}
const queue = [...todo];
await Promise.all(Array.from({ length: 8 }, () => worker(queue)));

const stats = await prisma.$queryRaw<{ docCode: string; n: bigint; nulls: bigint }[]>`
  SELECT "docCode", count(*) AS n, count(*) FILTER (WHERE embedding IS NULL) AS nulls
  FROM "HuquqLawChunk" GROUP BY 1 ORDER BY 1`;
for (const s of stats) console.log(`${s.docCode}: ${s.n} bo'lak`);
console.log(`embedding NULL: ${stats.reduce((a, s) => a + Number(s.nulls), 0)}`);
await prisma.$disconnect();
