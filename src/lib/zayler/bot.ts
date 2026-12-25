// Zayler do'koni — bot qismi: mijoz xabarlari, chek, tasdiqlash tugmalari va jamoa buyruqlari.
// Uzum listing oqimidan (uzum-bot/agent.ts) chaqiriladi.
import { prisma } from "@/lib/prisma";
import type { TgMsg } from "@/lib/uzum-bot/conversation";
import type { UzumFields } from "@/lib/uzum-bot/fields";
import { esc, say, tg } from "@/lib/uzum-bot/tg";
import { guessCategory, som, uzumLink } from "./catalog";
import { REJECT_REASONS, parseCard } from "./order";
import { canConfirm, decide, getSetting, setSetting, submitReceipt, type Receipt } from "./shop";
import { appUrl, customerKb, decideKb, productKb, reasonKb } from "./ui";

const uzumShop = async () => (await getSetting<{ url: string }>("uzumShop"))?.url ?? null;
const code = (s: string) => `<code>${esc(s)}</code>`;

/** Jamoa a'zosi bo'lmagan odamning xabari. */
export async function customerMessage(chatId: number, m: TgMsg): Promise<void> {
    const receipt = receiptOf(m);
    if (receipt) return receiveReceipt(chatId, receipt);
    // Jamoaga qo'shish (/qosh ID) uchun odam o'z ID'sini shu yerdan nusxalaydi.
    if (/^\/id(@\w+)?$/i.test(m.text?.trim() ?? "")) return void say(chatId, `🆔 Sizning ID: ${code(String(chatId))}`);
    const article = m.text?.match(/^\/start\s+p_([\w-]{1,60})$/)?.[1];
    if (article) {
        const p = await prisma.zaylerProduct.findUnique({ where: { article } });
        if (p?.active && p.price > 0) {
            const caption = [`<b>${esc(p.name)}</b>`, p.note && esc(p.note), `🔢 Artikul: ${code(p.article)}`, p.cars.length ? `🚗 ${esc(p.cars.join(", "))}` : "", `💰 <b>${som(p.price)} so'm</b>`].filter(Boolean).join("\n");
            // public/zayler ichidagi shaffof .webp yonida Telegram uchun fonli .jpg turadi.
            const photo = p.images[0] && new URL(p.images[0].replace(/^(\/zayler\/.+)\.webp$/, "$1.jpg"), "https://www.forhumo.uz").toString();
            const r = photo ? await tg("sendPhoto", { chat_id: chatId, photo, caption, parse_mode: "HTML", ...productKb(p.article, p.uzumUrl) }) : { ok: false };
            if (!r.ok) await say(chatId, caption, productKb(p.article, p.uzumUrl));
            return;
        }
    }
    await say(chatId, [
        "👋 Assalomu alaykum! Bu <b>Zayler</b> — avtoehtiyot qismlar do'koni.", "",
        "🛒 Do'konni ochib tovarni tanlang va buyurtma bering.",
        "🧾 To'lovdan keyin chekni ilovada yoki shu yerga rasm qilib yuboring.",
    ].join("\n"), customerKb(await uzumShop()));
}

export function receiptOf(m: TgMsg): Receipt | null {
    const ph = (m.photo as { file_id: string; file_unique_id: string }[] | undefined)?.at(-1);
    if (ph) return { kind: "photo", fileId: ph.file_id, hash: `tg:${ph.file_unique_id}` };
    const d = m.document;
    if (d && /^(image\/|application\/pdf$)/.test(d.mime_type ?? "")) return { kind: "document", fileId: d.file_id, hash: `tg:${d.file_unique_id}` };
    return null;
}

