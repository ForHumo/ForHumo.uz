// Bozor Narxida Telegram kanal agenti (Faza 1).
// Oqim: admin yopiq botga video/rasm + link yuboradi → AI post matnini yozadi → admin
// ko'rib tasdiqlaydi → post navbatga tushadi → kunlik 5 slotda (cron) kanalga chiqadi.
// Webhook: /api/telegram/bn-admin/webhook. Cron: /api/cron/bn-channel-post/[slot].
// Setup: scripts/bn-admin-setup.mjs (setWebhook + menyu).
// ⚠️ Emoji: CLAUDE.md "emoji yo'q" qoidasidan ISTISNO (founder qarori 2026-12-10) — kanal
// postlari va shu admin bot emoji bilan. Diniy-sezgir emoji (cho'chqa, alkogol) baribir yo'q.

import { createHash } from "crypto";
import type { BnChannelPost } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { aiAnalyzeMediaBuffer } from "@/lib/ai";
import { generateCaption, entitiesToHtml, instagramText, esc, plain, type TgEntity } from "@/lib/bn-channel-caption";
import { parseVideoMessage } from "@/lib/bn-video-link-parse";

const TOKEN = process.env.BN_ADMIN_BOT_TOKEN;
export const CHANNEL = process.env.BN_CHANNEL_ID || "@BozorNarxidauz";
const CHANNEL_PUBLIC = CHANNEL.startsWith("@") ? `https://t.me/${CHANNEL.slice(1)}` : null;

// Toshkent soati (UTC+5). vercel.json'dagi 5 ta kunlik cron shu soatlarga mos.
export const SLOTS = [9, 12, 15, 18, 21];
const TZ_OFFSET_MS = 5 * 3600_000;

export function botConfigured(): boolean { return !!TOKEN; }

// Webhook secret tokendan hosil qilinadi — alohida env shart emas.
export function webhookSecret(): string | null {
    if (!TOKEN) return null;
    return createHash("sha256").update(`bn-admin:${TOKEN}`).digest("hex").slice(0, 48);
}

// Video-passport endpoint maxfiy kaliti — bot tokenidan hosil qilinadi (alohida env YO'Q).
// Montaj sessiyasidagi scripts/bn-push-reel.mjs AYNAN shu formula bilan hisoblaydi.
export function passportSecret(): string | null {
    if (!TOKEN) return null;
    return createHash("sha256").update(`bn-passport:${TOKEN}`).digest("hex").slice(0, 48);
}

// ── Telegram API ──
type TgResp<T = unknown> = { ok: boolean; result?: T; description?: string };
export async function tg<T = unknown>(method: string, body: Record<string, unknown>): Promise<TgResp<T>> {
    if (!TOKEN) return { ok: false, description: "no_token" };
    try {
        const r = await fetch(`https://api.telegram.org/bot${TOKEN}/${method}`, {
            method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
        });
        return (await r.json().catch(() => ({ ok: false, description: "bad_json" }))) as TgResp<T>;
    } catch (e) {
        return { ok: false, description: String(e).slice(0, 200) };
    }
}
export async function say(chatId: number | string, text: string, extra: Record<string, unknown> = {}) {
    return tg("sendMessage", { chat_id: chatId, text, parse_mode: "HTML", disable_web_page_preview: true, ...extra });
}
// Multipart yuklash (bayt bilan — file_id olish uchun; JSON tg() faqat mavjud file_id'ni yuboradi).
type TgFile = { buffer: Buffer; filename: string; contentType: string };
async function tgUpload<T = unknown>(method: string, fields: Record<string, string | number | boolean | undefined>, files: Record<string, TgFile>): Promise<TgResp<T>> {
    if (!TOKEN) return { ok: false, description: "no_token" };
    try {
        const form = new FormData();
        for (const [k, v] of Object.entries(fields)) if (v !== undefined) form.append(k, String(v));
        for (const [k, f] of Object.entries(files)) form.append(k, new Blob([new Uint8Array(f.buffer)], { type: f.contentType }), f.filename);
        const r = await fetch(`https://api.telegram.org/bot${TOKEN}/${method}`, { method: "POST", body: form });
        return (await r.json().catch(() => ({ ok: false, description: "bad_json" }))) as TgResp<T>;
    } catch (e) {
        return { ok: false, description: String(e).slice(0, 200) };
    }
}

// ── Ruxsat: FAQAT belgilangan ega(lar) ──
// 2026-12-12: kanal creator/administrator fallback OLIB TASHLANDI. Avval
// @BozorNarxidauz kanalining ISTALGAN admini bot orqali post qo'ya olardi —
// bu zaiflik edi. Endi faqat quyidagi TG ID(lar) (+ ixtiyoriy BN_ADMIN_ALLOWED_IDS
// env, vergul bilan) post qo'ya oladi. Yangi odam qo'shish uchun ID shu yerga
// yoki env'ga qo'shiladi.
const BN_POSTER_IDS = ["8090445018"]; // @AbduvorisKakhramonov (ega)

export async function isAdmin(userId: number): Promise<boolean> {
    const extra = (process.env.BN_ADMIN_ALLOWED_IDS || "").split(",").map((s) => s.trim()).filter(Boolean);
    return [...BN_POSTER_IDS, ...extra].includes(String(userId));
}

