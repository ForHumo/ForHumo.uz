// Rieltor bot — Telegram webhook. Faqat oq ro'yxatdagi 2-3 kishi.
// CSV yuklash (sotuv/xaridor snapshot) + /report + /stats + erkin savol (AI).
// Setup: setWebhook(url=.../api/realtor/bot, secret_token=REALTOR_BOT_WEBHOOK_SECRET).

import { hideTrashed } from "@/lib/aus-trash-data";
import { NextResponse, after } from "next/server";
import type { RealtorListing } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { tg, sendMessage, downloadFile, importCsv, buildSellersDump, buildBuyersDump, buildPipeline, sendMatchCards, handleBotCallback, handleSubscriberMessage, handleSubscriberCallback, resolveRole, handleAdminCommand, agentLang, applyCommandMenus, applyDefaultClientMenus, realtorChatIds, langKeyboard, mgrStart, handleMgrText, mgrNewBtnKb, type Role } from "@/lib/realtor-bot";
import { listingAreaBit, type Lang, t, realtorManual } from "@/lib/realtor-i18n";
import { prelimCandidates, findMatches } from "@/lib/realtor-match";
import { enrichMany, scrapeNewPartials, scrapeBuyers } from "@/lib/realtor-scrape";
import { aiText, aiAvailable } from "@/lib/ai";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const SECRET = process.env.REALTOR_BOT_WEBHOOK_SECRET;

interface TgDoc { file_id: string; file_name?: string; mime_type?: string }
interface TgMsg { message_id: number; text?: string; document?: TgDoc; chat: { id: number }; from?: { id: number; first_name?: string; username?: string; language_code?: string } }
interface TgCallback { id: string; from?: { id: number; first_name?: string; username?: string; language_code?: string }; data?: string; message?: { message_id: number; chat: { id: number } } }
interface TgUpdate { message?: TgMsg; callback_query?: TgCallback }

export async function POST(req: Request) {
    if (!SECRET) return NextResponse.json({ error: "not_configured" }, { status: 503 });
    if (req.headers.get("x-telegram-bot-api-secret-token") !== SECRET) {
        return NextResponse.json({ error: "forbidden" }, { status: 401 });
    }
    const update = await req.json().catch(() => null) as TgUpdate | null;

    // Inline tugma bosilishi — rolga qarab yo'naltiriladi (rieltor karta / mijoz obuna).
    const cq = update?.callback_query;
    if (cq?.from) {
        after(async () => {
            const role = await resolveRole(cq.from!.id);
            if (role === "client") await handleSubscriberCallback(cq).catch((e) => console.error("[realtor-bot] subcb", e));
            else await handleBotCallback(cq).catch((e) => console.error("[realtor-bot] cb", e));
        });
        return NextResponse.json({ ok: true });
    }

    const msg = update?.message;
    if (!msg?.from) return NextResponse.json({ ok: true });

    const fromId = msg.from.id;
    const chatId = msg.chat.id;

    // Rol: admin/rieltor → rieltor oqimi; mijoz → self-serve obuna (+ keyingi AI intake).
    after(async () => {
        const role = await resolveRole(fromId);
        if (role === "client") await handleSubscriberMessage(msg, chatId).catch((e) => console.error("[realtor-bot] sub", e));
        else await handle(msg, chatId, role).catch((e) => console.error("[realtor-bot]", e));
    });
    return NextResponse.json({ ok: true });
}

