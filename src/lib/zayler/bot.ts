// Zayler do'koni — bot qismi: mijoz xabarlari, chek, tasdiqlash tugmalari va jamoa buyruqlari.
// Uzum listing oqimidan (uzum-bot/agent.ts) chaqiriladi.
import { prisma } from "@/lib/prisma";
import type { TgMsg } from "@/lib/uzum-bot/conversation";
import { IMAGE_PREFIX, type UzumFields } from "@/lib/uzum-bot/fields";
import { OWNER_ID } from "@/lib/uzum-bot/access";
import { esc, say, tg } from "@/lib/uzum-bot/tg";
import { guessCategory, som, uzumLink } from "./catalog";
import { saveImported, type Saved } from "./admin";
import { unpackCart } from "./cart-link";
import { guessCars } from "./cars";
import { REJECT_REASONS, parseCard } from "./order";
import { cleanArticle, uzumImg, type ImportItem } from "./product";
import { canConfirm, decide, getSetting, listProducts, setSetting, submitReceipt, type Receipt } from "./shop";
import { adminKb, appUrl, cartKb, customerKb, decideKb, importKb, productKb, reasonKb } from "./ui";
import { hasUzumKey, pullUzum } from "./uzum-api";
import { syncUzum, type SyncResult } from "./uzum-sync";
import { countryUz } from "./uzum-file";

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
            const photo = p.images[0] && new URL(uzumImg(p.images[0]).replace(/^(\/zayler\/.+)\.webp$/, "$1.jpg"), "https://www.forhumo.uz").toString();
            const r = photo ? await tg("sendPhoto", { chat_id: chatId, photo, caption, parse_mode: "HTML", ...productKb(p.article, p.uzumUrl) }) : { ok: false };
            if (!r.ok) await say(chatId, caption, productKb(p.article, p.uzumUrl));
            return;
        }
    }
    // Saytda yig'ilgan savat: tovarlar havolaning o'zida.
    const packed = m.text?.match(/^\/start\s+c_([\w-]{5,60})$/)?.[1];
    if (packed) {
        const products = await listProducts(), cart = unpackCart(packed, products), items = products.filter((p) => cart[p.article]);
        if (items.length) return void say(chatId, [
            "🛒 <b>Savatingiz tayyor</b>", "",
            ...items.map((p) => `• ${esc(p.name)} x ${cart[p.article]} = ${som(p.price * cart[p.article])} so'm`), "",
            `💰 Jami: <b>${som(items.reduce((s, p) => s + p.price * cart[p.article], 0))} so'm</b>`,
            ...(items.length < packed.length / 5 ? ["⚠️ Savatdagi ba'zi tovarlar hozir sotuvda yo'q."] : []),
            "Savatni ochib, yetkazish joyini belgilang va to'lang.",
        ].join("\n"), cartKb(packed));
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
    "/joyladim — Uzum'dagi tovarlarni olish",
    "Faqat ega: /karta RAQAM ISM, /uzumdokon HAVOLA",
].join("\n");

