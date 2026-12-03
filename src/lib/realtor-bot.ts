// Rieltor bot — yordamchilar: Telegram API, oq ro'yxat, CSV import (snapshot
// almashtirish), kunlik hisobot formati. Webhook va cron shularni ishlatadi.
// Public UI yo'q; faqat REALTOR_BOT_ALLOWED_IDS dagi 2-3 kishi.

import { prisma } from "@/lib/prisma";
import { findMatches, scoreMatch, type Match } from "@/lib/realtor-match";
import { aiText, aiAvailable } from "@/lib/ai";
import { Prisma, type RealtorListing, type RealtorBuyer } from "@prisma/client";

const TOKEN = process.env.REALTOR_BOT_TOKEN;

// ── Oq ro'yxat (REALTOR_BOT_ALLOWED_IDS="111,222,333") ──
export function allowedIds(): string[] {
    return (process.env.REALTOR_BOT_ALLOWED_IDS || "")
        .split(",").map((s) => s.trim()).filter(Boolean);
}
export function isAllowed(id: number | string): boolean {
    return allowedIds().includes(String(id));
}

// ── Rollar: admin > rieltor > mijoz. Rieltorlar DINAMIK (DB) + env fallback. ──
// Super-admin: REALTOR_BOT_ADMIN_IDS; bo'lmasa hozirgi oq ro'yxat (ALLOWED_IDS) admin bo'ladi
// (xizmat darhol ishlashi uchun). Faqat o'zingiz admin bo'lishingiz uchun Vercel env'ga
// REALTOR_BOT_ADMIN_IDS=<sizning_id> qo'ying.
export type Role = "admin" | "realtor" | "client";
export function adminIds(): string[] {
    const a = (process.env.REALTOR_BOT_ADMIN_IDS || "").split(",").map((s) => s.trim()).filter(Boolean);
    return a.length ? a : allowedIds();
}
export async function resolveRole(id: number | string): Promise<Role> {
    const sid = String(id);
    if (adminIds().includes(sid)) return "admin";
    let agent: { active: boolean; role: string } | null = null;
    try { agent = await prisma.realtorAgent.findUnique({ where: { telegramId: sid }, select: { active: true, role: true } }); } catch { /* DB yo'q → env fallback */ }
    if (agent?.active && agent.role === "admin") return "admin";
    if (allowedIds().includes(sid)) return "realtor";
    if (agent?.active) return "realtor";
    return "client";
}
export async function isRealtor(id: number | string): Promise<boolean> {
    const r = await resolveRole(id);
    return r === "admin" || r === "realtor";
}

// Telegramdan foydalanuvchi ism/username'ni oladi (rieltor qo'shganda zaxira nom uchun).
async function fetchTgName(id: string): Promise<{ name: string | null; username: string | null }> {
    const r = await tg("getChat", { chat_id: id }) as { ok?: boolean; result?: { first_name?: string; last_name?: string; username?: string } } | null;
    const u = r?.result;
    if (!u) return { name: null, username: null };
    const name = [u.first_name, u.last_name].filter(Boolean).join(" ") || null;
    return { name, username: u.username || null };
}

// Rieltorlar ro'yxati (admin ko'radi) — env (doimiy) + DB (dinamik).
export async function buildAgentList(): Promise<string> {
    const agents = await prisma.realtorAgent.findMany({ where: { active: true }, orderBy: { addedAt: "asc" } });
    const envIds = allowedIds();
    const admins = adminIds();
    const lines: string[] = [];
    for (const id of envIds) {
        lines.push(`• <code>${id}</code> — ${admins.includes(id) ? "👑 admin" : "rieltor"} <i>(doimiy)</i>`);
    }
    for (const a of agents) {
        if (envIds.includes(a.telegramId)) continue; // env bilan dublikat bo'lmasin
        const nm = a.name || a.tgName || (a.username ? "@" + a.username : a.telegramId);
        const uname = a.username ? ` (@${esc(a.username)})` : "";
        const crown = a.role === "admin" ? "👑 " : "";
        lines.push(`• <code>${a.telegramId}</code> — ${crown}${esc(nm)}${uname}`);
    }
    const body = lines.length ? lines.join("\n") : "— hali rieltor yo'q —";
    return `👥 <b>Rieltorlar ro'yxati</b>\n${body}\n\n` +
        `➕ Qo'shish: <code>/rieltor_qoshish ID Ism Familiya</code>\n` +
        `➖ Chiqarish: <code>/rieltor_chiqar ID</code>\n` +
        `<i>«doimiy» — Vercel env orqali; ularni env'dan olib tashlanadi.</i>`;
}

// Admin buyruqlari. Admin bo'lmasa chaqirilmaydi. Qaytaradi: true = buyruq ushlandi.
export async function handleAdminCommand(text: string, chatId: number, adminId: number): Promise<boolean> {
    const addM = text.match(/^\/rieltor_qoshish(?:@\w+)?\s+(\d{3,})\s*([\s\S]*)$/);
    if (addM) {
        const tid = addM[1];
        const label = (addM[2] || "").trim() || null;
        const tgn = await fetchTgName(tid);
        await prisma.realtorAgent.upsert({
            where: { telegramId: tid },
            create: { telegramId: tid, name: label, tgName: tgn.name, username: tgn.username, role: "realtor", active: true, addedBy: String(adminId) },
            update: { active: true, role: "realtor", tgName: tgn.name, username: tgn.username, ...(label ? { name: label } : {}) },
        });
        const shown = label || tgn.name || (tgn.username ? "@" + tgn.username : tid);
        await sendMessage(chatId, `✅ Rieltor qo'shildi: <b>${esc(shown)}</b> (<code>${tid}</code>).`);
        await tg("sendMessage", { chat_id: tid, text: "✅ Sizga rieltor huquqi berildi. /start bilan boshlang.", parse_mode: "HTML" });
        return true;
    }
    if (/^\/rieltor_qoshish\b/.test(text)) {
        await sendMessage(chatId, "Foydalanish: <code>/rieltor_qoshish 123456789 Ism Familiya</code>\nIsm yozmasangiz Telegram ismi olinadi. ID'ni bilmasangiz — o'sha odam botga <b>/myid</b> yozsa chiqadi.");
        return true;
    }
    const delM = text.match(/^\/rieltor_chiqar(?:@\w+)?\s+(\d{3,})/);
    if (delM) {
        const tid = delM[1];
        if (allowedIds().includes(tid)) {
            await sendMessage(chatId, `⚠️ <code>${tid}</code> — doimiy (env) rieltor. Uni Vercel'da REALTOR_BOT_ALLOWED_IDS'dan olib tashlang.`);
            return true;
        }
        try {
            await prisma.realtorAgent.update({ where: { telegramId: tid }, data: { active: false } });
            await sendMessage(chatId, `✅ Rieltor chiqarildi: <code>${tid}</code>.`);
        } catch {
            await sendMessage(chatId, `Bu ID ro'yxatda topilmadi.`);
        }
        return true;
    }
    if (/^\/rieltor_chiqar\b/.test(text)) {
        await sendMessage(chatId, "Foydalanish: <code>/rieltor_chiqar 123456789</code>");
        return true;
    }
    if (/^\/rieltorlar\b/.test(text)) {
        await sendMessage(chatId, await buildAgentList());
        return true;
    }
    return false;
}

// ── Telegram API ──
export async function tg(method: string, body: Record<string, unknown>): Promise<unknown> {
    if (!TOKEN) return null;
    try {
        const r = await fetch(`https://api.telegram.org/bot${TOKEN}/${method}`, {
            method: "POST", headers: { "Content-Type": "application/json" },
            body: JSON.stringify(body),
        });
        return await r.json().catch(() => null);
    } catch { return null; }
}
export async function sendMessage(chatId: number | string, text: string) {
    // Telegram 4096 belgi cheklovi — uzun bo'lsa bo'laklaymiz
    const chunks = splitText(text, 4000);
    for (const c of chunks) {
        await tg("sendMessage", { chat_id: chatId, text: c, parse_mode: "HTML", disable_web_page_preview: true });
    }
}
function splitText(text: string, max: number): string[] {
    if (text.length <= max) return [text];
    const out: string[] = [];
    let buf = "";
    for (const line of text.split("\n")) {
        if ((buf + line + "\n").length > max) { if (buf) out.push(buf); buf = ""; }
        buf += line + "\n";
    }
    if (buf) out.push(buf);
    return out;
}

