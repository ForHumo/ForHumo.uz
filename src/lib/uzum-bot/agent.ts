// Uzum listing bot (Zayler) — yopiq Telegram bot.
// Oqim: /yangi → rasmlar (Fayl) + bir necha qator → /keyingi → ... → /tugadi →
// yetishmagan maydonlarni bittadan so'rash → har tovar kartasi [Tasdiqlash]/[Tahrirlash] →
// har kategoriya uchun to'ldirilgan Uzum .xlsm fayl yuboriladi.
// Webhook: /api/telegram/uzum-bot/webhook. Setup: node scripts/uzum-bot-setup.mjs.
// Bot javoblari EMOJISIZ (CLAUDE.md qoidasi). AI: har tovarga 1 ta chaqiruv (aiExtractItem).
import { put } from "@vercel/blob";
import type { Prisma, UzumBatch, UzumItem, UzumTemplate } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { aiExtractItem } from "./ai-extract";
import { applyAnswer, classifyMessage, hasDataRows, mergeExtracted, mergeFreeEdit, nextQuestion, parseEditCommand, type TgMsg } from "./conversation";
import { normalizeUzLatin, parseArticle, parseDims, parsePrice, parseWeight } from "./extract";
import sharp from "sharp";
import { approvalStep, requiredApprovals, teamIds } from "./approval";
import { copyFieldsFrom, retargetArticle } from "./copy";
import { aiAnalyzeUzumError } from "./uzum-errors-ai";
import { MAX_VOICE_BYTES, transcribeVoice } from "./voice";
import { IMAGE_PREFIX, buildRow, groupByCategory, skuCode, validateItem, type UzumFields } from "./fields";
import { checkImage } from "./image-check";
import { parseTemplateLists, type TemplateLists } from "./template-lists";
import { readSheet } from "./xlsx-read";
import JSZip from "jszip";
import { downloadFile, envAllowedIds, esc, isStaticAllowed, say, sendDocument, tg } from "./tg";
import { OWNER_ID, commandsFor, isOwner, parseAccessCommand } from "./access";
import { batchKb, cancelConfirmKb, cardKb, code, isPrivateChat, memberListText, menuKb, newItemKb, parseAction, removeConfirmKb, reviewKb } from "./ui";
import { fillTemplate } from "./xlsm-fill";
import { addBatchToShop, customerMessage, shopCallback, shopCommand } from "@/lib/zayler/bot";
import { addToShopKb } from "@/lib/zayler/ui";

export { applyAnswer, classifyMessage, nextQuestion } from "./conversation";
export type { TgMsg } from "./conversation";

export type TgCallback = { id: string; from: { id: number; first_name?: string }; data?: string; message?: { chat: { id: number; type?: string }; message_id: number } };
export type TgUpdate = { update_id: number; message?: TgMsg; callback_query?: TgCallback };

const NO_TEMPLATE = "📄 Avval Uzum kabinetidan yangi shablonni yuklab, menga fayl qilib yuboring.";
const EDIT_FIELD = "__edit";
const ALBUM_DEBOUNCE_MS = 2000;
const MAX_IMAGES = 10;
const TZ_OFFSET_MS = 5 * 3600_000;

const HELP = [
    "🚗 <b>Zayler — Uzum fayl boti</b>",
    "",
    "1️⃣ 🆕 /yangi — yangi partiya.",
    "2️⃣ 📎 Tovar rasmlarini <b>Fayl</b> qilib yuboring (skrepka > Fayl), 1080x1440, 3:4.",
    "3️⃣ 📝 Tovar haqida bir necha qator: artikul, brend, mamlakat, narx, eski narx, og'irlik, o'lcham, MXIK, qaysi mashinaga.",
    "4️⃣ ➡️ /keyingi — keyingi tovarga o'tish.",
    "5️⃣ ✅ /tugadi — bot yetishmaganini so'raydi, har tovarni IKKALA admin tasdiqlaydi va Uzum .xlsm fayl keladi.",
    "",
    "📸 Qutidagi yorliq (stiker) rasmini ham yuboring — bot artikul, brend va mamlakatni o'zi o'qiydi.",
    "🎙 Ma'lumotni ovozli xabar bilan aytsangiz ham bo'ladi.",
    "📋 /nusxa ARTIKUL — oldingi tovardan nom, tavsif, MXIK, kategoriya, o'lchamni ko'chiradi.",
    "🛠 /xato — Uzum faylni rad etsa: xato skrinshoti, matni yoki faylini yuboring, bot tuzatadi.",
    "",
    "📄 /shablon — shablon holati. ✖️ /bekor — partiyani bekor qilish.",
].join("\n");

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

// ── Shablon ──
const listsCache = new Map<string, TemplateLists>();

async function activeTemplate(): Promise<{ tpl: UzumTemplate; lists: TemplateLists } | null> {
    const tpl = await prisma.uzumTemplate.findFirst({ orderBy: { uploadedAt: "desc" } });
    if (!tpl) return null;
    let lists = listsCache.get(tpl.id);
    if (!lists) {
        const r = await fetch(tpl.listsUrl);
        if (!r.ok) return null;
        lists = (await r.json()) as TemplateLists;
        listsCache.set(tpl.id, lists);
    }
    return { tpl, lists };
}

async function saveTemplate(chatId: number, fileId: string) {
    const buf = await downloadFile(fileId);
    if (!buf) return void say(chatId, "⚠️ Faylni yuklab bo'lmadi (20 MB dan katta bo'lmasin).");
    let lists: TemplateLists;
    try {
        lists = await parseTemplateLists(new Uint8Array(buf));
    } catch {
        return void say(chatId, "⚠️ Bu Uzum \"Fayldan yuklash\" shabloniga o'xshamaydi. Kabinetdan yuklab olingan .xlsm faylni yuboring.");
    }
    if (!lists.categories.length || !lists.brands.length) return void say(chatId, "⚠️ Shablon ichida kategoriya yoki brend ro'yxati topilmadi.");
    if (hasDataRows(await readSheet(await JSZip.loadAsync(buf), "Лист1"))) {
        return void say(chatId, "⚠️ Bu faylda tovar qatorlari bor (bot chiqargan fayl bo'lsa kerak). Shablon sifatida Uzum kabinetidan yangi, bo'sh shablonni yuboring.");
    }
    const stamp = Date.now();
    const file = await put(`uzum/template/${stamp}.xlsm`, buf, { access: "public", addRandomSuffix: true });
    const json = await put(`uzum/template/${stamp}-lists.json`, JSON.stringify(lists), { access: "public", addRandomSuffix: true, contentType: "application/json" });
    const tpl = await prisma.uzumTemplate.create({ data: { blobUrl: file.url, listsUrl: json.url } });
    listsCache.set(tpl.id, lists);
    await say(chatId, `✅ Shablon saqlandi: ${lists.categories.length} kategoriya, ${lists.brands.length} brend.`);
}