async function receiveReceipt(chatId: number, r: Receipt) {
    const tgId = String(chatId); // shaxsiy chatda chat id = foydalanuvchi id
    const o = await prisma.zaylerOrder.findFirst({ where: { tgId, status: { in: ["AWAIT_RECEIPT", "REJECTED"] } }, orderBy: { updatedAt: "desc" } });
    if (!o) return void say(chatId, "ℹ️ Chek kutilayotgan buyurtma yo'q. Avval do'kondan buyurtma bering.", customerKb(await uzumShop()));
    const res = await submitReceipt(o.id, tgId, r);
    await say(chatId, res.ok
        ? `🧾 Chek qabul qilindi. Buyurtma №${o.number}, ${som(o.total)} so'm.\nTekshirib, shu yerga xabar beramiz.`
        : "⚠️ Chekni yuborib bo'lmadi. Birozdan keyin qayta yuboring.");
}

type Cb = { id: string; from: { id: number }; data?: string; message?: { chat: { id: number }; message_id: number } };

/** zo:* — chek qarorlari. true = shu yerda ishlandi. */
export async function shopCallback(cq: Cb): Promise<boolean> {
    const m = (cq.data ?? "").match(/^zo:(ok|no|back|ship|done|r-(\w+)):([a-z0-9]{10,40})$/);
    if (!m) return false;
    const answer = (text?: string) => tg("answerCallbackQuery", { callback_query_id: cq.id, text });
    if (!canConfirm(cq.from.id)) { await answer("🔒 Ruxsat yo'q."); return true; }
    const [, op, reason, id] = m;
    if (op === "no" || op === "back") {
        await answer();
        if (cq.message) await tg("editMessageReplyMarkup", { chat_id: cq.message.chat.id, message_id: cq.message.message_id, ...(op === "no" ? reasonKb(id) : decideKb(id)) });
        return true;
    }
    if (reason && !(reason in REJECT_REASONS)) { await answer(); return true; }
    const to = reason ? "REJECTED" : op === "ok" ? "PAID" : op === "ship" ? "SHIPPED" : "DONE";
    const done = await decide(id, to, String(cq.from.id), reason);
    await answer(done ? "Saqlandi, mijozga xabar ketdi." : "Bu buyurtma allaqachon ko'rib chiqilgan.");
    return true;
}

const SHOP_HELP = [
    "<b>Do'kon buyruqlari</b>",
    "/narx ARTIKUL 285000 — narx",
    "/qoldiq ARTIKUL 5 — qoldiq (<code>-</code> hisoblamaslik)",
    "/moslik ARTIKUL Chevrolet Cobalt, Chevrolet Gentra — qaysi mashinaga",
    "/havola ARTIKUL https://uzum.uz/... — Uzum sahifasi",
    "/yashir ARTIKUL, /korsat ARTIKUL",
    "Faqat ega: /karta RAQAM ISM, /uzumdokon HAVOLA",
].join("\n");