/** Jamoa buyruqlari. true = shu yerda ishlandi. */
export async function shopCommand(chatId: number, text: string, owner: boolean): Promise<boolean> {
    const [head, article = "", ...tail] = text.trim().split(/\s+/);
    const cmd = head.split("@")[0].toLowerCase();
    const arg = tail.join(" ");
    const reply = async (t: string, extra = {}) => { await say(chatId, t, extra); return true; };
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
    if (cmd === "/joyladim") {
        const r = await pullUzum();
        if (!r.ok) return reply(PULL_ERROR[r.error]);
        await offerImport(chatId, r.items, "Uzum'dagi");
        return true;
    }
    if (cmd === "/dokon") {
        const [all, card] = await Promise.all([prisma.zaylerProduct.findMany({ orderBy: [{ sort: "asc" }, { createdAt: "desc" }], take: 40 }), getSetting("card")]);
        const lines = all.map((p) => `${p.active && p.price > 0 ? "🟢" : "⚪️"} ${code(p.article)} ${esc(p.name.slice(0, 45))} — ${p.price ? `${som(p.price)} so'm` : "narx yo'q"}${p.stock === null ? "" : `, ${p.stock} dona`}`);
        return reply([`🛒 <b>Do'konda ${all.length} ta tovar</b>`, ...lines, card ? "" : "\n⚠️ To'lov kartasi kiritilmagan: mijoz buyurtma bera olmaydi.", "", SHOP_HELP, "", `🔗 ${appUrl()}`].join("\n").slice(0, 4000), adminKb());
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

/** Tasdiqlangan Uzum partiyasidagi tovarlarni do'konga qo'yadi. */
export async function addBatchToShop(batchId: string): Promise<Saved[]> {
    const batch = await prisma.uzumBatch.findUnique({ where: { id: batchId }, include: { items: { where: { status: "APPROVED" }, orderBy: { order: "asc" } } } });
    if (batch?.status !== "DONE") return [];
    const ids = batch.items.flatMap((i) => i.imageIds);
    const imgs = new Map((await prisma.uzumImage.findMany({ where: { id: { in: ids } } })).map((i) => [i.id, `${IMAGE_PREFIX}${i.id}.${i.ext}`]));
    return saveImported(batch.items.flatMap((it): ImportItem[] => {
        const f = it.fields as unknown as UzumFields, article = cleanArticle(f.article);
        if (!article || !f.nameUz || !f.price) return [];
        const specs: [string, string][] = [["Model", f.model?.trim() ?? ""], ["Ishlab chiqarilgan", f.country ? countryUz(f.country) : ""], ["Og'irligi, g", String(f.weightG || "")]];
        return [{
            article, name: f.nameUz.slice(0, 160), brand: f.brand, price: f.price, category: guessCategory(f.nameUz), cars: guessCars(`${f.nameUz} ${f.nameRu ?? ""}`),
            images: it.imageIds.map((i) => imgs.get(i)).filter((x): x is string => !!x), specs: specs.filter(([, v]) => v),
        }];
    }));
}

const itemLine = (a: { article: string; name: string; price: number }) => `• ${code(a.article)} ${esc(a.name.slice(0, 60))} — ${a.price ? `${som(a.price)} so'm` : "narxsiz"}`;

export function addedText(list: Saved[]): string {
    const noCar = list.filter((a) => !a.cars.length), noPrice = list.filter((a) => !a.price);
    return [
        `🛒 <b>Do'konga tushdi: ${list.length} ta tovar</b>`, ...list.slice(0, 25).map(itemLine), list.length > 25 ? `… yana ${list.length - 25} ta` : "",
        noCar.length ? `\n🚗 ${noCar.length} tasida mashina ko'rsatilmagan: /moslik ARTIKUL Chevrolet Cobalt yoki boshqaruvda belgilang.` : "",
        noPrice.length ? `💰 ${noPrice.length} tasi narxsiz, mijozga ko'rinmaydi: /narx ARTIKUL 285000` : "",
    ].filter(Boolean).join("\n");
}

/** O'qilgan ro'yxatni ko'rsatib, tasdiq so'raydi. Bir odamda bitta kutilayotgan ro'yxat. */
export async function offerImport(chatId: number, items: ImportItem[], from: string): Promise<void> {
    if (!items.length) return void say(chatId, "⚠️ Artikuli va nomi bor tovar topilmadi.");
    const id = Date.now().toString(36);
    await setSetting(`import:${chatId}`, { id, items });
    await say(chatId, [`🟣 <b>${from} tovarlar: ${items.length} ta</b>`, ...items.slice(0, 25).map(itemLine), items.length > 25 ? `… yana ${items.length - 25} ta` : "", "", "Narxlarni tekshiring. Do'konda bori yangilanadi, qoldiq va moslik o'zgarmaydi."].join("\n"), importKb(id));
}

/** zi:ok|no — offerImport tugmalari (chaqiruvchi jamoa ruxsatini tekshirgan). */
export async function importCallback(cq: Cb): Promise<boolean> {
    const m = cq.data?.match(/^zi:(ok|no):(\w+)$/), chat = cq.message?.chat.id;
    if (!m || !chat) return false;
    const key = `import:${chat}`, wait = await getSetting<{ id: string; items: ImportItem[] }>(key);
    // Bir marta: ikkinchi bosish yoki eski xabar yozuvni topmaydi.
    const mine = wait?.id === m[2] && (await prisma.zaylerSetting.deleteMany({ where: { key } })).count > 0;
    await tg("answerCallbackQuery", { callback_query_id: cq.id, text: mine ? undefined : "Bu ro'yxat eskirgan." });
    if (!mine) return true;
    await tg("editMessageReplyMarkup", { chat_id: chat, message_id: cq.message!.message_id });
    if (m[1] === "no") { await say(chat, "👍 Do'konga qo'shilmadi."); return true; }
    await say(chat, addedText(await saveImported(wait!.items)), adminKb());
    return true;
}

/** Uzum'dagi yangi tovarlarni do'konga qo'shadi va egaga narxlari bilan yozadi. */
export async function syncAndTell(force = false): Promise<SyncResult | null> {
    if (!hasUzumKey()) return null;
    const r = await syncUzum(force);
    if (r?.added.length) await say(OWNER_ID, `🟣 <b>Uzum'dan yangi tovarlar keldi</b>\nNarxlarini tekshiring, xatosini /narx bilan tuzating.\n\n${addedText(r.added)}`, adminKb()).catch((e) => console.error("[zayler] sync xabari", e));
    return r;
}

const PULL_ERROR = {
    no_shop: "⚠️ Uzum kalit bilan birorta do'kon ko'rsatmadi. Kalit yaratganda do'konni belgilang va kalitni yangilang.",
    no_key: [
        "🔑 <b>Uzum hali ulanmagan</b>", "Uzum do'kon sahifasini botga ko'rsatmaydi, tovarlar faqat rasmiy kalit orqali o'qiladi:",
        "1. Uzum sotuvchi kabineti > Sozlamalar > API kalitlari (Ключи API) > yangi kalit.", "2. Kalitni Vercel'da <code>UZUM_SELLER_KEY</code> nomi bilan saqlang (botga yubormang).", "",
        "Hozircha: Uzum'ga yuklagan .xlsm faylingizni shu yerga yuboring, tovarlar do'konga tushadi.",
    ].join("\n"),
    bad_key: "🔑 Uzum kalitni qabul qilmadi. Kabinetdan yangi kalit oling va Vercel'da UZUM_SELLER_KEY'ni yangilang.",
    uzum_down: "⚠️ Uzum javob bermadi. Birozdan keyin qayta urinib ko'ring yoki .xlsm faylni yuboring.",
};