// Telegram'ga yuborilgan hujjatni (CSV) yuklab olish
export async function downloadFile(fileId: string): Promise<string | null> {
    if (!TOKEN) return null;
    const info = await tg("getFile", { file_id: fileId }) as { ok?: boolean; result?: { file_path?: string } } | null;
    const path = info?.result?.file_path;
    if (!path) return null;
    try {
        const r = await fetch(`https://api.telegram.org/file/bot${TOKEN}/${path}`);
        return await r.text();
    } catch { return null; }
}

// ── Qo'llanma (/manual) — rieltor kerak bo'lganda o'qib o'rganadi. sendMessage 4000 belgida o'zi bo'laklaydi. ──
export const MANUAL =
    "📖 <b>Rieltor bot — qo'llanma</b>\n\n" +
    "Bu bot Joymee.uz'dagi e'lonlarni sizning xaridorlaringizga avtomatik moslashtiradi. Har kuni soat <b>09:00</b>da yangi mos juftliklar o'zi keladi — alohida so'rash shart emas. Quyida hammasi sodda tushuntirilgan.\n\n" +
    "━━━━━━━━━━━━━━━\n" +
    "<b>1. BUYRUQLAR</b>\n\n" +
    "/report — hozirgi barcha mos juftliklar (tugmali kartalar)\n" +
    "/bitimlar — ustida ishlayotgan faol bitimlaringiz\n" +
    "/yangilash — Joymee'dan hoziroq yangi e'lon tortib olish (09:00ni kutmasdan)\n" +
    "/sellers — bazadagi sotuvchilar (e'lonlar) ro'yxati\n" +
    "/buyers — bazadagi xaridorlar ro'yxati\n" +
    "/stats — nechta e'lon va xaridor borligi\n" +
    "/manual — shu qo'llanma\n\n" +
    "━━━━━━━━━━━━━━━\n" +
    "<b>2. MOS JUFTLIK KARTASINI O'QISH</b>\n\n" +
    "Har bir karta bitta e'lon + unga mos xaridorni ko'rsatadi. Masalan:\n\n" +
    "🏢 <b>kvartira · Chilonzor</b> · 🔑 ijara\n" +
    "💰 5 000 000 so'm/oy 📉 <s>6 000 000 so'm</s> · 3 xona · 72 m² · 5 qavat\n" +
    "Sotuvchi: 👤 Ali · 📞 +998901234567 · 🔗 e'lon\n" +
    "🟢 Xaridor: Vali · byudjet 4 000 000–6 000 000 so'm/oy · 📞 +998907654321\n" +
    "Mos: tuman, narx, xona\n" +
    "Holat: 🆕 Yangi\n\n" +
    "<b>Belgilar ma'nosi:</b>\n" +
    "🏢 kvartira · 🏠 uy/hovli · 🏬 tijorat/ofis · 🏞 yer\n" +
    "🔑 ijara — bu belgi bo'lmasa e'lon <b>sotuv</b>\n" +
    "/oy — ijara narxi oyiga\n" +
    "📉 <s>eski narx</s> — narx tushgan (chizilgani eski narx)\n" +
    "💰 — narx\n" +
    "👤 sotuvchi ismi · 📞 telefon · 🔗 Joymee'dagi e'lon\n" +
    "📞 telefonga <b>bossangiz — nusxalanadi</b> (qo'lda yozib o'tirmang)\n" +
    "🟢 juda mos (hamma mezon) · 🟡 yaxshi mos · 🔵 qisman mos\n" +
    "Mos: … — nega mos kelgani (tuman/narx/xona/maydon/tur)\n" +
    "Holat: … — bitim qaysi bosqichda\n\n" +
    "━━━━━━━━━━━━━━━\n" +
    "<b>3. KARTA TUGMALARI (bitimni yuritish)</b>\n\n" +
    "Har kartada 5 tugma. Mijoz bilan ishni yuritganingiz sari bosib boring:\n\n" +
    "📞 <b>Bog'landim</b> — xaridorga qo'ng'iroq qildingiz\n" +
    "👁 <b>Ko'rsatuv</b> — obyektni ko'rsatishga chiqdingiz\n" +
    "🤝 <b>Kelishildi</b> — tomonlar kelishib oldi\n" +
    "✅ <b>Yopildi</b> — bitim muvaffaqiyatli tugadi\n" +
    "❌ <b>Mos emas</b> — bu juftlik to'g'ri kelmadi\n" +
    "✍️ <b>Murojaat yoz</b> — AI shu mijozga yuboriladigan tayyor xabar matnini yozib beradi. Siz <b>Ruxsat</b> (nusxalab yuboraman), <b>Qayta yoz</b> yoki <b>Bekor</b> ni tanlaysiz. Matn ustiga bossangiz nusxalanadi.\n\n" +
    "Tugmani bossangiz holat darhol saqlanadi va kartada yangilanadi.\n" +
    "⚠️ <b>Yopildi</b> yoki <b>Mos emas</b> qilsangiz — bu juftlik keyingi hisobotlarda boshqa ko'rinmaydi (ish tugagan, ro'yxatni bandqilmaydi).\n\n" +
    "━━━━━━━━━━━━━━━\n" +
    "<b>4. FAOL BITIMLAR (/bitimlar)</b>\n\n" +
    "/bitimlar faqat ustida ishlayotgan juftliklarni ko'rsatadi: <b>Bog'lanilgan</b>, <b>Ko'rsatuv</b> va <b>Kelishilgan</b> bosqichidagilar. Yopilgan yoki mos emas qilinganlari bu yerda yo'q. Shunday qilib qaysi mijoz qaysi bosqichda ekanini bir qarashda ko'rasiz.\n\n" +
    "━━━━━━━━━━━━━━━\n" +
    "<b>5. O'Z XARIDORLARINGIZNI QO'SHISH (CSV)</b>\n\n" +
    "Joymee xaridorlaridan tashqari o'z mijozlaringizni ham qo'shsangiz bo'ladi. Ro'yxatni CSV fayl qilib shu chatga tashlang — bot avtomatik o'qiydi va darhol mos juftliklar hisobotini qaytaradi. Eski CSV xaridorlaringiz yangisi bilan almashadi (Joymee xaridorlariga tegmaydi).\n\n" +
    "CSV sarlavha (birinchi) qatorida shu ustunlar bo'lsin:\n" +
    "<code>ismi, telefon, byudjet_min, byudjet_max, valyuta, tuman, xonalar, mulk_turi, maydon_min, maydon_max, izoh</code>\n\n" +
    "━━━━━━━━━━━━━━━\n" +
    "<b>6. BOT NIMANI KUZATADI</b>\n\n" +
    "• Sotuv e'lonlari\n" +
    "• Oylik ijara e'lonlari (🔑)\n" +
    "• Toshkent shahri + Toshkent viloyati\n" +
    "• Narxi tushgan e'lonlar (📉)\n\n" +
    "━━━━━━━━━━━━━━━\n" +
    "<b>MASLAHAT</b>\n" +
    "• Botga oddiy savol yozsangiz — AI joriy ma'lumot ustida javob beradi (masalan: \"Chilonzorda 60 mln gacha 2 xona bor nima?\" yoki \"shu mijozga murojaat yoz\").\n" +
    "• Yangi mos juftliklar har kuni 09:00da o'zi keladi.\n" +
    "• Tezroq ko'rmoqchi bo'lsangiz /yangilash bosing.\n" +
    "• Biror mezon juda qattiq yoki yumshoq tuyulsa — ayting, sozlab beramiz.";