async function handle(msg: TgMsg, chatId: number, role: Role = "realtor") {
    const fromId = msg.from?.id ?? chatId;
    const lang: Lang = await agentLang(fromId, msg.from?.language_code);

    // Mijoz menejeri "yangi mijoz" oqimida matn (ism/telefon) kutilyaptimi — ustun ushlaydi.
    const mtext = (msg.text || "").trim();
    if (mtext && await handleMgrText(chatId, lang, mtext, msg.from?.first_name || null)) return;

    // Admin buyruqlari (faqat admin) — rieltor qo'shish/chiqarish/ro'yxat
    if (role === "admin" && (msg.text || "").trim().startsWith("/rieltor")) {
        const handled = await handleAdminCommand((msg.text || "").trim(), chatId, fromId);
        if (handled) return;
    }

    // CSV hujjat
    if (msg.document) {
        const name = (msg.document.file_name || "").toLowerCase();
        if (!name.endsWith(".csv") && msg.document.mime_type !== "text/csv") {
            await sendMessage(chatId, t(lang, "csv.only"));
            return;
        }
        const text = await downloadFile(msg.document.file_id);
        if (!text) { await sendMessage(chatId, t(lang, "csv.dl.fail")); return; }
        const res = await importCsv(text);
        if (res.kind === "unknown") {
            await sendMessage(chatId, t(lang, "csv.unknown"));
        } else {
            const label = res.kind === "sale" ? t(lang, "csv.sale") : t(lang, "csv.buyer");
            await sendMessage(chatId, t(lang, "csv.ok", { n: res.count, label }));
            // Yangi data kelishi bilan mavjud e'lonlardan xaridorga NOMZODlarni detallab
            // (telefon), keyin hisobotni barcha qabul qiluvchilarga yuboramiz (event-driven).
            try {
                const bs = await prisma.realtorBuyer.findMany({ take: 2000 });
                const recent = await prisma.realtorListing.findMany({
                    where: { phone: null, sourceId: { not: null } },
                    orderBy: { listedAt: "desc" }, take: 1500,
                });
                await enrichMany(prelimCandidates(recent, bs), 40);
            } catch { /* detal bo'lmasa ham hisobot yuboriladi */ }
            const [listings, buyers] = await Promise.all([
                prisma.realtorListing.findMany({ where: await hideTrashed(), take: 2000 }),
                prisma.realtorBuyer.findMany({ take: 2000 }),
            ]);
            const matches = findMatches(listings, buyers, 200);
            // Har rieltorga O'Z tilida (env + DB agentlar).
            for (const id of await realtorChatIds()) {
                const rl = await agentLang(id);
                const today = new Date().toLocaleDateString(localeOf(rl));
                await sendMatchCards(id, matches, {
                    lang: rl,
                    header: `${t(rl, "r.import.header", { today })} · ${t(rl, "r.c.sale")} ${listings.length} · ${t(rl, "r.c.buyer")} ${buyers.length}`,
                    max: 12,
                });
            }
        }
        return;
    }

    const text = (msg.text || "").trim();

    if (text === "/myid") { await sendMessage(chatId, t(lang, "myid", { id: fromId })); return; }
    if (text === "/til") { await tgSend(chatId, t(lang, "lang.ask"), langKeyboard()); return; }
    if (text === "/start" || text === "/help") {
        await applyCommandMenus(chatId, role, lang);
        await tg("sendMessage", {
            chat_id: chatId, parse_mode: "HTML", disable_web_page_preview: true,
            text: t(lang, "r.welcome") + (role === "admin" ? t(lang, "r.admin.extra") : ""),
            reply_markup: mgrNewBtnKb(lang),
        });
        return;
    }
    if (text === "/yangi_mijoz" || text === "/yangimijoz" || text === "/mijoz") { await mgrStart(chatId, lang); return; }
    if (role === "admin" && text === "/sozlash") {
        await applyDefaultClientMenus();
        await applyCommandMenus(chatId, role, lang);
        await sendMessage(chatId, t(lang, "r.menus.done"));
        return;
    }
    if (text === "/manual" || text === "/qollanma") { await sendMessage(chatId, realtorManual(lang)); return; }
    if (text === "/report") {
        // Mos e'lonlar telefon bilan chiqsin — nomzodlarni (telefon yo'q) detallaymiz (cap 40)
        try {
            const bs = await prisma.realtorBuyer.findMany({ take: 5000 });
            const recent = await prisma.realtorListing.findMany({
                where: { phone: null, sourceId: { not: null } },
                orderBy: { listedAt: "desc" }, take: 1500,
            });
            await enrichMany(prelimCandidates(recent, bs), 40);
        } catch { /* detal bo'lmasa ham ko'rsatamiz */ }
        const [listings, buyers] = await Promise.all([
            prisma.realtorListing.findMany({ where: await hideTrashed(), take: 2000 }),
            prisma.realtorBuyer.findMany({ take: 2000 }),
        ]);
        const matches = findMatches(listings, buyers, 200);
        const today = new Date().toLocaleDateString(localeOf(lang));
        await sendMatchCards(chatId, matches, {
            lang,
            header: `${t(lang, "r.report.header", { today })} · ${t(lang, "r.c.sale")} ${listings.length} · ${t(lang, "r.c.buyer")} ${buyers.length}`,
            max: 12,
        });
        return;
    }
    if (text === "/bitimlar") { await sendMessage(chatId, await buildPipeline(lang)); return; }
    if (text === "/yangilash") { await handleRefresh(chatId, lang); return; }
    if (text === "/sellers") { await sendMessage(chatId, await buildSellersDump(30, lang)); return; }
    if (text === "/buyers") { await sendMessage(chatId, await buildBuyersDump(100, lang)); return; }
    if (text === "/stats") {
        const [s, b] = await Promise.all([prisma.realtorListing.count(), prisma.realtorBuyer.count()]);
        await sendMessage(chatId, t(lang, "stats", { s, b }));
        return;
    }

    // Erkin matn → AI (joriy sotuv+xaridor data ustida)
    if (text.length >= 3) { await aiAnswer(chatId, text, lang); return; }
}