// ── Partiya / tovar ──
async function openBatch(chatId: number): Promise<UzumBatch | null> {
    return prisma.uzumBatch.findFirst({ where: { chatId: String(chatId), status: { in: ["OPEN", "REVIEW"] } }, orderBy: { createdAt: "desc" } });
}

async function newItem(batchId: string): Promise<UzumItem> {
    const last = await prisma.uzumItem.findFirst({ where: { batchId }, orderBy: { order: "desc" } });
    return prisma.uzumItem.create({ data: { batchId, order: (last?.order ?? 0) + 1 } });
}

async function currentItem(batchId: string): Promise<UzumItem> {
    const it = await prisma.uzumItem.findFirst({ where: { batchId, status: "DRAFT" }, orderBy: { order: "desc" } });
    return it ?? newItem(batchId);
}

const fieldsOf = (it: UzumItem) => (it.fields ?? {}) as Partial<UzumFields>;
const itemLabel = (it: UzumItem) => `${it.order}-tovar${fieldsOf(it).article ? ` (${fieldsOf(it).article})` : ""}`;

async function imageUrlsOf(it: UzumItem): Promise<string[]> {
    if (!it.imageIds.length) return [];
    const imgs = await prisma.uzumImage.findMany({ where: { id: { in: it.imageIds } } });
    const byId = new Map(imgs.map((i) => [i.id, i]));
    return it.imageIds.map((id) => byId.get(id)).filter(Boolean).map((i) => `${IMAGE_PREFIX}${i!.id}.${i!.ext}`);
}

