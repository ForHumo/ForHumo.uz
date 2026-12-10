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
import { aiText, aiAvailable } from "@/lib/ai";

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

// ── Ruxsat: kanal egasi/adminlari (+ ixtiyoriy BN_ADMIN_ALLOWED_IDS) ──
export async function isAdmin(userId: number): Promise<boolean> {
    const extra = (process.env.BN_ADMIN_ALLOWED_IDS || "").split(",").map((s) => s.trim()).filter(Boolean);
    if (extra.includes(String(userId))) return true;
    const r = await tg<{ status: string }>("getChatMember", { chat_id: CHANNEL, user_id: userId });
    return !!r.ok && (r.result?.status === "creator" || r.result?.status === "administrator");
}

// ── Matndan link / narx ajratish ──
export function extractInput(text: string): { instagram: string | null; uzum: string | null; price: number | null; note: string } {
    const urls = text.match(/https?:\/\/\S+/gi) || [];
    const instagram = urls.find((u) => /instagram\.com|instagr\.am/i.test(u)) || null;
    const uzum = urls.find((u) => /uzum\.uz/i.test(u)) || null;
    const noUrls = text.replace(/https?:\/\/\S+/gi, " ");
    return { instagram, uzum, price: extractPrice(noUrls), note: noUrls.replace(/\s+/g, " ").trim() };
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
// Uzum link'idagi slug'dan taxminiy tovar nomi: /product/termostat-gm-12345 → "termostat gm"
function uzumSlugTitle(url: string | null): string | null {
    if (!url) return null;
    const m = url.match(/\/product\/([^/?#]+)/i);
    if (!m) return null;
    const words = decodeURIComponent(m[1]).split("-").filter((w) => !/^\d+$/.test(w));
    return words.length ? words.join(" ") : null;
}
export function formatPrice(n: number): string {
    return `${String(n).replace(/\B(?=(\d{3})+(?!\d))/g, " ")} so'm`;
}

// Telegram HTML: hammasini escape qilib, faqat <b>/<i>/<u> ni qaytaramiz.
export function sanitizeCaption(s: string): string {
    const esc = s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
    return esc.replace(/&lt;(\/?)(b|i|u)&gt;/gi, "<$1$2>").replace(/\*\*(.+?)\*\*/g, "<b>$1</b>").trim().slice(0, 1000);
}
function plain(s: string): string { return s.replace(/<[^>]+>/g, "").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&"); }

// ── AI post matni ──
const SYSTEM = `Sen "Bozor Narxida" Telegram kanalining SMM muharririsan. Kanal: arzon va sifatli tovarlar, foydali videolar.
Faqat LOTIN o'zbek tilida yoz (kirill harf ishlatma). Uslub: jonli, samimiy, qisqa.
Qoidalar:
- Umumiy hajm 400-750 belgi.
- 1-qator: diqqatni tortuvchi sarlavha, <b>qalin</b>, boshida mos emoji.
- Keyin 2-4 qisqa qator, har biri mos emoji bilan boshlanadi.
- Narx satri kerak bo'lsa AYNAN shunday yoz: 💰 Narxi: {{NARX}}  (raqam yozma, {{NARX}} o'zi almashtiriladi).
- Oxirida 1 qator chaqiriq (masalan, pastdagi tugmani bosishga undash).
- Eng oxirida 2-4 heshteg, birinchisi #BozorNarxida.
- Faqat <b> va <i> teglaridan foydalan. Markdown (**), havola (URL) YOZMA — tugma alohida qo'shiladi.
- Berilmagan narsani o'ylab topma: kafolat, chegirma, bepul yetkazish, sifat sertifikati va'da qilma.
- Diniy-sezgir emoji (cho'chqa, alkogol) ishlatma.
Faqat post matnini qaytar, boshqa izoh yo'q.`;

export async function generateCaption(post: Pick<BnChannelPost, "kind" | "link" | "price" | "note">, regen = false): Promise<string> {
    const priceStr = post.price ? formatPrice(post.price) : null;
    const lines: string[] = [];
    if (post.kind === "REEL") {
        lines.push("Post turi: Instagram reel videosi (video postga biriktirilgan, tugma Instagram'ga olib boradi).");
        lines.push(post.note ? `Video haqida admin izohi: ${post.note}` : "Admin izoh bermagan — videoni ko'rishga qiziqtiruvchi umumiy matn yoz.");
        lines.push("Narx satrini yozma (agar izohda narx bo'lmasa).");
    } else {
        lines.push("Post turi: Uzum Market'dagi tovarimiz (rasm biriktirilgan, tugma Uzum'ga olib boradi).");
        const t = uzumSlugTitle(post.link);
        if (t) lines.push(`Linkdagi tovar nomi (taxminiy): ${t}`);
        if (post.note) lines.push(`Admin izohi: ${post.note}`);
        lines.push(priceStr ? "Narx satrini {{NARX}} bilan albatta yoz." : "Narx berilmagan — narx satrini yozma.");
    }
    if (regen) lines.push("Oldingi variantdan butunlay boshqa uslub va sarlavha bilan yoz.");

    let txt = "";
    if (aiAvailable()) {
        try {
            txt = await aiText(lines.join("\n"), { system: SYSTEM, temperature: regen ? 1.0 : 0.8 });
        } catch (e) { console.error("[bn-channel] ai", e); }
    }
    if (!txt.trim()) txt = fallbackCaption(post.kind, post.note, !!priceStr);

    let out = sanitizeCaption(txt.replace(/```[a-z]*|```/gi, ""));
    if (priceStr) {
        out = out.includes("{{NARX}}") ? out.replace(/\{\{NARX\}\}/g, `<b>${priceStr}</b>`) : `${out}\n\n💰 Narxi: <b>${priceStr}</b>`;
    } else {
        out = out.split("\n").filter((l) => !l.includes("{{NARX}}")).join("\n");
    }
    return out;
}
function fallbackCaption(kind: string, note: string | null, hasPrice: boolean): string {
    if (kind === "REEL") return `<b>🎬 Yangi video!</b>\n\n${note ? `👉 ${note}\n\n` : ""}📲 To'liq videoni Instagram sahifamizda ko'ring!\n\n#BozorNarxida #video`;
    return `<b>🛒 Yangi tovar!</b>\n\n${note ? `✅ ${note}\n` : ""}${hasPrice ? "💰 Narxi: {{NARX}}\n" : ""}\n👇 Uzum orqali buyurtma bering!\n\n#BozorNarxida #UzumMarket`;
}

// ── Tugmalar ──
type Btn = { text: string; url?: string; callback_data?: string };
function linkButton(post: BnChannelPost): Btn | null {
    if (!post.link) return null;
    return post.kind === "REEL"
        ? { text: "📲 Instagram'da ko'rish", url: post.link }
        : { text: "🛒 Uzum'da sotib olish", url: post.link };
}
function channelKeyboard(post: BnChannelPost) {
    const b = linkButton(post);
    return b ? { inline_keyboard: [[b]] } : undefined;
}
function previewKeyboard(post: BnChannelPost) {
    const rows: Btn[][] = [];
    const b = linkButton(post);
    if (b) rows.push([b]);
    rows.push([{ text: "✅ Navbatga", callback_data: `bnc:ok:${post.id}` }, { text: "⚡ Hozir chiqarish", callback_data: `bnc:now:${post.id}` }]);
    rows.push([{ text: "🔄 Qayta yozish", callback_data: `bnc:regen:${post.id}` }, { text: "✏️ Tahrirlash", callback_data: `bnc:edit:${post.id}` }]);
    rows.push([{ text: "🗑 Bekor qilish", callback_data: `bnc:cancel:${post.id}` }]);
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
    const media = post.mediaType === "video" ? { video: post.fileId, supports_streaming: true } : { photo: post.fileId };
    let r = await tg<{ message_id: number }>(method, { ...base, ...media });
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
    video?: { file_id: string }; photo?: { file_id: string; width: number }[];
    document?: { file_id: string; mime_type?: string };
}
interface TgCallback { id: string; from: TgUser; data?: string; message?: { message_id: number; chat: { id: number } } }
export interface TgUpdate { message?: TgMsg; callback_query?: TgCallback }

const HELP = `👋 <b>Bozor Narxida — kanal yordamchisi</b>

Kanalga kuniga 5 marta post joylayman: <b>${SLOTS.map((h) => `${h}:00`).join(", ")}</b>.

🎬 <b>Reel posti:</b> videoni yuboring, izohiga Instagram linkini va video nima haqidaligini 1-2 gap bilan yozing.

🛒 <b>Uzum posti:</b> tovar rasmini yuboring, izohiga Uzum linki, narxi va qisqa ma'lumot yozing.
<i>Masalan: https://uzum.uz/uz/product/... 149000 so'm, GM termostat, original</i>

Men matn yozaman → siz ✅ bosasiz → post navbatga tushadi va vaqti kelganda kanalga chiqadi.

/navbat — navbatdagi postlar
/jadval — post vaqtlari`;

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
        if (cmd === "/jadval") return void say(chatId, `🕘 Post vaqtlari (Toshkent): <b>${SLOTS.map((h) => `${h}:00`).join(", ")}</b>\nHar slotda navbatdagi bitta post chiqadi (taxminan o'sha soat ichida). Reel va Uzum postlari almashinib turadi.\n\nKeyingi slotlar: ${nextSlotLabels(3).join(", ")}`);
        return void say(chatId, HELP);
    }

    // Tahrirlash rejimi: keyingi matn = yangi post matni
    if (text && !msg.video && !msg.photo) {
        const editing = await prisma.bnChannelPost.findFirst({ where: { adminChatId: String(chatId), status: "EDITING" }, orderBy: { updatedAt: "desc" } });
        if (editing) {
            const post = await prisma.bnChannelPost.update({ where: { id: editing.id }, data: { caption: sanitizeCaption(text), status: "DRAFT" } });
            if (post.previewMsgId) await tg("editMessageReplyMarkup", { chat_id: chatId, message_id: post.previewMsgId, reply_markup: statusKeyboard("✏️ Tahrirlandi — pastdagi yangi variantga qarang") });
            await sendPreview(post);
            return;
        }
    }

    if (msg.document?.mime_type?.startsWith("video/")) {
        await say(chatId, "🎬 Videoni <b>fayl</b> emas, oddiy <b>video</b> sifatida yuboring (Telegram'da \"siqib yuborish\"). Shunda kanalda pleyer bilan chiqadi.");
        return;
    }

    const caption = msg.caption || text;
    const inp = extractInput(caption);

    // Media keldi → yangi qoralama
    if (msg.video || msg.photo?.length) {
        const mediaType = msg.video ? "video" : "photo";
        const fileId = msg.video ? msg.video.file_id : msg.photo![msg.photo!.length - 1].file_id;
        const kind = inp.uzum ? "UZUM" : inp.instagram ? "REEL" : mediaType === "video" ? "REEL" : "UZUM";
        const link = kind === "UZUM" ? inp.uzum : inp.instagram;
        const post = await prisma.bnChannelPost.create({
            data: {
                kind, mediaType, fileId, link, adminChatId: String(chatId),
                price: kind === "UZUM" ? inp.price : null, note: inp.note || null,
                status: link ? "DRAFT" : "NEED_LINK",
            },
        });
        if (!link) {
            await say(chatId, kind === "REEL" ? "🔗 Endi shu reel'ning <b>Instagram linkini</b> yuboring." : "🔗 Endi tovarning <b>Uzum linkini</b> yuboring (narxini ham yozsangiz bo'ladi).");
            return;
        }
        await draftAndPreview(post);
        return;
    }

    // Faqat matn + link → kutilayotgan qoralamaga biriktiramiz
    if (inp.instagram || inp.uzum) {
        const pending = await prisma.bnChannelPost.findFirst({ where: { adminChatId: String(chatId), status: "NEED_LINK" }, orderBy: { createdAt: "desc" } });
        if (pending) {
            const kind = inp.uzum ? "UZUM" : "REEL";
            const post = await prisma.bnChannelPost.update({
                where: { id: pending.id },
                data: {
                    kind, link: kind === "UZUM" ? inp.uzum : inp.instagram, status: "DRAFT",
                    price: kind === "UZUM" ? (inp.price ?? pending.price) : null,
                    note: [pending.note, inp.note].filter(Boolean).join(". ") || null,
                },
            });
            await draftAndPreview(post);
            return;
        }
        await say(chatId, inp.uzum
            ? "📸 Uzum posti uchun tovar <b>rasmini</b> ham yuboring: rasm + izohiga link, narx va qisqa ma'lumot."
            : "🎬 Reel posti uchun <b>videoning o'zini</b> yuboring, izohiga Instagram linkini qo'shing.");
        return;
    }
    await say(chatId, HELP);
}

async function draftAndPreview(post: BnChannelPost) {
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

async function sendQueue(chatId: number) {
    const q = await queueList();
    if (!q.length) return void say(chatId, "📭 Navbat bo'sh. Reel video yoki Uzum tovarini yuboring.");
    const when = nextSlotLabels(q.length);
    const lines = q.map((p, i) => {
        const title = plain(p.caption || "").split("\n").find((l) => l.trim())?.slice(0, 60) || "—";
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
            const caption = await generateCaption(post, true);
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
            await say(chatId, `✏️ Yangi post matnini yuboring — u to'liq almashtiriladi.\n<i>Qalin uchun &lt;b&gt;matn&lt;/b&gt; yozishingiz mumkin.</i>\n\nHozirgi matn (nusxa olib tahrirlang):\n\n<code>${sanitizeCaption(plain(post.caption || "")).replace(/<\/?[biu]>/g, "")}</code>`);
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