// Inline klaviatura bilan xabar (til tanlash kabi).
async function tgSend(chatId: number, text: string, keyboard: unknown) {
    await tg("sendMessage", { chat_id: chatId, text, parse_mode: "HTML", reply_markup: keyboard });
}

const localeOf = (l: Lang) => (l === "ru" ? "ru-RU" : l === "en" ? "en-US" : "uz-UZ");

// /yangilash — qo'lda darhol yangi data yig'ish (kunlik cronни kutmasdan). 60s ichida sig'ishi
// uchun chegaralangan: LIST tanishda to'xtaydi, xaridor cap 15, detal cap 30. Faqat so'ragan
// odamga javob (yangi mos topilsa hisobot, aks holda qisqa holat).
async function handleRefresh(chatId: number, lang: Lang) {
    await sendMessage(chatId, t(lang, "refresh.start"));
    try {
        const { listings: newListings, dropped } = await scrapeNewPartials({});
        const newBuyers = await scrapeBuyers({ maxNew: 15 });
        if (!newListings.length && !newBuyers.length && !dropped.length) {
            await sendMessage(chatId, t(lang, "refresh.none"));
            return;
        }
        const buyers = await prisma.realtorBuyer.findMany({ take: 5000 });
        const enrichedById = new Map<string, RealtorListing>();
        const fresh = [...newListings, ...dropped.filter((d) => !newListings.some((n) => n.id === d.id))];
        if (fresh.length) {
            for (const r of await enrichMany(prelimCandidates(fresh, buyers), 30)) enrichedById.set(r.id, r);
        }
        if (newBuyers.length) {
            const recent = await prisma.realtorListing.findMany({
                where: { sourceId: { not: null } }, orderBy: { listedAt: "desc" }, take: 1500,
            });
            for (const r of await enrichMany(prelimCandidates(recent, newBuyers), 30)) enrichedById.set(r.id, r);
        }
        const recs = [...enrichedById.values()];
        const matches = recs.length ? findMatches(recs, buyers, 200) : [];
        const vars = { nl: newListings.length, nb: newBuyers.length, nd: dropped.length };
        const n = matches.length
            ? await sendMatchCards(chatId, matches, { lang, header: t(lang, "refresh.header", vars), max: 12, silentIfEmpty: true })
            : 0;
        if (!n) await sendMessage(chatId, t(lang, "refresh.nomatch", vars));
    } catch (e) {
        console.error("[realtor-bot] /yangilash", e);
        await sendMessage(chatId, t(lang, "refresh.err"));
    }
}

async function aiAnswer(chatId: number, question: string, lang: Lang) {
    if (!aiAvailable()) { await sendMessage(chatId, t(lang, "ai.route.off")); return; }
    const [listings, buyers] = await Promise.all([
        prisma.realtorListing.findMany({
            where: await hideTrashed(), take: 120, orderBy: { listedAt: { sort: "desc", nulls: "last" } },
            select: { propertyType: true, price: true, prevPrice: true, currency: true, rooms: true, areaM2: true, description: true, floor: true, district: true, dealType: true, phone: true },
        }),
        prisma.realtorBuyer.findMany({
            take: 200,
            select: { name: true, propertyType: true, budgetMin: true, budgetMax: true, currency: true, rooms: true, areaMin: true, areaMax: true, district: true, dealType: true, phone: true },
        }),
    ]);
    const langName = lang === "ru" ? "rus tilida (на русском)" : lang === "en" ? "ingliz tilida (in English)" : "o'zbek tilida";
    const ctx = JSON.stringify({ sotuvchi_elonlari: listings.map(({ areaM2, description, ...l }) => ({ ...l, maydon: listingAreaBit(lang, { propertyType: l.propertyType, areaM2, description }) })), xaridor_sorovlari: buyers });
    const prompt =
        "Sen ko'chmas mulk rieltori uchun aqlli yordamchisan. Quyida joriy e'lonlar (sotuvchi) va xaridor so'rovlari (JSON). " +
        "deal turi: SALE=sotuv, RENT=oylik ijara; prevPrice bo'lsa narx tushgan. " +
        `Faqat shu ma'lumotga asoslanib rieltorga foydali, aniq va qisqa javob ber (${langName}). ` +
        "So'ralsa mos variantlarni narx/tuman/xona/maydon bo'yicha solishtir; mijozga murojaat matni so'ralsa — qisqa, hurmatli matn yoz. " +
        "Ma'lumotda yo'q narsani to'qima; e'lonlar ro'yxati eng yangi 120 tasi (hammasi emas).\n\n" +
        `MA'LUMOT:\n${ctx}\n\nSAVOL: ${question}`;
    const ans = await aiText(prompt).catch(() => "");
    await sendMessage(chatId, ans || t(lang, "ai.noanswer"));
}
