// Rieltor bot — Telegram webhook. Faqat oq ro'yxatdagi 2-3 kishi.
// CSV yuklash (sotuv/xaridor snapshot) + /report + /stats + erkin savol (AI).
// Setup: setWebhook(url=.../api/realtor/bot, secret_token=REALTOR_BOT_WEBHOOK_SECRET).

import { NextResponse, after } from "next/server";
import type { RealtorListing } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { allowedIds, sendMessage, downloadFile, importCsv, buildSellersDump, buildBuyersDump, buildPipeline, sendMatchCards, handleBotCallback, handleSubscriberMessage, handleSubscriberCallback, resolveRole, handleAdminCommand, type Role, MANUAL } from "@/lib/realtor-bot";
import { prelimCandidates, findMatches } from "@/lib/realtor-match";
import { enrichMany, scrapeNewPartials, scrapeBuyers } from "@/lib/realtor-scrape";
import { aiText, aiAvailable } from "@/lib/ai";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const SECRET = process.env.REALTOR_BOT_WEBHOOK_SECRET;

interface TgDoc { file_id: string; file_name?: string; mime_type?: string }
interface TgMsg { message_id: number; text?: string; document?: TgDoc; chat: { id: number }; from?: { id: number; first_name?: string; username?: string } }
interface TgCallback { id: string; from?: { id: number; first_name?: string; username?: string }; data?: string; message?: { message_id: number; chat: { id: number } } }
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

const WELCOME =
    "🏘 <b>Rieltor bot</b>\n\n" +
    "📋 Buyruqlar:\n" +
    "/report — mos juftliklar (tugmali kartalar bilan)\n" +
    "/bitimlar — faol bitimlar (bog'lanilgan/ko'rsatuv/kelishilgan)\n" +
    "/yangilash — hozir yangi ma'lumot yig'ish (qo'lda)\n" +
    "/sellers — sotuvchilar (e'lonlar) ro'yxati\n" +
    "/buyers — xaridorlar (mijozlar) ro'yxati\n" +
    "/stats — sotuv/xaridor soni\n" +
    "/manual — to'liq qo'llanma (kerak bo'lganda o'qing)\n\n" +
    "Har karta ostida tugmalar: 📞 Bog'landim · 👁 Ko'rsatuv · 🤝 Kelishildi · ✅ Yopildi · ❌ Mos emas.\n" +
    "📄 CSV yuklash: sotuv yoki xaridor CSV faylini shu chatga yuboring (eski snapshot almashtiriladi).\n" +
    "💬 Savol: masalan \"qaysi tumanda eng arzon kvartira\" — AI joriy data ustida javob beradi.\n\n" +
    "🔔 Yangi CSV yuklanishi bilan mos juftliklar hisoboti DARHOL keladi (kunlik takror yo'q).\n" +
    "📡 Qamrov: sotuv + oylik ijara (🔑), Toshkent shahri + viloyati. Narx tushsa kartada 📉 ko'rinadi.";

const ADMIN_WELCOME =
    "\n\n━━━━━━━━━━━━━━━\n" +
    "👑 <b>Admin buyruqlari</b>\n" +
    "/rieltorlar — rieltorlar ro'yxati\n" +
    "/rieltor_qoshish ID Ism — yangi rieltor qo'shish\n" +
    "/rieltor_chiqar ID — rieltorni chiqarish\n" +
    "<i>Yangi rieltor botga /myid yozsa, ID'si chiqadi.</i>";

async function handle(msg: TgMsg, chatId: number, role: Role = "realtor") {
    const fromId = msg.from?.id ?? chatId;

    // Admin buyruqlari (faqat admin) — rieltor qo'shish/chiqarish/ro'yxat
    if (role === "admin" && (msg.text || "").trim().startsWith("/rieltor")) {
        const handled = await handleAdminCommand((msg.text || "").trim(), chatId, fromId);
        if (handled) return;
    }

    // CSV hujjat
    if (msg.document) {
        const name = (msg.document.file_name || "").toLowerCase();
        if (!name.endsWith(".csv") && msg.document.mime_type !== "text/csv") {
            await sendMessage(chatId, "Faqat CSV fayl qabul qilinadi (sotuv yoki xaridor).");
            return;
        }
        const text = await downloadFile(msg.document.file_id);
        if (!text) { await sendMessage(chatId, "Faylni yuklab bo'lmadi, qayta urining."); return; }
        const res = await importCsv(text);
        if (res.kind === "unknown") {
            await sendMessage(chatId, "CSV turini aniqlab bo'lmadi. Sarlavhada 'narx' (sotuv) yoki 'byudjet_min' (xaridor) bo'lishi kerak.");
        } else {
            const label = res.kind === "sale" ? "sotuv e'loni" : "xaridor so'rovi";
            await sendMessage(chatId, `✅ Import tayyor: <b>${res.count}</b> ta ${label} yangilandi. Mos juftliklar hisoboti tayyorlanmoqda...`);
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
                prisma.realtorListing.findMany({ take: 2000 }),
                prisma.realtorBuyer.findMany({ take: 2000 }),
            ]);
            const matches = findMatches(listings, buyers, 200);
            const today = new Date().toLocaleDateString("uz-UZ");
            for (const id of allowedIds()) {
                await sendMatchCards(id, matches, {
                    header: `🆕 <b>Yangi import — ${today}</b> · Sotuv ${listings.length} · Xaridor ${buyers.length}`,
                    max: 12,
                });
            }
        }
        return;
    }

    const text = (msg.text || "").trim();

    if (text === "/myid") { await sendMessage(chatId, `Sizning Telegram ID: <code>${fromId}</code>`); return; }
    if (text === "/start" || text === "/help") {
        await sendMessage(chatId, role === "admin" ? WELCOME + ADMIN_WELCOME : WELCOME);
        return;
    }
    if (text === "/manual" || text === "/qollanma") { await sendMessage(chatId, MANUAL); return; }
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
            prisma.realtorListing.findMany({ take: 2000 }),
            prisma.realtorBuyer.findMany({ take: 2000 }),
        ]);
        const matches = findMatches(listings, buyers, 200);
        const today = new Date().toLocaleDateString("uz-UZ");
        await sendMatchCards(chatId, matches, {
            header: `🏘 <b>Rieltor hisoboti — ${today}</b> · Sotuv ${listings.length} · Xaridor ${buyers.length}`,
            max: 12,
        });
        return;
    }
    if (text === "/bitimlar") { await sendMessage(chatId, await buildPipeline()); return; }
    if (text === "/yangilash") { await handleRefresh(chatId); return; }
    if (text === "/sellers") { await sendMessage(chatId, await buildSellersDump()); return; }
    if (text === "/buyers") { await sendMessage(chatId, await buildBuyersDump()); return; }
    if (text === "/stats") {
        const [s, b] = await Promise.all([prisma.realtorListing.count(), prisma.realtorBuyer.count()]);
        await sendMessage(chatId, `📊 Hozirgi snapshot — Sotuv: <b>${s}</b> · Xaridor: <b>${b}</b>`);
        return;
    }

    // Erkin matn → AI (joriy sotuv+xaridor data ustida)
    if (text.length >= 3) { await aiAnswer(chatId, text); return; }
}

