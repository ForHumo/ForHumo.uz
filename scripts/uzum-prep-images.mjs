// Zayler: oq fonda olingan suratlarni Uzum formatiga keltirish.
// C:\For Humo\Uzum Market\01-hom-rasmlar\<papka>\*  →  ...\03-tayyor\<papka>\NN-<nom>.jpg
// Har rasm: aylanish (EXIF) → chetdagi oq bo'shliq kesiladi → 1080x1440 (3:4) oq fon markazida, 6% hoshiya → JPEG 92.
// Ishga tushirish (repo ildizidan):  node scripts/uzum-prep-images.mjs            (hamma papka)
//                                    node scripts/uzum-prep-images.mjs 84847749    (nomida shu bo'lgan papka)
// Allaqachon tayyorlangan (manbadan yangiroq) rasm qayta ishlanmaydi; --force bilan hammasi qaytadan.
import sharp from "sharp";
import { existsSync, mkdirSync, readdirSync, statSync } from "node:fs";
import { basename, extname, join } from "node:path";

const ROOT = "C:/For Humo/Uzum Market";
const SRC = join(ROOT, "01-hom-rasmlar");
const DST = join(ROOT, "03-tayyor");
const W = 1080, H = 1440, MARGIN = 0.06;
const args = process.argv.slice(2);
const force = args.includes("--force");
const filter = args.find((a) => !a.startsWith("--"));

const folders = readdirSync(SRC).filter((d) => statSync(join(SRC, d)).isDirectory() && (!filter || d.includes(filter)));
if (!folders.length) { console.error(`Papka topilmadi: ${filter ?? "(bo'sh)"}`); process.exit(1); }

let ok = 0, skipped = 0, failed = 0;
for (const folder of folders) {
    const files = readdirSync(join(SRC, folder)).filter((f) => /\.(jpe?g|png|webp|heic|heif|tiff?)$/i.test(f)).sort();
    if (!files.length) continue;
    mkdirSync(join(DST, folder), { recursive: true });
    console.log(`\n${folder} (${files.length} ta)`);
    for (const [i, f] of files.entries()) {
        const src = join(SRC, folder, f);
        const out = join(DST, folder, `${String(i + 1).padStart(2, "0")}-${basename(f, extname(f))}.jpg`);
        if (!force && existsSync(out) && statSync(out).mtimeMs > statSync(src).mtimeMs) { skipped++; continue; }
        try {
            const oriented = await sharp(src).rotate().toBuffer();
            // Oq bo'shliqni kesish; butun rasm bir xil bo'lsa (xato) — kesmasdan.
            const trimmed = await sharp(oriented).trim({ background: "#ffffff", threshold: 28 }).toBuffer().catch(() => oriented);
            const inner = await sharp(trimmed)
                .resize(Math.round(W * (1 - 2 * MARGIN)), Math.round(H * (1 - 2 * MARGIN)), { fit: "inside", withoutEnlargement: false })
                .toBuffer();
            await sharp({ create: { width: W, height: H, channels: 3, background: "#ffffff" } })
                .composite([{ input: inner, gravity: "center" }])
                .jpeg({ quality: 92, mozjpeg: true })
                .toFile(out);
            const m = await sharp(out).metadata();
            const kb = Math.round(statSync(out).size / 1024);
            if (m.width !== W || m.height !== H || kb > 5 * 1024) throw new Error(`natija ${m.width}x${m.height}, ${kb} KB`);
            console.log(`  OK  ${basename(out)}  ${W}x${H}  ${kb} KB`);
            ok++;
        } catch (e) {
            console.log(`  XATO ${f}: ${String(e.message ?? e).slice(0, 120)}`);
            failed++;
        }
    }
}
console.log(`\nTayyor: ${ok}, o'tkazildi (oldin tayyor): ${skipped}, xato: ${failed}`);
console.log(`Natija: ${DST}`);
if (failed) process.exit(1);