/** Tovar uchun maydonlarni yig'adi: 1 ta AI chaqiruvi + SKU xotirasi (aniq SKU bo'yicha) + matndagi aniq raqamlar. */
async function extractItem(it: UzumItem, lists: TemplateLists): Promise<Partial<UzumFields>> {
    const notes = it.notes.trim();
    const prev = fieldsOf(it);
    const images = await labelImages(it);
    const ai = notes || images.length
        ? await aiExtractItem({ notes, memo: null, categories: lists.categories, brands: lists.brands, countries: lists.countries, images })
        : {};
    // Dollar narx: AI raqamini olmaymiz — bot so'mda so'raydi.
    if (parsePrice(notes) === "usd" && !/so'?m|sum|сум/i.test(notes)) { delete ai.price; delete ai.oldPrice; }
    const det: Partial<UzumFields> = {};
    const article = prev.article ?? parseArticle(notes) ?? ai.article;
    if (article) det.article = article;
    const w = parseWeight(notes);
    if (w) det.weightG = w;
    const d = parseDims(notes);
    if (d) Object.assign(det, d);
    const brand = prev.brand ?? ai.brand;
    const memo = article && brand ? await prisma.uzumSkuMemo.findUnique({ where: { sku: skuCode(brand, article) } }) : null;
    const memoFields: Partial<UzumFields> = {};
    if (memo) {
        if (memo.mxik) memoFields.mxik = memo.mxik;
        if (memo.categoryId) memoFields.categoryId = memo.categoryId;
        if (memo.country) memoFields.country = memo.country;
        if (memo.weightG) memoFields.weightG = memo.weightG;
        if (memo.heightMm) memoFields.heightMm = memo.heightMm;
        if (memo.widthMm) memoFields.widthMm = memo.widthMm;
        if (memo.lengthMm) memoFields.lengthMm = memo.lengthMm;
    }
    const merged = mergeExtracted({ memo: memoFields, ai, prev, det, imageUrls: await imageUrlsOf(it) });
    return it.copyOf ? retargetArticle(merged, it.copyOf) : merged;
}

/** Yorliqni o'qish uchun rasmlar: 768px gacha kichraytirilgan JPEG (har biri ~258 token). Ko'pi bilan 6 ta. */
async function labelImages(it: UzumItem): Promise<{ mime_type: string; data: string }[]> {
    if (!it.imageIds.length) return [];
    const imgs = await prisma.uzumImage.findMany({ where: { id: { in: it.imageIds.slice(0, 6) } } });
    const out: { mime_type: string; data: string }[] = [];
    for (const img of imgs) {
        try {
            const r = await fetch(img.blobUrl);
            if (!r.ok) continue;
            const small = await sharp(Buffer.from(await r.arrayBuffer())).resize(768, 768, { fit: "inside" }).jpeg({ quality: 75 }).toBuffer();
            out.push({ mime_type: "image/jpeg", data: small.toString("base64") });
        } catch { /* bitta rasm o'qilmasa — qolganlari bilan davom */ }
    }
    return out;
}

async function finalizeDraft(it: UzumItem, lists: TemplateLists): Promise<boolean> {
    if (!it.imageIds.length && !it.notes.trim()) {
        await prisma.uzumItem.delete({ where: { id: it.id } });
        return false;
    }
    const fields = await extractItem(it, lists);
    await prisma.uzumItem.update({ where: { id: it.id }, data: { fields: fields as Prisma.InputJsonValue, status: "NEED_INFO" } });
    return true;
}

// ── Rasm ──
async function handleImage(chatId: number, m: TgMsg) {
    const doc = m.document!;
    const batch = await openBatch(chatId);
    if (!batch) return void say(chatId, "🆕 Avval /yangi buyrug'ini bering.", menuKb(false));
    let item: UzumItem | null;
    if (batch.status === "REVIEW") {
        item = await prisma.uzumItem.findFirst({ where: { batchId: batch.id, pendingField: "imageUrls" } });
        if (!item) return void say(chatId, "Partiya ko'rib chiqilmoqda. Rasm qo'shish uchun tovar kartasida Tahrirlash'ni bosing yoki yangi partiyani keyin oching.");
    } else item = await currentItem(batch.id);
    if (item.fileUniqueIds.includes(doc.file_unique_id)) return; // takroriy rasm — jim o'tkaziladi
    if (item.imageIds.length >= MAX_IMAGES) return void say(chatId, `${itemLabel(item)}: ko'pi bilan ${MAX_IMAGES} ta rasm. ${esc(doc.file_name ?? "Bu rasm")} qabul qilinmadi.`);
    const buf = await downloadFile(doc.file_id);
    if (!buf) return void say(chatId, `${esc(doc.file_name ?? "Rasm")}: yuklab bo'lmadi (20 MB dan katta bo'lmasin).`);
    const c = await checkImage(buf);
    if (!c.ok) return void say(chatId, `${esc(doc.file_name ?? "Rasm")}: ${esc(c.reason)}`);
    const blob = await put(`uzum/${batch.id}/${doc.file_unique_id}.${c.ext}`, buf, { access: "public", contentType: `image/${c.format}`, addRandomSuffix: true });
    const img = await prisma.uzumImage.create({
        data: { blobUrl: blob.url, ext: c.ext, width: c.width, height: c.height, bytes: buf.length, fileUniqueId: doc.file_unique_id },
    });
    const updated = await prisma.uzumItem.update({
        where: { id: item.id },
        data: { imageIds: { push: img.id }, fileUniqueIds: { push: doc.file_unique_id } },
    });
    const mineAt = m.caption?.trim() ? (await appendNotes(updated.id, m.caption))?.updatedAt ?? updated.updatedAt : updated.updatedAt;
    // Albom: oxirgi rasmdan 2 s keyin bitta umumiy javob (keyinroq o'zgarish bo'lsa — javobni u beradi).
    await sleep(ALBUM_DEBOUNCE_MS);
    const fresh = await prisma.uzumItem.findUnique({ where: { id: item.id } });
    if (!fresh || fresh.updatedAt.getTime() > mineAt.getTime()) return;
    if (batch.status === "REVIEW") {
        const urls = await imageUrlsOf(fresh);
        await prisma.uzumItem.update({ where: { id: fresh.id }, data: { pendingField: null, fields: { ...fieldsOf(fresh), imageUrls: urls } as Prisma.InputJsonValue } });
        return advance(chatId, batch.id);
    }
    await say(chatId, `📸 ${itemLabel(fresh)}: rasmlar qabul qilindi, jami ${fresh.imageIds.length} ta. Endi tovar haqida yozing yoki keyingi tovarga o'ting.`, batchKb());
}

/** Atomik qo'shish: parallel webhook'lar bir-birining qatorini yo'qotmasin. */
async function appendNotes(itemId: string, text: string): Promise<UzumItem | null> {
    const t = text.trim();
    if (!t) return prisma.uzumItem.findUnique({ where: { id: itemId } });
    await prisma.$executeRaw`UPDATE "UzumItem" SET "notes" = CASE WHEN "notes" = '' THEN ${t} ELSE "notes" || E'\n' || ${t} END, "updatedAt" = NOW() WHERE "id" = ${itemId}`;
    return prisma.uzumItem.findUnique({ where: { id: itemId } });
}

// ── Matn ──
async function handleText(chatId: number, text: string, lists: TemplateLists) {
    const batch = await openBatch(chatId);
    if (!batch) return void say(chatId, "🆕 Avval /yangi buyrug'ini bering.", menuKb(false));
    if (batch.status === "REVIEW") {
        const it = await prisma.uzumItem.findFirst({ where: { batchId: batch.id, pendingField: { not: null } }, orderBy: { order: "asc" } });
        if (!it) return void say(chatId, "👆 Kartadagi tugmalardan birini bosing: Tasdiqlash yoki Tahrirlash.");
        return answerPending(chatId, batch.id, it, text, lists);
    }
    const cur = await currentItem(batch.id);
    const newArt = parseArticle(text);
    const curArt = parseArticle(cur.notes);
    if (newArt && curArt && newArt !== curArt) {
        const next = await prisma.uzumItem.create({ data: { batchId: batch.id, order: cur.order + 1, notes: text.trim() } });
        return void say(chatId, `🔎 Yangi artikul ${code(newArt)}. Bu yangi tovarmi?`, newItemKb(next.id));
    }
    await appendNotes(cur.id, text);
}

async function answerPending(chatId: number, batchId: string, it: UzumItem, text: string, lists: TemplateLists) {
    const f = fieldsOf(it);
    if (it.pendingField === EDIT_FIELD) {
        const cmd = parseEditCommand(text);
        if (cmd) {
            const r = applyAnswer(f, cmd.field, cmd.value, lists);
            if (r.error) return void say(chatId, `⚠️ ${esc(r.error)}`);
            await prisma.uzumItem.update({ where: { id: it.id }, data: { fields: r.fields as Prisma.InputJsonValue, pendingField: null, status: "NEED_INFO" } });
        } else {
            const notes = `${it.notes}\nTuzatish: ${text.trim()}`;
            const ai = await aiExtractItem({ notes, memo: f, categories: lists.categories, brands: lists.brands, countries: lists.countries });
            await prisma.uzumItem.update({ where: { id: it.id }, data: { notes, fields: mergeFreeEdit(f, ai) as Prisma.InputJsonValue, pendingField: null, status: "NEED_INFO" } });
        }
        return advance(chatId, batchId);
    }
    const field = it.pendingField as keyof UzumFields;
    const r = applyAnswer(f, field, text, lists);
    if (r.error) return void say(chatId, `⚠️ ${esc(r.error)}`);
    await prisma.uzumItem.update({ where: { id: it.id }, data: { fields: r.fields as Prisma.InputJsonValue, pendingField: null } });
    return advance(chatId, batchId);
}

// ── Ko'rib chiqish ──
const removeKb = { reply_markup: { remove_keyboard: true } };

async function advance(chatId: number, batchId: string) {
    const items = await prisma.uzumItem.findMany({ where: { batchId }, orderBy: { order: "asc" } });
    const it = items.find((x) => x.status !== "APPROVED");
    if (!it) return buildAndSend(chatId, batchId);
    const tpl = await activeTemplate();
    if (!tpl) return void say(chatId, NO_TEMPLATE);
    const f = { ...fieldsOf(it), imageUrls: await imageUrlsOf(it) };
    await prisma.uzumItem.update({ where: { id: it.id }, data: { fields: f as Prisma.InputJsonValue } });
    const q = nextQuestion(f);
    if (q) {
        await prisma.uzumItem.update({ where: { id: it.id }, data: { pendingField: q.field, status: "NEED_INFO" } });
        const kb = q.buttons ? { reply_markup: { keyboard: q.buttons.map((r) => r.map((t) => ({ text: t }))), one_time_keyboard: true, resize_keyboard: true } } : removeKb;
        return void say(chatId, `❓ <b>${esc(itemLabel(it))}</b>\n${esc(q.text)}`, kb);
    }
    const errors = validateItem(f as UzumFields, tpl.lists);
    if (errors.length) {
        await prisma.uzumItem.update({ where: { id: it.id }, data: { pendingField: EDIT_FIELD, status: "NEED_INFO" } });
        return void say(chatId, `⚠️ <b>${esc(itemLabel(it))}</b> — tuzatish kerak:\n${errors.map((e) => `- ${esc(e)}`).join("\n")}\n\n${EDIT_HINT}`, removeKb);
    }
    if (it.status === "READY") return; // karta allaqachon yuborilgan, tugma kutilmoqda
    await prisma.uzumItem.update({ where: { id: it.id }, data: { status: "READY", pendingField: null } });
    await sendPreview(chatId, it, f as UzumFields, tpl.lists, items.length);
}

const EDIT_HINT = "Tuzatish uchun \"maydon: qiymat\" yozing (narx, eski narx, mxik, brend, mamlakat, kategoriya, og'irlik, o'lcham, artikul, nom ru, nom uz, tavsif ru, tavsif uz). Nom va tavsifni oddiy so'z bilan ham o'zgartirsa bo'ladi (raqamlar faqat \"maydon: qiymat\" bilan).";

async function sendPreview(chatId: number, it: UzumItem, f: UzumFields, lists: TemplateLists, total: number) {
    const cat = lists.categories.find((c) => c.id === f.categoryId);
    const fmt = (n: number) => n.toLocaleString("ru-RU").replace(/ /g, " ");
    const fit = it.notes.split("\n").find((l) => /uchun|mos|подходит|для |tahoe|chevrolet|gmc|cadillac/i.test(l));
    const caption = [
        `<b>${it.order}/${total} — ${esc(f.nameUz)}</b>`,
        esc(f.nameRu),
        `📂 Kategoriya: ${esc(cat?.title ?? f.categoryId)}`,
        `💰 Narx: ${fmt(f.price)} so'm (eski ${fmt(f.oldPrice)})`,
        `🏷 SKU: ${code(skuCode(f.brand, f.article, f.skuSuffix))} | ${esc(f.brand)} | ${esc(f.country)}`,
        `🧾 MXIK: ${code(f.mxik)}`,
        `📦 ${f.weightG} g | ${f.heightMm}x${f.widthMm}x${f.lengthMm} mm | 📸 ${f.imageUrls.length} rasm`,
        fit ? `🚗 Moslik: ${esc(fit.slice(0, 200))}` : "",
    ].filter(Boolean).join("\n");
    // Har tovar admin(lar) tasdig'iga: yaratuvchiga Tasdiqlash/Tahrirlash, boshqalarga To'g'ri/Xato bor.
    const members = await team();
    const required = requiredApprovals(members.length);
    await prisma.uzumItem.update({ where: { id: it.id }, data: { approvedBy: [] } });
    const creator = String(chatId);
    const author = await memberName(creator);
    for (const target of [...new Set([creator, ...members])]) {
        const mine = target === creator;
        const text = (mine ? "" : `👤 <b>${esc(author)}</b> tayyorladi — tekshiring:\n\n`) + caption + `\n👥 Tasdiq kerak: ${required} ta admin`;
        const kb = (mine ? cardKb(it.id) : reviewKb(it.id)).reply_markup;
        const r = await tg<{ message_id: number }>("sendPhoto", { chat_id: target, photo: f.imageUrls[0], caption: text, parse_mode: "HTML", reply_markup: kb });
        const sent = r.ok ? r : await say(target, text, { reply_markup: kb });
        if (mine && sent.ok && sent.result) await prisma.uzumItem.update({ where: { id: it.id }, data: { previewMsgId: sent.result.message_id } });
    }
}

async function team(): Promise<string[]> {
    const db = await prisma.uzumBotUser.findMany({ select: { tgId: true } });
    return teamIds(OWNER_ID, envAllowedIds(), db.map((d) => d.tgId));
}

async function memberName(id: string): Promise<string> {
    if (isOwner(id)) return "Abduvoris";
    const u = await prisma.uzumBotUser.findUnique({ where: { tgId: id } });
    return u?.name ?? id;
}

async function headOk(url: string): Promise<boolean> {
    try {
        const r = await fetch(url, { method: "HEAD", signal: AbortSignal.timeout(5000) });
        return r.ok && (r.headers.get("content-type") ?? "").startsWith("image/");
    } catch {
        return false;
    }
}

function stampTashkent(d = new Date()): string {
    const t = new Date(d.getTime() + TZ_OFFSET_MS).toISOString();
    return `${t.slice(0, 10).replace(/-/g, "")}-${t.slice(11, 16).replace(":", "")}`;
}

/** Bir partiya faylini faqat bir marta yasaydi: REVIEW → BUILDING (CAS). Muvaffaqiyatsiz bo'lsa REVIEW'ga qaytadi. */
async function buildAndSend(chatId: number, batchId: string) {
    const claim = await prisma.uzumBatch.updateMany({ where: { id: batchId, status: "REVIEW" }, data: { status: "BUILDING" } });
    if (!claim.count) return; // boshqa so'rov allaqachon yasayapti yoki tayyor
    try {
        if (!(await buildAndSendClaimed(chatId, batchId))) await prisma.uzumBatch.update({ where: { id: batchId }, data: { status: "REVIEW" } });
    } catch (e) {
        await prisma.uzumBatch.update({ where: { id: batchId }, data: { status: "REVIEW" } });
        throw e;
    }
}

async function buildAndSendClaimed(chatId: number, batchId: string): Promise<boolean> {
    const tpl = await activeTemplate();
    if (!tpl) { await say(chatId, NO_TEMPLATE); return false; }
    const items = await prisma.uzumItem.findMany({ where: { batchId }, orderBy: { order: "asc" } });
    const all = await Promise.all(items.map(async (it) => ({ it, f: { ...fieldsOf(it), imageUrls: await imageUrlsOf(it) } as UzumFields })));
    const problems: string[] = [];
    for (const { it, f } of all) {
        for (const e of validateItem(f, tpl.lists)) problems.push(`${itemLabel(it)}: ${e}`);
        const heads = await Promise.all(f.imageUrls.map(headOk));
        heads.forEach((ok, i) => { if (!ok) problems.push(`${itemLabel(it)}: ${i + 1}-rasm havolasi ochilmadi`); });
    }
    if (problems.length) { await say(chatId, `⚠️ Fayl yuborilmadi:\n${problems.map((p) => `- ${esc(p)}`).join("\n")}`); return false; }

    const tplRes = await fetch(tpl.tpl.blobUrl);
    if (!tplRes.ok) { await say(chatId, "⚠️ Shablon faylini o'qib bo'lmadi. Shablonni qayta yuboring."); return false; }
    const bytes = new Uint8Array(await tplRes.arrayBuffer());
    const stamp = stampTashkent();
    for (const [catId, group] of groupByCategory(all.map((x) => x.f))) {
        const cat = tpl.lists.categories.find((c) => c.id === catId)!;
        const out = await fillTemplate(bytes, { category: cat, rows: group.map((f) => buildRow(f, cat)) });
        const r = await sendDocument(chatId, out, `zayler-uzum-${catId}-${stamp}.xlsm`, `📦 ${esc(cat.title)}: ${group.length} ta tovar`);
        if (!r.ok) { await say(chatId, `⚠️ Faylni yuborib bo'lmadi: ${esc(r.description ?? "")}`); return false; }
    }
    for (const { f } of all) {
        const sku = skuCode(f.brand, f.article, f.skuSuffix);
        const data = { mxik: f.mxik, categoryId: f.categoryId, brand: f.brand, country: f.country, weightG: f.weightG, heightMm: f.heightMm, widthMm: f.widthMm, lengthMm: f.lengthMm };
        await prisma.uzumSkuMemo.upsert({ where: { sku }, create: { sku, ...data }, update: data });
    }
    await prisma.uzumBatch.update({ where: { id: batchId }, data: { status: "DONE" } });
    await say(chatId, "🎉 Tayyor! Faylni Uzum kabinetida \"Fayldan yuklash\" orqali yuklang.", removeKb);
    await say(chatId, "🛒 Shu tovarlarni botdagi do'konga ham qo'yaymi?", addToShopKb(batchId));
    await say(chatId, "Keyingi partiya uchun:", menuKb(false));
    const author = await memberName(String(chatId));
    for (const id of await team()) {
        if (id !== String(chatId)) await say(id, `📦 ${esc(author)} partiyasi tayyor: ${all.length} ta tovar. Uzum fayli ${esc(author)}ga yuborildi.`);
    }
    return true;
}

// ── Buyruqlar (matn va tugma bir xil yo'ldan) ──
async function handleCommand(chatId: number, cmdRaw: string, lists: TemplateLists | null, owner: boolean) {
    const cmd = cmdRaw.split(/[\s@]/)[0].toLowerCase();
    if (cmd === "/start") return void say(chatId, HELP, menuKb(owner));
    if (cmd === "/shablon") {
        const t = await activeTemplate();
        return void say(chatId, t
            ? `📄 Joriy shablon: ${t.tpl.uploadedAt.toISOString().slice(0, 10)}, ${t.lists.categories.length} kategoriya.\nYangilash uchun yangi .xlsm faylni yuboring.`
            : NO_TEMPLATE);
    }
    if (cmd === "/xato") return startXato(chatId);
    if (!lists) return void say(chatId, NO_TEMPLATE);
    const batch = await openBatch(chatId);
    if (cmd === "/yangi") {
        if (batch) return void say(chatId, "⚠️ Ochiq partiya bor. Avval uni tugating yoki bekor qiling.", batchKb());
        const b = await prisma.uzumBatch.create({ data: { chatId: String(chatId) } });
        await newItem(b.id);
        return void say(chatId, "🆕 Yangi partiya ochildi.\n📎 1-tovar rasmlarini Fayl qilib yuboring va ma'lumotlarini yozing.", batchKb());
    }
    if (cmd === "/bekor") {
        if (!batch) return void say(chatId, "Ochiq partiya yo'q.", menuKb(owner));
        return void say(chatId, "❓ Partiyani bekor qilaymi? Kiritilgan tovarlar o'chadi.", cancelConfirmKb());
    }
    if (cmd === "/bekorok") {
        if (!batch) return void say(chatId, "Ochiq partiya yo'q.", menuKb(owner));
        await prisma.uzumBatch.update({ where: { id: batch.id }, data: { status: "CANCELLED" } });
        await say(chatId, "🗑 Partiya bekor qilindi.", removeKb);
        return void say(chatId, "Yangi partiya uchun:", menuKb(owner));
    }
    if (cmd === "/qoldir") return void say(chatId, "👍 Davom etamiz.", batch?.status === "OPEN" ? batchKb() : {});
    if (!batch) return void say(chatId, "Ochiq partiya yo'q.", menuKb(owner));
    if (cmd === "/nusxa") return copyFrom(chatId, batch, cmdRaw.split(/\s+/)[1]?.trim() ?? "");
    if (cmd === "/keyingi") {
        if (batch.status !== "OPEN") return void say(chatId, "⏳ Partiya ko'rib chiqilmoqda.");
        const cur = await currentItem(batch.id);
        if (!cur.imageIds.length && !cur.notes.trim()) return void say(chatId, "⚠️ Joriy tovar hali bo'sh. Rasm yoki ma'lumot yuboring.");
        await finalizeDraft(cur, lists);
        const next = await newItem(batch.id);
        return void say(chatId, `✅ ${cur.order}-tovar saqlandi.\n📎 ${next.order}-tovar rasmlarini yuboring.`, batchKb());
    }
    if (cmd === "/tugadi") {
        if (batch.status === "OPEN") {
            // CAS: ikki marta bosilsa ham bir marta yakunlanadi.
            const claim = await prisma.uzumBatch.updateMany({ where: { id: batch.id, status: "OPEN" }, data: { status: "FINALIZING" } });
            if (!claim.count) return;
            try {
                const drafts = await prisma.uzumItem.findMany({ where: { batchId: batch.id, status: "DRAFT" }, orderBy: { order: "asc" } });
                await Promise.all(drafts.map((d) => finalizeDraft(d, lists)));
            } catch (e) {
                await prisma.uzumBatch.update({ where: { id: batch.id }, data: { status: "OPEN" } });
                throw e;
            }
            const count = await prisma.uzumItem.count({ where: { batchId: batch.id } });
            if (!count) {
                await prisma.uzumBatch.update({ where: { id: batch.id }, data: { status: "OPEN" } });
                return void say(chatId, "⚠️ Partiyada tovar yo'q. Rasm va ma'lumot yuboring.", batchKb());
            }
            await prisma.uzumBatch.update({ where: { id: batch.id }, data: { status: "REVIEW" } });
            await say(chatId, `🔎 ${count} ta tovar. Yetishmagan ma'lumotlarni so'rayman.`);
        }
        return advance(chatId, batch.id);
    }
    return void say(chatId, HELP, menuKb(owner));
}


// ── /nusxa ──
async function copyFrom(chatId: number, batch: UzumBatch, art: string) {
    if (batch.status !== "OPEN") return void say(chatId, "⏳ Partiya ko'rib chiqilmoqda. /nusxa yangi tovar kiritilayotganda ishlaydi.");
    if (!art) return void say(chatId, "📋 Qaysi tovardan? Masalan: <code>/nusxa 84847749</code>");
    const src = await prisma.uzumItem.findFirst({ where: { status: "APPROVED", fields: { path: ["article"], equals: art } }, orderBy: { updatedAt: "desc" } });
    if (!src) return void say(chatId, `⚠️ ${code(art)} artikulli tasdiqlangan tovar topilmadi.`);
    const cur = await currentItem(batch.id);
    const copied = copyFieldsFrom(fieldsOf(src));
    await prisma.uzumItem.update({ where: { id: cur.id }, data: { fields: { ...copied, ...fieldsOf(cur) } as Prisma.InputJsonValue, copyOf: art } });
    return void say(chatId, [
        `📋 ${code(art)} dan nusxa olindi (${cur.order}-tovar): nom, tavsif, brend, mamlakat, kategoriya, MXIK, og'irlik, o'lcham.`,
        "Endi YANGI artikul, narx va rasmlarni yuboring. Nomdagi eski artikul avtomatik yangisiga almashadi.",
    ].join("\n"), batchKb());
}

// ── Ovozli xabar ──
async function voiceText(chatId: number, m: TgMsg): Promise<string | null> {
    const v = m.voice ?? m.audio!;
    if ((v.file_size ?? 0) > MAX_VOICE_BYTES || v.duration > 300) { await say(chatId, "⚠️ Ovozli xabar 5 daqiqadan oshmasin."); return null; }
    const buf = await downloadFile(v.file_id);
    if (!buf) { await say(chatId, "⚠️ Ovozli xabarni yuklab bo'lmadi."); return null; }
    const t = await transcribeVoice(buf, v.mime_type ?? "audio/ogg");
    if (!t) { await say(chatId, "⚠️ Ovozni tushunib bo'lmadi. Qaytadan ayting yoki matn bilan yozing."); return null; }
    await say(chatId, `🎙 Eshitdim: <i>${esc(t)}</i>`);
    return t;
}

// ── ❌ Xato bor izohi ──
async function forwardFeedback(chatId: number, fromId: number, itemId: string, text: string) {
    await prisma.uzumAwait.deleteMany({ where: { chatId: String(chatId) } });
    const it = await prisma.uzumItem.findUnique({ where: { id: itemId }, include: { batch: true } });
    if (!it || !["OPEN", "REVIEW"].includes(it.batch.status)) return void say(chatId, "⌛ Bu tovar endi ko'rib chiqilmayapti.");
    await say(Number(it.batch.chatId), `❌ <b>${esc(await memberName(String(fromId)))}</b> izohi — <b>${esc(itemLabel(it))}</b>:\n<i>${esc(text.slice(0, 1500))}</i>\n\n${EDIT_HINT}`);
    return void say(chatId, "📨 Yuborildi. Tuzatilgach karta sizga qayta keladi.");
}

// ── /xato: Uzum yuklash xatosi ──
async function startXato(chatId: number) {
    const b = await prisma.uzumBatch.findFirst({ where: { chatId: String(chatId), status: "DONE" }, orderBy: { updatedAt: "desc" } });
    if (!b) return void say(chatId, "ℹ️ Hali Uzum fayli chiqarilmagan. Avval partiyani tugating.");
    await prisma.uzumAwait.upsert({ where: { chatId: String(chatId) }, create: { chatId: String(chatId), kind: "xato", ref: b.id }, update: { kind: "xato", ref: b.id } });
    return void say(chatId, [
        `🛠 Oxirgi fayl (${stampTashkent(b.updatedAt)}) bo'yicha Uzum xatosini yuboring:`,
        "📸 skrinshot (oddiy rasm ham bo'ladi), 📝 xato matni, 🎙 ovoz yoki 📄 Uzum bergan fayl.",
        "Bekor qilish: /start",
    ].join("\n"));
}

async function sheetText(buf: Buffer): Promise<string> {
    const zip = await JSZip.loadAsync(buf);
    const wb = (await zip.file("xl/workbook.xml")?.async("string")) ?? "";
    const names = [...wb.matchAll(/<sheet [^>]*name="([^"]+)"/g)].map((x) => x[1].replace(/&amp;/g, "&"));
    const parts: string[] = [];
    for (const n of names.slice(0, 5)) {
        try {
            const rows = await readSheet(zip, n);
            const lines = rows.map((r) => (r ?? []).map((v) => (v ?? "").trim()).filter(Boolean).join(" | ")).filter(Boolean);
            if (lines.length) parts.push(`[${n}]\n${lines.slice(0, 200).join("\n")}`);
        } catch { /* o'qilmagan varaq */ }
    }
    return parts.join("\n\n").slice(0, 12000);
}

async function handleXato(chatId: number, batchId: string, m: TgMsg, spoken?: string) {
    let errorText = spoken ?? m.text ?? m.caption ?? "";
    let image: { mime_type: string; data: string } | undefined;
    const toImage = async (b: Buffer) => ({ mime_type: "image/jpeg", data: (await sharp(b).resize(1600, 1600, { fit: "inside" }).jpeg({ quality: 80 }).toBuffer()).toString("base64") });
    if (m.photo?.length) {
        const ph = m.photo[m.photo.length - 1] as { file_id: string };
        const b = await downloadFile(ph.file_id);
        if (b) image = await toImage(b);
    } else if (m.document) {
        const name = m.document.file_name ?? "";
        const b = await downloadFile(m.document.file_id);
        if (!b) return void say(chatId, "⚠️ Faylni yuklab bo'lmadi (20 MB dan katta bo'lmasin).");
        if ((m.document.mime_type ?? "").startsWith("image/") || /\.(jpe?g|png|webp)$/i.test(name)) image = await toImage(b);
        else if (/\.(xlsx|xlsm)$/i.test(name)) errorText += `\n${await sheetText(b).catch(() => "")}`;
        else if (/\.(csv|txt)$/i.test(name)) errorText += `\n${b.toString("utf8").slice(0, 12000)}`;
        else return void say(chatId, "⚠️ Bu faylni o'qiy olmayman. Skrinshot, matn yoki .xlsx yuboring.");
    }
    if (!errorText.trim() && !image) return void say(chatId, "🛠 Xato skrinshoti, matni yoki faylini yuboring.");
    const tpl = await activeTemplate();
    if (!tpl) return void say(chatId, NO_TEMPLATE);
    if (await openBatch(chatId)) return void say(chatId, "⚠️ Avval ochiq partiyani tugating yoki bekor qiling, keyin /xato.");
    await say(chatId, "🔎 Uzum xatosini tahlil qilyapman...");
    const items = await prisma.uzumItem.findMany({ where: { batchId }, orderBy: { order: "asc" } });
    const label = (i: UzumItem) => fieldsOf(i).article ?? `#${i.order}`;
    const res = await aiAnalyzeUzumError({
        errorText, image,
        items: items.map((i) => { const f = fieldsOf(i); return { article: label(i), summary: `${f.nameUz ?? ""} | SKU ${f.brand && f.article ? skuCode(f.brand, f.article, f.skuSuffix) : "-"} | MXIK ${f.mxik ?? "-"} | ${f.price ?? "-"} so'm` }; }),
    });
    await prisma.uzumAwait.deleteMany({ where: { chatId: String(chatId) } });
    if (res.explanation) await say(chatId, `📋 <b>Uzum nima dedi:</b>\n${esc(res.explanation)}`);
    if (!res.fixes.length && !res.ask.length) {
        return void say(chatId, "ℹ️ Avtomatik tuzatadigan narsa topilmadi. Xatoni aniqroq skrinshot bilan qayta yuboring (/xato) yoki tovarni /yangi bilan qayta kiriting.", menuKb(false));
    }
    // Faqat xato bo'lgan tovarlar YANGI partiyaga ko'chadi — Uzum qabul qilganlari qayta yuklanmaydi.
    const nb = await prisma.uzumBatch.create({ data: { chatId: String(chatId), status: "REVIEW" } });
    const arts = [...new Set([...res.fixes, ...res.ask].map((x) => x.article))];
    let applied = 0;
    const warn: string[] = [];
    for (const [k, art] of arts.entries()) {
        const src = items.find((i) => label(i) === art);
        if (!src) continue;
        let f: Partial<UzumFields> = { ...fieldsOf(src) };
        for (const fix of res.fixes.filter((x) => x.article === art)) {
            const r = applyAnswer(f, fix.field, fix.value, tpl.lists);
            if (r.error) { delete f[fix.field]; warn.push(`${art} ${fix.field}: ${r.error}`); } else { f = r.fields; applied++; }
        }
        for (const a of res.ask.filter((x) => x.article === art)) delete f[a.field];
        await prisma.uzumItem.create({ data: { batchId: nb.id, order: k + 1, notes: src.notes, imageIds: src.imageIds, fileUniqueIds: src.fileUniqueIds, fields: f as Prisma.InputJsonValue, status: "NEED_INFO" } });
    }
    await say(chatId, [
        `🔧 ${arts.length} ta tovar qayta ishlanadi: ${applied} ta tuzatish kiritildi${res.ask.length ? `, ${res.ask.length} ta savol bor` : ""}.`,
        ...warn.map((w) => `⚠️ ${esc(w)}`),
        "Tuzatilgan tovarlar yangi faylga chiqadi — ikkala admin qayta tasdiqlaydi.",
    ].join("\n"));
    return advance(chatId, nb.id);
}

// ── Ruxsat ──
async function canUse(userId: number): Promise<boolean> {
    if (isStaticAllowed(userId)) return true;
    return !!(await prisma.uzumBotUser.findUnique({ where: { tgId: String(userId) } }));
}

async function setMenu(userId: number | string) {
    await tg("setMyCommands", { commands: commandsFor(isOwner(userId)), scope: { type: "chat", chat_id: Number(userId) } });
}

async function sendMembers(chatId: number) {
    const users = await prisma.uzumBotUser.findMany({ orderBy: { createdAt: "asc" } });
    const r = memberListText(users);
    return void say(chatId, r.text, r.extra);
}

async function removeMember(chatId: number, id: string) {
    const del = await prisma.uzumBotUser.deleteMany({ where: { tgId: id } });
    if (!del.count) return void say(chatId, `ℹ️ ${code(id)} ro'yxatda yo'q.`);
    await tg("deleteMyCommands", { scope: { type: "chat", chat_id: Number(id) } });
    await say(chatId, `🗑 ${code(id)} olib tashlandi.`);
    return sendMembers(chatId);
}

async function handleAccess(chatId: number, fromId: number, ac: NonNullable<ReturnType<typeof parseAccessCommand>>) {
    if (!isOwner(fromId)) return void say(chatId, "🔒 Bu buyruq faqat bot egasi uchun.");
    if (ac.op === "bad") return void say(chatId, "⚠️ Telegram ID raqam bo'lishi kerak. Masalan: <code>/qosh 1817061199 Jaloliddin</code>");
    if (ac.op === "list") return sendMembers(chatId);
    const id = ac.id!;
    if (isOwner(id)) return void say(chatId, "👑 Ega doim ruxsatli.");
    if (ac.op === "add") {
        await prisma.uzumBotUser.upsert({ where: { tgId: id }, create: { tgId: id, name: ac.name, addedBy: String(fromId) }, update: ac.name ? { name: ac.name } : {} });
        await setMenu(id); // bot bilan hali yozishmagan bo'lsa Telegram rad etadi — /start bosganda qo'yiladi
        return void say(chatId, `✅ ${code(id)}${ac.name ? ` — ${esc(ac.name)}` : ""} qo'shildi. Endi u botdan foydalana oladi.`);
    }
    return void say(chatId, `❓ ${code(id)} ni olib tashlaymi?`, removeConfirmKb(id));
}

// ── Callback tugmalar ──
async function handleCallback(cq: TgCallback) {
    const answer = (text?: string) => tg("answerCallbackQuery", { callback_query_id: cq.id, text });
    const chat = cq.message?.chat;
    if (!chat || !isPrivateChat(chat)) return void answer();
    if (await shopCallback(cq)) return; // chek qarorlari — ruxsatni o'zi tekshiradi
    if (!(await canUse(cq.from.id))) return void answer("🔒 Ruxsat yo'q.");
    if (cq.data?.startsWith("zp:add:")) {
        await answer();
        const added = await addBatchToShop(cq.data.slice(7));
        return void say(chat.id, added.length
            ? `🛒 Do'konga qo'yildi: ${added.length} ta.\n${added.map((a) => `${code(a.article)} ${esc(a.name)}`).join("\n").slice(0, 3000)}\n\nQaysi mashinaga mosligini kiriting: /moslik ARTIKUL Mashina, Mashina`
            : "⚠️ Do'konga qo'yadigan tovar topilmadi.");
    }
    const chatId = chat.id;
    const act = parseAction(cq.data ?? "");
    if (act) {
        await answer();
        if (act.kind === "u") {
            if (!isOwner(cq.from.id)) return void say(chatId, "🔒 Bu faqat bot egasi uchun.");
            if (act.arg === "list") return sendMembers(chatId);
            if (isOwner(act.arg2!)) return void say(chatId, "👑 Ega doim ruxsatli.");
            if (act.arg === "rm") return void say(chatId, `❓ ${code(act.arg2!)} ni olib tashlaymi?`, removeConfirmKb(act.arg2!));
            return removeMember(chatId, act.arg2!);
        }
        const tpl = await activeTemplate();
        return handleCommand(chatId, `/${act.arg}`, tpl?.lists ?? null, isOwner(cq.from.id));
    }
    const [kind, id, arg] = (cq.data ?? "").split(":");
    if (!id) return void answer();
    const it = await prisma.uzumItem.findUnique({ where: { id }, include: { batch: true } });
    if (!it || !["OPEN", "REVIEW"].includes(it.batch.status)) return void answer("⌛ Eskirgan tugma.");
    const creatorChat = Number(it.batch.chatId);
    const uid = String(cq.from.id);
    if (kind === "n") {
        if (it.batch.chatId !== String(chatId)) return void answer("⌛ Eskirgan tugma.");
        await answer();
        if (arg === "n") {
            const prev = await prisma.uzumItem.findFirst({ where: { batchId: it.batchId, order: { lt: it.order } }, orderBy: { order: "desc" } });
            if (prev) {
                await appendNotes(prev.id, it.notes);
                const fresh = await prisma.uzumItem.findUnique({ where: { id: it.id } });
                if (fresh?.imageIds.length) {
                    await prisma.uzumItem.update({ where: { id: prev.id }, data: { imageIds: { push: fresh.imageIds }, fileUniqueIds: { push: fresh.fileUniqueIds } } });
                }
            }
            await prisma.uzumItem.delete({ where: { id: it.id } });
            return void say(chatId, "↩️ Shu tovarga qo'shildi.", batchKb());
        }
        return void say(chatId, `🆕 ${it.order}-tovar boshlandi. Rasmlarini Fayl qilib yuboring.`, batchKb());
    }
    if (kind === "ok") {
        if (it.status !== "READY") return void answer("Bu karta allaqachon ko'rib chiqilgan.");
        const required = requiredApprovals((await team()).length);
        // Atomik: bir admin bir marta; parallel bosishlar bir-birini yo'qotmaydi.
        const n = await prisma.$executeRaw`UPDATE "UzumItem" SET "approvedBy" = array_append("approvedBy", ${uid}), "updatedAt" = NOW()
            WHERE "id" = ${it.id} AND "status" = 'READY' AND NOT (${uid} = ANY("approvedBy"))`;
        const fresh = await prisma.uzumItem.findUnique({ where: { id: it.id } });
        if (!fresh) return void answer("⌛ Eskirgan tugma.");
        if (!n) return void answer(fresh.approvedBy.includes(uid) ? "Siz allaqachon tasdiqlagansiz." : "Bu karta allaqachon ko'rib chiqilgan.");
        const st = approvalStep(fresh.approvedBy.filter((x) => x !== uid), uid, required);
        const who = await memberName(uid);
        if (!st.done) {
            await answer(`✅ Qabul qilindi. Yana ${st.remaining} admin tasdig'i kerak.`);
            if (Number(uid) !== creatorChat) await say(creatorChat, `✅ ${esc(who)} tasdiqladi: <b>${esc(itemLabel(it))}</b> (${fresh.approvedBy.length}/${required})`);
            return;
        }
        const r = await prisma.uzumItem.updateMany({ where: { id: it.id, status: "READY" }, data: { status: "APPROVED", pendingField: null } });
        if (!r.count) return void answer("Bu karta allaqachon ko'rib chiqilgan.");
        await answer("✅ Tasdiqlandi");
        if (Number(uid) !== creatorChat) await say(creatorChat, `✅ ${esc(who)} tasdiqladi: <b>${esc(itemLabel(it))}</b> — ikkala admin tasdiqladi.`);
        return advance(creatorChat, it.batchId);
    }
    if (kind === "ed") {
        await answer();
        await prisma.uzumItem.update({ where: { id: it.id }, data: { status: "NEED_INFO", pendingField: EDIT_FIELD, approvedBy: [] } });
        if (Number(uid) === creatorChat) return void say(chatId, `✏️ <b>${esc(itemLabel(it))}</b>\n${EDIT_HINT}`);
        // Boshqa admin xato topdi: sababini so'raymiz, yaratuvchiga xabar beramiz.
        await prisma.uzumAwait.upsert({ where: { chatId: String(chatId) }, create: { chatId: String(chatId), kind: "feedback", ref: it.id }, update: { kind: "feedback", ref: it.id } });
        await say(chatId, `✍️ <b>${esc(itemLabel(it))}</b>: nima noto'g'ri? Matn yoki ovozli xabar bilan yozing.`);
        return void say(creatorChat, `❌ ${esc(await memberName(uid))} <b>${esc(itemLabel(it))}</b> da xato topdi. Izohini yuborishi bilan shu yerga keladi.`);
    }
    return void answer();
}

/** Telegram bir update'ni qayta yuborsa (timeout/xato) — ikkinchi marta ishlanmaydi. */
async function firstTime(updateId: number): Promise<boolean> {
    const r = await prisma.uzumUpdate.createMany({ data: [{ id: BigInt(updateId) }], skipDuplicates: true });
    if (Math.random() < 0.02) await prisma.uzumUpdate.deleteMany({ where: { createdAt: { lt: new Date(Date.now() - 2 * 86400_000) } } });
    return r.count > 0;
}

export async function handleUpdate(u: TgUpdate): Promise<void> {
    if (!(await firstTime(u.update_id))) return;
    try {
        await route(u);
    } catch (e) {
        const chat = u.message?.chat ?? u.callback_query?.message?.chat;
        const from = u.message?.from?.id ?? u.callback_query?.from.id;
        if (chat && isPrivateChat(chat) && from && (await canUse(from).catch(() => false))) await say(chat.id, "⚠️ Ichki xatolik yuz berdi. Oxirgi amalni qaytadan yuboring.");
        throw e;
    }
}

async function route(u: TgUpdate): Promise<void> {
    if (u.callback_query) return handleCallback(u.callback_query);
    const m = u.message;
    if (!m?.from || !isPrivateChat(m.chat)) return; // guruh/kanal — jim (bot faqat shaxsiy chatda)
    const chatId = m.chat.id;
    if (!(await canUse(m.from.id))) {
        return customerMessage(chatId, m); // mijoz: do'kon va chek
    }
    const owner = isOwner(m.from.id);
    // Telegram transkripsiyasi yangi alifboda bo'lishi mumkin — hozirgi lotinga (bepul).
    if (m.text) m.text = normalizeUzLatin(m.text);
    if (m.caption) m.caption = normalizeUzLatin(m.caption);
    if (m.text?.trim().startsWith("/")) {
        const ac = parseAccessCommand(m.text);
        if (ac) return handleAccess(chatId, m.from.id, ac);
        if (await shopCommand(chatId, m.text, owner)) return;
        if (/^\/start(@\w+)?$/i.test(m.text.trim())) await setMenu(m.from.id); // menyu shu odamga mos
    }
    const kind = classifyMessage(m);
    if (kind === "command") {
        await prisma.uzumAwait.deleteMany({ where: { chatId: String(chatId) } }); // har qanday buyruq kutishni bekor qiladi
    } else {
        const aw = await prisma.uzumAwait.findUnique({ where: { chatId: String(chatId) } });
        if (aw?.kind === "xato") {
            const spoken = kind === "voice" ? await voiceText(chatId, m) : undefined;
            if (kind === "voice" && !spoken) return;
            return handleXato(chatId, aw.ref, m, spoken ?? undefined);
        }
        if (aw?.kind === "feedback") {
            const t = kind === "voice" ? await voiceText(chatId, m) : kind === "text" ? m.text! : null;
            if (kind === "voice" && !t) return;
            if (!t) return void say(chatId, "✍️ Xatoni matn yoki ovozli xabar bilan yozing.");
            return forwardFeedback(chatId, m.from.id, aw.ref, t);
        }
    }
    if (kind === "template_file") return saveTemplate(chatId, m.document!.file_id);
    const tpl = await activeTemplate();
    if (kind === "command") {
        const cmd = m.text!.trim().split(/[\s@]/)[0].toLowerCase();
        if (["/bekorok", "/qoldir"].includes(cmd)) return void say(chatId, HELP, menuKb(owner)); // faqat tugma orqali
        return handleCommand(chatId, m.text!.trim(), tpl?.lists ?? null, owner);
    }
    if (!tpl) return void say(chatId, NO_TEMPLATE);
    if (kind === "photo_compressed") return void say(chatId, "⚠️ Bu rasm siqilgan. Uni Fayl qilib yuboring (skrepka > Fayl).");
    if (kind === "image_file") return handleImage(chatId, m);
    if (kind === "text") return handleText(chatId, m.text!, tpl.lists);
    if (kind === "voice") {
        const t = await voiceText(chatId, m);
        return t ? handleText(chatId, t, tpl.lists) : undefined;
    }
    return void say(chatId, "🤔 Bu turdagi xabarni tushunmayman. Rasmni Fayl qilib, ma'lumotni matn qilib yuboring. /start");
}