// /yangilash — qo'lda darhol yangi data yig'ish (kunlik cronни kutmasdan). 60s ichida sig'ishi
// uchun chegaralangan: LIST tanishda to'xtaydi, xaridor cap 15, detal cap 30. Faqat so'ragan
// odamga javob (yangi mos topilsa hisobot, aks holda qisqa holat).
async function handleRefresh(chatId: number) {
    await sendMessage(chatId, "🔄 Yangi ma'lumot yig'ilyapti… (bir daqiqagacha)");
    try {
        const { listings: newListings, dropped } = await scrapeNewPartials({});
        const newBuyers = await scrapeBuyers({ maxNew: 15 });
        if (!newListings.length && !newBuyers.length && !dropped.length) {
            await sendMessage(chatId, "✅ Yangilandi — yangi e'lon, xaridor yoki narx o'zgarishi yo'q.");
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
        const n = matches.length
            ? await sendMatchCards(chatId, matches, {
                header: `🆕 <b>Yangilandi</b> — ${newListings.length} yangi · ${newBuyers.length} xaridor · ${dropped.length} narx tushdi`,
                max: 12, silentIfEmpty: true,
            })
            : 0;
        if (!n) await sendMessage(chatId, `✅ Yangilandi — ${newListings.length} yangi e'lon · ${newBuyers.length} yangi xaridor · ${dropped.length} narx tushdi. Yangi mos juftlik yo'q.`);
    } catch (e) {
        console.error("[realtor-bot] /yangilash", e);
        await sendMessage(chatId, "⚠️ Yangilashda xato bo'ldi. Birozdan so'ng qayta urining.");
    }
}

async function aiAnswer(chatId: number, question: string) {
    if (!aiAvailable()) { await sendMessage(chatId, "AI hozir mavjud emas. /report yoki /stats dan foydalaning."); return; }
    const [listings, buyers] = await Promise.all([
        prisma.realtorListing.findMany({
            take: 120, orderBy: { listedAt: "desc" },
            select: { propertyType: true, price: true, prevPrice: true, currency: true, rooms: true, areaM2: true, floor: true, district: true, dealType: true, phone: true },
        }),
        prisma.realtorBuyer.findMany({
            take: 200,
            select: { name: true, propertyType: true, budgetMin: true, budgetMax: true, currency: true, rooms: true, areaMin: true, areaMax: true, district: true, dealType: true, phone: true },
        }),
    ]);
    const ctx = JSON.stringify({ sotuvchi_elonlari: listings, xaridor_sorovlari: buyers });
    const prompt =
        "Sen ko'chmas mulk rieltori uchun aqlli yordamchisan. Quyida joriy e'lonlar (sotuvchi) va xaridor so'rovlari (JSON). " +
        "deal turi: SALE=sotuv, RENT=oylik ijara; prevPrice bo'lsa narx tushgan. " +
        "Faqat shu ma'lumotga asoslanib rieltorga foydali, aniq va qisqa javob ber (o'zbekcha). " +
        "So'ralsa mos variantlarni narx/tuman/xona/maydon bo'yicha solishtir; mijozga murojaat matni so'ralsa — qisqa, hurmatli matn yoz. " +
        "Ma'lumotda yo'q narsani to'qima; e'lonlar ro'yxati eng yangi 120 tasi (hammasi emas).\n\n" +
        `MA'LUMOT:\n${ctx}\n\nSAVOL: ${question}`;
    const ans = await aiText(prompt).catch(() => "");
    await sendMessage(chatId, ans || "Javob topilmadi.");
}