/** Jamoa buyruqlari. true = shu yerda ishlandi. */
export async function shopCommand(chatId: number, text: string, owner: boolean): Promise<boolean> {
    const [head, article = "", ...tail] = text.trim().split(/\s+/);
    const cmd = head.split("@")[0].toLowerCase();
    const arg = tail.join(" ");
    const reply = async (t: string) => { await say(chatId, t); return true; };
    if (cmd === "/karta" || cmd === "/uzumdokon") {
        if (!owner) return reply("🔒 Bu buyruq faqat bot egasi uchun.");
        const rest = text.trim().slice(head.length).trim();
        if (cmd === "/uzumdokon") {
            const url = uzumLink(rest);
            if (!url) return reply("⚠️ Masalan: <code>/uzumdokon https://uzum.uz/uz/shop/...</code>");
            await setSetting("uzumShop", { url });
            return reply("✅ Uzum do'koni havolasi saqlandi.");
        }
        const card = parseCard(rest);
        if (!card) return reply("⚠️ 16 xonali raqam va egasining ismini yozing: <code>/karta 0000 0000 0000 0000 ISM FAMILIYA</code>");
        await setSetting("card", card);
        return reply(`✅ To'lovlar shu kartaga tushadi. Raqamni tekshiring:\n${code(card.number)}\n${esc(card.name)}`);
    }
    if (cmd === "/dokon") {
        const [all, card] = await Promise.all([prisma.zaylerProduct.findMany({ orderBy: [{ sort: "asc" }, { createdAt: "desc" }], take: 40 }), getSetting("card")]);
        const lines = all.map((p) => `${p.active && p.price > 0 ? "🟢" : "⚪️"} ${code(p.article)} ${esc(p.name.slice(0, 45))} — ${p.price ? `${som(p.price)} so'm` : "narx yo'q"}${p.stock === null ? "" : `, ${p.stock} dona`}`);
        return reply([`🛒 <b>Do'konda ${all.length} ta tovar</b>`, ...lines, card ? "" : "\n⚠️ To'lov kartasi kiritilmagan: mijoz buyurtma bera olmaydi.", "", SHOP_HELP, "", `🔗 ${appUrl()}`].join("\n").slice(0, 4000));
    }
    if (!["/narx", "/qoldiq", "/moslik", "/havola", "/yashir", "/korsat"].includes(cmd)) return false;
    const p = article ? await prisma.zaylerProduct.findUnique({ where: { article } }) : null;
    if (!p) return reply(`⚠️ ${article ? `${code(article)} do'konda yo'q.` : "Artikulni yozing."}\n\n${SHOP_HELP}`);
    const save = async (data: Parameters<typeof prisma.zaylerProduct.update>[0]["data"], done: string) => {
        await prisma.zaylerProduct.update({ where: { article }, data });
        return reply(`✅ ${code(article)}: ${done}`);
    };
    const digits = /^[\d\s]+$/.test(arg) ? Number(arg.replace(/\s/g, "")) : NaN;
    if (cmd === "/yashir") return save({ active: false }, "do'kondan yashirildi.");
    if (cmd === "/korsat") return save({ active: true }, p.price ? "do'konda ko'rinadi." : "ko'rinishi uchun narx ham kerak (/narx).");
    if (cmd === "/narx") return digits >= 1000 && digits <= 500_000_000 ? save({ price: digits }, `narx ${som(digits)} so'm.`) : reply("⚠️ Narxni so'mda yozing: <code>/narx ARTIKUL 285000</code>");
    if (cmd === "/qoldiq") return arg === "-" ? save({ stock: null }, "qoldiq hisoblanmaydi.") : digits >= 0 && digits < 100_000 ? save({ stock: digits }, `qoldiq ${digits} dona.`) : reply("⚠️ Sonini yozing: <code>/qoldiq ARTIKUL 5</code>");
    if (cmd === "/moslik") {
        const cars = arg.split(",").map((c) => c.trim().slice(0, 40)).filter(Boolean).slice(0, 20);
        return cars.length ? save({ cars }, `mos: ${esc(cars.join(", "))}.`) : reply("⚠️ Mashinalarni vergul bilan yozing.");
    }
    const url = uzumLink(arg);
    return url ? save({ uzumUrl: url }, "Uzum havolasi saqlandi.") : reply("⚠️ Faqat https://uzum.uz/... havola bo'ladi.");
}

/** Tasdiqlangan Uzum partiyasidagi tovarlarni do'konga qo'yadi (borini yangilaydi, qoldiq/moslik/havolaga tegmaydi). */
export async function addBatchToShop(batchId: string): Promise<{ article: string; name: string }[]> {
    const batch = await prisma.uzumBatch.findUnique({ where: { id: batchId }, include: { items: { where: { status: "APPROVED" }, orderBy: { order: "asc" } } } });
    if (batch?.status !== "DONE") return [];
    const out: { article: string; name: string }[] = [];
    for (const it of batch.items) {
        const f = it.fields as unknown as UzumFields;
        if (!f.article || !f.nameUz || !f.price) continue;
        const article = f.article.replace(/\s+/g, "");
        const data = { name: f.nameUz.slice(0, 160), brand: f.brand, price: f.price, images: f.imageUrls ?? [], cutout: false };
        await prisma.zaylerProduct.upsert({
            where: { article }, update: { price: f.price, name: data.name, active: true },
            create: { article, ...data, category: guessCategory(f.nameUz), specs: f.country ? [["Ishlab chiqarilgan", f.country]] : [] },
        });
        out.push({ article, name: data.name });
    }
    return out;
}