// ── CSV parser (tirnoqli maydon, ichki vergul/qator) ──
export function parseCsv(text: string): string[][] {
    const rows: string[][] = [];
    let row: string[] = [];
    let field = "";
    let inQuotes = false;
    const src = text.replace(/\r\n/g, "\n").replace(/\r/g, "\n");
    for (let i = 0; i < src.length; i++) {
        const ch = src[i];
        if (inQuotes) {
            if (ch === '"') {
                if (src[i + 1] === '"') { field += '"'; i++; }
                else inQuotes = false;
            } else field += ch;
        } else if (ch === '"') inQuotes = true;
        else if (ch === ",") { row.push(field); field = ""; }
        else if (ch === "\n") { row.push(field); rows.push(row); row = []; field = ""; }
        else field += ch;
    }
    if (field.length || row.length) { row.push(field); rows.push(row); }
    return rows.filter((r) => r.some((c) => c.trim() !== ""));
}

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
function photos(s?: string): string[] {
    if (!s) return [];
    return s.split(/[,;\s]+/).map((u) => u.trim()).filter((u) => /^https?:\/\//.test(u)).slice(0, 10);
}

// ── Browse AI eksport yordamchilari (Title/Address/Price matnidan ajratish) ──
function currencyFromText(s?: string): string | null {
    if (!s) return null;
    if (/y\.?\s*e|у\.?\s*е|usd|\$|dollar|доллар/i.test(s)) return "y.e";
    if (/so'?m|сум|uzs|сўм/i.test(s)) return "so'm";
    return null;
}
export function typeFromTitle(t?: string): string | null {
    const k = (t || "").toLowerCase();
    if (/kvartira|kvartera|квартир|apartment|xonali|хонали|комнатн/.test(k)) return "kvartira";
    if (/kottej|коттедж|dala hovli|hovli|house|\bдом\b|\buy\b|dacha|дача|taunhaus|таунхаус/.test(k)) return "uy";
    if (/ofis|office|офис|tijorat|kommer|коммер|магазин|do'?kon|склад|ombor|biznes|бизнес|здание|\bbino\b/.test(k)) return "tijorat";
    if (/yer\s*maydon|yer\s*uchast|uchastka|участок|\byer\b|землю|земел|tomorqa/.test(k)) return "yer";
    return null;
}
export function roomsFromTitle(t?: string): number | null {
    const k = t || "";
    const m1 = k.match(/(\d+)\s*\/\s*\d+\s*\/\s*\d+/);      // 2/2/4 (xona/qavat/jami qavat)
    if (m1) { const n = parseInt(m1[1], 10); if (n >= 1 && n <= 9) return n; }
    const m2 = k.match(/(\d+)\s*-?\s*(xonali|хонали|комнатн|комн|xona)/i);
    if (m2) { const n = parseInt(m2[1], 10); if (n >= 1 && n <= 9) return n; }
    return null;
}
export function areaFromTitle(t?: string): number | null {
    const m = (t || "").match(/(\d{2,4})\s*(m2|м2|m²|kv\.?\s*m|кв\.?\s*м)/i);
    return m ? parseInt(m[1], 10) : null;
}
export function lastSegment(addr?: string): string {
    if (!addr) return "";
    const parts = addr.split(",").map((s) => s.trim()).filter(Boolean);
    return parts.length ? parts[parts.length - 1] : addr.trim();
}

// Header → index map (nom bo'yicha o'qish; ustun tartibi muhim emas)
function headerMap(header: string[]): Record<string, number> {
    const m: Record<string, number> = {};
    header.forEach((h, i) => { m[h.trim().toLowerCase()] = i; });
    return m;
}

// Snapshot almashtirishni konkurent yuklashga bardoshli qiladi — ikki CSV
// deyarli bir vaqtda kelsa ham natija ARALASHMAYDI (bittasi to'liq yutadi).
async function withSerializableRetry(fn: (tx: Prisma.TransactionClient) => Promise<void>): Promise<void> {
    for (let attempt = 0; ; attempt++) {
        try {
            await prisma.$transaction(fn, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
            return;
        } catch (e) {
            const code = (e as { code?: string })?.code;
            if ((code === "P2034" || code === "P2028") && attempt < 3) continue; // serializatsiya ziddiyati → qayta urin
            throw e;
        }
    }
}

export interface ImportResult { kind: "sale" | "buyer" | "unknown"; count: number }

// CSV matnini import qiladi — turini header'dan aniqlaydi, snapshot'ni ALMASHTIRADI.
export async function importCsv(text: string): Promise<ImportResult> {
    const rows = parseCsv(text);
    if (rows.length < 2) return { kind: "unknown", count: 0 };
    const h = headerMap(rows[0]);
    const body = rows.slice(1);
    const get = (r: string[], key: string) => (h[key] != null ? (r[h[key]] ?? "").trim() : "");

    // Browse AI joymee eksporti (ustunlar: Title, Price, Address, Seller, Listing Url, Cover Image...)
    // Bizning native formatda "mulk_turi" bo'ladi; Browse AI'da yo'q — shu bilan ajratiladi.
    const isBrowseAiSale = "title" in h && "price" in h && "address" in h
        && !("mulk_turi" in h) && !("byudjet_min" in h);
    if (isBrowseAiSale) {
        const data = body.map((r) => {
            const priceStr = get(r, "price");
            const title = get(r, "title");
            const addr = get(r, "address");
            const cover = get(r, "cover image") || get(r, "cover_image");
            return {
                link: get(r, "listing url") || get(r, "listing_url") || get(r, "origin url") || null,
                propertyType: typeFromTitle(title),
                price: num(priceStr),
                currency: currencyFromText(priceStr),
                rooms: roomsFromTitle(title),
                areaM2: areaFromTitle(title),
                floor: null,
                district: lastSegment(addr) || null,
                addressText: addr || null,
                lat: null,
                lng: null,
                condition: null,
                description: title || null,
                sellerName: get(r, "seller") || null,
                phone: get(r, "phone") || get(r, "телефон") || get(r, "telefon") || get(r, "tel") || null,
                postedBy: null,
                photos: cover && /^https?:\/\//.test(cover) ? [cover] : [],
            };
        });
        await withSerializableRetry(async (tx) => {
            await tx.realtorListing.deleteMany({});
            await tx.realtorListing.createMany({ data });
        });
        return { kind: "sale", count: data.length };
    }

    const isBuyer = "byudjet_min" in h || "budget_min" in h;
    const isSale = "narx" in h || "price" in h;

    if (isBuyer) {
        const data = body.map((r) => ({
            link: get(r, "link") || null,
            propertyType: get(r, "mulk_turi") || null,
            budgetMin: num(get(r, "byudjet_min") || get(r, "budget_min")),
            budgetMax: num(get(r, "byudjet_max") || get(r, "budget_max")),
            currency: get(r, "valyuta") || null,
            rooms: intOrNull(get(r, "xonalar")),
            areaMin: num(get(r, "maydon_min")),
            areaMax: num(get(r, "maydon_max")),
            district: get(r, "tuman") || null,
            addressText: get(r, "manzil_matn") || null,
            phone: get(r, "telefon") || null,
            name: get(r, "ismi") || null,
            note: get(r, "izoh") || null,
        }));
        await withSerializableRetry(async (tx) => {
            await tx.realtorBuyer.deleteMany({ where: { sourceId: null, telegramChatId: null } }); // faqat CSV mijozlar; Joymee (sourceId) va Telegram obunachilar (telegramChatId) qoladi
            await tx.realtorBuyer.createMany({ data });
        });
        return { kind: "buyer", count: data.length };
    }

    if (isSale) {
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
        }));
        await withSerializableRetry(async (tx) => {
            await tx.realtorListing.deleteMany({});
            await tx.realtorListing.createMany({ data });
        });
        return { kind: "sale", count: data.length };
    }

    return { kind: "unknown", count: 0 };
}

// ── Hisobot formati ──
function money(v: number | null, cur?: string | null): string {
    if (v == null) return "—";
    return `${v.toLocaleString("en-US").replace(/,/g, " ")} ${cur || ""}`.trim();
}
function esc(s?: string | null): string {
    return (s || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

// ── Hisobot formati (emoji FAQAT shu ichki botда — oson ajratish uchun) ──
function typeIcon(t?: string | null): string {
    const k = (t || "").toLowerCase();
    if (/kvartira|kvartera|apartment|flat|кварт/.test(k)) return "🏢";
    if (/tijorat|kommer|commercial|ofis|office|коммер|офис/.test(k)) return "🏬";
    if (/\buy\b|hovli|house|\bdom\b|дом|ҳовли|ховли/.test(k)) return "🏠";
    if (/yer|uchastka|land|plot|участ/.test(k)) return "🏞";
    return "🏘";
}
// Mos-kuch belgisi: 4/4 yashil, 3/4 sariq, 2/4 ko'k
function strengthDot(score: number): string {
    if (score >= 1) return "🟢";
    if (score >= 0.75) return "🟡";
    return "🔵";
}

// Bitta e'lon sarlavhasi
function listingHead(l: RealtorListing, i: number): string {
    const bits = [`💰 ${money(l.price, l.currency)}`];
    if (l.rooms != null) bits.push(`${l.rooms} xona`);
    if (l.areaM2 != null) bits.push(`${l.areaM2} m²`);
    if (l.floor) bits.push(`${esc(l.floor)} qavat`);
    if (l.sellerName) bits.push(`👤 ${esc(l.sellerName)}`);
    if (l.phone) bits.push(`📞 ${esc(l.phone)}`);
    if (l.link) bits.push(`🔗 <a href="${esc(l.link)}">link</a>`);
    if (l.photos?.length) bits.push(`🖼 ${l.photos.length}`);
    return `${typeIcon(l.propertyType)} <b>${i}. ${esc(l.propertyType || "mulk")} · ${esc(l.district || "")}</b>\n` +
        bits.join(" · ");
}

// /sellers — sotuvchi (e'lon) ma'lumotini tashlaydi (AI'siz, oddiy ro'yxat). So'nggi N ta.
export async function buildSellersDump(limit = 30): Promise<string> {
    const total = await prisma.realtorListing.count();
    if (!total) return "🏠 Sotuvchi (e'lon) yo'q. Kunlik yig'ish 09:00da avtomatik ishlaydi.";
    const rows = await prisma.realtorListing.findMany({ orderBy: { listedAt: "desc" }, take: limit });
    const head = `🏠 <b>Sotuvchilar (e'lonlar): ${total} ta</b> — so'nggi ${rows.length}:\n`;
    const body = rows.map((l, i) => {
        const bits = [priceBit(l)];
        if (l.rooms != null) bits.push(`${l.rooms} xona`);
        if (l.areaM2 != null) bits.push(`${l.areaM2} m²`);
        if (l.floor) bits.push(`${esc(l.floor)} qavat`);
        if (l.sellerName) bits.push(`👤 ${esc(l.sellerName)}`);
        bits.push(l.phone ? `📞 ${esc(l.phone)}` : "📞 —");
        if (l.link) bits.push(`🔗 <a href="${esc(l.link)}">link</a>`);
        return `${typeIcon(l.propertyType)} ${i + 1}. ${esc(l.propertyType || "mulk")} · ${esc(l.district || "")}${dealTag(l.dealType)}\n${bits.join(" · ")}`;
    }).join("\n");
    return head + body;
}

// /buyers — xaridor (Abduazim mijozlari) ma'lumotini tashlaydi (AI'siz, oddiy ro'yxat).
export async function buildBuyersDump(limit = 100): Promise<string> {
    const total = await prisma.realtorBuyer.count();
    if (!total) return "👤 Xaridor yo'q. Xaridor CSV yuklang (ustunlar: ismi, telefon, byudjet_min, byudjet_max, valyuta, tuman, xonalar, mulk_turi).";
    const rows = await prisma.realtorBuyer.findMany({ orderBy: { importedAt: "desc" }, take: limit });
    const head = `👤 <b>Xaridorlar: ${total} ta</b>:\n`;
    const body = rows.map((b, i) => {
        const budget = `${money(b.budgetMin, b.currency)}–${money(b.budgetMax, b.currency)}`;
        const bits = [b.name ? esc(b.name) : "xaridor", `byudjet ${budget}`];
        if (b.district) bits.push(esc(b.district));
        if (b.rooms != null) bits.push(`${b.rooms} xona`);
        if (b.phone) bits.push(`📞 ${esc(b.phone)}`);
        return `${i + 1}. ${bits.join(" · ")}`;
    }).join("\n");
    return head + body;
}
// E'longa mos bitta xaridor qatori (chapda mos-kuch belgisi)
function buyerLine(b: RealtorBuyer, reasons: string[], score: number): string {
    const budget = `${money(b.budgetMin, b.currency)}–${money(b.budgetMax, b.currency)}`;
    const bits = [b.name ? esc(b.name) : "xaridor", `byudjet ${budget}`];
    if (b.rooms != null) bits.push(`${b.rooms} xona`);
    if (b.phone) bits.push(`📞 ${esc(b.phone)}`);
    return `${strengthDot(score)} ${bits.join(" · ")} [${reasons.join(", ")}]`;
}

export interface DailyReport { text: string; photos: { url: string; caption: string }[] }

export async function buildDailyReport(maxListings = 40): Promise<DailyReport> {
    const [listings, buyers] = await Promise.all([
        prisma.realtorListing.findMany({ take: 2000 }),
        prisma.realtorBuyer.findMany({ take: 2000 }),
    ]);
    const matches = findMatches(listings, buyers, 1000);
    const today = new Date().toLocaleDateString("uz-UZ");
    const times = [...listings, ...buyers].map((r) => r.importedAt.getTime());
    const newest = times.length ? Math.max(...times) : 0;
    const ageH = newest ? (Date.now() - newest) / 3600000 : 0;
    const freshness = newest ? `\n🕐 Data yangilangan: ${new Date(newest).toLocaleString("uz-UZ")}` : "";
    // 24 soatdan eski bo'lsa — cron eski datani takrorlamasligi uchun ogohlantirish
    const stale = newest && ageH > 24
        ? `\n⚠️ <b>DATA ESKIRGAN</b> — oxirgi yangilanish ${Math.floor(ageH)} soat oldin. Yangi CSV yuklang.`
        : "";

    // E'lon bo'yicha guruhlash — matches score bo'yicha tartibli, Map tartibni saqlaydi.
    const groups = new Map<string, { listing: RealtorListing; buyers: { buyer: RealtorBuyer; reasons: string[]; score: number }[] }>();
    for (const m of matches) {
        let g = groups.get(m.listing.id);
        if (!g) { g = { listing: m.listing, buyers: [] }; groups.set(m.listing.id, g); }
        g.buyers.push({ buyer: m.buyer, reasons: m.reasons, score: m.score });
    }

    const head =
        `🏘 <b>Rieltor hisoboti — ${today}</b>${stale}\n` +
        `Sotuv: ${listings.length} · Xaridor: ${buyers.length} · Mos juftlik: ${matches.length} · Mos e'lon: ${groups.size}${freshness}\n`;

    if (!groups.size) {
        return { text: head + `\nMos juftlik topilmadi. (Data yuklang: sotuv + xaridor CSV)`, photos: [] };
    }

    const shown = [...groups.values()].slice(0, maxListings);
    const blocks = shown.map((g, i) => {
        const label = g.buyers.length > 1 ? `👥 Mos xaridorlar (${g.buyers.length}):` : "👤 Mos xaridor:";
        const subs = g.buyers.map((x) => buyerLine(x.buyer, x.reasons, x.score)).join("\n");
        return `${listingHead(g.listing, i + 1)}\n${label}\n${subs}`;
    });
    const more = groups.size > shown.length ? `\n\n…va yana ${groups.size - shown.length} ta mos e'lon.` : "";
    const text = head + "\n" + blocks.join("\n\n") + more;

    // Top mos e'lonlarning birinchi rasmi (maks 3) — matn ostidan alohida rasm sifatida
    const photos = shown
        .filter((g) => g.listing.photos?.length)
        .slice(0, 3)
        .map((g) => ({
            url: g.listing.photos[0],
            caption: `${typeIcon(g.listing.propertyType)} ${g.listing.propertyType || "mulk"} · ${g.listing.district || ""} — 💰 ${money(g.listing.price, g.listing.currency)}${g.listing.link ? `\n🔗 ${g.listing.link}` : ""}`,
        }));

    return { text, photos };
}

// Faqat berilgan (yangi yig'ilgan) e'lonlar bo'yicha mos juftlik hisoboti — kunlik scrape cron
// ishlatadi. Yangi mos topilmasa bo'sh matn qaytaradi (cron hech narsa yubormaydi — takror yo'q).
export function buildNewMatchReport(listings: RealtorListing[], buyers: RealtorBuyer[], maxListings = 40): DailyReport {
    const matches = findMatches(listings, buyers, 1000);
    if (!matches.length) return { text: "", photos: [] };

    const groups = new Map<string, { listing: RealtorListing; buyers: { buyer: RealtorBuyer; reasons: string[]; score: number }[] }>();
    for (const m of matches) {
        let g = groups.get(m.listing.id);
        if (!g) { g = { listing: m.listing, buyers: [] }; groups.set(m.listing.id, g); }
        g.buyers.push({ buyer: m.buyer, reasons: m.reasons, score: m.score });
    }

    const now = new Date().toLocaleString("uz-UZ");
    const head =
        `🆕 <b>Yangi mos e'lonlar</b> — ${now}\n` +
        `Yangi sotuv: ${listings.length} · Mos juftlik: ${matches.length} · Mos e'lon: ${groups.size}\n`;

    const shown = [...groups.values()].slice(0, maxListings);
    const blocks = shown.map((g, i) => {
        const label = g.buyers.length > 1 ? `👥 Mos xaridorlar (${g.buyers.length}):` : "👤 Mos xaridor:";
        const subs = g.buyers.map((x) => buyerLine(x.buyer, x.reasons, x.score)).join("\n");
        return `${listingHead(g.listing, i + 1)}\n${label}\n${subs}`;
    });
    const more = groups.size > shown.length ? `\n\n…va yana ${groups.size - shown.length} ta mos e'lon.` : "";

    const photos = shown
        .filter((g) => g.listing.photos?.length)
        .slice(0, 3)
        .map((g) => ({
            url: g.listing.photos[0],
            caption: `${typeIcon(g.listing.propertyType)} ${g.listing.propertyType || "mulk"} · ${g.listing.district || ""} — 💰 ${money(g.listing.price, g.listing.currency)}${g.listing.link ? `\n🔗 ${g.listing.link}` : ""}`,
        }));

    return { text: head + "\n" + blocks.join("\n\n") + more, photos };
}

// Hisobotni (matn + top rasmlar) bitta chatga yuboradi
export async function sendDailyReport(chatId: number | string, report: DailyReport) {
    await sendMessage(chatId, report.text);
    for (const p of report.photos) {
        await tg("sendPhoto", { chat_id: chatId, photo: p.url, caption: p.caption });
    }
}

// ── Bitim quvuri (RealtorLead) — holat + inline tugmalar ──
// Holat kodlari (callback_data qisqa bo'lishi uchun: "ld:<id>:<kod>")
const CODE_STATUS: Record<string, string> = { c: "CONTACTED", v: "VIEWING", k: "DEAL", z: "CLOSED", x: "DEAD" };
const STATUS_LABEL: Record<string, string> = {
    NEW: "🆕 Yangi", CONTACTED: "📞 Bog'lanildi", VIEWING: "👁 Ko'rsatuv",
    DEAL: "🤝 Kelishildi", CLOSED: "✅ Yopildi", DEAD: "❌ Mos emas",
};
const DONE_STATUSES = new Set(["CLOSED", "DEAD"]);

// Deal yorlig'i (ijara) + narx (ijara "/oy", narx tushgan bo'lsa 📉 eski narx chizilgan)
function dealTag(dealType?: string | null): string { return dealType === "RENT" ? " · 🔑 ijara" : ""; }
function priceBit(l: RealtorListing): string {
    const per = l.dealType === "RENT" ? "/oy" : "";
    const drop = (l.prevPrice != null && l.price != null && l.prevPrice > l.price)
        ? ` 📉 <s>${money(l.prevPrice, l.currency)}</s>` : "";
    return `💰 ${money(l.price, l.currency)}${per}${drop}`;
}
function budgetBit(b: RealtorBuyer): string {
    const per = b.dealType === "RENT" ? "/oy" : "";
    return `byudjet ${money(b.budgetMin, b.currency)}–${money(b.budgetMax, b.currency)}${per}`;
}

// Bitta mos juftlik kartasi (e'lon + xaridor + holat). Telefon <code> — bosib nusxa olinadi.
function matchCardText(l: RealtorListing, b: RealtorBuyer, reasons: string[], score: number, status: string): string {
    const lbits = [priceBit(l)];
    if (l.rooms != null) lbits.push(`${l.rooms} xona`);
    if (l.areaM2 != null) lbits.push(`${l.areaM2} m²`);
    if (l.floor) lbits.push(`${esc(l.floor)} qavat`);
    const seller: string[] = [];
    if (l.sellerName) seller.push(`👤 ${esc(l.sellerName)}`);
    if (l.phone) seller.push(`📞 <code>${esc(l.phone)}</code>`);
    if (l.link) seller.push(`🔗 <a href="${esc(l.link)}">e'lon</a>`);
    const bbits = [b.name ? esc(b.name) : "xaridor", budgetBit(b)];
    if (b.rooms != null) bbits.push(`${b.rooms} xona`);
    if (b.phone) bbits.push(`📞 <code>${esc(b.phone)}</code>`);
    return [
        `${typeIcon(l.propertyType)} <b>${esc(l.propertyType || "mulk")} · ${esc(l.district || "")}</b>${dealTag(l.dealType)}`,
        lbits.join(" · "),
        seller.length ? `Sotuvchi: ${seller.join(" · ")}` : "",
        `${strengthDot(score)} Xaridor: ${bbits.join(" · ")}`,
        reasons.length ? `Mos: ${reasons.join(", ")}` : "",
        `Holat: <b>${STATUS_LABEL[status] || status}</b>`,
    ].filter(Boolean).join("\n");
}

// Karta tugmalari (bajarilmagan juftlik uchun). Yopilgan/o'lik bo'lsa tugmasiz.
// buyerSub: xaridor Telegram obunachisi bo'lsa — "Mijozga yubor" tugmasi (ruxsat-gate).
function matchCardKeyboard(leadId: number, buyerSub?: { subscriber: boolean; sent: boolean }): { inline_keyboard: { text: string; callback_data: string }[][] } {
    const rows: { text: string; callback_data: string }[][] = [
        [{ text: "📞 Bog'landim", callback_data: `ld:${leadId}:c` }, { text: "👁 Ko'rsatuv", callback_data: `ld:${leadId}:v` }],
        [{ text: "🤝 Kelishildi", callback_data: `ld:${leadId}:k` }, { text: "✅ Yopildi", callback_data: `ld:${leadId}:z` }],
        [{ text: "❌ Mos emas", callback_data: `ld:${leadId}:x` }],
        [{ text: "✍️ Murojaat yoz", callback_data: `dm:${leadId}` }],
    ];
    if (buyerSub?.subscriber) {
        rows.push([{ text: buyerSub.sent ? "✅ Mijozga yuborilgan" : "📨 Mijozga yubor", callback_data: `bs:${leadId}` }]);
    }
    return { inline_keyboard: rows };
}

// Mos juftliklarни KARTA sifatida yuboradi (har biri holat belgisi + tugmalar bilan).
// CLOSED/DEAD belgilanganlar tashlanadi. silentIfEmpty=true (cron) — faol mos yo'q bo'lsa jim.
export async function sendMatchCards(
    chatId: number | string,
    matches: Match[],
    opts: { header: string; max?: number; silentIfEmpty?: boolean },
): Promise<number> {
    const max = opts.max ?? 12;
    const consider = matches.slice(0, 80);
    if (!consider.length) {
        if (!opts.silentIfEmpty) await sendMessage(chatId, `${opts.header}\nMos juftlik topilmadi.`);
        return 0;
    }
    const leads = await prisma.realtorLead.findMany({
        where: { OR: consider.map((m) => ({ listingId: m.listing.id, buyerId: m.buyer.id })) },
        select: { id: true, listingId: true, buyerId: true, status: true, sentToBuyerAt: true },
    });
    const lmap = new Map(leads.map((L) => [`${L.listingId}|${L.buyerId}`, L]));
    const active = consider.filter((m) => {
        const L = lmap.get(`${m.listing.id}|${m.buyer.id}`);
        return !L || !DONE_STATUSES.has(L.status);
    });
    if (!active.length) {
        if (!opts.silentIfEmpty) await sendMessage(chatId, `${opts.header}\nFaol mos juftlik yo'q (hammasi yopilgan/rad etilgan).`);
        return 0;
    }
    const shown = active.slice(0, max);
    await sendMessage(chatId, `${opts.header}\nFaol mos: <b>${active.length}</b> — eng yaxshisi ${shown.length} ta:`);
    for (const m of shown) {
        const key = `${m.listing.id}|${m.buyer.id}`;
        let L = lmap.get(key);
        if (!L) {
            const created = await prisma.realtorLead.upsert({
                where: { listingId_buyerId: { listingId: m.listing.id, buyerId: m.buyer.id } },
                create: { listingId: m.listing.id, buyerId: m.buyer.id },
                update: {},
                select: { id: true, status: true, sentToBuyerAt: true },
            });
            L = { id: created.id, listingId: m.listing.id, buyerId: m.buyer.id, status: created.status, sentToBuyerAt: created.sentToBuyerAt };
        }
        const buyerSub = { subscriber: !!m.buyer.telegramChatId && !m.buyer.subPaused, sent: !!L.sentToBuyerAt };
        await tg("sendMessage", {
            chat_id: chatId,
            text: matchCardText(m.listing, m.buyer, m.reasons, m.score, L.status),
            parse_mode: "HTML",
            disable_web_page_preview: true,
            reply_markup: matchCardKeyboard(L.id, buyerSub),
        });
    }
    return shown.length;
}

interface TgCallbackQuery { id: string; from?: { id: number; first_name?: string; username?: string }; data?: string; message?: { message_id: number; chat: { id: number } } }

// Inline tugma bosilganda — leadни yangilaydi, toast ko'rsatadi, kartani qayta chizadi.
export async function handleLeadCallback(cq: TgCallbackQuery): Promise<void> {
    const mm = (cq.data || "").match(/^ld:(\d+):([cvkzx])$/);
    if (!mm) { await tg("answerCallbackQuery", { callback_query_id: cq.id }); return; }
    const leadId = parseInt(mm[1], 10);
    const status = CODE_STATUS[mm[2]];
    let lead: { listingId: string; buyerId: string; sentToBuyerAt: Date | null } | null = null;
    try {
        lead = await prisma.realtorLead.update({ where: { id: leadId }, data: { status }, select: { listingId: true, buyerId: true, sentToBuyerAt: true } });
    } catch { await tg("answerCallbackQuery", { callback_query_id: cq.id, text: "Topilmadi" }); return; }
    await tg("answerCallbackQuery", { callback_query_id: cq.id, text: `Belgilandi: ${STATUS_LABEL[status]}` });

    const msg = cq.message;
    if (!msg) return;
    const [l, b] = await Promise.all([
        prisma.realtorListing.findUnique({ where: { id: lead.listingId } }),
        prisma.realtorBuyer.findUnique({ where: { id: lead.buyerId } }),
    ]);
    if (!l || !b) {
        await tg("editMessageText", {
            chat_id: msg.chat.id, message_id: msg.message_id,
            text: `Holat: <b>${STATUS_LABEL[status] || status}</b> (e'lon/xaridor o'chirilgan)`, parse_mode: "HTML",
            reply_markup: { inline_keyboard: [] },
        });
        return;
    }
    const r = scoreMatch(l, b);
    const buyerSub = { subscriber: !!b.telegramChatId && !b.subPaused, sent: !!lead.sentToBuyerAt };
    await tg("editMessageText", {
        chat_id: msg.chat.id, message_id: msg.message_id,
        text: matchCardText(l, b, r?.reasons ?? [], r?.score ?? 0, status),
        parse_mode: "HTML", disable_web_page_preview: true,
        reply_markup: DONE_STATUSES.has(status) ? { inline_keyboard: [] } : matchCardKeyboard(leadId, buyerSub),
    });
}

// ── Murojaat loyihasi (AI yozadi, rieltor tasdiqlaydi) ──
// Dictator uslubidagi gate: bot avtomat yubormaydi — rieltor "Ruxsat/Qayta yoz/Bekor" bilan boshqaradi.
function listingLine(l: RealtorListing): string {
    const bits: string[] = [];
    if (l.propertyType) bits.push(l.propertyType);
    if (l.district) bits.push(l.district);
    if (l.rooms != null) bits.push(`${l.rooms} xona`);
    if (l.areaM2 != null) bits.push(`${l.areaM2} m²`);
    if (l.floor) bits.push(`${l.floor} qavat`);
    if (l.price != null) bits.push(`${money(l.price, l.currency)}${l.dealType === "RENT" ? "/oy" : ""}`);
    return bits.join(", ");
}
// AI yo'q / xato bo'lsa ishlaydigan oddiy shablon (fail-safe).
function draftTemplate(l: RealtorListing, b: RealtorBuyer): string {
    const salom = b.name ? `Assalomu alaykum, ${b.name}.` : "Assalomu alaykum.";
    const dealWord = l.dealType === "RENT" ? "ijaraga uy" : "uy";
    const want = b.district ? `${b.district}dan ${dealWord}` : dealWord;
    return `${salom} Siz ${want} qidirayotgan edingiz. Mos variant chiqdi: ${listingLine(l)}. Ko'rishni xohlaysizmi? Qulay vaqtingizni ayting.`;
}
async function draftOutreach(l: RealtorListing, b: RealtorBuyer): Promise<string> {
    if (!aiAvailable()) return draftTemplate(l, b);
    const ctx = JSON.stringify({
        mijoz: { ism: b.name, tuman: b.district, xona: b.rooms, byudjet: [b.budgetMin, b.budgetMax], tur: b.dealType },
        elon: { tur: l.propertyType, tuman: l.district, xona: l.rooms, maydon: l.areaM2, qavat: l.floor, narx: l.price, valyuta: l.currency, tur_deal: l.dealType },
    });
    const prompt =
        "Sen ko'chmas mulk rieltori nomidan mijozga yuboriladigan qisqa murojaat matnini yozasan. " +
        "Hurmatli, tabiiy o'zbekcha, 2-3 jumla. deal: SALE=sotuv, RENT=oylik ijara. " +
        "Mijoz talabiga mos yangi e'lon haqida xabar ber, narx va asosiy ma'lumotni qisqa ayt, ko'rishga taklif qil. " +
        "Ma'lumotda yo'q narsani to'qima. Faqat xabar matnini yoz — sarlavha, izoh yoki qo'shimcha belgi qo'shma.\n\n" +
        `MA'LUMOT:\n${ctx}`;
    const t = (await aiText(prompt, { temperature: 0.7 }).catch(() => "")).trim();
    return t || draftTemplate(l, b);
}
function draftMessageText(b: RealtorBuyer, draft: string): string {
    const phone = b.phone ? `\n📞 <code>${esc(b.phone)}</code>` : "";
    return [
        `✍️ <b>Murojaat loyihasi</b> — ${b.name ? esc(b.name) : "xaridor"}${phone}`,
        "",
        `<code>${esc(draft)}</code>`,
        "",
        "Nusxalab yuboring yoki tasdiqlang:",
    ].join("\n");
}
function draftKeyboard(leadId: number): { inline_keyboard: { text: string; callback_data: string }[][] } {
    return {
        inline_keyboard: [
            [{ text: "✅ Ruxsat (yuboraman)", callback_data: `dma:${leadId}` }, { text: "🔄 Qayta yoz", callback_data: `dmr:${leadId}` }],
            [{ text: "❌ Bekor", callback_data: `dmx:${leadId}` }],
        ],
    };
}

// "Murojaat yoz" (dm:) / qayta yoz (dmr:) / ruxsat (dma:) / bekor (dmx:)
export async function handleDraftCallback(cq: TgCallbackQuery): Promise<void> {
    const mm = (cq.data || "").match(/^dm([rax]?):(\d+)$/);
    if (!mm) { await tg("answerCallbackQuery", { callback_query_id: cq.id }); return; }
    const action = mm[1]; // "" yangi, r qayta yoz, a ruxsat, x bekor
    const leadId = parseInt(mm[2], 10);
    const msg = cq.message;

    if (action === "a" || action === "x") {
        await tg("answerCallbackQuery", { callback_query_id: cq.id, text: action === "a" ? "Tasdiqlandi — mijozga yuboring" : "Bekor qilindi" });
        if (msg) await tg("editMessageReplyMarkup", { chat_id: msg.chat.id, message_id: msg.message_id, reply_markup: { inline_keyboard: [] } });
        return;
    }

    const lead = await prisma.realtorLead.findUnique({ where: { id: leadId }, select: { listingId: true, buyerId: true } });
    if (!lead) { await tg("answerCallbackQuery", { callback_query_id: cq.id, text: "Topilmadi" }); return; }
    await tg("answerCallbackQuery", { callback_query_id: cq.id, text: action === "r" ? "Qayta yozyapman…" : "Yozyapman…" });
    const [l, b] = await Promise.all([
        prisma.realtorListing.findUnique({ where: { id: lead.listingId } }),
        prisma.realtorBuyer.findUnique({ where: { id: lead.buyerId } }),
    ]);
    if (!l || !b) {
        if (msg) await tg("sendMessage", { chat_id: msg.chat.id, text: "E'lon yoki xaridor topilmadi." });
        return;
    }
    const text = draftMessageText(b, await draftOutreach(l, b));
    if (action === "r" && msg) {
        await tg("editMessageText", { chat_id: msg.chat.id, message_id: msg.message_id, text, parse_mode: "HTML", disable_web_page_preview: true, reply_markup: draftKeyboard(leadId) });
    } else if (msg) {
        await tg("sendMessage", { chat_id: msg.chat.id, text, parse_mode: "HTML", disable_web_page_preview: true, reply_markup: draftKeyboard(leadId) });
    }
}

// ── Obunachi mijozga e'lon yuborish (rieltor "Mijozga yubor" bosganda) ──
// Mijozga sotuvchi telefoni/link BERILMAYDI (rieltor brokerligini saqlash) — faqat e'lon tavsifi.
function buyerListingText(l: RealtorListing): string {
    const lbits = [priceBit(l)];
    if (l.rooms != null) lbits.push(`${l.rooms} xona`);
    if (l.areaM2 != null) lbits.push(`${l.areaM2} m²`);
    if (l.floor) lbits.push(`${esc(l.floor)} qavat`);
    return [
        "🏘 <b>Sizning talabingizga mos e'lon</b>",
        `${typeIcon(l.propertyType)} <b>${esc(l.propertyType || "mulk")} · ${esc(l.district || "")}</b>${dealTag(l.dealType)}`,
        lbits.join(" · "),
        "",
        "Qiziqsangiz shu yerga <b>\"Ha\"</b> deb yozing — rieltorimiz siz bilan bog'lanadi.",
    ].filter(Boolean).join("\n");
}

export async function handleBuyerSend(cq: TgCallbackQuery): Promise<void> {
    const mm = (cq.data || "").match(/^bs:(\d+)$/);
    if (!mm) { await tg("answerCallbackQuery", { callback_query_id: cq.id }); return; }
    const leadId = parseInt(mm[1], 10);
    const lead = await prisma.realtorLead.findUnique({ where: { id: leadId }, select: { listingId: true, buyerId: true, sentToBuyerAt: true } });
    if (!lead) { await tg("answerCallbackQuery", { callback_query_id: cq.id, text: "Topilmadi" }); return; }
    if (lead.sentToBuyerAt) { await tg("answerCallbackQuery", { callback_query_id: cq.id, text: "Allaqachon yuborilgan" }); return; }
    const [l, b] = await Promise.all([
        prisma.realtorListing.findUnique({ where: { id: lead.listingId } }),
        prisma.realtorBuyer.findUnique({ where: { id: lead.buyerId } }),
    ]);
    if (!l || !b) { await tg("answerCallbackQuery", { callback_query_id: cq.id, text: "E'lon/mijoz topilmadi" }); return; }
    if (!b.telegramChatId || b.subPaused) { await tg("answerCallbackQuery", { callback_query_id: cq.id, text: "Mijoz obuna emas" }); return; }

    await tg("sendMessage", { chat_id: b.telegramChatId, text: buyerListingText(l), parse_mode: "HTML", disable_web_page_preview: true });
    if (l.photos && l.photos.length) await tg("sendPhoto", { chat_id: b.telegramChatId, photo: l.photos[0] });
    await prisma.realtorLead.update({ where: { id: leadId }, data: { sentToBuyerAt: new Date() } });
    await tg("answerCallbackQuery", { callback_query_id: cq.id, text: "Mijozga yuborildi ✅" });

    const msg = cq.message;
    if (msg) await tg("editMessageReplyMarkup", { chat_id: msg.chat.id, message_id: msg.message_id, reply_markup: matchCardKeyboard(leadId, { subscriber: true, sent: true }) });
}

// Barcha inline tugma bosilishlarini yo'naltiradi (lead holati / murojaat / mijozga yuborish).
export async function handleBotCallback(cq: TgCallbackQuery): Promise<void> {
    const data = cq.data || "";
    if (data.startsWith("ld:")) return handleLeadCallback(cq);
    if (data.startsWith("bs:")) return handleBuyerSend(cq);
    if (data.startsWith("dm")) return handleDraftCallback(cq);
    await tg("answerCallbackQuery", { callback_query_id: cq.id });
}

// /bitimlar — faol (jarayondagi) bitimlar: bog'lanilgan/ko'rsatuv/kelishilgan.
export async function buildPipeline(): Promise<string> {
    const leads = await prisma.realtorLead.findMany({
        where: { status: { in: ["CONTACTED", "VIEWING", "DEAL"] } },
        orderBy: { updatedAt: "desc" }, take: 50,
    });
    if (!leads.length) return "📋 Faol bitim yo'q. /report dan mos juftlik tanlab, tugma bilan belgilang.";
    const lids = [...new Set(leads.map((l) => l.listingId))];
    const bids = [...new Set(leads.map((l) => l.buyerId))];
    const [ls, bs] = await Promise.all([
        prisma.realtorListing.findMany({ where: { id: { in: lids } } }),
        prisma.realtorBuyer.findMany({ where: { id: { in: bids } } }),
    ]);
    const lmap = new Map(ls.map((x) => [x.id, x]));
    const bmap = new Map(bs.map((x) => [x.id, x]));
    const rows = leads.map((L, i) => {
        const l = lmap.get(L.listingId);
        const b = bmap.get(L.buyerId);
        const li = l ? `${l.propertyType || "mulk"} · ${l.district || ""}${l.dealType === "RENT" ? " 🔑" : ""} · ${money(l.price, l.currency)}${l.dealType === "RENT" ? "/oy" : ""}` : "e'lon o'chirilgan";
        const bphone = b?.phone ? ` 📞 <code>${esc(b.phone)}</code>` : "";
        const bi = b ? (b.name || "xaridor") : "xaridor";
        return `${i + 1}. ${STATUS_LABEL[L.status]} — ${esc(li)} ↔ ${esc(bi)}${bphone}`;
    }).join("\n");
    return `📋 <b>Faol bitimlar: ${leads.length}</b>\n${rows}`;
}

// ══════════════════════════════════════════════════════════════════
// XARIDOR OBUNASI (self-serve) — oq ro'yxatda bo'lmagan foydalanuvchi = potensial xaridor.
// Mijoz botni START qilib, talabini tugmalar bilan tanlaydi (mulk → deal → valyuta → tuman →
// byudjet → xona). Bot RealtorBuyer yozuvini (telegramChatId bo'yicha) yaratadi/yangilaydi.
// requestedAt != null = obuna tugagan belgisi. Mos e'lon chiqsa rieltor kartada "Mijozga yubor".
// ══════════════════════════════════════════════════════════════════

const SUB_WELCOME =
    "🏘 <b>Uy qidiryapsizmi?</b>\n" +
    "Bir necha savolga javob bering — talabingizga mos e'lon chiqqanda rieltorimiz sizga yuboradi.\n\n" +
    "Qanday mulk kerak?";

const SUB_TYPES: [string, string][] = [["kvartira", "🏢 Kvartira"], ["uy", "🏠 Uy/Hovli"], ["tijorat", "🏬 Tijorat"], ["yer", "🏞 Yer"]];
const SUB_DISTRICTS: string[] = [
    "Chilonzor", "Yunusobod", "Mirzo Ulug'bek", "Yashnobod", "Sergeli", "Yakkasaroy",
    "Shayxontohur", "Olmazor", "Uchtepa", "Bektemir", "Mirobod", "Yangihayot", "Toshkent viloyati",
];
// byudjet oraliqlari: "<valyuta>:<deal>" → [label, min, max] (max=0 → yuqori chegara yo'q)
const SUB_BUDGETS: Record<string, [string, number, number][]> = {
    "so'm:SALE": [["500 mln gacha", 0, 500_000_000], ["500–900 mln", 500_000_000, 900_000_000], ["900 mln–1.5 mlrd", 900_000_000, 1_500_000_000], ["1.5 mlrd dan ortiq", 1_500_000_000, 0]],
    "so'm:RENT": [["3 mln gacha", 0, 3_000_000], ["3–5 mln", 3_000_000, 5_000_000], ["5–8 mln", 5_000_000, 8_000_000], ["8 mln dan ortiq", 8_000_000, 0]],
    "y.e:SALE": [["40 ming gacha", 0, 40_000], ["40–70 ming", 40_000, 70_000], ["70–120 ming", 70_000, 120_000], ["120 ming dan ortiq", 120_000, 0]],
    "y.e:RENT": [["300 gacha", 0, 300], ["300–500", 300, 500], ["500–800", 500, 800], ["800 dan ortiq", 800, 0]],
};

type Kb = { inline_keyboard: { text: string; callback_data: string }[][] };
function kb(rows: { text: string; callback_data: string }[][]): Kb { return { inline_keyboard: rows }; }

function subTypeKb(): Kb {
    const rows = SUB_TYPES.map(([k, t]) => [{ text: t, callback_data: `sub:typ:${k}` }]);
    rows.push([{ text: "Farqi yo'q", callback_data: "sub:typ:any" }]);
    return kb(rows);
}
function subDealKb(): Kb {
    return kb([[{ text: "🏷 Sotib olaman", callback_data: "sub:deal:SALE" }, { text: "🔑 Ijaraga olaman", callback_data: "sub:deal:RENT" }]]);
}
function subCurKb(): Kb {
    return kb([[{ text: "so'm", callback_data: "sub:cur:som" }, { text: "y.e ($)", callback_data: "sub:cur:ye" }]]);
}
function subDistrictKb(): Kb {
    const rows: { text: string; callback_data: string }[][] = [];
    for (let i = 0; i < SUB_DISTRICTS.length; i += 2) {
        rows.push(SUB_DISTRICTS.slice(i, i + 2).map((d, j) => ({ text: d, callback_data: `sub:dist:${i + j}` })));
    }
    rows.push([{ text: "Farqi yo'q", callback_data: "sub:dist:any" }]);
    return kb(rows);
}
function subBudgetKb(currency: string, deal: string): Kb {
    const list = SUB_BUDGETS[`${currency}:${deal}`] || SUB_BUDGETS["so'm:SALE"];
    const rows = list.map((r, i) => [{ text: r[0], callback_data: `sub:bud:${i}` }]);
    rows.push([{ text: "Farqi yo'q", callback_data: "sub:bud:any" }]);
    return kb(rows);
}
function subRoomsKb(): Kb {
    return kb([
        [{ text: "1", callback_data: "sub:room:1" }, { text: "2", callback_data: "sub:room:2" }, { text: "3", callback_data: "sub:room:3" }, { text: "4+", callback_data: "sub:room:4" }],
        [{ text: "Farqi yo'q", callback_data: "sub:room:any" }],
    ]);
}
function subSummaryText(b: RealtorBuyer): string {
    const deal = b.dealType === "RENT" ? "ijaraga olaman" : "sotib olaman";
    const cur = b.currency || "so'm";
    const budget = (b.budgetMin != null || b.budgetMax != null)
        ? `${money(b.budgetMin ?? 0, cur)}–${b.budgetMax ? money(b.budgetMax, cur) : "…"}`
        : "farqi yo'q";
    return [
        "✅ <b>Obuna tayyor!</b> Talabingizga mos yangi e'lon chiqsa — rieltorimiz sizga yuboradi.",
        "",
        `Mulk turi: <b>${esc(b.propertyType || "farqi yo'q")}</b>`,
        `Maqsad: <b>${deal}</b>`,
        `Tuman: <b>${esc(b.district || "farqi yo'q")}</b>`,
        `Byudjet: <b>${budget}</b>`,
        `Xona: <b>${b.rooms != null ? b.rooms + (b.rooms >= 4 ? "+" : "") : "farqi yo'q"}</b>`,
    ].join("\n");
}
function subSummaryKb(paused: boolean): Kb {
    return kb([
        [{ text: "✏️ O'zgartirish", callback_data: "sub:edit" }],
        [{ text: paused ? "🔔 Davom ettirish" : "🔕 To'xtatish", callback_data: paused ? "sub:resume" : "sub:stop" }],
    ]);
}

function subFind(chatId: number | string) {
    return prisma.realtorBuyer.findUnique({ where: { telegramChatId: String(chatId) } });
}
async function subEnsure(chatId: number | string, name: string | null) {
    await prisma.realtorBuyer.upsert({
        where: { telegramChatId: String(chatId) },
        create: { telegramChatId: String(chatId), name: name || undefined, currency: "so'm" },
        update: name ? { name } : {},
    });
}
function subSet(chatId: number | string, data: Prisma.RealtorBuyerUpdateInput) {
    return prisma.realtorBuyer.update({ where: { telegramChatId: String(chatId) }, data });
}

async function subStart(chatId: number | string, name: string | null): Promise<void> {
    const existing = await subFind(chatId);
    if (existing?.requestedAt) {
        await tg("sendMessage", { chat_id: chatId, text: subSummaryText(existing), parse_mode: "HTML", reply_markup: subSummaryKb(existing.subPaused) });
        return;
    }
    await subEnsure(chatId, name);
    await tg("sendMessage", { chat_id: chatId, text: SUB_WELCOME, parse_mode: "HTML", reply_markup: subTypeKb() });
}

// Rieltorlarga mijoz xabarini yetkazish (bir yo'nalishli relay).
async function relayToRealtors(chatId: number | string, who: string, username: string | null, text: string): Promise<void> {
    const uname = username ? ` @${esc(username)}` : "";
    const body = `📩 <b>Mijoz xabari</b> — ${esc(who)}${uname}\n<code>id ${chatId}</code>\n\n${esc(text)}`;
    for (const id of allowedIds()) await tg("sendMessage", { chat_id: id, text: body, parse_mode: "HTML" });
    await tg("sendMessage", { chat_id: chatId, text: "✅ Xabaringiz rieltorga yetkazildi. Tez orada bog'lanishadi." });
}

export async function handleSubscriberMessage(
    msg: { text?: string; from?: { id: number; first_name?: string; username?: string } },
    chatId: number,
): Promise<void> {
    const text = (msg.text || "").trim();
    const name = msg.from?.first_name || null;
    if (text === "/start" || text === "/help") { await subStart(chatId, name); return; }
    if (text === "/myid") { await sendMessage(chatId, `Sizning Telegram ID: <code>${msg.from?.id ?? chatId}</code>`); return; }
    if (text === "/stop" || text === "/resume") {
        const sub = await subFind(chatId);
        if (!sub) { await subStart(chatId, name); return; }
        const paused = text === "/stop";
        await subSet(chatId, { subPaused: paused });
        await sendMessage(chatId, paused ? "🔕 Obuna to'xtatildi. /resume bilan qayta yoqasiz." : "🔔 Obuna davom etmoqda.");
        return;
    }
    if (!text) return;
    const sub = await subFind(chatId);
    if (!sub) { await subStart(chatId, name); return; }       // hali obuna bo'lmagan → boshlaymiz
    await relayToRealtors(chatId, name || sub.name || "Mijoz", msg.from?.username || null, text);
}

export async function handleSubscriberCallback(cq: TgCallbackQuery): Promise<void> {
    const data = cq.data || "";
    const msg = cq.message;
    if (!msg || !data.startsWith("sub:")) { await tg("answerCallbackQuery", { callback_query_id: cq.id }); return; }
    const chatId = msg.chat.id;
    await subEnsure(chatId, cq.from?.first_name || null);
    const edit = (text: string, reply_markup: Kb) =>
        tg("editMessageText", { chat_id: chatId, message_id: msg.message_id, text, parse_mode: "HTML", disable_web_page_preview: true, reply_markup });
    const ack = (t?: string) => tg("answerCallbackQuery", { callback_query_id: cq.id, ...(t ? { text: t } : {}) });

    let mm: RegExpMatchArray | null;
    if ((mm = data.match(/^sub:typ:(\w+)$/))) {
        await subSet(chatId, { propertyType: mm[1] === "any" ? null : mm[1] });
        await ack(); await edit("Sotib olmoqchimisiz yoki ijaraga?", subDealKb()); return;
    }
    if ((mm = data.match(/^sub:deal:(SALE|RENT)$/))) {
        await subSet(chatId, { dealType: mm[1] });
        await ack(); await edit("Valyuta qaysi?", subCurKb()); return;
    }
    if ((mm = data.match(/^sub:cur:(som|ye)$/))) {
        await subSet(chatId, { currency: mm[1] === "ye" ? "y.e" : "so'm" });
        await ack(); await edit("Qaysi tuman?", subDistrictKb()); return;
    }
    if ((mm = data.match(/^sub:dist:(\d+|any)$/))) {
        await subSet(chatId, { district: mm[1] === "any" ? null : (SUB_DISTRICTS[parseInt(mm[1], 10)] || null) });
        await ack();
        const s = await subFind(chatId);
        await edit("Byudjetingiz qancha?", subBudgetKb(s?.currency || "so'm", s?.dealType || "SALE"));
        return;
    }
    if ((mm = data.match(/^sub:bud:(\d+|any)$/))) {
        if (mm[1] === "any") {
            await subSet(chatId, { budgetMin: null, budgetMax: null });
        } else {
            const s = await subFind(chatId);
            const r = (SUB_BUDGETS[`${s?.currency || "so'm"}:${s?.dealType || "SALE"}`] || [])[parseInt(mm[1], 10)];
            if (r) await subSet(chatId, { budgetMin: r[1] || null, budgetMax: r[2] || null });
        }
        await ack(); await edit("Necha xonali?", subRoomsKb()); return;
    }
    if ((mm = data.match(/^sub:room:(\d+|any)$/))) {
        await subSet(chatId, { rooms: mm[1] === "any" ? null : parseInt(mm[1], 10), requestedAt: new Date() });
        await ack("Obuna tayyor ✅");
        const s = await subFind(chatId);
        if (s) await edit(subSummaryText(s), subSummaryKb(s.subPaused));
        return;
    }
    if (data === "sub:edit") {
        await subSet(chatId, { requestedAt: null });
        await ack(); await edit(SUB_WELCOME, subTypeKb()); return;
    }
    if (data === "sub:stop" || data === "sub:resume") {
        const paused = data === "sub:stop";
        await subSet(chatId, { subPaused: paused });
        await ack(paused ? "To'xtatildi" : "Davom ettirildi");
        const s = await subFind(chatId);
        if (s) await edit(paused ? subSummaryText(s) + "\n\n🔕 <i>Obuna to'xtatilgan.</i>" : subSummaryText(s), subSummaryKb(paused));
        return;
    }
    await ack();
}

export { findMatches };
