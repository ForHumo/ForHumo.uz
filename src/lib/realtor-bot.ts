// Rieltor bot — yordamchilar: Telegram API, oq ro'yxat, CSV import (snapshot
// almashtirish), kunlik hisobot formati. Webhook va cron shularni ishlatadi.
// Public UI yo'q; faqat REALTOR_BOT_ALLOWED_IDS dagi 2-3 kishi.

import { prisma } from "@/lib/prisma";
import { hideTrashed } from "@/lib/aus-trash-data";
import { findMatches, scoreMatch, type Match } from "@/lib/realtor-match";
import { matchBuyers } from "@/lib/realtor-match-data";
import { applyImport, reuseBuyerIds, type ImportRow } from "@/lib/realtor-import";
import { watermarkTiled } from "@/lib/realtor-watermark";
import { aiText, aiJSON, aiAvailable } from "@/lib/ai";
import { Prisma, type RealtorListing, type RealtorBuyer } from "@prisma/client";
import {
    type Lang, pickLang, asLang, langLabel, LANGS, DISTRICTS, BUDGET_RANGES, budgetLabel,
    t, clientManual, listingAreaBit,
} from "@/lib/realtor-i18n";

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

// Rieltor/admin tili: RealtorAgent.lang (DB) yoki Telegram language_code'dan (env rieltor uchun).
export async function agentLang(id: number | string, code?: string | null): Promise<Lang> {
    try {
        const a = await prisma.realtorAgent.findUnique({ where: { telegramId: String(id) }, select: { lang: true } });
        if (a?.lang) return asLang(a.lang);
    } catch { /* DB yo'q → Telegram tilidan */ }
    return pickLang(code);
}
// Rieltor tilini saqlaydi (env rieltor bo'lsa DB yozuvi yaratiladi — faqat til uchun).
export async function setAgentLang(id: number | string, lang: Lang): Promise<void> {
    const sid = String(id);
    try {
        await prisma.realtorAgent.upsert({
            where: { telegramId: sid },
            create: { telegramId: sid, role: "realtor", active: true, lang },
            update: { lang },
        });
    } catch { /* DB yo'q — til saqlanmaydi, lekin oqim buzilmaydi */ }
}

// ── Telegram menyu komandalari (rol + til) — setMyCommands scope bilan ──
// Mijoz komandalari rieltorга ko'rinmaydi, rieltor komandalari mijozga ko'rinmaydi.
type Cmd = { command: string; description: string };
function clientCmds(lang: Lang): Cmd[] {
    return [
        { command: "start", description: t(lang, "cmd.start") },
        { command: "til", description: t(lang, "cmd.til") },
        { command: "qidirish", description: t(lang, "cmd.qidirish") },
        { command: "obunam", description: t(lang, "cmd.obunam") },
        { command: "qollanma", description: t(lang, "cmd.qollanma") },
        { command: "yordam", description: t(lang, "cmd.yordam") },
    ];
}
function realtorCmds(lang: Lang): Cmd[] {
    return [
        { command: "start", description: t(lang, "cmd.start") },
        { command: "til", description: t(lang, "cmd.til") },
        { command: "yangi_mijoz", description: t(lang, "cmd.yangi_mijoz") },
        { command: "report", description: t(lang, "cmd.report") },
        { command: "bitimlar", description: t(lang, "cmd.bitimlar") },
        { command: "yangilash", description: t(lang, "cmd.yangilash") },
        { command: "sellers", description: t(lang, "cmd.sellers") },
        { command: "buyers", description: t(lang, "cmd.buyers") },
        { command: "stats", description: t(lang, "cmd.stats") },
        { command: "qollanma", description: t(lang, "cmd.qollanma") },
    ];
}
function adminCmds(lang: Lang): Cmd[] {
    return [
        ...realtorCmds(lang),
        { command: "rieltorlar", description: t(lang, "cmd.rieltorlar") },
        { command: "rieltor_qoshish", description: t(lang, "cmd.rieltor_qoshish") },
        { command: "rieltor_chiqar", description: t(lang, "cmd.rieltor_chiqar") },
        { command: "sozlash", description: t(lang, "cmd.sozlash") },
    ];
}
// Bitta chat uchun menyu (rol+til) — BotCommandScopeChat (foydalanuvchi tanlagan til ustun).
export async function applyCommandMenus(chatId: number | string, role: Role, lang: Lang): Promise<void> {
    const cmds = role === "admin" ? adminCmds(lang) : role === "realtor" ? realtorCmds(lang) : clientCmds(lang);
    await tg("setMyCommands", { commands: cmds, scope: { type: "chat", chat_id: chatId } });
}
// Default menyu — barcha yangi (rol belgilanmagan) foydalanuvchi = mijoz; har til uchun.
export async function applyDefaultClientMenus(): Promise<void> {
    await tg("setMyCommands", { commands: clientCmds("uz") }); // umumiy fallback
    for (const lg of LANGS) await tg("setMyCommands", { commands: clientCmds(lg), language_code: lg });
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
/** Hamma bo'lak yetib borsa true (bloklangan bot yoki noto'g'ri chat → false). */
export async function sendMessage(chatId: number | string, text: string): Promise<boolean> {
    // Telegram 4096 belgi cheklovi — uzun bo'lsa bo'laklaymiz
    const chunks = splitText(text, 4000);
    let ok = true;
    for (const c of chunks) {
        const r = await tg("sendMessage", { chat_id: chatId, text: c, parse_mode: "HTML", disable_web_page_preview: true }) as { ok?: boolean } | null;
        ok = !!r?.ok && ok;
    }
    return ok;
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

// Suv belgili rasmni (buffer) yoki URL'ni yuboradi (buffer → multipart).
type PhotoItem = { buffer?: Buffer; url?: string };
async function sendOnePhoto(chatId: number | string, item: PhotoItem): Promise<boolean> {
    if (item.buffer) {
        if (!TOKEN) return false;
        try {
            const form = new FormData();
            form.append("chat_id", String(chatId));
            form.append("photo", new Blob([new Uint8Array(item.buffer)], { type: "image/jpeg" }), "p.jpg");
            const r = await fetch(`https://api.telegram.org/bot${TOKEN}/sendPhoto`, { method: "POST", body: form });
            const j = await r.json().catch(() => null) as { ok?: boolean } | null;
            return !!j?.ok;
        } catch { return false; }
    }
    if (!item.url) return false;
    const j = await tg("sendPhoto", { chat_id: chatId, photo: item.url }) as { ok?: boolean } | null;
    return !!j?.ok;
}
// 2-10 ta rasmni albom qilib yuboradi (buffer → attach://, URL → to'g'ridan).
async function sendPhotoAlbum(chatId: number | string, items: PhotoItem[]): Promise<boolean> {
    if (!TOKEN || items.length < 2) return false;
    try {
        const form = new FormData();
        form.append("chat_id", String(chatId));
        const media = items.map((it, i) => it.buffer
            ? { type: "photo", media: `attach://p${i}` }
            : { type: "photo", media: it.url });
        form.append("media", JSON.stringify(media));
        items.forEach((it, i) => {
            if (it.buffer) form.append(`p${i}`, new Blob([new Uint8Array(it.buffer)], { type: "image/jpeg" }), `p${i}.jpg`);
        });
        const r = await fetch(`https://api.telegram.org/bot${TOKEN}/sendMediaGroup`, { method: "POST", body: form });
        const j = await r.json().catch(() => null) as { ok?: boolean } | null;
        return !!j?.ok;
    } catch { return false; }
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
// Rieltor qo'llanmasi endi i18n: realtorManual(lang) (realtor-i18n.ts). Eski MANUAL const olib tashlandi.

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
function dateOrNull(s?: string): Date | null {
    const d = s ? new Date(s) : null;
    return d && !Number.isNaN(d.getTime()) ? d : null;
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
            await prisma.$transaction(fn, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable, timeout: 45_000, maxWait: 10_000 });
            return;
        } catch (e) {
            const code = (e as { code?: string })?.code;
            if ((code === "P2034" || code === "P2028") && attempt < 3) continue; // serializatsiya ziddiyati → qayta urin
            throw e;
        }
    }
}