// ── Matndan link / narx ajratish ──
export function extractInput(text: string): { instagram: string | null; youtube: string | null; uzum: string | null; price: number | null; note: string } {
    const urls = text.match(/https?:\/\/\S+/gi) || [];
    const instagram = urls.find((u) => /instagram\.com|instagr\.am/i.test(u)) || null;
    const youtube = urls.find((u) => /youtube\.com|youtu\.be/i.test(u)) || null;
    const uzum = urls.find((u) => /uzum\.uz/i.test(u)) || null;
    const noUrls = text.replace(/https?:\/\/\S+/gi, " ");
    return { instagram, youtube, uzum, price: extractPrice(noUrls), note: noUrls.replace(/\s+/g, " ").trim() };
}
function extractPrice(text: string): number | null {
    const toNum = (s: string) => Number(s.replace(/[^\d]/g, ""));
    const ok = (n: number) => n >= 1000 && n <= 1_000_000_000;
    // Avval valyuta so'zi bilan kelgan raqam ("149 000 so'm"), keyin istalgan katta raqam.
    const withCur = [...text.matchAll(/(\d[\d\s.,]*\d)\s*(so['‘’`]?m|sum|сум|uzs)/gi)].map((m) => toNum(m[1])).find(ok);
    if (withCur) return withCur;
    const any = (text.match(/\d[\d\s.,]*\d/g) || []).map(toNum).find(ok);
    return any ?? null;
}
// Xabar matnlari uchun xavfsiz qisqa matn
export function sanitizeCaption(s: string): string { return esc(s).trim().slice(0, 1000); }
const NOTE_VOICE = "[Videodagi gap]:";
const NOTE_PASSPORT = "[VIDEO PASPORT]";
const PASSPORT_WINDOW_MS = 2 * 3600_000;   // pasport va video shu oraliqda bir-biriga bog'lanadi

// ── Video pasport (montaj sessiyasi chiqaradigan .json, versiya 1) ──
// Unda tekshirilgan transcript + facts bor → bot ovozni qayta eshitmaydi, narx/manzilni faqat facts'dan oladi.
export interface VideoPassport {
    version?: number; brand?: string; slug?: string; title?: string; date?: string;
    transcript?: string; facts?: unknown; hashtags?: string[];
    links?: { instagram?: string | null; youtube?: string | null; telegram?: string | null };
}
function isPassportDoc(d?: TgMsg["document"]): boolean {
    return !!d && (/json/i.test(d.mime_type || "") || /\.json$/i.test(d.file_name || ""));
}
async function downloadPassport(fileId: string): Promise<VideoPassport | null> {
    if (!TOKEN) return null;
    const f = await tg<{ file_path?: string }>("getFile", { file_id: fileId });
    if (!f.ok || !f.result?.file_path) return null;
    const r = await fetch(`https://api.telegram.org/file/bot${TOKEN}/${f.result.file_path}`);
    if (!r.ok) return null;
    try {
        const j = JSON.parse((await r.text()).replace(/^\uFEFF/, "")) as VideoPassport;
        return j && typeof j === "object" && (j.transcript || j.facts) ? j : null;
    } catch { return null; }
}
function passportNote(p: VideoPassport): string {
    const parts = [
        `${NOTE_PASSPORT} Montaj sessiyasi tekshirgan ma'lumot. Narx, model, manzil, telefon va yetkazib berishni FAQAT "facts"dan ol; facts'da bo'lmasa — yozma.`,
        p.title ? `Sarlavha: ${p.title}` : "",
        p.facts ? `facts: ${JSON.stringify(p.facts).slice(0, 3000)}` : "",
        p.hashtags?.length ? `Tavsiya heshteglar (tovar tegi uchun): ${p.hashtags.join(" ")}` : "",
        p.transcript ? `Videodagi gap (hook uchun): ${p.transcript.slice(0, 3000)}` : "",
    ];
    return parts.filter(Boolean).join("\n");
}
async function handlePassport(chatId: number, doc: NonNullable<TgMsg["document"]>) {
    const pp = await downloadPassport(doc.file_id);
    if (!pp) return void say(chatId, "❌ Pasport faylini o'qib bo'lmadi. U montaj sessiyasi chiqargan .json (transcript/facts bilan) bo'lishi kerak.");
    if (pp.version && pp.version > 1) await say(chatId, `ℹ️ Pasport versiyasi ${pp.version} — men 1-versiyani bilaman, mos maydonlarni ishlataman.`);
    const note = passportNote(pp);
    const ig = pp.links?.instagram || null;
    // Shu admin'ning oxirgi (hali chiqmagan) reel qoralamasiga bog'laymiz.
    const target = await prisma.bnChannelPost.findFirst({
        where: { adminChatId: String(chatId), kind: "REEL", status: { in: ["NEED_LINK", "DRAFT", "EDITING"] }, createdAt: { gte: new Date(Date.now() - PASSPORT_WINDOW_MS) } },
        orderBy: { createdAt: "desc" },
    });
    if (!target) {
        // Video hali kelmagan — pasportni kutib turamiz (keyingi video unga bog'lanadi).
        await prisma.bnChannelPost.updateMany({ where: { adminChatId: String(chatId), status: "NEED_VIDEO" }, data: { status: "CANCELLED" } });
        await prisma.bnChannelPost.create({ data: { kind: "REEL", mediaType: "video", fileId: "", link: ig, note, adminChatId: String(chatId), status: "NEED_VIDEO" } });
        return void say(chatId, `📄 Pasport qabul qilindi${pp.title ? `: <b>${esc(pp.title)}</b>` : ""}.\n🎬 Endi shu <b>videoni</b> yuboring (izohiga Instagram linki bilan).`);
    }
    const post = await prisma.bnChannelPost.update({
        where: { id: target.id },
        data: { note, link: target.link || ig, status: target.link || ig ? "DRAFT" : "NEED_LINK" },
    });
    if (post.status === "NEED_LINK") return void say(chatId, "📄 Pasport videoga bog'landi. 🔗 Endi reel'ning <b>Instagram linkini</b> yuboring.");
    if (target.previewMsgId) await tg("editMessageReplyMarkup", { chat_id: chatId, message_id: target.previewMsgId, reply_markup: statusKeyboard("📄 Pasport bilan qayta yozildi — pastga qarang") });
    await say(chatId, "📄 Pasport videoga bog'landi — postni pasport ma'lumotidan qayta yozyapman.");
    await draftAndPreview(post);
}

// ── Videodagi gapni matnga aylantirish (Telegram getFile ≤20 MB → Gemini File API) ──
const TG_DOWNLOAD_LIMIT = 20 * 1024 * 1024;
async function transcribeVideo(fileId: string): Promise<string | null> {
    if (!TOKEN) return null;
    const f = await tg<{ file_path?: string; file_size?: number }>("getFile", { file_id: fileId });
    if (!f.ok || !f.result?.file_path) return null;
    const r = await fetch(`https://api.telegram.org/file/bot${TOKEN}/${f.result.file_path}`);
    if (!r.ok) return null;
    const buf = Buffer.from(await r.arrayBuffer());
    const txt = await aiAnalyzeMediaBuffer(buf, "video/mp4",
        "Videodagi barcha gapni so'zma-so'z matnga aylantir (o'zbek lotin yozuvida; rus so'zlari bo'lsa o'z holicha). Narxlar va mashina modellarini aniq yoz. Faqat matnni qaytar, izohsiz.");
    return txt ? txt.slice(0, 3000) : null;
}

// ── Tugmalar ──
type Btn = { text: string; url?: string; callback_data?: string };
function linkButtons(post: BnChannelPost): Btn[] {
    if (post.kind === "REEL") {
        const btns: Btn[] = [];
        if (post.link) btns.push({ text: "📲 Instagram'da ko'rish", url: post.link });
        if (post.youtubeLink) btns.push({ text: "▶️ YouTube'da ko'rish", url: post.youtubeLink });
        return btns;
    }
    return post.link ? [{ text: "🛒 Uzum'da sotib olish", url: post.link }] : [];
}
function channelKeyboard(post: BnChannelPost) {
    const btns = linkButtons(post);
    return btns.length ? { inline_keyboard: [btns] } : undefined;
}
function previewKeyboard(post: BnChannelPost) {
    const rows: Btn[][] = [];
    const lb = linkButtons(post);
    if (lb.length) rows.push(lb);
    rows.push([{ text: "✅ Navbatga", callback_data: `bnc:ok:${post.id}` }, { text: "⚡ Hozir chiqarish", callback_data: `bnc:now:${post.id}` }]);
    rows.push([{ text: "🔄 Qayta yozish", callback_data: `bnc:regen:${post.id}` }, { text: "✏️ Tahrirlash", callback_data: `bnc:edit:${post.id}` }]);
    rows.push([{ text: "📋 Instagram matni", callback_data: `bnc:ig:${post.id}` }, { text: "🗑 Bekor qilish", callback_data: `bnc:cancel:${post.id}` }]);
    return { inline_keyboard: rows };
}
function queuedKeyboard(post: BnChannelPost, label: string) {
    return { inline_keyboard: [
        [{ text: label, callback_data: `bnc:noop:${post.id}` }],
        [{ text: "⚡ Hozir chiqarish", callback_data: `bnc:now:${post.id}` }, { text: "↩️ Navbatdan olish", callback_data: `bnc:unq:${post.id}` }],
    ] };
}
function statusKeyboard(text: string, url?: string) {
    return { inline_keyboard: [[url ? { text, url } : { text, callback_data: "bnc:noop:x" }]] };
}

async function sendMedia(chatId: number | string, post: BnChannelPost, replyMarkup: unknown) {
    const caption = post.caption || "";
    const base: Record<string, unknown> = { chat_id: chatId, caption, parse_mode: "HTML", reply_markup: replyMarkup };
    const method = post.mediaType === "video" ? "sendVideo" : "sendPhoto";
    const media: Record<string, unknown> = post.mediaType === "video" ? { video: post.fileId, supports_streaming: true } : { photo: post.fileId };
    if (post.mediaType === "video" && post.coverFileId) media.cover = post.coverFileId;
    let r = await tg<{ message_id: number }>(method, { ...base, ...media });
    if (!r.ok && media.cover && !/parse|entit/i.test(r.description || "")) {
        // Muqova qabul qilinmasa — postni muqovasiz chiqaramiz (yo'qolmasin).
        delete media.cover;
        r = await tg<{ message_id: number }>(method, { ...base, ...media });
    }
    if (!r.ok && /parse|entit/i.test(r.description || "")) {
        // HTML xato bo'lsa — teglarsiz qayta yuboramiz (post yo'qolmasin).
        r = await tg<{ message_id: number }>(method, { ...base, ...media, caption: plain(caption), parse_mode: undefined });
    }
    return r;
}

// ── Vaqt / navbat ──
function tashkentNow(): Date { return new Date(Date.now() + TZ_OFFSET_MS); } // UTC maydonlari = Toshkent vaqti
export function nextSlotLabels(count: number): string[] {
    const now = tashkentNow();
    const out: string[] = [];
    let day = 0;
    while (out.length < count && day < 30) {
        for (const h of SLOTS) {
            if (day === 0 && h <= now.getUTCHours()) continue;
            const d = new Date(now.getTime() + day * 86400_000);
            const dd = `${String(d.getUTCDate()).padStart(2, "0")}.${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
            out.push(`${day === 0 ? "bugun" : day === 1 ? "ertaga" : dd} ${String(h).padStart(2, "0")}:00`);
            if (out.length >= count) break;
        }
        day++;
    }
    return out;
}
async function queueList(): Promise<BnChannelPost[]> {
    return prisma.bnChannelPost.findMany({ where: { status: "QUEUED" }, orderBy: { queuedAt: "asc" }, take: 50 });
}
// Navbatdan keyingisi: oxirgi chiqqan turdan boshqasini afzal ko'radi (reel/Uzum almashinib turadi).
async function pickNext(): Promise<BnChannelPost | null> {
    const q = await prisma.bnChannelPost.findMany({ where: { status: "QUEUED" }, orderBy: { queuedAt: "asc" }, take: 20 });
    if (!q.length) return null;
    const last = await prisma.bnChannelPost.findFirst({ where: { status: "POSTED" }, orderBy: { postedAt: "desc" }, select: { kind: true } });
    return q.find((p) => p.kind !== last?.kind) || q[0];
}

// ── Kanalga joylash (atomik: QUEUED/DRAFT → POSTING) ──
export async function publishPost(id: string): Promise<{ ok: boolean; error?: string }> {
    const claim = await prisma.bnChannelPost.updateMany({
        where: { id, status: { in: ["QUEUED", "DRAFT", "FAILED"] } }, data: { status: "POSTING" },
    });
    if (!claim.count) return { ok: false, error: "already_handled" };
    const post = await prisma.bnChannelPost.findUnique({ where: { id } });
    if (!post) return { ok: false, error: "not_found" };

    const r = await sendMedia(CHANNEL, post, channelKeyboard(post));
    if (!r.ok || !r.result) {
        const error = (r.description || "send_failed").slice(0, 300);
        await prisma.bnChannelPost.update({ where: { id }, data: { status: "FAILED", error } });
        await say(post.adminChatId, `❌ Post kanalga chiqmadi: <code>${sanitizeCaption(error)}</code>\n\nBot kanalda admin ekanini (post yozish ruxsati bilan) tekshiring.`, {
            reply_markup: { inline_keyboard: [[{ text: "🔁 Qayta urinish", callback_data: `bnc:now:${id}` }]] },
        });
        return { ok: false, error };
    }
    const msgId = r.result.message_id;
    await prisma.bnChannelPost.update({ where: { id }, data: { status: "POSTED", channelMsgId: msgId, postedAt: new Date(), error: null } });
    const url = CHANNEL_PUBLIC ? `${CHANNEL_PUBLIC}/${msgId}` : undefined;
    if (post.previewMsgId) {
        await tg("editMessageReplyMarkup", { chat_id: post.adminChatId, message_id: post.previewMsgId, reply_markup: statusKeyboard("✅ Kanalga chiqdi — ko'rish", url) });
    }
    return { ok: true };
}

// Cron slot: navbatdagi bitta postni chiqaradi.
export async function runSlot(slot: number): Promise<Record<string, unknown>> {
    if (!TOKEN) return { ok: false, reason: "no_token" };
    // Ikki marta chaqirilish (yoki hozirgina qo'lda chiqarilgan) — 20 daqiqa ichida takrorlamaymiz.
    const recent = await prisma.bnChannelPost.findFirst({ where: { status: "POSTED", postedAt: { gte: new Date(Date.now() - 20 * 60_000) } }, select: { id: true } });
    if (recent) return { ok: true, skipped: "recent_post" };
    const next = await pickNext();
    if (!next) {
        await notifyAdmins(`📭 ${String(slot).padStart(2, "0")}:00 slotida post chiqmadi — navbat bo'sh.\n\nYangi reel video yoki Uzum tovarini yuboring.`);
        return { ok: true, posted: false, reason: "empty" };
    }
    const res = await publishPost(next.id);
    if (res.ok) {
        const left = await prisma.bnChannelPost.count({ where: { status: "QUEUED" } });
        if (left <= 2) await notifyAdmins(`✅ Post kanalga chiqdi. Navbatda <b>${left}</b> ta post qoldi${left === 0 ? " — yangi material yuboring" : ""}.`);
    }
    return { ok: res.ok, posted: res.ok, id: next.id, error: res.error };
}
async function notifyAdmins(text: string) {
    const rows = await prisma.bnChannelPost.findMany({ distinct: ["adminChatId"], select: { adminChatId: true }, orderBy: { createdAt: "desc" }, take: 5 });
    for (const r of rows) await say(r.adminChatId, text);
}

// ── Webhook ishlovchisi ──
interface TgUser { id: number; first_name?: string }
interface TgMsg {
    message_id: number; chat: { id: number; type: string }; from?: TgUser;
    text?: string; caption?: string;
    entities?: TgEntity[]; caption_entities?: TgEntity[];
    video?: { file_id: string; file_size?: number }; photo?: { file_id: string; width: number }[];
    document?: { file_id: string; mime_type?: string; file_name?: string; file_size?: number };
}
interface TgCallback { id: string; from: TgUser; data?: string; message?: { message_id: number; chat: { id: number } } }
export interface TgUpdate { message?: TgMsg; callback_query?: TgCallback }

const HELP = `👋 <b>Bozor Narxida — kanal yordamchisi</b>

Kanalga kuniga 5 marta post joylayman: <b>${SLOTS.map((h) => `${h}:00`).join(", ")}</b>.

🎬 <b>Reel posti:</b> videoni yuboring, izohiga Instagram va/yoki YouTube linkini qo'shing (ikkalasini bersangiz postda ikkala tugma chiqadi). Videodagi gapni o'zim eshitib, narxlarni ajratib olaman (video 20 MB gacha bo'lsa). Kattaroq bo'lsa, narx va ma'lumotni izohga yozing.

🖼 <b>Muqova (oblojka):</b> videodan keyin muqova rasmini oddiy rasm qilib yuboring (linksiz) — kanalda video shu rasm bilan chiqadi.

🛒 <b>Uzum posti:</b> tovar rasmini yuboring, izohiga Uzum linki, narxi va qisqa ma'lumot yozing.
<i>Masalan: https://uzum.uz/uz/product/... 149000 so'm, GM termostat, original</i>

Men matn yozaman → siz ✅ bosasiz → post navbatga tushadi va vaqti kelganda kanalga chiqadi.

/navbat — navbatdagi postlar
/jadval — post vaqtlari
/havola — YouTube qisqa havolalari va QR`;

export async function handleUpdate(u: TgUpdate): Promise<void> {
    if (u.callback_query) return handleCallback(u.callback_query);
    const msg = u.message;
    if (!msg?.from || msg.chat.type !== "private") return;
    const chatId = msg.chat.id;

    if (!(await isAdmin(msg.from.id))) {
        await say(chatId, `Bu bot faqat Bozor Narxida kanali adminlari uchun.\n\nAgar kanal egasi bo'lsangiz: avval botni <b>${CHANNEL}</b> kanaliga admin qiling (post yozish ruxsati bilan), keyin /start bosing.`);
        return;
    }
    const text = (msg.text || "").trim();
    if (text.startsWith("/")) {
        const cmd = text.split(/[\s@]/)[0].toLowerCase();
        if (cmd === "/navbat") return sendQueue(chatId);
        if (cmd === "/havola") return (await import("@/lib/bn-video-links")).handleLinkCommand(chatId, text);
        if (cmd === "/jadval") return void say(chatId, `🕘 Post vaqtlari (Toshkent): <b>${SLOTS.map((h) => `${h}:00`).join(", ")}</b>\nHar slotda navbatdagi bitta post chiqadi (taxminan o'sha soat ichida). Reel va Uzum postlari almashinib turadi.\n\nKeyingi slotlar: ${nextSlotLabels(3).join(", ")}`);
        if (cmd === "/start") {
            const name = msg.from.first_name ? `, ${esc(msg.from.first_name)}` : "";
            return void say(chatId, `👋 <b>Assalomu alaykum${name}!</b>\n\nMen <b>Bozor Narxida</b> kanalining yordamchisiman. Kanalga kuniga 5 marta (<b>${SLOTS.map((h) => `${h}:00`).join(", ")}</b>) post joylayman.\n\n🎬 <b>Reel:</b> videoni yuboring, izohiga Instagram linkini qo'shing.\n🛒 <b>Uzum:</b> tovar rasmini yuboring, izohiga Uzum linki va narxini yozing.\n\nMen post matnini tayyorlayman → siz ✅ tasdiqlaysiz → navbatga tushib, vaqti kelganda kanalga chiqadi.\n\nTo'liq qo'llanma — /help\nNavbatdagi postlar — /navbat\nPost vaqtlari — /jadval`);
        }
        return void say(chatId, HELP);
    }

    // YouTube havolasi (+ bo'lim vaqtlari) → qisqa havola va QR
    const video = text ? parseVideoMessage(text) : null;
    if (video) return (await import("@/lib/bn-video-links")).createFromMessage(chatId, video);

    // Tahrirlash rejimi: keyingi matn = yangi post matni
    if (text && !msg.video && !msg.photo) {
        const editing = await prisma.bnChannelPost.findFirst({ where: { adminChatId: String(chatId), status: "EDITING" }, orderBy: { updatedAt: "desc" } });
        if (editing) {
            let caption: string;
            if (msg.entities?.length || text.length > 300) {
                // To'liq yangi matn (nusxalab tahrirlangan) — formatlash saqlanadi.
                caption = entitiesToHtml(msg.text || "", msg.entities || []);
            } else {
                // Qisqa ko'rsatma ("narxni 230 ming qil") — AI shu bo'yicha qayta yozadi.
                await say(chatId, "✍️ Tuzatish bo'yicha qayta yozyapman...");
                caption = await generateCaption(editing, { instruction: text, previous: plain(editing.caption || "") });
            }
            const post = await prisma.bnChannelPost.update({ where: { id: editing.id }, data: { caption, status: "DRAFT" } });
            if (post.previewMsgId) await tg("editMessageReplyMarkup", { chat_id: chatId, message_id: post.previewMsgId, reply_markup: statusKeyboard("✏️ Tahrirlandi — pastdagi yangi variantga qarang") });
            await sendPreview(post);
            return;
        }
    }

    if (isPassportDoc(msg.document)) return handlePassport(chatId, msg.document!);

    if (msg.document?.mime_type?.startsWith("video/")) {
        await say(chatId, "🎬 Videoni <b>fayl</b> emas, oddiy <b>video</b> sifatida yuboring (Telegram'da \"siqib yuborish\"). Shunda kanalda pleyer bilan chiqadi.");
        return;
    }

    const caption = msg.caption || text;
    const inp = extractInput(caption);

    // Rasm + yaqinda yuborilgan reel (Uzum linki yo'q) → shu videoning muqovasi.
    if (msg.photo?.length && !inp.uzum) {
        const reel = await prisma.bnChannelPost.findFirst({
            where: { adminChatId: String(chatId), kind: "REEL", status: { in: ["NEED_VIDEO", "NEED_LINK", "DRAFT", "EDITING", "QUEUED"] }, createdAt: { gte: new Date(Date.now() - PASSPORT_WINDOW_MS) } },
            orderBy: { createdAt: "desc" },
        });
        if (reel) return setCover(chatId, reel, msg.photo[msg.photo.length - 1].file_id);
    }

    // Media keldi → yangi qoralama
    if (msg.video || msg.photo?.length) {
        const mediaType = msg.video ? "video" : "photo";
        const fileId = msg.video ? msg.video.file_id : msg.photo![msg.photo!.length - 1].file_id;
        const kind = inp.uzum ? "UZUM" : (inp.instagram || inp.youtube) ? "REEL" : mediaType === "video" ? "REEL" : "UZUM";
        // Oldin yuborilgan pasport kutib turgan bo'lsa — videoni unga bog'laymiz.
        const waiting = msg.video ? await prisma.bnChannelPost.findFirst({
            where: { adminChatId: String(chatId), status: "NEED_VIDEO", createdAt: { gte: new Date(Date.now() - PASSPORT_WINDOW_MS) } },
            orderBy: { createdAt: "desc" },
        }) : null;
        if (waiting) {
            const wlink = inp.instagram || waiting.link;
            const wyt = inp.youtube || waiting.youtubeLink;
            const post = await prisma.bnChannelPost.update({
                where: { id: waiting.id },
                data: { fileId, mediaType: "video", kind: "REEL", link: wlink, youtubeLink: wyt, status: (wlink || wyt) ? "DRAFT" : "NEED_LINK",
                    note: [waiting.note, inp.note ? `Admin izohi: ${inp.note}` : ""].filter(Boolean).join("\n") },
            });
            if (!wlink && !wyt) return void say(chatId, "🔗 Video pasportga bog'landi. Endi reel'ning <b>Instagram yoki YouTube linkini</b> yuboring.");
            await draftAndPreview(post);
            return;
        }
        if (msg.video?.file_size && msg.video.file_size > TG_DOWNLOAD_LIMIT) {
            const mb = Math.round(msg.video.file_size / 1024 / 1024);
            await say(chatId, `ℹ️ Video ${mb} MB — Telegram botlarga 20 MB dan kattasini eshittirmaydi, shuning uchun videodagi gapni o'qiy olmayman. Video pasportini (.json) yuboring yoki narx va ma'lumotni izohga yozing.`);
        }
        const link = kind === "UZUM" ? inp.uzum : inp.instagram;
        const youtubeLink = kind === "REEL" ? inp.youtube : null;
        const ready = kind === "UZUM" ? !!link : !!(link || youtubeLink);
        const post = await prisma.bnChannelPost.create({
            data: {
                kind, mediaType, fileId, link, youtubeLink, adminChatId: String(chatId),
                price: kind === "UZUM" ? inp.price : null, note: inp.note || null,
                status: ready ? "DRAFT" : "NEED_LINK",
            },
        });
        if (!ready) {
            await say(chatId, kind === "REEL" ? "🔗 Endi shu reel'ning <b>Instagram yoki YouTube linkini</b> yuboring (ikkalasini bersangiz, postda ikkala tugma chiqadi)." : "🔗 Endi tovarning <b>Uzum linkini</b> yuboring (narxini ham yozsangiz bo'ladi).");
            return;
        }
        await draftAndPreview(post);
        return;
    }

    // Faqat matn + link → kutilayotgan qoralamaga biriktiramiz
    if (inp.instagram || inp.youtube || inp.uzum) {
        const pending = await prisma.bnChannelPost.findFirst({ where: { adminChatId: String(chatId), status: "NEED_LINK" }, orderBy: { createdAt: "desc" } });
        if (pending) {
            const kind = inp.uzum ? "UZUM" : "REEL";
            const link = kind === "UZUM" ? inp.uzum : (inp.instagram ?? pending.link);
            const youtubeLink = kind === "REEL" ? (inp.youtube ?? pending.youtubeLink) : null;
            const post = await prisma.bnChannelPost.update({
                where: { id: pending.id },
                data: {
                    kind, link, youtubeLink,
                    status: (link || youtubeLink) ? "DRAFT" : "NEED_LINK",
                    price: kind === "UZUM" ? (inp.price ?? pending.price) : null,
                    note: [pending.note, inp.note].filter(Boolean).join(". ") || null,
                },
            });
            if (post.status === "NEED_LINK") return void say(chatId, "🔗 Reel uchun <b>Instagram yoki YouTube linkini</b> yuboring.");
            await draftAndPreview(post);
            return;
        }
        // NEED_LINK yo'q, lekin yaqinda montajdan/videodan kelgan linksiz reel bo'lsa — linkni unga qo'shamiz.
        if (inp.instagram || inp.youtube) {
            const reel = await prisma.bnChannelPost.findFirst({
                where: {
                    adminChatId: String(chatId), kind: "REEL", status: { in: ["DRAFT", "QUEUED"] },
                    createdAt: { gte: new Date(Date.now() - PASSPORT_WINDOW_MS) },
                    OR: [{ link: null }, { youtubeLink: null }],
                },
                orderBy: { createdAt: "desc" },
            });
            if (reel) {
                const updated = await prisma.bnChannelPost.update({
                    where: { id: reel.id },
                    data: { link: inp.instagram ?? reel.link, youtubeLink: inp.youtube ?? reel.youtubeLink },
                });
                const kb = updated.status === "QUEUED" ? queuedKeyboard(updated, "⏳ Navbatda") : previewKeyboard(updated);
                if (updated.previewMsgId) await tg("editMessageReplyMarkup", { chat_id: chatId, message_id: updated.previewMsgId, reply_markup: kb });
                const added = inp.instagram && inp.youtube ? "Instagram va YouTube" : inp.youtube ? "YouTube" : "Instagram";
                return void say(chatId, `🔗 ${added} tugmasi postga qo'shildi.`);
            }
        }
        await say(chatId, inp.uzum
            ? "📸 Uzum posti uchun tovar <b>rasmini</b> ham yuboring: rasm + izohiga link, narx va qisqa ma'lumot."
            : "🎬 Reel posti uchun <b>videoning o'zini</b> yuboring, izohiga Instagram (va/yoki YouTube) linkini qo'shing.");
        return;
    }
    await say(chatId, HELP);
}

async function setCover(chatId: number, reel: BnChannelPost, coverFileId: string) {
    const post = await prisma.bnChannelPost.update({ where: { id: reel.id }, data: { coverFileId } });
    const undo = { inline_keyboard: [[{ text: "↩️ Bu muqova emas — Uzum posti", callback_data: `bnc:notcover:${post.id}` }]] };
    if (post.status === "NEED_VIDEO" || post.status === "NEED_LINK" || !post.caption) {
        return void say(chatId, "🖼 Muqova qabul qilindi — post shu rasm bilan chiqadi.", { reply_markup: undo });
    }
    await say(chatId, "🖼 Muqova qo'yildi. Yangilangan ko'rinish:", { reply_markup: undo });
    if (post.previewMsgId) await tg("editMessageReplyMarkup", { chat_id: chatId, message_id: post.previewMsgId, reply_markup: statusKeyboard("🖼 Muqova bilan yangilandi — pastga qarang") });
    const r = await sendMedia(post.adminChatId, post, post.status === "QUEUED" ? queuedKeyboard(post, "⏳ Navbatda (muqova bilan)") : previewKeyboard(post));
    if (r.ok && r.result) await prisma.bnChannelPost.update({ where: { id: post.id }, data: { previewMsgId: r.result.message_id } });
}

async function draftAndPreview(post: BnChannelPost) {
    const hasMaterial = (n: string | null) => !!n && (n.includes(NOTE_VOICE) || n.includes(NOTE_PASSPORT));
    if (post.mediaType === "video" && post.kind === "REEL" && post.fileId && !hasMaterial(post.note)) {
        await say(post.adminChatId, "🎧 Videodagi gapni eshityapman...");
        const voice = await transcribeVideo(post.fileId);
        // Transkripsiya paytida pasport kelgan bo'lsa — pasport ustun, u o'zi qayta yozadi.
        const fresh = await prisma.bnChannelPost.findUnique({ where: { id: post.id } });
        if (!fresh || fresh.note?.includes(NOTE_PASSPORT) || !["DRAFT", "NEED_LINK"].includes(fresh.status)) return;
        post = voice
            ? await prisma.bnChannelPost.update({ where: { id: post.id }, data: { note: [fresh.note, `${NOTE_VOICE} ${voice}`].filter(Boolean).join("\n\n") } })
            : fresh;
    }
    await say(post.adminChatId, "✍️ Post matnini yozyapman...");
    const caption = await generateCaption(post);
    const updated = await prisma.bnChannelPost.update({ where: { id: post.id }, data: { caption, status: "DRAFT" } });
    await sendPreview(updated);
    if (updated.kind === "UZUM" && !updated.price) await say(post.adminChatId, "ℹ️ Narx topilmadi, postda narx yo'q. Qo'shish uchun ✏️ Tahrirlash'ni bosing.");
}
async function sendPreview(post: BnChannelPost) {
    const r = await sendMedia(post.adminChatId, post, previewKeyboard(post));
    if (r.ok && r.result) await prisma.bnChannelPost.update({ where: { id: post.id }, data: { previewMsgId: r.result.message_id } });
    else await say(post.adminChatId, `❌ Ko'rinishni yuborib bo'lmadi: ${sanitizeCaption(r.description || "")}`);
}

// ── Montaj → bot avtomatik (video-passport v2) ──
// scripts/bn-push-reel.mjs videoni + muqovani blob'ga yuklab, /api/bn/video-passport ga uzatadi.
// Bu funksiya: videoni Telegram'ga yuklaydi (file_id), reel qoralamasi yasaydi, matn yozadi
// (faqat pasport faktlaridan — qayta transkripsiya YO'Q) va egaga ko'rinish + tugmalarni beradi.
export async function ingestReelFromMontaj(opts: {
    videoBuffer: Buffer; videoFilename?: string; coverBuffer?: Buffer | null; passport: VideoPassport;
}): Promise<{ ok: boolean; postId?: string; error?: string }> {
    if (!TOKEN) return { ok: false, error: "no_token" };
    const adminChat = Number(BN_POSTER_IDS[0]);
    if (!adminChat) return { ok: false, error: "no_admin" };

    // Muqova → file_id (ko'rsatmay, darhol o'chiramiz — faqat file_id kerak)
    let coverFileId: string | null = null;
    if (opts.coverBuffer?.length) {
        const pr = await tgUpload<{ message_id: number; photo?: { file_id: string }[] }>(
            "sendPhoto", { chat_id: adminChat, disable_notification: true },
            { photo: { buffer: opts.coverBuffer, filename: "cover.jpg", contentType: "image/jpeg" } },
        );
        if (pr.ok && pr.result?.photo?.length) {
            coverFileId = pr.result.photo[pr.result.photo.length - 1].file_id;
            await tg("deleteMessage", { chat_id: adminChat, message_id: pr.result.message_id });
        }
    }

    // Video → file_id (bu xabar keyin ko'rinishga aylanadi)
    const vr = await tgUpload<{ message_id: number; video?: { file_id: string } }>(
        "sendVideo",
        { chat_id: adminChat, caption: "⏳ Montajdan reel keldi — post matnini tayyorlayapman…", supports_streaming: "true", ...(coverFileId ? { cover: coverFileId } : {}) },
        { video: { buffer: opts.videoBuffer, filename: opts.videoFilename || "reel.mp4", contentType: "video/mp4" } },
    );
    if (!vr.ok || !vr.result?.video) return { ok: false, error: (vr.description || "sendVideo_failed").slice(0, 200) };
    const fileId = vr.result.video.file_id;
    const previewMsgId = vr.result.message_id;

    const ig = opts.passport.links?.instagram || null;
    const yt = opts.passport.links?.youtube || null;
    const post = await prisma.bnChannelPost.create({
        data: {
            kind: "REEL", mediaType: "video", fileId, coverFileId, link: ig, youtubeLink: yt,
            note: passportNote(opts.passport), adminChatId: String(adminChat), status: "DRAFT", previewMsgId,
        },
    });

    const caption = await generateCaption(post);
    const updated = await prisma.bnChannelPost.update({ where: { id: post.id }, data: { caption, status: "DRAFT" } });

    // Video xabarini matn + tugmalar bilan yangilaymiz (yangi xabar yubormaymiz — dublikat bo'lmasin)
    let er = await tg("editMessageCaption", { chat_id: adminChat, message_id: previewMsgId, caption, parse_mode: "HTML", reply_markup: previewKeyboard(updated) });
    if (!er.ok && /parse|entit/i.test(er.description || "")) {
        er = await tg("editMessageCaption", { chat_id: adminChat, message_id: previewMsgId, caption: plain(caption), reply_markup: previewKeyboard(updated) });
    }
    await say(adminChat, "🎬 <b>Montajdan yangi reel keldi</b>, post matni tayyor (yuqoridagi ko'rinish).\n\n🔗 Instagram yoki YouTube link bo'lsa — shu yerga yuboring (tugma qo'shiladi).\n✅ <b>Navbatga</b> — keyingi bo'sh vaqtda chiqadi.\n⚡ <b>Hozir chiqarish</b> — darhol kanalga.");
    return { ok: true, postId: post.id };
}

async function sendQueue(chatId: number) {
    const q = await queueList();
    if (!q.length) return void say(chatId, "📭 Navbat bo'sh. Reel video yoki Uzum tovarini yuboring.");
    const when = nextSlotLabels(q.length);
    const lines = q.map((p, i) => {
        const title = plain(p.caption || "").split("\n").map((l) => l.trim()).find((l) => l && l !== "For Humo" && l !== "Bozor Narxida")?.slice(0, 60) || "—";
        return `${i + 1}. ${p.kind === "REEL" ? "🎬" : "🛒"} ${sanitizeCaption(title)}\n    ⏰ ~${when[i]}`;
    });
    await say(chatId, `📋 <b>Navbatda ${q.length} ta post</b>\n\n${lines.join("\n")}\n\n<i>Vaqtlar taxminiy: reel va Uzum postlari almashinib chiqadi.</i>`);
}

async function handleCallback(cq: TgCallback) {
    const [, action, id] = (cq.data || "").split(":");
    const answer = (text?: string) => tg("answerCallbackQuery", { callback_query_id: cq.id, text, show_alert: false });
    if (action === "noop" || !id) return void answer();
    if (!(await isAdmin(cq.from.id))) return void answer("Ruxsat yo'q");
    const post = await prisma.bnChannelPost.findUnique({ where: { id } });
    if (!post) return void answer("Post topilmadi");
    const chatId = post.adminChatId;
    const msgId = cq.message?.message_id ?? post.previewMsgId;

    switch (action) {
        case "ok": {
            const r = await prisma.bnChannelPost.updateMany({ where: { id, status: "DRAFT" }, data: { status: "QUEUED", queuedAt: new Date() } });
            if (!r.count) return void answer("Bu post allaqachon ko'rib chiqilgan");
            const pos = await prisma.bnChannelPost.count({ where: { status: "QUEUED" } });
            const label = `⏳ Navbatda: #${pos} (~${nextSlotLabels(pos)[pos - 1] || "keyinroq"})`;
            await tg("editMessageReplyMarkup", { chat_id: chatId, message_id: msgId, reply_markup: queuedKeyboard(post, label) });
            return void answer("Navbatga qo'shildi ✅");
        }
        case "now": {
            await answer("Kanalga yuboryapman...");
            const res = await publishPost(id);
            if (!res.ok && res.error === "already_handled") await say(chatId, "Bu post allaqachon chiqarilgan yoki bekor qilingan.");
            return;
        }
        case "regen": {
            if (post.status !== "DRAFT") return void answer("Faqat qoralamani qayta yozish mumkin");
            await answer("Qayta yozyapman...");
            const caption = await generateCaption(post, { regen: true, previous: plain(post.caption || "") });
            const updated = await prisma.bnChannelPost.update({ where: { id }, data: { caption } });
            const r = await tg("editMessageCaption", { chat_id: chatId, message_id: msgId, caption, parse_mode: "HTML", reply_markup: previewKeyboard(updated) });
            if (!r.ok) await sendPreview(updated);
            return;
        }
        case "edit": {
            if (post.status !== "DRAFT") return void answer("Faqat qoralamani tahrirlash mumkin");
            await prisma.bnChannelPost.updateMany({ where: { adminChatId: chatId, status: "EDITING" }, data: { status: "DRAFT" } });
            await prisma.bnChannelPost.update({ where: { id }, data: { status: "EDITING" } });
            await answer();
            await say(chatId, `✏️ <b>Tahrirlashning 2 yo'li:</b>\n\n1) <b>Qisqa ko'rsatma</b> yozing — masalan: <i>"Spark narxini 230 ming qil"</i> yoki <i>"manzil Chorsu bozori, 5-do'kon"</i>. Men qayta yozaman.\n\n2) <b>To'liq matn:</b> post matnini nusxalab (formatlash bilan), tahrirlab yuboring — qalin/qiya/havolalar saqlanadi.`);
            return;
        }
        case "notcover": {
            if (!post.coverFileId || !["NEED_VIDEO", "NEED_LINK", "DRAFT", "EDITING", "QUEUED"].includes(post.status)) return void answer("Endi o'zgartirib bo'lmaydi");
            const photo = post.coverFileId;
            const reel = await prisma.bnChannelPost.update({ where: { id }, data: { coverFileId: null } });
            await prisma.bnChannelPost.create({ data: { kind: "UZUM", mediaType: "photo", fileId: photo, adminChatId: chatId, status: "NEED_LINK" } });
            if (cq.message) await tg("editMessageReplyMarkup", { chat_id: chatId, message_id: cq.message.message_id, reply_markup: statusKeyboard("↩️ Muqova olib tashlandi") });
            await answer("Uzum posti qilindi");
            await say(chatId, "🔗 Endi tovarning <b>Uzum linkini</b> yuboring (narxini ham yozsangiz bo'ladi).");
            if (reel.caption && reel.status !== "NEED_LINK") {
                if (reel.previewMsgId) await tg("editMessageReplyMarkup", { chat_id: chatId, message_id: reel.previewMsgId, reply_markup: statusKeyboard("↩️ Muqovasiz — pastga qarang") });
                const r = await sendMedia(chatId, reel, reel.status === "QUEUED" ? queuedKeyboard(reel, "⏳ Navbatda") : previewKeyboard(reel));
                if (r.ok && r.result) await prisma.bnChannelPost.update({ where: { id }, data: { previewMsgId: r.result.message_id } });
            }
            return;
        }
        case "ig": {
            await answer();
            await say(chatId, `📋 <b>Instagram uchun matn</b> (bosib nusxa oling):\n\n<pre>${esc(instagramText(post.caption || ""))}</pre>`);
            return;
        }
        case "cancel": {
            await prisma.bnChannelPost.updateMany({ where: { id, status: { in: ["DRAFT", "EDITING", "NEED_LINK", "QUEUED", "FAILED"] } }, data: { status: "CANCELLED" } });
            await tg("editMessageReplyMarkup", { chat_id: chatId, message_id: msgId, reply_markup: statusKeyboard("🗑 Bekor qilindi") });
            return void answer("Bekor qilindi");
        }
        case "unq": {
            const r = await prisma.bnChannelPost.updateMany({ where: { id, status: "QUEUED" }, data: { status: "DRAFT", queuedAt: null } });
            if (!r.count) return void answer("Navbatda emas");
            await tg("editMessageReplyMarkup", { chat_id: chatId, message_id: msgId, reply_markup: previewKeyboard(post) });
            return void answer("Navbatdan olindi");
        }
        default:
            return void answer();
    }
}
