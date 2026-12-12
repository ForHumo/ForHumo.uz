// Montaj → BN bot: tayyor reelni (video + muqova + pasport) botga avtomatik yuboradi.
//
// Ishlatish (montaj sessiyasida):
//   node "C:\Users\abduv\Desktop\ForHumo.uz\scripts\bn-push-reel.mjs" "2026-12-11 GM injektor"
//   (nom berilmasa — Telegram/Video papkasidagi eng oxirgi .json olinadi)
//
// Kerakli fayllar (montaj o'zi chiqaradi — papka tuzilishi O'ZGARTIRILMAYDI):
//   C:\For Humo\Video\Bozor Narxida\Telegram\Video\<nom> (Telegram 1080p).mp4
//   C:\For Humo\Video\Bozor Narxida\Telegram\Video\<nom>.json
//   C:\For Humo\Video\Bozor Narxida\Telegram\Oblojka\<nom> - video oblojka 1080x1920.jpg
//
// Maxfiy kalit + blob token .env.local'dan o'qiladi (ekranga chiqmaydi). Yangi sozlama kerak emas.

import { readFileSync, existsSync, readdirSync } from "fs";
import { join } from "path";
import { createHash } from "crypto";
import { put } from "@vercel/blob";

const env = Object.fromEntries(
    readFileSync(new URL("../.env.local", import.meta.url), "utf8")
        .split(/\r?\n/).filter((l) => /^[A-Z0-9_]+=/.test(l))
        .map((l) => { const i = l.indexOf("="); return [l.slice(0, i), l.slice(i + 1).replace(/^["']|["']$/g, "")]; }),
);
const TOKEN = process.env.BN_ADMIN_BOT_TOKEN || env.BN_ADMIN_BOT_TOKEN;
const BLOB = process.env.BLOB_READ_WRITE_TOKEN || env.BLOB_READ_WRITE_TOKEN;
const BASE = process.env.BN_BASE_URL || env.BN_BASE_URL || "https://www.forhumo.uz";
if (!TOKEN) { console.error("❌ BN_ADMIN_BOT_TOKEN topilmadi (.env.local)"); process.exit(1); }
if (!BLOB) { console.error("❌ BLOB_READ_WRITE_TOKEN topilmadi (.env.local)"); process.exit(1); }

const secret = createHash("sha256").update(`bn-passport:${TOKEN}`).digest("hex").slice(0, 48);

const VIDEO_DIR = "C:\\For Humo\\Video\\Bozor Narxida\\Telegram\\Video";
const COVER_DIR = "C:\\For Humo\\Video\\Bozor Narxida\\Telegram\\Oblojka";

let prefix = process.argv[2];
if (!prefix) {
    if (!existsSync(VIDEO_DIR)) { console.error(`❌ Papka topilmadi: ${VIDEO_DIR}`); process.exit(1); }
    const jsons = readdirSync(VIDEO_DIR).filter((f) => f.toLowerCase().endsWith(".json")).sort();
    if (!jsons.length) { console.error(`❌ ${VIDEO_DIR} ichida pasport .json topilmadi`); process.exit(1); }
    prefix = jsons[jsons.length - 1].replace(/\.json$/i, "");
    console.log(`ℹ️  Nom berilmadi — eng oxirgi reel olinadi: "${prefix}"`);
}

const videoPath = join(VIDEO_DIR, `${prefix} (Telegram 1080p).mp4`);
const passportPath = join(VIDEO_DIR, `${prefix}.json`);
const coverPath = join(COVER_DIR, `${prefix} - video oblojka 1080x1920.jpg`);

if (!existsSync(videoPath)) { console.error(`❌ Video topilmadi:\n   ${videoPath}`); process.exit(1); }
if (!existsSync(passportPath)) { console.error(`❌ Pasport topilmadi:\n   ${passportPath}`); process.exit(1); }

let passport;
try { passport = JSON.parse(readFileSync(passportPath, "utf8")); }
catch (e) { console.error(`❌ Pasportni o'qib bo'lmadi: ${e.message}`); process.exit(1); }
if (!passport.transcript && !passport.facts) { console.error("❌ Pasportda transcript/facts yo'q"); process.exit(1); }

const videoBuf = readFileSync(videoPath);
const mb = (videoBuf.length / 1048576).toFixed(1);
if (videoBuf.length > 55 * 1048576) { console.error(`❌ Video ${mb} MB — 50 MB dan katta (Telegram limiti). "(Telegram 1080p)" nusxasini yuboring.`); process.exit(1); }

const stamp = Date.now();
console.log(`⬆️  Video yuklanmoqda (${mb} MB)...`);
const v = await put(`bn-reel/${stamp}-video.mp4`, videoBuf, { access: "public", token: BLOB, contentType: "video/mp4" });

let coverUrl = null;
if (existsSync(coverPath)) {
    console.log("⬆️  Muqova yuklanmoqda...");
    const c = await put(`bn-reel/${stamp}-cover.jpg`, readFileSync(coverPath), { access: "public", token: BLOB, contentType: "image/jpeg" });
    coverUrl = c.url;
} else {
    console.log("ℹ️  Muqova topilmadi — videosiz muqova chiqadi.");
}

console.log("📨 Botga yuborilmoqda...");
const resp = await fetch(`${BASE}/api/bn/video-passport`, {
    method: "POST",
    headers: { "content-type": "application/json", "x-bn-secret": secret },
    body: JSON.stringify({ videoUrl: v.url, coverUrl, passport }),
});
const out = await resp.json().catch(() => ({}));
if (resp.ok && out.ok) {
    console.log(`✅ Tayyor! Bot sizga Telegram'da reel + post matnini yubordi (ko'rib, link/navbat/hozir chiqarishni tanlang).`);
} else {
    console.error(`❌ Xato (${resp.status}): ${out.error || JSON.stringify(out)}`);
    process.exit(1);
}