/** "narx" ustunli sotuv/ijara CSV qatorlari → bazaga yoziladigan ko'rinish (bot va skript shu bittasini ishlatadi). */
function saleRows(h: Record<string, number>, body: string[][]): ImportRow[] {
    const get = (r: string[], key: string) => (h[key] != null ? (r[h[key]] ?? "").trim() : "");
    return body.map((r) => ({
        link: get(r, "link") || null,
        dealType: get(r, "bitim").toUpperCase() === "RENT" ? "RENT" : "SALE",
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
}

/** Skript uchun: CSV matni → qatorlar ("narx" ustuni bo'lmasa null). */
export function parseSaleCsv(text: string): ImportRow[] | null {
    const rows = parseCsv(text);
    const h = headerMap(rows[0] ?? []);
    return "narx" in h ? saleRows(h, rows.slice(1)) : null;
}

export interface ImportResult { kind: "sale" | "buyer" | "unknown"; count: number }

const MGR_MARK = "👔"; // botda menejer kiritgan mijoz izohining boshi

// CSV matnini import qiladi — turini header'dan aniqlaydi, e'lonlarni almashtiradi (qoidalar: realtor-import.ts).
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
                dealType: "SALE",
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
        await withSerializableRetry(async (tx) => { await applyImport(tx, data); });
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
            // Faqat CSV mijozlar almashadi; Joymee (sourceId), Telegram obunachi, xodim (ausOwnerId) va
            // botda menejer kiritgan (izohi MGR_MARK bilan boshlanadi) mijozlar qoladi.
            const csvOnly = { sourceId: null, telegramChatId: null, ausOwnerId: null, OR: [{ note: null }, { NOT: { note: { startsWith: MGR_MARK } } }] };
            const old = await tx.realtorBuyer.findMany({ where: csvOnly, select: { id: true, phone: true } });
            await tx.realtorBuyer.deleteMany({ where: csvOnly });
            await tx.realtorBuyer.createMany({ data: reuseBuyerIds(old, data) });
        });
        return { kind: "buyer", count: data.length };
    }

    if (isSale) {
        const data = saleRows(h, body);
        await withSerializableRetry(async (tx) => { await applyImport(tx, data); });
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
function listingHead(lang: Lang, l: RealtorListing, i: number): string {
    const bits = [priceBit(lang, l)];
    if (l.rooms != null) bits.push(`${l.rooms} ${t(lang, "unit.room")}`);
    const area = listingAreaBit(lang, l);
    if (area) bits.push(area);
    if (l.floor) bits.push(`${esc(l.floor)} ${t(lang, "lbl.floor")}`);
    if (l.sellerName) bits.push(`👤 ${esc(l.sellerName)}`);
    if (l.phone) bits.push(`📞 ${esc(l.phone)}`);
    if (l.link) bits.push(`🔗 <a href="${esc(l.link)}">link</a>`);
    if (l.photos?.length) bits.push(`🖼 ${l.photos.length}`);
    return `${typeIcon(l.propertyType)} <b>${i}. ${esc(l.propertyType || t(lang, "lbl.prop"))} · ${esc(l.district || "")}</b>${dealTag(lang, l.dealType)}\n` +
        bits.join(" · ");
}

// /sellers — sotuvchi (e'lon) ro'yxati (AI'siz). So'nggi N ta.
export async function buildSellersDump(limit = 30, lang: Lang = "uz"): Promise<string> {
    const total = await prisma.realtorListing.count();
    if (!total) return t(lang, "sellers.none");
    const rows = await prisma.realtorListing.findMany({ where: await hideTrashed(), orderBy: { listedAt: { sort: "desc", nulls: "last" } }, take: limit });
    const head = t(lang, "sellers.head", { total, n: rows.length }) + "\n";
    const body = rows.map((l, i) => {
        const bits = [priceBit(lang, l)];
        if (l.rooms != null) bits.push(`${l.rooms} ${t(lang, "unit.room")}`);
        const area = listingAreaBit(lang, l);
        if (area) bits.push(area);
        if (l.floor) bits.push(`${esc(l.floor)} ${t(lang, "lbl.floor")}`);
        if (l.sellerName) bits.push(`👤 ${esc(l.sellerName)}`);
        bits.push(l.phone ? `📞 ${esc(l.phone)}` : "📞 —");
        if (l.link) bits.push(`🔗 <a href="${esc(l.link)}">link</a>`);
        return `${typeIcon(l.propertyType)} ${i + 1}. ${esc(l.propertyType || t(lang, "lbl.prop"))} · ${esc(l.district || "")}${dealTag(lang, l.dealType)}\n${bits.join(" · ")}`;
    }).join("\n");
    return head + body;
}

// /buyers — xaridor ro'yxati (AI'siz).
export async function buildBuyersDump(limit = 100, lang: Lang = "uz"): Promise<string> {
    const total = await prisma.realtorBuyer.count();
    if (!total) return t(lang, "buyers.none");
    const rows = await prisma.realtorBuyer.findMany({ orderBy: { importedAt: "desc" }, take: limit });
    const head = t(lang, "buyers.head", { total }) + "\n";
    const body = rows.map((b, i) => {
        const budget = `${money(b.budgetMin, b.currency)}–${money(b.budgetMax, b.currency)}`;
        const bits = [b.name ? esc(b.name) : t(lang, "lbl.anon.buyer"), `${t(lang, "lbl.budget")} ${budget}`];
        if (b.district) bits.push(esc(b.district));
        if (b.rooms != null) bits.push(`${b.rooms} ${t(lang, "unit.room")}`);
        if (b.phone) bits.push(`📞 ${esc(b.phone)}`);
        return `${i + 1}. ${bits.join(" · ")}`;
    }).join("\n");
    return head + body;
}
// E'longa mos bitta xaridor qatori (chapda mos-kuch belgisi)
function buyerLine(lang: Lang, b: RealtorBuyer, reasons: string[], score: number): string {
    const budget = `${money(b.budgetMin, b.currency)}–${money(b.budgetMax, b.currency)}`;
    const bits = [b.name ? esc(b.name) : t(lang, "lbl.anon.buyer"), `${t(lang, "lbl.budget")} ${budget}`];
    if (b.rooms != null) bits.push(`${b.rooms} ${t(lang, "unit.room")}`);
    if (b.phone) bits.push(`📞 ${esc(b.phone)}`);
    return `${strengthDot(score)} ${bits.join(" · ")} [${reasons.join(", ")}]`;
}

export interface DailyReport { text: string; photos: { url: string; caption: string }[] }

export async function buildDailyReport(maxListings = 40, lang: Lang = "uz"): Promise<DailyReport> {
    const buyers = await prisma.realtorBuyer.findMany();
    const [{ matches, listingCount }, last] = await Promise.all([
        matchBuyers(buyers, 1000),
        prisma.realtorListing.aggregate({ _max: { importedAt: true } }),
    ]);
    const today = new Date().toLocaleDateString("uz-UZ");
    const times = [...buyers.map((r) => r.importedAt.getTime()), last._max.importedAt?.getTime() ?? 0];
    const newest = times.length ? Math.max(...times) : 0;
    const ageH = newest ? (Date.now() - newest) / 3600000 : 0;
    const freshness = newest ? "\n" + t(lang, "r.freshness", { time: new Date(newest).toLocaleString("uz-UZ") }) : "";
    const stale = newest && ageH > 24 ? "\n" + t(lang, "r.stale", { h: Math.floor(ageH) }) : "";

    const groups = new Map<string, { listing: RealtorListing; buyers: { buyer: RealtorBuyer; reasons: string[]; score: number }[] }>();
    for (const m of matches) {
        let g = groups.get(m.listing.id);
        if (!g) { g = { listing: m.listing, buyers: [] }; groups.set(m.listing.id, g); }
        g.buyers.push({ buyer: m.buyer, reasons: m.reasons, score: m.score });
    }

    const counts = `${t(lang, "r.c.sale")}: ${listingCount} · ${t(lang, "r.c.buyer")}: ${buyers.length} · ${t(lang, "r.c.match")}: ${matches.length} · ${t(lang, "r.c.listing")}: ${groups.size}`;
    const head = `${t(lang, "r.report.header", { today })}${stale}\n${counts}${freshness}\n`;

    if (!groups.size) return { text: head + "\n" + t(lang, "r.none"), photos: [] };

    const shown = [...groups.values()].slice(0, maxListings);
    const blocks = shown.map((g, i) => {
        const label = g.buyers.length > 1 ? `👥 ${t(lang, "lbl.buyer")} (${g.buyers.length}):` : `👤 ${t(lang, "lbl.buyer")}:`;
        const subs = g.buyers.map((x) => buyerLine(lang, x.buyer, x.reasons, x.score)).join("\n");
        return `${listingHead(lang, g.listing, i + 1)}\n${label}\n${subs}`;
    });
    const more = groups.size > shown.length ? "\n\n" + t(lang, "r.more", { n: groups.size - shown.length }) : "";
    const text = head + "\n" + blocks.join("\n\n") + more;

    const photos = shown.filter((g) => g.listing.photos?.length).slice(0, 3).map((g) => ({
        url: g.listing.photos[0],
        caption: `${typeIcon(g.listing.propertyType)} ${g.listing.propertyType || t(lang, "lbl.prop")} · ${g.listing.district || ""} — 💰 ${money(g.listing.price, g.listing.currency)}${g.listing.link ? `\n🔗 ${g.listing.link}` : ""}`,
    }));
    return { text, photos };
}

// Faqat berilgan (yangi yig'ilgan) e'lonlar bo'yicha hisobot — kunlik scrape cron. Mos yo'q → bo'sh.
export function buildNewMatchReport(listings: RealtorListing[], buyers: RealtorBuyer[], maxListings = 40, lang: Lang = "uz"): DailyReport {
    const matches = findMatches(listings, buyers, 1000);
    if (!matches.length) return { text: "", photos: [] };

    const groups = new Map<string, { listing: RealtorListing; buyers: { buyer: RealtorBuyer; reasons: string[]; score: number }[] }>();
    for (const m of matches) {
        let g = groups.get(m.listing.id);
        if (!g) { g = { listing: m.listing, buyers: [] }; groups.set(m.listing.id, g); }
        g.buyers.push({ buyer: m.buyer, reasons: m.reasons, score: m.score });
    }

    const now = new Date().toLocaleString("uz-UZ");
    const counts = `${t(lang, "r.c.sale")}: ${listings.length} · ${t(lang, "r.c.match")}: ${matches.length} · ${t(lang, "r.c.listing")}: ${groups.size}`;
    const head = `${t(lang, "r.new.header", { now })}\n${counts}\n`;

    const shown = [...groups.values()].slice(0, maxListings);
    const blocks = shown.map((g, i) => {
        const label = g.buyers.length > 1 ? `👥 ${t(lang, "lbl.buyer")} (${g.buyers.length}):` : `👤 ${t(lang, "lbl.buyer")}:`;
        const subs = g.buyers.map((x) => buyerLine(lang, x.buyer, x.reasons, x.score)).join("\n");
        return `${listingHead(lang, g.listing, i + 1)}\n${label}\n${subs}`;
    });
    const more = groups.size > shown.length ? "\n\n" + t(lang, "r.more", { n: groups.size - shown.length }) : "";

    const photos = shown.filter((g) => g.listing.photos?.length).slice(0, 3).map((g) => ({
        url: g.listing.photos[0],
        caption: `${typeIcon(g.listing.propertyType)} ${g.listing.propertyType || t(lang, "lbl.prop")} · ${g.listing.district || ""} — 💰 ${money(g.listing.price, g.listing.currency)}${g.listing.link ? `\n🔗 ${g.listing.link}` : ""}`,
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
const DONE_STATUSES = new Set(["CLOSED", "DEAD"]);
function stLabel(lang: Lang, status: string): string { return t(lang, "st." + status); }

// Deal yorlig'i (ijara) + narx (ijara "/oy", narx tushgan bo'lsa 📉 eski narx chizilgan)
function dealTag(lang: Lang, dealType?: string | null): string { return dealType === "RENT" ? ` · 🔑 ${t(lang, "tag.rent")}` : ""; }
function priceBit(lang: Lang, l: RealtorListing): string {
    const per = l.dealType === "RENT" ? t(lang, "unit.month") : "";
    const drop = (l.prevPrice != null && l.price != null && l.prevPrice > l.price)
        ? ` 📉 <s>${money(l.prevPrice, l.currency)}</s>` : "";
    return `💰 ${money(l.price, l.currency)}${per}${drop}`;
}
function budgetBit(lang: Lang, b: RealtorBuyer): string {
    const per = b.dealType === "RENT" ? t(lang, "unit.month") : "";
    return `${t(lang, "lbl.budget")} ${money(b.budgetMin, b.currency)}–${money(b.budgetMax, b.currency)}${per}`;
}

// Bitta mos juftlik kartasi (e'lon + xaridor + holat). Telefon <code> — bosib nusxa olinadi.
function matchCardText(lang: Lang, l: RealtorListing, b: RealtorBuyer, reasons: string[], score: number, status: string): string {
    const room = t(lang, "unit.room");
    const lbits = [priceBit(lang, l)];
    if (l.rooms != null) lbits.push(`${l.rooms} ${room}`);
    const area = listingAreaBit(lang, l);
    if (area) lbits.push(area);
    if (l.floor) lbits.push(`${esc(l.floor)} ${t(lang, "lbl.floor")}`);
    const seller: string[] = [];
    if (l.sellerName) seller.push(`👤 ${esc(l.sellerName)}`);
    if (l.phone) seller.push(`📞 <code>${esc(l.phone)}</code>`);
    if (l.link) seller.push(`🔗 <a href="${esc(l.link)}">${t(lang, "r.c.listing")}</a>`);
    const bbits = [b.name ? esc(b.name) : t(lang, "lbl.anon.buyer"), budgetBit(lang, b)];
    if (b.rooms != null) bbits.push(`${b.rooms} ${room}`);
    if (b.phone) bbits.push(`📞 <code>${esc(b.phone)}</code>`);
    return [
        `${typeIcon(l.propertyType)} <b>${esc(l.propertyType || t(lang, "lbl.prop"))} · ${esc(l.district || "")}</b>${dealTag(lang, l.dealType)}`,
        lbits.join(" · "),
        seller.length ? `${t(lang, "lbl.seller")}: ${seller.join(" · ")}` : "",
        `${strengthDot(score)} ${t(lang, "lbl.buyer")}: ${bbits.join(" · ")}`,
        reasons.length ? `${t(lang, "lbl.match")}: ${reasons.join(", ")}` : "",
        `${t(lang, "lbl.status")}: <b>${stLabel(lang, status)}</b>`,
    ].filter(Boolean).join("\n");
}

// Karta tugmalari (bajarilmagan juftlik uchun). Yopilgan/o'lik bo'lsa tugmasiz.
// buyerSub: xaridor Telegram obunachisi bo'lsa — "Mijozga yubor" tugmasi (ruxsat-gate).
function matchCardKeyboard(lang: Lang, leadId: number, buyerSub?: { subscriber: boolean; sent: boolean }, media?: { id: string; photos: number; hasGeo: boolean }): Kb {
    const rows: Btn[][] = [];
    // Uy rasm/lokatsiyasi (bazada bo'lsa) — kerak bo'lganda so'rab oladi (hammasi birdan emas)
    const mrow: Btn[] = [];
    if (media?.photos) mrow.push({ text: `${t(lang, "b.photos")} (${media.photos})`, callback_data: `ph:${media.id}`, style: "primary" });
    if (media?.hasGeo) mrow.push({ text: t(lang, "b.location"), callback_data: `lo:${media.id}`, style: "primary" });
    if (mrow.length) rows.push(mrow);
    rows.push(
        [{ text: t(lang, "b.contacted"), callback_data: `ld:${leadId}:c` }, { text: t(lang, "b.viewing"), callback_data: `ld:${leadId}:v` }],
        [{ text: t(lang, "b.deal"), callback_data: `ld:${leadId}:k`, style: "success" }, { text: t(lang, "b.closed"), callback_data: `ld:${leadId}:z`, style: "success" }],
        [{ text: t(lang, "b.dead"), callback_data: `ld:${leadId}:x`, style: "danger" }],
        [{ text: t(lang, "b.draft"), callback_data: `dm:${leadId}` }],
    );
    if (buyerSub?.subscriber) {
        rows.push([{ text: buyerSub.sent ? t(lang, "b.sent") : t(lang, "b.send"), callback_data: `bs:${leadId}`, style: "success" }]);
    }
    return { inline_keyboard: rows };
}
// E'londan media-tugma holatini chiqaradi (rasm soni + koordinata bor-yo'qligi)
function listingMedia(l: Pick<RealtorListing, "id" | "photos" | "lat" | "lng">): { id: string; photos: number; hasGeo: boolean } {
    return { id: l.id, photos: l.photos?.length ?? 0, hasGeo: l.lat != null && l.lng != null };
}

// Mos juftliklarни KARTA sifatida yuboradi (har biri holat belgisi + tugmalar bilan).
// CLOSED/DEAD belgilanganlar tashlanadi. silentIfEmpty=true (cron) — faol mos yo'q bo'lsa jim.
export async function sendMatchCards(
    chatId: number | string,
    matches: Match[],
    opts: { header: string; max?: number; silentIfEmpty?: boolean; lang?: Lang },
): Promise<number> {
    const lang = opts.lang ?? "uz";
    const max = opts.max ?? 12;
    const consider = matches.slice(0, 80);
    if (!consider.length) {
        if (!opts.silentIfEmpty) await sendMessage(chatId, `${opts.header}\n${t(lang, "r.none")}`);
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
        if (!opts.silentIfEmpty) await sendMessage(chatId, `${opts.header}\n${t(lang, "r.active.none")}`);
        return 0;
    }
    const shown = active.slice(0, max);
    await sendMessage(chatId, `${opts.header}\n${t(lang, "r.active", { n: active.length, k: shown.length })}`);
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
            text: matchCardText(lang, m.listing, m.buyer, m.reasons, m.score, L.status),
            parse_mode: "HTML",
            disable_web_page_preview: true,
            reply_markup: matchCardKeyboard(lang, L.id, buyerSub, listingMedia(m.listing)),
        });
    }
    return shown.length;
}

interface TgCallbackQuery { id: string; from?: { id: number; first_name?: string; username?: string; language_code?: string }; data?: string; message?: { message_id: number; chat: { id: number } } }

// Inline tugma bosilganda — leadни yangilaydi, toast ko'rsatadi, kartani qayta chizadi.
export async function handleLeadCallback(cq: TgCallbackQuery): Promise<void> {
    const lang = cq.from ? await agentLang(cq.from.id, cq.from.language_code) : "uz";
    const mm = (cq.data || "").match(/^ld:(\d+):([cvkzx])$/);
    if (!mm) { await tg("answerCallbackQuery", { callback_query_id: cq.id }); return; }
    const leadId = parseInt(mm[1], 10);
    const status = CODE_STATUS[mm[2]];
    let lead: { listingId: string; buyerId: string; sentToBuyerAt: Date | null } | null = null;
    try {
        lead = await prisma.realtorLead.update({ where: { id: leadId }, data: { status }, select: { listingId: true, buyerId: true, sentToBuyerAt: true } });
    } catch { await tg("answerCallbackQuery", { callback_query_id: cq.id, text: t(lang, "notfound") }); return; }
    await tg("answerCallbackQuery", { callback_query_id: cq.id, text: stLabel(lang, status) });

    const msg = cq.message;
    if (!msg) return;
    const [l, b] = await Promise.all([
        prisma.realtorListing.findUnique({ where: { id: lead.listingId } }),
        prisma.realtorBuyer.findUnique({ where: { id: lead.buyerId } }),
    ]);
    if (!l || !b) {
        await tg("editMessageText", {
            chat_id: msg.chat.id, message_id: msg.message_id,
            text: `${t(lang, "lbl.status")}: <b>${stLabel(lang, status)}</b>`, parse_mode: "HTML",
            reply_markup: { inline_keyboard: [] },
        });
        return;
    }
    const r = scoreMatch(l, b);
    const buyerSub = { subscriber: !!b.telegramChatId && !b.subPaused, sent: !!lead.sentToBuyerAt };
    await tg("editMessageText", {
        chat_id: msg.chat.id, message_id: msg.message_id,
        text: matchCardText(lang, l, b, r?.reasons ?? [], r?.score ?? 0, status),
        parse_mode: "HTML", disable_web_page_preview: true,
        reply_markup: DONE_STATUSES.has(status) ? { inline_keyboard: [] } : matchCardKeyboard(lang, leadId, buyerSub, listingMedia(l)),
    });
}

// ── Murojaat loyihasi (AI yozadi, rieltor tasdiqlaydi) ──
// Dictator uslubidagi gate: bot avtomat yubormaydi — rieltor "Ruxsat/Qayta yoz/Bekor" bilan boshqaradi.
type ListingLike = Pick<RealtorListing, "propertyType" | "district" | "rooms" | "areaM2" | "floor" | "price" | "currency" | "dealType"> & { description?: string | null };
function listingLine(lang: Lang, l: ListingLike): string {
    const bits: string[] = [];
    if (l.propertyType) bits.push(l.propertyType);
    if (l.district) bits.push(l.district);
    if (l.rooms != null) bits.push(`${l.rooms} ${t(lang, "unit.room")}`);
    const area = listingAreaBit(lang, l);
    if (area) bits.push(area);
    if (l.floor) bits.push(`${l.floor} ${t(lang, "lbl.floor")}`);
    if (l.price != null) bits.push(`${money(l.price, l.currency)}${l.dealType === "RENT" ? t(lang, "unit.month") : ""}`);
    return bits.join(", ");
}
// AI yo'q / xato bo'lsa ishlaydigan oddiy shablon (fail-safe). clientLang — mijoz tili.
function draftTemplate(clientLang: Lang, l: RealtorListing, b: RealtorBuyer): string {
    const name = b.name ? (clientLang === "en" ? ` ${b.name}` : `, ${b.name}`) : "";
    return t(clientLang, "draft.tpl", { name, listing: listingLine(clientLang, l) });
}
// Murojaat matni MIJOZ tilida yoziladi (mijozga yuboriladi).
async function draftOutreach(clientLang: Lang, l: RealtorListing, b: RealtorBuyer): Promise<string> {
    if (!aiAvailable()) return draftTemplate(clientLang, l, b);
    const langName = clientLang === "ru" ? "rus tilida (на русском)" : clientLang === "en" ? "ingliz tilida (in English)" : "o'zbek tilida";
    const ctx = JSON.stringify({
        mijoz: { ism: b.name, tuman: b.district, xona: b.rooms, byudjet: [b.budgetMin, b.budgetMax], tur: b.dealType },
        elon: { tur: l.propertyType, tuman: l.district, xona: l.rooms, maydon: listingAreaBit(clientLang, l), qavat: l.floor, narx: l.price, valyuta: l.currency, tur_deal: l.dealType },
    });
    const prompt =
        `Sen ko'chmas mulk rieltori nomidan mijozga yuboriladigan qisqa murojaat matnini ${langName} yozasan. ` +
        "Hurmatli, tabiiy, 2-3 jumla. deal: SALE=sotuv, RENT=oylik ijara. " +
        "Mijoz talabiga mos yangi e'lon haqida xabar ber, narx va asosiy ma'lumotni qisqa ayt, ko'rishga taklif qil. " +
        "Ma'lumotda yo'q narsani to'qima. Faqat xabar matnini yoz — sarlavha, izoh yoki qo'shimcha belgi qo'shma.\n\n" +
        `MA'LUMOT:\n${ctx}`;
    const out = (await aiText(prompt, { temperature: 0.7 }).catch(() => "")).trim();
    return out || draftTemplate(clientLang, l, b);
}
// Wrapper RIELTOR tilida (rieltor ko'radi), draft matni mijoz tilida.
function draftMessageText(rLang: Lang, b: RealtorBuyer, draft: string): string {
    const phone = b.phone ? `\n📞 <code>${esc(b.phone)}</code>` : "";
    return [
        `${t(rLang, "draft.title")} — ${b.name ? esc(b.name) : t(rLang, "lbl.anon.buyer")}${phone}`,
        "",
        `<code>${esc(draft)}</code>`,
        "",
        t(rLang, "draft.copy"),
    ].join("\n");
}
function draftKeyboard(rLang: Lang, leadId: number): Kb {
    return {
        inline_keyboard: [
            [{ text: t(rLang, "b.allow"), callback_data: `dma:${leadId}`, style: "success" }, { text: t(rLang, "b.rewrite"), callback_data: `dmr:${leadId}` }],
            [{ text: t(rLang, "b.cancel"), callback_data: `dmx:${leadId}`, style: "danger" }],
        ],
    };
}

// "Murojaat yoz" (dm:) / qayta yoz (dmr:) / ruxsat (dma:) / bekor (dmx:)
export async function handleDraftCallback(cq: TgCallbackQuery): Promise<void> {
    const rLang = cq.from ? await agentLang(cq.from.id, cq.from.language_code) : "uz";
    const mm = (cq.data || "").match(/^dm([rax]?):(\d+)$/);
    if (!mm) { await tg("answerCallbackQuery", { callback_query_id: cq.id }); return; }
    const action = mm[1]; // "" yangi, r qayta yoz, a ruxsat, x bekor
    const leadId = parseInt(mm[2], 10);
    const msg = cq.message;

    if (action === "a" || action === "x") {
        await tg("answerCallbackQuery", { callback_query_id: cq.id, text: action === "a" ? t(rLang, "draft.approved") : t(rLang, "draft.cancelled") });
        if (msg) await tg("editMessageReplyMarkup", { chat_id: msg.chat.id, message_id: msg.message_id, reply_markup: { inline_keyboard: [] } });
        return;
    }

    const lead = await prisma.realtorLead.findUnique({ where: { id: leadId }, select: { listingId: true, buyerId: true } });
    if (!lead) { await tg("answerCallbackQuery", { callback_query_id: cq.id, text: t(rLang, "notfound") }); return; }
    await tg("answerCallbackQuery", { callback_query_id: cq.id, text: action === "r" ? t(rLang, "draft.rewriting") : t(rLang, "draft.writing") });
    const [l, b] = await Promise.all([
        prisma.realtorListing.findUnique({ where: { id: lead.listingId } }),
        prisma.realtorBuyer.findUnique({ where: { id: lead.buyerId } }),
    ]);
    if (!l || !b) {
        if (msg) await tg("sendMessage", { chat_id: msg.chat.id, text: t(rLang, "notfound") });
        return;
    }
    const clientLang = cLang(b, null);
    const text = draftMessageText(rLang, b, await draftOutreach(clientLang, l, b));
    if (action === "r" && msg) {
        await tg("editMessageText", { chat_id: msg.chat.id, message_id: msg.message_id, text, parse_mode: "HTML", disable_web_page_preview: true, reply_markup: draftKeyboard(rLang, leadId) });
    } else if (msg) {
        await tg("sendMessage", { chat_id: msg.chat.id, text, parse_mode: "HTML", disable_web_page_preview: true, reply_markup: draftKeyboard(rLang, leadId) });
    }
}

// ── Obunachi mijozga e'lon yuborish (rieltor "Mijozga yubor" bosganda) ──
// Mijozga sotuvchi telefoni/link BERILMAYDI (rieltor brokerligini saqlash) — faqat e'lon tavsifi.
function buyerListingText(clientLang: Lang, l: RealtorListing): string {
    const lbits = [priceBit(clientLang, l)];
    if (l.rooms != null) lbits.push(`${l.rooms} ${t(clientLang, "unit.room")}`);
    const area = listingAreaBit(clientLang, l);
    if (area) lbits.push(area);
    if (l.floor) lbits.push(`${esc(l.floor)} ${t(clientLang, "lbl.floor")}`);
    return [
        t(clientLang, "bl.title"),
        `${typeIcon(l.propertyType)} <b>${esc(l.propertyType || t(clientLang, "lbl.prop"))} · ${esc(l.district || "")}</b>${dealTag(clientLang, l.dealType)}`,
        lbits.join(" · "),
        "",
        t(clientLang, "bl.cta"),
    ].filter(Boolean).join("\n");
}

export async function handleBuyerSend(cq: TgCallbackQuery): Promise<void> {
    const rLang = cq.from ? await agentLang(cq.from.id, cq.from.language_code) : "uz";
    const mm = (cq.data || "").match(/^bs:(\d+)$/);
    if (!mm) { await tg("answerCallbackQuery", { callback_query_id: cq.id }); return; }
    const leadId = parseInt(mm[1], 10);
    const lead = await prisma.realtorLead.findUnique({ where: { id: leadId }, select: { listingId: true, buyerId: true, sentToBuyerAt: true } });
    if (!lead) { await tg("answerCallbackQuery", { callback_query_id: cq.id, text: t(rLang, "notfound") }); return; }
    if (lead.sentToBuyerAt) { await tg("answerCallbackQuery", { callback_query_id: cq.id, text: t(rLang, "bs.already") }); return; }
    const [l, b] = await Promise.all([
        prisma.realtorListing.findUnique({ where: { id: lead.listingId } }),
        prisma.realtorBuyer.findUnique({ where: { id: lead.buyerId } }),
    ]);
    if (!l || !b) { await tg("answerCallbackQuery", { callback_query_id: cq.id, text: t(rLang, "notfound") }); return; }
    if (!b.telegramChatId || b.subPaused) { await tg("answerCallbackQuery", { callback_query_id: cq.id, text: t(rLang, "bs.nosub") }); return; }

    const clientLang = cLang(b, null);
    await tg("sendMessage", { chat_id: b.telegramChatId, text: buyerListingText(clientLang, l), parse_mode: "HTML", disable_web_page_preview: true });
    if (l.photos && l.photos.length) await tg("sendPhoto", { chat_id: b.telegramChatId, photo: l.photos[0] });
    await prisma.realtorLead.update({ where: { id: leadId }, data: { sentToBuyerAt: new Date() } });
    await tg("answerCallbackQuery", { callback_query_id: cq.id, text: t(rLang, "bs.sent") });

    const msg = cq.message;
    if (msg) await tg("editMessageReplyMarkup", { chat_id: msg.chat.id, message_id: msg.message_id, reply_markup: matchCardKeyboard(rLang, leadId, { subscriber: true, sent: true }) });
}

// Barcha inline tugma bosilishlarini yo'naltiradi (lead holati / murojaat / mijozga yuborish).
export async function handleBotCallback(cq: TgCallbackQuery): Promise<void> {
    const data = cq.data || "";
    const lgm = data.match(/^lg:(uz|ru|en)$/);
    if (lgm && cq.from) {
        const lang = lgm[1] as Lang;
        await setAgentLang(cq.from.id, lang);
        await tg("answerCallbackQuery", { callback_query_id: cq.id, text: t(lang, "lang.changed") });
        const msg = cq.message;
        if (msg) await tg("editMessageText", { chat_id: msg.chat.id, message_id: msg.message_id, text: t(lang, "lang.changed"), parse_mode: "HTML" });
        await applyCommandMenus(cq.from.id, "realtor", lang);
        return;
    }
    if (data.startsWith("mi:")) return handleMgrCallback(cq);
    if (data.startsWith("ml:")) return handleFindHouses(cq);
    if (data.startsWith("ph:")) return handleListingPhotos(cq);
    if (data.startsWith("lo:")) return handleListingLocation(cq);
    if (data.startsWith("ld:")) return handleLeadCallback(cq);
    if (data.startsWith("bs:")) return handleBuyerSend(cq);
    if (data.startsWith("dm")) return handleDraftCallback(cq);
    await tg("answerCallbackQuery", { callback_query_id: cq.id });
}

// /bitimlar — faol (jarayondagi) bitimlar: bog'lanilgan/ko'rsatuv/kelishilgan.
export async function buildPipeline(lang: Lang = "uz"): Promise<string> {
    const leads = await prisma.realtorLead.findMany({
        where: { status: { in: ["CONTACTED", "VIEWING", "DEAL"] } },
        orderBy: { updatedAt: "desc" }, take: 50,
    });
    if (!leads.length) return t(lang, "pipe.none");
    const lids = [...new Set(leads.map((l) => l.listingId))];
    const bids = [...new Set(leads.map((l) => l.buyerId))];
    const [ls, bs] = await Promise.all([
        prisma.realtorListing.findMany({ where: { id: { in: lids } } }),
        prisma.realtorBuyer.findMany({ where: { id: { in: bids } } }),
    ]);
    const lmap = new Map(ls.map((x) => [x.id, x]));
    const bmap = new Map(bs.map((x) => [x.id, x]));
    const anon = t(lang, "lbl.anon.buyer");
    const rows = leads.map((L, i) => {
        const l = lmap.get(L.listingId);
        const b = bmap.get(L.buyerId);
        const li = l ? `${l.propertyType || t(lang, "lbl.prop")} · ${l.district || ""}${l.dealType === "RENT" ? " 🔑" : ""} · ${money(l.price, l.currency)}${l.dealType === "RENT" ? t(lang, "unit.month") : ""}` : t(lang, "notfound");
        const bphone = b?.phone ? ` 📞 <code>${esc(b.phone)}</code>` : "";
        const bi = b ? (b.name || anon) : anon;
        return `${i + 1}. ${stLabel(lang, L.status)} — ${esc(li)} ↔ ${esc(bi)}${bphone}`;
    }).join("\n");
    return `${t(lang, "pipe.title", { n: leads.length })}\n${rows}`;
}

// ══════════════════════════════════════════════════════════════════
// XARIDOR OBUNASI (self-serve) — oq ro'yxatda bo'lmagan foydalanuvchi = potensial xaridor.
// Mijoz botni START qilib, talabini tugmalar bilan tanlaydi (mulk → deal → valyuta → tuman →
// byudjet → xona). Bot RealtorBuyer yozuvini (telegramChatId bo'yicha) yaratadi/yangilaydi.
// requestedAt != null = obuna tugagan belgisi. Mos e'lon chiqsa rieltor kartada "Mijozga yubor".
// ══════════════════════════════════════════════════════════════════

// Mulk tur kalitlari (tugma matni i18n: t(lang, "t." + key))
const SUB_TYPE_KEYS = ["kvartira", "uy", "tijorat", "yer"] as const;

// Mijoz tili: RealtorBuyer.lang yoki Telegram language_code'dan
function cLang(rec: { lang?: string | null } | null | undefined, code?: string | null): Lang {
    return rec?.lang ? asLang(rec.lang) : pickLang(code);
}

// Tugma rangi (Bot API 9.4+): "primary" ko'k · "success" yashil · "danger" qizil. Berilmasa — ilova standarti.
type BtnStyle = "primary" | "success" | "danger";
type Btn = { text: string; callback_data: string; style?: BtnStyle };
type Kb = { inline_keyboard: Btn[][] };
function kb(rows: Btn[][]): Kb { return { inline_keyboard: rows }; }

// Til tanlash klaviaturasi (mijoz ham rieltor ham ishlatadi: lg:<lang>)
export function langKeyboard(): Kb {
    return kb(LANGS.map((l) => [{ text: langLabel(l), callback_data: `lg:${l}` }]));
}

function subTypeKb(lang: Lang): Kb {
    const rows = SUB_TYPE_KEYS.map((k) => [{ text: t(lang, "t." + k), callback_data: `sub:typ:${k}` }]);
    rows.push([{ text: t(lang, "any"), callback_data: "sub:typ:any" }]);
    return kb(rows);
}
function subDealKb(lang: Lang): Kb {
    return kb([[{ text: t(lang, "deal.buy"), callback_data: "sub:deal:SALE", style: "success" }, { text: t(lang, "deal.rent"), callback_data: "sub:deal:RENT", style: "primary" }]]);
}
function subCurKb(lang: Lang): Kb {
    return kb([[{ text: t(lang, "cur.som"), callback_data: "sub:cur:som" }, { text: t(lang, "cur.ye"), callback_data: "sub:cur:ye" }]]);
}
function subDistrictKb(lang: Lang): Kb {
    const rows: { text: string; callback_data: string }[][] = [];
    for (let i = 0; i < DISTRICTS.length; i += 2) {
        rows.push(DISTRICTS.slice(i, i + 2).map((d, j) => ({ text: d, callback_data: `sub:dist:${i + j}` })));
    }
    rows.push([{ text: t(lang, "any"), callback_data: "sub:dist:any" }]);
    return kb(rows);
}
function subBudgetKb(lang: Lang, currency: string, deal: string): Kb {
    const cur = currency === "y.e" ? "y.e" : "so'm";
    const list = BUDGET_RANGES[`${cur}:${deal}`] || BUDGET_RANGES["so'm:SALE"];
    const rows = list.map((r, i) => [{ text: budgetLabel(lang, cur, r[0], r[1]), callback_data: `sub:bud:${i}` }]);
    rows.push([{ text: t(lang, "any"), callback_data: "sub:bud:any" }]);
    return kb(rows);
}
function subRoomsKb(lang: Lang): Kb {
    return kb([
        [{ text: "1", callback_data: "sub:room:1" }, { text: "2", callback_data: "sub:room:2" }, { text: "3", callback_data: "sub:room:3" }, { text: "4+", callback_data: "sub:room:4" }],
        [{ text: t(lang, "any"), callback_data: "sub:room:any" }],
    ]);
}
function subSummaryText(b: RealtorBuyer, lang: Lang): string {
    const deal = b.dealType === "RENT" ? t(lang, "val.rent") : t(lang, "val.buy");
    const cur = b.currency === "y.e" ? "y.e" : "so'm";
    const budget = (b.budgetMin != null || b.budgetMax != null)
        ? budgetLabel(lang, cur, b.budgetMin ?? 0, b.budgetMax ?? 0)
        : t(lang, "any");
    const typeLabel = b.propertyType ? t(lang, "t." + b.propertyType) : t(lang, "any");
    return [
        t(lang, "sub.summary.title"),
        "",
        `${t(lang, "f.type")}: <b>${esc(typeLabel)}</b>`,
        `${t(lang, "f.deal")}: <b>${deal}</b>`,
        `${t(lang, "f.district")}: <b>${esc(b.district || t(lang, "any"))}</b>`,
        `${t(lang, "f.budget")}: <b>${budget}</b>`,
        `${t(lang, "f.rooms")}: <b>${b.rooms != null ? b.rooms + (b.rooms >= 4 ? "+" : "") : t(lang, "any")}</b>`,
    ].join("\n");
}
function subSummaryKb(lang: Lang, paused: boolean): Kb {
    return kb([
        [{ text: t(lang, "btn.edit"), callback_data: "sub:edit", style: "primary" }],
        [{ text: paused ? t(lang, "btn.resume") : t(lang, "btn.stop"), callback_data: paused ? "sub:resume" : "sub:stop", style: paused ? "success" : "danger" }],
    ]);
}

function subFind(chatId: number | string) {
    return prisma.realtorBuyer.findUnique({ where: { telegramChatId: String(chatId) } });
}
async function subEnsure(chatId: number | string, name: string | null, lang?: Lang) {
    await prisma.realtorBuyer.upsert({
        where: { telegramChatId: String(chatId) },
        create: { telegramChatId: String(chatId), name: name || undefined, currency: "so'm", lang: lang || "uz" },
        update: name ? { name } : {},
    });
}
function subSet(chatId: number | string, data: Prisma.RealtorBuyerUpdateInput) {
    return prisma.realtorBuyer.update({ where: { telegramChatId: String(chatId) }, data });
}

// Mijoz /start — tanishtiruv (erkin yozish yoki /qidirish tugmalar bilan)
async function clientWelcome(chatId: number | string, lang: Lang): Promise<void> {
    await sendMessage(chatId, t(lang, "c.welcome"));
}
// Tugmali qidiruv oqimini boshlaydi (/qidirish, sub:edit, AI zaxira)
async function subFlowStart(chatId: number | string, name: string | null, lang: Lang): Promise<void> {
    await subEnsure(chatId, name, lang);
    await subSet(chatId, { requestedAt: null });
    await tg("sendMessage", { chat_id: chatId, text: t(lang, "sub.q.type"), parse_mode: "HTML", reply_markup: subTypeKb(lang) });
}
// /obunam — joriy so'rovni ko'rsatish/boshqarish
async function showSubscription(chatId: number | string, lang: Lang): Promise<void> {
    const s = await subFind(chatId);
    if (s?.requestedAt) {
        await tg("sendMessage", { chat_id: chatId, text: subSummaryText(s, lang), parse_mode: "HTML", reply_markup: subSummaryKb(lang, s.subPaused) });
    } else {
        await sendMessage(chatId, t(lang, "sub.none"));
    }
}

// Barcha rieltor chat id'lari (env doimiy + DB active) — hisobot/relay shularga boradi.
export async function realtorChatIds(): Promise<string[]> {
    const ids = new Set(allowedIds());
    try {
        const agents = await prisma.realtorAgent.findMany({ where: { active: true }, select: { telegramId: true } });
        for (const a of agents) ids.add(a.telegramId);
    } catch { /* DB yo'q → env */ }
    return [...ids];
}

// Rieltorlarga mijoz xabarini yetkazish (bir yo'nalishli relay). Sarlavha — har rieltor tilida,
// tasdiq — mijoz tilida.
async function relayToRealtors(chatId: number | string, who: string, username: string | null, text: string, lang: Lang): Promise<void> {
    const uname = username ? ` @${esc(username)}` : "";
    for (const id of await realtorChatIds()) {
        const rl = await agentLang(id);
        const body = `${t(rl, "relay.hdr")} — ${esc(who)}${uname}\n<code>id ${chatId}</code>\n\n${esc(text)}`;
        await tg("sendMessage", { chat_id: id, text: body, parse_mode: "HTML" });
    }
    await tg("sendMessage", { chat_id: chatId, text: t(lang, "relay.ok") });
}

// ── AI erkin-matn intake (Wave C) ──
// Mijoz erkin yozadi: buyer = mulk QIDIRYAPTI, seller = mulk TAKLIF qilyapti. AI bitta chaqiruvda
// maydonlarni ajratadi + rolni aniqlaydi + yetmaganini (ayniqsa narx) so'raydi. Holat RealtorIntake'da.
const INTAKE_MAX_TURNS = 6;
type IntakeFields = {
    propertyType?: string | null; dealType?: "SALE" | "RENT" | null; district?: string | null;
    rooms?: number | null; areaMin?: number | null; areaMax?: number | null;
    price?: number | null; budgetMin?: number | null; budgetMax?: number | null;
    currency?: "so'm" | "y.e" | null; phone?: string | null; note?: string | null;
};
type IntakeAI = { role: "buyer" | "seller" | "other"; fields: IntakeFields; ready: boolean; ask?: string | null };

function hasPrice(role: "buyer" | "seller", f: IntakeFields): boolean {
    return role === "seller" ? f.price != null && f.price > 0 : (f.budgetMin != null || f.budgetMax != null);
}
function mergeFields(a: IntakeFields, b: IntakeFields): IntakeFields {
    const out: Record<string, unknown> = { ...a };
    for (const [k, v] of Object.entries(b)) {
        if (v !== null && v !== undefined && v !== "") out[k] = v;
    }
    return out as IntakeFields;
}

async function aiIntake(lang: Lang, priorRole: string | null, prior: IntakeFields, message: string): Promise<IntakeAI | null> {
    const langName = lang === "ru" ? "на русском языке" : lang === "en" ? "in English" : "o'zbek tilida";
    const prompt =
        "Sen ko'chmas mulk rieltori botining intake yordamchisisan. Mijoz erkin matn yozadi. " +
        "ROL: buyer = mulk QIDIRAYOTGAN (sotib olmoqchi/ijaraga olmoqchi); seller = mulkni TAKLIF qilayotgan (sotmoqchi/ijaraga bermoqchi); other = tushunarsiz/salom. " +
        "Aniq JSON qaytar: {\"role\":\"buyer|seller|other\",\"fields\":{\"propertyType\":\"kvartira|uy|tijorat|yer yoki null\",\"dealType\":\"SALE|RENT|null\",\"district\":\"tuman nomi yoki null\",\"rooms\":son|null,\"areaMin\":son|null,\"areaMax\":son|null,\"price\":son|null,\"budgetMin\":son|null,\"budgetMax\":son|null,\"currency\":\"so'm|y.e|null\",\"phone\":\"raqam yoki null\",\"note\":\"qisqa izoh yoki null\"},\"ready\":true|false,\"ask\":\"...\"}. " +
        "price = seller narxi; budgetMin/budgetMax = buyer byudjeti. Narxni TO'LIQ songa aylantir (500 mln=500000000, 1.2 mlrd=1200000000, 40 ming $=40000). Dollar/$/y.e → currency=\"y.e\", aks holda \"so'm\". " +
        "deal: sotish/sotib olish=SALE, ijara/arenda=RENT. " +
        "AVVALGI_MALUMOT ni yangisi bilan BIRLASHTIR (eski qiymatni yo'qotma; faqat yangisi kelsa yangila). " +
        "ready=true FAQAT: rol aniq (buyer yoki seller) VA kamida narx/byudjet bor VA (propertyType yoki district bor). " +
        "ready=false bo'lsa 'ask' ga mijozga " + langName + " QISQA (1 jumla) savol yoz — eng muhim yetishmayotganini so'ra (avvalo narx/byudjet). ready=true bo'lsa ask=null. " +
        "Faqat JSON, boshqa matn yo'q.\n\n" +
        `AVVALGI_ROL: ${priorRole || "null"}\nAVVALGI_MALUMOT: ${JSON.stringify(prior)}\n\nMIJOZ_XABARI: ${message}`;
    return aiJSON<IntakeAI>(prompt, { temperature: 0.2 }).catch(() => null);
}

async function materializeBuyer(chatId: number | string, lang: Lang, name: string | null, f: IntakeFields): Promise<void> {
    const common = {
        propertyType: f.propertyType ?? undefined, district: f.district ?? undefined, rooms: f.rooms ?? undefined,
        areaMin: f.areaMin ?? undefined, areaMax: f.areaMax ?? undefined,
        budgetMin: f.budgetMin ?? undefined, budgetMax: f.budgetMax ?? undefined,
        phone: f.phone ?? undefined, note: f.note ?? undefined,
    };
    await prisma.realtorBuyer.upsert({
        where: { telegramChatId: String(chatId) },
        create: { telegramChatId: String(chatId), name: name || undefined, lang, requestedAt: new Date(), dealType: f.dealType ?? "SALE", currency: f.currency ?? "so'm", ...common },
        update: { name: name || undefined, lang, requestedAt: new Date(), subPaused: false, ...(f.dealType ? { dealType: f.dealType } : {}), ...(f.currency ? { currency: f.currency } : {}), ...common },
    });
}
async function materializeSeller(chatId: number | string, name: string | null, f: IntakeFields): Promise<void> {
    await prisma.realtorListing.create({
        data: {
            ownerChatId: String(chatId), dealType: f.dealType ?? "SALE",
            propertyType: f.propertyType ?? undefined, district: f.district ?? undefined,
            rooms: f.rooms ?? undefined, areaM2: f.areaMax ?? f.areaMin ?? undefined,
            price: f.price ?? undefined, currency: f.currency ?? "so'm",
            description: f.note ?? undefined, sellerName: name ?? undefined,
            phone: f.phone ?? undefined, postedBy: "client", listedAt: new Date(),
        },
    });
    // Rieltorlarga xabar — har biri o'z tilida.
    for (const rid of await realtorChatIds()) {
        const rl = await agentLang(rid);
        const line = listingLine(rl, { propertyType: f.propertyType ?? null, district: f.district ?? null, rooms: f.rooms ?? null, areaM2: f.areaMax ?? f.areaMin ?? null, description: f.note ?? null, floor: null, price: f.price ?? null, currency: f.currency ?? "so'm", dealType: f.dealType ?? "SALE" });
        const phone = f.phone ? `\n📞 <code>${esc(f.phone)}</code>` : "";
        await tg("sendMessage", { chat_id: rid, text: t(rl, "intake.seller.notify", { line, phone, id: chatId }), parse_mode: "HTML" });
    }
}

// Mijoz erkin matni → AI intake. AI yo'q/tushunarsiz bo'lsa: obunachi → relay, aks holda tugmalar.
async function handleClientText(
    chatId: number | string, lang: Lang, name: string | null, username: string | null,
    text: string, rec: RealtorBuyer | null,
): Promise<void> {
    const relayOrButtons = async () => {
        if (rec?.requestedAt) await relayToRealtors(chatId, name || rec.name || "Mijoz", username, text, lang);
        else await subFlowStart(chatId, name, lang);
    };
    if (!aiAvailable()) { await relayOrButtons(); return; }

    const intake = await prisma.realtorIntake.findUnique({ where: { telegramChatId: String(chatId) } }).catch(() => null);
    const prior = (intake?.data as unknown as IntakeFields) || {};
    const res = await aiIntake(lang, intake?.role ?? null, prior, text);
    if (!res) { await relayOrButtons(); return; }

    const role: "buyer" | "seller" | null =
        res.role === "buyer" || res.role === "seller" ? res.role
            : (intake?.role === "buyer" || intake?.role === "seller" ? intake.role : null);
    if (!role) {
        // Tushunarsiz va avvalgi sessiya yo'q: obunachi → relay, aks holda tanishtiruv.
        if (rec?.requestedAt) await relayToRealtors(chatId, name || rec.name || "Mijoz", username, text, lang);
        else await clientWelcome(chatId, lang);
        return;
    }

    const merged = mergeFields(prior, res.fields || {});
    const priced = hasPrice(role, merged);
    if (res.ready && priced) {
        if (role === "buyer") { await materializeBuyer(chatId, lang, name, merged); await sendMessage(chatId, t(lang, "intake.saved.buyer")); }
        else { await materializeSeller(chatId, name, merged); await sendMessage(chatId, t(lang, "intake.saved.seller")); }
        await prisma.realtorIntake.delete({ where: { telegramChatId: String(chatId) } }).catch(() => { });
        return;
    }

    const turns = (intake?.turns ?? 0) + 1;
    if (turns > INTAKE_MAX_TURNS) {
        await prisma.realtorIntake.delete({ where: { telegramChatId: String(chatId) } }).catch(() => { });
        await subFlowStart(chatId, name, lang);
        return;
    }
    await prisma.realtorIntake.upsert({
        where: { telegramChatId: String(chatId) },
        create: { telegramChatId: String(chatId), role, data: merged as unknown as Prisma.InputJsonValue, lang, name: name || undefined, username: username || undefined, turns },
        update: { role, data: merged as unknown as Prisma.InputJsonValue, lang, name: name || undefined, username: username || undefined, turns },
    });
    await sendMessage(chatId, !priced ? t(lang, "intake.need.price") : (res.ask || t(lang, "intake.need.price")));
}

export async function handleSubscriberMessage(
    msg: { text?: string; from?: { id: number; first_name?: string; username?: string; language_code?: string } },
    chatId: number,
): Promise<void> {
    const text = (msg.text || "").trim();
    const name = msg.from?.first_name || null;
    const code = msg.from?.language_code;
    const rec = await subFind(chatId);
    const lang = cLang(rec, code);

    if (text === "/til" || text === "/language" || text === "/язык") {
        await subEnsure(chatId, name, lang);
        await tg("sendMessage", { chat_id: chatId, text: t(lang, "lang.ask"), reply_markup: langKeyboard() });
        return;
    }
    if (text === "/start" || text === "/help") { await subEnsure(chatId, name, lang); await applyCommandMenus(chatId, "client", lang); await clientWelcome(chatId, lang); return; }
    if (text === "/yordam" || text === "/manual" || text === "/qollanma") { await sendMessage(chatId, clientManual(lang)); return; }
    if (text === "/qidirish") { await subFlowStart(chatId, name, lang); return; }
    if (text === "/obunam") { await showSubscription(chatId, lang); return; }
    if (text === "/myid") { await sendMessage(chatId, t(lang, "myid", { id: msg.from?.id ?? chatId })); return; }
    if (text === "/stop" || text === "/resume") {
        if (!rec?.requestedAt) { await showSubscription(chatId, lang); return; }
        const paused = text === "/stop";
        await subSet(chatId, { subPaused: paused });
        await sendMessage(chatId, paused ? t(lang, "sub.stopped.msg") : t(lang, "sub.resumed.msg"));
        return;
    }
    if (!text) return;
    if (text.startsWith("/")) { await subEnsure(chatId, name, lang); await clientWelcome(chatId, lang); return; } // noma'lum buyruq
    await handleClientText(chatId, lang, name, msg.from?.username || null, text, rec);
}

export async function handleSubscriberCallback(cq: TgCallbackQuery): Promise<void> {
    const data = cq.data || "";
    const msg = cq.message;
    if (!msg) { await tg("answerCallbackQuery", { callback_query_id: cq.id }); return; }
    const chatId = msg.chat.id;
    await subEnsure(chatId, cq.from?.first_name || null, pickLang(cq.from?.language_code));
    const rec0 = await subFind(chatId);
    let lang = cLang(rec0, cq.from?.language_code);
    const edit = (text: string, reply_markup: Kb) =>
        tg("editMessageText", { chat_id: chatId, message_id: msg.message_id, text, parse_mode: "HTML", disable_web_page_preview: true, reply_markup });
    const ack = (txt?: string) => tg("answerCallbackQuery", { callback_query_id: cq.id, ...(txt ? { text: txt } : {}) });

    let mm: RegExpMatchArray | null;
    // Til tanlash (lg:<lang>) — mijoz
    if ((mm = data.match(/^lg:(uz|ru|en)$/))) {
        lang = asLang(mm[1]);
        await subSet(chatId, { lang });
        await applyCommandMenus(chatId, "client", lang);
        await ack(t(lang, "lang.changed"));
        await edit(t(lang, "lang.changed"), kb([]));
        await clientWelcome(chatId, lang);
        return;
    }
    if (!data.startsWith("sub:")) { await ack(); return; }

    if ((mm = data.match(/^sub:typ:(\w+)$/))) {
        await subSet(chatId, { propertyType: mm[1] === "any" ? null : mm[1] });
        await ack(); await edit(t(lang, "sub.q.deal"), subDealKb(lang)); return;
    }
    if ((mm = data.match(/^sub:deal:(SALE|RENT)$/))) {
        await subSet(chatId, { dealType: mm[1] });
        await ack(); await edit(t(lang, "sub.q.cur"), subCurKb(lang)); return;
    }
    if ((mm = data.match(/^sub:cur:(som|ye)$/))) {
        await subSet(chatId, { currency: mm[1] === "ye" ? "y.e" : "so'm" });
        await ack(); await edit(t(lang, "sub.q.district"), subDistrictKb(lang)); return;
    }
    if ((mm = data.match(/^sub:dist:(\d+|any)$/))) {
        await subSet(chatId, { district: mm[1] === "any" ? null : (DISTRICTS[parseInt(mm[1], 10)] || null) });
        await ack();
        const s = await subFind(chatId);
        await edit(t(lang, "sub.q.budget"), subBudgetKb(lang, s?.currency || "so'm", s?.dealType || "SALE"));
        return;
    }
    if ((mm = data.match(/^sub:bud:(\d+|any)$/))) {
        if (mm[1] === "any") {
            await subSet(chatId, { budgetMin: null, budgetMax: null });
        } else {
            const s = await subFind(chatId);
            const cur = s?.currency === "y.e" ? "y.e" : "so'm";
            const r = (BUDGET_RANGES[`${cur}:${s?.dealType || "SALE"}`] || [])[parseInt(mm[1], 10)];
            if (r) await subSet(chatId, { budgetMin: r[0] || null, budgetMax: r[1] || null });
        }
        await ack(); await edit(t(lang, "sub.q.rooms"), subRoomsKb(lang)); return;
    }
    if ((mm = data.match(/^sub:room:(\d+|any)$/))) {
        await subSet(chatId, { rooms: mm[1] === "any" ? null : parseInt(mm[1], 10), requestedAt: new Date() });
        await ack(t(lang, "sub.ready.toast"));
        const s = await subFind(chatId);
        if (s) await edit(subSummaryText(s, lang), subSummaryKb(lang, s.subPaused));
        return;
    }
    if (data === "sub:edit") {
        await subSet(chatId, { requestedAt: null });
        await ack(); await edit(t(lang, "sub.q.type"), subTypeKb(lang)); return;
    }
    if (data === "sub:stop" || data === "sub:resume") {
        const paused = data === "sub:stop";
        await subSet(chatId, { subPaused: paused });
        await ack(paused ? t(lang, "sub.stopped.toast") : t(lang, "sub.resumed.toast"));
        const s = await subFind(chatId);
        if (s) await edit(paused ? subSummaryText(s, lang) + "\n\n" + t(lang, "sub.stopped.note") : subSummaryText(s, lang), subSummaryKb(lang, paused));
        return;
    }
    await ack();
}

// ══════════════════════════════════════════════════════════════════
// MIJOZ MENEJERI → BITIM RIELTORI (jamoa oqimi, 2026-12)
// Mijoz menejeri /yangi_mijoz (yoki "➕ Yangi mijoz" tugmasi) bilan mijoz talabini
// RANGLI inline tugmalar orqali kiritadi; bot yetmagan ma'lumotni (ism/telefon) so'raydi.
// Tugagach RealtorBuyer yaratiladi, mos uylar sanaladi va to'liq mijoz kartasi
// BITIM RIELTORIGA yuboriladi ("🔍 Mos uylarni ko'rish" tugmasi bilan).
// Sessiya RealtorIntake (role="mgr", data=JSON) da — chat bo'yicha bitta.
// ══════════════════════════════════════════════════════════════════

// Bitim rieltorlari (yo'naltirish manzili): env REALTOR_DEALER_IDS="111,222".
// Bo'sh bo'lsa — barcha rieltor/admin (fallback; kalit qo'yilgach aniq ularga boradi).
export async function dealerChatIds(): Promise<string[]> {
    const ids = (process.env.REALTOR_DEALER_IDS || "").split(",").map((s) => s.trim()).filter(Boolean);
    return ids.length ? ids : await realtorChatIds();
}

type MgrStep = "typ" | "deal" | "cur" | "dist" | "bud" | "room" | "name" | "phone";
type MgrData = {
    step: MgrStep;
    propertyType?: string | null;
    dealType?: "SALE" | "RENT";
    currency?: "so'm" | "y.e";
    district?: string | null;
    budgetMin?: number | null;
    budgetMax?: number | null;
    rooms?: number | null;
    clientName?: string | null;
    clientPhone?: string | null;
};

// ── Rangli inline klaviaturalar (mi: prefiks) ──
export function mgrNewBtnKb(lang: Lang): Kb {
    return kb([[{ text: "➕ " + t(lang, "mgr.new.btn"), callback_data: "mi:new", style: "primary" }]]);
}
function miTypeKb(lang: Lang): Kb {
    const rows = SUB_TYPE_KEYS.map((k) => [{ text: t(lang, "t." + k), callback_data: `mi:typ:${k}` }]);
    rows.push([{ text: "⚪️ " + t(lang, "any"), callback_data: "mi:typ:any" }]);
    return kb(rows);
}
function miDealKb(lang: Lang): Kb {
    // Rang endi haqiqiy (Bot API 9.4): sotib oladi = yashil, ijaraga = ko'k (rangli doira emoji shart emas)
    return kb([[
        { text: t(lang, "mgr.buy"), callback_data: "mi:deal:SALE", style: "success" },
        { text: t(lang, "mgr.rent"), callback_data: "mi:deal:RENT", style: "primary" },
    ]]);
}
function miCurKb(lang: Lang): Kb {
    return kb([[
        { text: "💵 " + t(lang, "cur.som"), callback_data: "mi:cur:som" },
        { text: "💲 " + t(lang, "cur.ye"), callback_data: "mi:cur:ye" },
    ]]);
}
function miDistrictKb(lang: Lang): Kb {
    const rows: { text: string; callback_data: string }[][] = [];
    for (let i = 0; i < DISTRICTS.length; i += 2) {
        rows.push(DISTRICTS.slice(i, i + 2).map((d, j) => ({ text: "📍 " + d, callback_data: `mi:dist:${i + j}` })));
    }
    rows.push([{ text: "⚪️ " + t(lang, "any"), callback_data: "mi:dist:any" }]);
    return kb(rows);
}
function miBudgetKb(lang: Lang, currency: string, deal: string): Kb {
    const cur = currency === "y.e" ? "y.e" : "so'm";
    const list = BUDGET_RANGES[`${cur}:${deal}`] || BUDGET_RANGES["so'm:SALE"];
    const rows = list.map((r, i) => [{ text: "💰 " + budgetLabel(lang, cur, r[0], r[1]), callback_data: `mi:bud:${i}` }]);
    rows.push([{ text: "⚪️ " + t(lang, "any"), callback_data: "mi:bud:any" }]);
    return kb(rows);
}
function miRoomsKb(lang: Lang): Kb {
    return kb([
        [
            { text: "1️⃣", callback_data: "mi:room:1" }, { text: "2️⃣", callback_data: "mi:room:2" },
            { text: "3️⃣", callback_data: "mi:room:3" }, { text: "4️⃣+", callback_data: "mi:room:4" },
        ],
        [{ text: "⚪️ " + t(lang, "any"), callback_data: "mi:room:any" }],
    ]);
}
function miPhoneKb(lang: Lang): Kb {
    return kb([[{ text: "⏭️ " + t(lang, "mgr.skip"), callback_data: "mi:phone:skip" }]]);
}

// ── Sessiya (RealtorIntake role="mgr") ──
async function mgrGet(chatId: number | string): Promise<MgrData | null> {
    const rec = await prisma.realtorIntake.findUnique({ where: { telegramChatId: String(chatId) } }).catch(() => null);
    if (!rec || rec.role !== "mgr") return null;
    return (rec.data as unknown as MgrData) || null;
}
async function mgrSet(chatId: number | string, lang: Lang, data: MgrData): Promise<void> {
    await prisma.realtorIntake.upsert({
        where: { telegramChatId: String(chatId) },
        create: { telegramChatId: String(chatId), role: "mgr", data: data as unknown as Prisma.InputJsonValue, lang },
        update: { role: "mgr", data: data as unknown as Prisma.InputJsonValue, lang },
    });
}
async function mgrClear(chatId: number | string): Promise<void> {
    await prisma.realtorIntake.deleteMany({ where: { telegramChatId: String(chatId), role: "mgr" } }).catch(() => { });
}

// Talab qisqa xulosasi (karta/edit uchun) — RealtorBuyer yoki MgrData bilan ishlaydi
function mgrReqLine(lang: Lang, d: { propertyType?: string | null; district?: string | null; rooms?: number | null; budgetMin?: number | null; budgetMax?: number | null; currency?: string | null; dealType?: string | null }): string {
    const cur = d.currency === "y.e" ? "y.e" : "so'm";
    const parts: string[] = [];
    parts.push(d.propertyType ? t(lang, "t." + d.propertyType) : t(lang, "any"));
    if (d.district) parts.push("📍 " + esc(d.district));
    if (d.rooms != null) parts.push(`${d.rooms}${d.rooms >= 4 ? "+" : ""} ${t(lang, "unit.room")}`);
    if (d.budgetMin != null || d.budgetMax != null) parts.push("💰 " + budgetLabel(lang, cur, d.budgetMin ?? 0, d.budgetMax ?? 0));
    parts.push(d.dealType === "RENT" ? `🔑 ${t(lang, "mgr.rent")}` : `🏷 ${t(lang, "mgr.buy")}`);
    return parts.join(" · ");
}

// /yangi_mijoz yoki "➕ Yangi mijoz" — oqimni boshlaydi.
export async function mgrStart(chatId: number | string, lang: Lang): Promise<void> {
    await mgrSet(chatId, lang, { step: "typ" });
    await tg("sendMessage", { chat_id: chatId, text: t(lang, "mgr.q.type"), parse_mode: "HTML", reply_markup: miTypeKb(lang) });
}

// mi:* tugma bosilishlari (menejer oqimi)
async function handleMgrCallback(cq: TgCallbackQuery): Promise<void> {
    const data = cq.data || "";
    const lang = cq.from ? await agentLang(cq.from.id, cq.from.language_code) : "uz";
    const chatId = cq.message?.chat.id;
    const ack = (txt?: string) => tg("answerCallbackQuery", { callback_query_id: cq.id, ...(txt ? { text: txt } : {}) });
    if (chatId == null) { await ack(); return; }

    if (data === "mi:new") { await ack(); await mgrStart(chatId, lang); return; }

    const d = await mgrGet(chatId);
    if (!d) { await ack(t(lang, "mgr.expired")); return; }
    const msgId = cq.message!.message_id;
    const edit = (text: string, reply_markup: Kb) =>
        tg("editMessageText", { chat_id: chatId, message_id: msgId, text, parse_mode: "HTML", disable_web_page_preview: true, reply_markup });

    let m: RegExpMatchArray | null;
    if ((m = data.match(/^mi:typ:(\w+)$/))) {
        d.propertyType = m[1] === "any" ? null : m[1]; d.step = "deal";
        await mgrSet(chatId, lang, d); await ack();
        await edit(t(lang, "mgr.q.deal"), miDealKb(lang)); return;
    }
    if ((m = data.match(/^mi:deal:(SALE|RENT)$/))) {
        d.dealType = m[1] as "SALE" | "RENT"; d.step = "cur";
        await mgrSet(chatId, lang, d); await ack();
        await edit(t(lang, "mgr.q.cur"), miCurKb(lang)); return;
    }
    if ((m = data.match(/^mi:cur:(som|ye)$/))) {
        d.currency = m[1] === "ye" ? "y.e" : "so'm"; d.step = "dist";
        await mgrSet(chatId, lang, d); await ack();
        await edit(t(lang, "mgr.q.district"), miDistrictKb(lang)); return;
    }
    if ((m = data.match(/^mi:dist:(\d+|any)$/))) {
        d.district = m[1] === "any" ? null : (DISTRICTS[parseInt(m[1], 10)] || null); d.step = "bud";
        await mgrSet(chatId, lang, d); await ack();
        await edit(t(lang, "mgr.q.budget"), miBudgetKb(lang, d.currency || "so'm", d.dealType || "SALE")); return;
    }
    if ((m = data.match(/^mi:bud:(\d+|any)$/))) {
        if (m[1] === "any") { d.budgetMin = null; d.budgetMax = null; }
        else {
            const cur = d.currency === "y.e" ? "y.e" : "so'm";
            const r = (BUDGET_RANGES[`${cur}:${d.dealType || "SALE"}`] || [])[parseInt(m[1], 10)];
            if (r) { d.budgetMin = r[0] || null; d.budgetMax = r[1] || null; }
        }
        d.step = "room"; await mgrSet(chatId, lang, d); await ack();
        await edit(t(lang, "mgr.q.rooms"), miRoomsKb(lang)); return;
    }
    if ((m = data.match(/^mi:room:(\d+|any)$/))) {
        d.rooms = m[1] === "any" ? null : parseInt(m[1], 10); d.step = "name";
        await mgrSet(chatId, lang, d); await ack();
        await edit("📋 " + mgrReqLine(lang, d), kb([]));
        await sendMessage(chatId, t(lang, "mgr.q.name"));
        return;
    }
    if (data === "mi:phone:skip") {
        await ack();
        if (d.step === "phone") await mgrFinalize(chatId, lang, cq.from?.first_name || null);
        return;
    }
    await ack();
}

// Menejer matn qadamlari (ism/telefon). Ishlov berilsa true qaytaradi (oqimni ushlaydi).
export async function handleMgrText(chatId: number | string, lang: Lang, text: string, managerName: string | null): Promise<boolean> {
    const d = await mgrGet(chatId);
    if (!d) return false;
    const body = text.trim();
    if (body === "/bekor" || body === "/cancel") { await mgrClear(chatId); await sendMessage(chatId, t(lang, "mgr.cancelled")); return true; }
    if (body.startsWith("/")) { await mgrClear(chatId); return false; } // boshqa komanda — oqimni tark etadi
    if (d.step === "name") {
        d.clientName = body.slice(0, 80); d.step = "phone";
        await mgrSet(chatId, lang, d);
        await tg("sendMessage", { chat_id: chatId, text: t(lang, "mgr.q.phone"), parse_mode: "HTML", reply_markup: miPhoneKb(lang) });
        return true;
    }
    if (d.step === "phone") {
        d.clientPhone = body.slice(0, 40);
        await mgrSet(chatId, lang, d);
        await mgrFinalize(chatId, lang, managerName);
        return true;
    }
    // tugma qadamida matn — tugmani tanlashni so'raymiz
    await sendMessage(chatId, t(lang, "mgr.use.buttons"));
    return true;
}

// Mijoz kartasi (bitim rieltori ko'radigan to'liq, aniq ma'lumot)
function mgrClientCard(lang: Lang, b: RealtorBuyer, managerName: string | null): string {
    const who = b.name ? esc(b.name) : t(lang, "lbl.anon.buyer");
    const phone = b.phone ? ` · 📞 <code>${esc(b.phone)}</code>` : "";
    return [
        `🆕 <b>${t(lang, "mgr.card.title")}</b>${managerName ? " — 👔 " + esc(managerName) : ""}`,
        `👤 <b>${who}</b>${phone}`,
        `📋 ${mgrReqLine(lang, b)}`,
    ].join("\n");
}

// Oqim yakuni — RealtorBuyer yaratadi, mos uylarni sanaydi, bitim rieltorlariga karta yuboradi.
async function mgrFinalize(chatId: number | string, lang: Lang, managerName: string | null): Promise<void> {
    const d = await mgrGet(chatId);
    if (!d) return;
    const buyer = await prisma.realtorBuyer.create({
        data: {
            name: d.clientName || undefined,
            phone: d.clientPhone || undefined,
            lang,
            propertyType: d.propertyType ?? undefined,
            dealType: d.dealType ?? "SALE",
            currency: d.currency ?? "so'm",
            district: d.district ?? undefined,
            budgetMin: d.budgetMin ?? undefined,
            budgetMax: d.budgetMax ?? undefined,
            rooms: d.rooms ?? undefined,
            requestedAt: new Date(),
            note: `${MGR_MARK} ${managerName || "menejer"} (id ${chatId})`,
        },
    });
    await mgrClear(chatId);

    const { matches } = await matchBuyers([buyer], 50);

    const dealers = await dealerChatIds();
    for (const did of dealers) {
        if (String(did) === String(chatId)) continue; // menejer o'zi dealer bo'lsa — kartani o'ziga yubormaydi
        const rl = await agentLang(did);
        await tg("sendMessage", {
            chat_id: did, text: mgrClientCard(rl, buyer, managerName), parse_mode: "HTML", disable_web_page_preview: true,
            reply_markup: kb([[{ text: "🔍 " + t(rl, "mgr.findhouses"), callback_data: `ml:${buyer.id}`, style: "primary" }]]),
        });
    }
    await tg("sendMessage", {
        chat_id: chatId, parse_mode: "HTML", disable_web_page_preview: true,
        text: mgrClientCard(lang, buyer, managerName) + "\n\n" + t(lang, "mgr.saved", { n: matches.length }),
    });
}

// ml:<buyerId> — bitim rieltori "Mos uylarni ko'rish" bosganda mos uy kartalarini chiqaradi.
async function handleFindHouses(cq: TgCallbackQuery): Promise<void> {
    const lang = cq.from ? await agentLang(cq.from.id, cq.from.language_code) : "uz";
    const chatId = cq.message?.chat.id;
    const m = (cq.data || "").match(/^ml:(.+)$/);
    await tg("answerCallbackQuery", { callback_query_id: cq.id });
    if (!m || chatId == null) return;
    const buyer = await prisma.realtorBuyer.findUnique({ where: { id: m[1] } });
    if (!buyer) { await sendMessage(chatId, t(lang, "notfound")); return; }
    const { matches } = await matchBuyers([buyer], 50);
    const n = await sendMatchCards(chatId, matches, { lang, header: "🏘 " + t(lang, "mgr.matches.header"), max: 10, silentIfEmpty: true });
    if (!n) await sendMessage(chatId, t(lang, "mgr.nomatch"));
}

// ── Uy media (so'rov bo'yicha) — rasm va lokatsiya bazada; kerak bo'lganda o'sha uyniki yuboriladi ──
// ph:<listingId> — e'lon rasmlarini albom bilan yuboradi.
async function handleListingPhotos(cq: TgCallbackQuery): Promise<void> {
    const lang = cq.from ? await agentLang(cq.from.id, cq.from.language_code) : "uz";
    const chatId = cq.message?.chat.id;
    const m = (cq.data || "").match(/^ph:(.+)$/);
    await tg("answerCallbackQuery", { callback_query_id: cq.id });
    if (!m || chatId == null) return;
    const l = await prisma.realtorListing.findUnique({ where: { id: m[1] }, select: { photos: true } });
    if (!l || !l.photos?.length) { await sendMessage(chatId, t(lang, "photos.none")); return; }
    const photos = l.photos.slice(0, 10); // Telegram albom 10 tagacha
    // Har rasmga AUS suv belgisi (bo'lmasa asl URL bilan yuboriladi)
    const items: PhotoItem[] = await Promise.all(photos.map(async (url): Promise<PhotoItem> => {
        const buffer = await watermarkTiled(url);
        return buffer ? { buffer } : { url };
    }));
    if (items.length === 1) { await sendOnePhoto(chatId, items[0]); return; }
    const ok = await sendPhotoAlbum(chatId, items);
    if (!ok) { for (const it of items) await sendOnePhoto(chatId, it); } // albom o'tmasa birma-bir
}

// lo:<listingId> — e'lon joylashuvini (Telegram lokatsiya + Maps havolasi) yuboradi.
async function handleListingLocation(cq: TgCallbackQuery): Promise<void> {
    const lang = cq.from ? await agentLang(cq.from.id, cq.from.language_code) : "uz";
    const chatId = cq.message?.chat.id;
    const m = (cq.data || "").match(/^lo:(.+)$/);
    await tg("answerCallbackQuery", { callback_query_id: cq.id });
    if (!m || chatId == null) return;
    const l = await prisma.realtorListing.findUnique({ where: { id: m[1] }, select: { lat: true, lng: true, addressText: true, district: true } });
    if (!l || l.lat == null || l.lng == null) { await sendMessage(chatId, t(lang, "loc.none")); return; }
    await tg("sendLocation", { chat_id: chatId, latitude: l.lat, longitude: l.lng });
    const maps = `https://www.google.com/maps/search/?api=1&query=${l.lat},${l.lng}`;
    const where = esc(l.addressText || l.district || "");
    await tg("sendMessage", { chat_id: chatId, parse_mode: "HTML", disable_web_page_preview: true, text: `📍 ${where ? where + "\n" : ""}<a href="${maps}">${t(lang, "loc.route")}</a>` });
}

// ── AUS web paneli: tanlangan e'lonni Telegram'ga yuboradi (rasm+joylashuv+matn) ──
// plan buildSendPlan() (aus-send.ts) dan keladi. Matn HTML-escape qilinadi (sendMessage HTML parse_mode).
export async function sendListingSelection(
    chatId: number | string,
    plan: { text: string | null; photoUrls: string[]; location: { lat: number; lng: number } | null },
): Promise<boolean> {
    if (!TOKEN) return false;
    let okAny = false;

    const photos = plan.photoUrls.slice(0, 10); // Telegram albom 10 tagacha
    if (photos.length) {
        const items: PhotoItem[] = await Promise.all(photos.map(async (url): Promise<PhotoItem> => {
            const buffer = await watermarkTiled(url);
            return buffer ? { buffer } : { url };
        }));
        if (items.length === 1) {
            okAny = (await sendOnePhoto(chatId, items[0])) || okAny;
        } else {
            const ok = await sendPhotoAlbum(chatId, items);
            if (ok) okAny = true;
            else for (const it of items) okAny = (await sendOnePhoto(chatId, it)) || okAny; // albom o'tmasa birma-bir
        }
    }

    if (plan.text) {
        okAny = (await sendMessage(chatId, esc(plan.text))) || okAny;
    }

    if (plan.location) {
        const r = await tg("sendLocation", { chat_id: chatId, latitude: plan.location.lat, longitude: plan.location.lng }) as { ok?: boolean } | null;
        okAny = !!r?.ok || okAny;
    }

    return okAny;
}

export { findMatches };
