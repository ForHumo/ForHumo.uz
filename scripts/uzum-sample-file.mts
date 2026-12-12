// ERTA SINOV: 84847749 uchun 1 qatorli Uzum .xlsm yasaydi (AI'siz, matnlar shu yerda qo'lda).
// Rasmlarni tekshiradi → Vercel Blob'ga yuklaydi → UzumImage yozadi (PROD DB/Blob!) → faylni
// "C:\For Humo\Uzum Market\03-tayyor\84847749-GM-old-kolodka\sinov-<sep>.xlsm" ga saqlaydi.
//
// Ishga tushirish (founder):
//   npx tsx scripts/uzum-sample-file.mts --image "C:\...\1.jpg" --image "C:\...\2.jpg" \
//     --mxik 08708001001000000 --price 650000 --old 800000 --weight 2100 --dims 70x130x180 --sep ","
//   (--suffix -2  — eski arxivlangan SKU bilan to'qnashsa; --template <xlsm> — boshqa shablon)
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { basename, join } from "node:path";

if (existsSync(".env.local")) {
    for (const line of readFileSync(".env.local", "utf8").split(/\r?\n/)) {
        const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
        if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^"(.*)"$/, "$1");
    }
}

const { PrismaClient } = await import("@prisma/client");
const { put } = await import("@vercel/blob");
const { checkImage } = await import("../src/lib/uzum-bot/image-check");
const { buildRow, validateItem, skuCode, IMAGE_PREFIX } = await import("../src/lib/uzum-bot/fields");
const { fillTemplate } = await import("../src/lib/uzum-bot/xlsm-fill");
const { parseTemplateLists } = await import("../src/lib/uzum-bot/template-lists");
type UzumFields = import("../src/lib/uzum-bot/fields").UzumFields;

// --- argumentlar ---
const argv = process.argv.slice(2);
const images: string[] = [];
const opt: Record<string, string> = {};
for (let i = 0; i < argv.length; i++) {
    const k = argv[i];
    if (!k.startsWith("--")) continue;
    const v = argv[++i];
    if (v === undefined) throw new Error(`${k} qiymatsiz`);
    if (k === "--image") images.push(v); else opt[k.slice(2)] = v;
}
const need = ["mxik", "price", "old", "weight", "dims"];
const miss = need.filter((k) => !opt[k]);
if (!images.length || miss.length) {
    console.error(`Yetishmaydi: ${[!images.length ? "--image" : "", ...miss.map((k) => `--${k}`)].filter(Boolean).join(", ")}`);
    process.exit(1);
}
const dims = opt.dims.split(/x/i).map(Number);
if (dims.length !== 3) throw new Error("--dims HxWxL ko'rinishida bo'lsin (mm), masalan 70x130x180");
const sep = opt.sep ?? ",";
const SEP_NAME: Record<string, string> = { ",": "vergul", ";": "nuqtavergul", "\\n": "qator" };
const sepValue = sep === "\\n" ? "\n" : sep;

const TEMPLATE = opt.template ?? "src/lib/uzum-bot/__fixtures__/template.xlsm";
const OUT_DIR = "C:\\For Humo\\Uzum Market\\03-tayyor\\84847749-GM-old-kolodka";

// --- rasmlar: tekshirish (hammasi) → keyin yuklash ---
const bufs = images.map((p) => ({ p, buf: readFileSync(p) }));
const checks = await Promise.all(bufs.map(({ buf }) => checkImage(buf)));
const bad = checks.map((c, i) => (c.ok ? null : `${basename(bufs[i].p)}: ${c.reason}`)).filter(Boolean);
if (bad.length) { console.error("Rasm talabga javob bermaydi:\n" + bad.join("\n")); process.exit(1); }

const prisma = new PrismaClient();
const urls: string[] = [];
for (let i = 0; i < bufs.length; i++) {
    const c = checks[i];
    if (!c.ok) continue;
    const blob = await put(`uzum/sample/84847749-${i + 1}.${c.ext}`, bufs[i].buf, {
        access: "public", contentType: `image/${c.format}`, addRandomSuffix: true,
    });
    const row = await prisma.uzumImage.create({
        data: { blobUrl: blob.url, ext: c.ext, width: c.width, height: c.height, bytes: bufs[i].buf.length },
    });
    urls.push(`${IMAGE_PREFIX}${row.id}.${c.ext}`);
}
await prisma.$disconnect();

// --- maydonlar (qo'lda) ---
const f: UzumFields = {
    article: "84847749", brand: "General Motors (GM)", categoryId: "16614", country: "США",
    nameRu: "Тормозные колодки передние GM 84847749 оригинал",
    nameUz: "GM 84847749 old tormoz kolodkalari, original",
    descRu: "Оригинальные передние тормозные колодки General Motors (GM), артикул 84847749. Заводская упаковка GM Genuine Parts. Перед покупкой сверьте артикул с вашим автомобилем.",
    descUz: "General Motors (GM) original old tormoz kolodkalari, artikul 84847749. GM Genuine Parts zavod qadog'ida. Sotib olishdan oldin artikulni avtomobilingiz bilan solishtiring.",
    shortRu: "Оригинальные передние колодки GM 84847749",
    shortUz: "GM 84847749 original old kolodkalar",
    mxik: opt.mxik, price: Number(opt.price), oldPrice: Number(opt.old),
    weightG: Number(opt.weight), heightMm: dims[0], widthMm: dims[1], lengthMm: dims[2],
    imageUrls: urls, skuSuffix: opt.suffix,
};

const tpl = new Uint8Array(readFileSync(TEMPLATE));
const lists = await parseTemplateLists(tpl);
const errors = validateItem(f, lists);
if (errors.length) { console.error("Maydon xatolari:\n" + errors.join("\n")); process.exit(1); }
const cat = lists.categories.find((c) => c.id === f.categoryId)!;
const row = buildRow(f, cat);
row.T = urls.join(sepValue);

const out = await fillTemplate(tpl, { category: cat, rows: [row] });
mkdirSync(OUT_DIR, { recursive: true });
const outPath = join(OUT_DIR, `sinov-${SEP_NAME[sep] ?? "boshqa"}.xlsm`);
writeFileSync(outPath, out);
console.log(`SKU: ${skuCode(f.brand, f.article, f.skuSuffix)}`);
console.log("Rasm havolalari (brauzerda ochib ko'ring):\n" + urls.join("\n"));
console.log(`Fayl: ${outPath}`);
console.log(`Tekshirish: python -I scripts/uzum-verify.py "${outPath}"`);
