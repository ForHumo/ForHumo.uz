// Rieltor bot — Telegram webhook. Faqat oq ro'yxatdagi 2-3 kishi.
// CSV yuklash (sotuv/xaridor snapshot) + /report + /stats + erkin savol (AI).
// Setup: setWebhook(url=.../api/realtor/bot, secret_token=REALTOR_BOT_WEBHOOK_SECRET).

import { NextResponse, after } from "next/server";
import type { RealtorListing } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { isAllowed, allowedIds, sendMessage, downloadFile, importCsv, buildDailyReport, sendDailyReport, buildSellersDump, buildBuyersDump, buildNewMatchReport } from "@/lib/realtor-bot";
import { prelimCandidates } from "@/lib/realtor-match";
import { enrichMany, scrapeNewPartials, scrapeBuyers } from "@/lib/realtor-scrape";
import { aiText, aiAvailable } from "@/lib/ai";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const SECRET = process.env.REALTOR_BOT_WEBHOOK_SECRET;

interface TgDoc { file_id: string; file_name?: string; mime_type?: string }
interface TgMsg { message_id: number; text?: string; document?: TgDoc; chat: { id: number }; from?: { id: number } }
interface TgUpdate { message?: TgMsg }

export async function POST(req: Request) {
    if (!SECRET) return NextResponse.json({ error: "not_configured" }, { status: 503 });
    if (req.headers.get("x-telegram-bot-api-secret-token") !== SECRET) {
        return NextResponse.json({ error: "forbidden" }, { status: 401 });
    }
    const update = await req.json().catch(() => null) as TgUpdate | null;
    const msg = update?.message;
    if (!msg?.from) return NextResponse.json({ ok: true });

    const fromId = msg.from.id;
    const chatId = msg.chat.id;

    // Oq ro'yxat — faqat 2-3 kishi. Boshqalar faqat o'z ID'sini ko'radi (setup uchun qulaylik).
    if (!isAllowed(fromId)) {
        after(() => sendMessage(chatId, `Ruxsat yo'q. Sizning Telegram ID: <code>${fromId}</code>`));
        return NextResponse.json({ ok: true });
    }

    after(() => handle(msg, chatId).catch((e) => console.error("[realtor-bot]", e)));
    return NextResponse.json({ ok: true });
}

const WELCOME =
    "🏘 <b>Rieltor bot</b>\n\n" +
    "📋 Buyruqlar:\n" +
    "/report — hozirgi mos juftliklar hisoboti\n" +
    "/yangilash — hozir yangi ma'lumot yig'ish (qo'lda)\n" +
    "/sellers — sotuvchilar (e'lonlar) ro'yxati\n" +
    "/buyers — xaridorlar (mijozlar) ro'yxati\n" +
    "/stats — sotuv/xaridor soni\n\n" +
    "📄 CSV yuklash: sotuv yoki xaridor CSV faylini shu chatga yuboring (eski snapshot almashtiriladi).\n" +
    "💬 Savol: masalan \"qaysi tumanda eng arzon kvartira\" — AI joriy data ustida javob beradi.\n\n" +
    "🔔 Yangi CSV yuklanishi bilan mos juftliklar hisoboti DARHOL keladi (kunlik takror yo'q).";

async function handle(msg: TgMsg, chatId: number) {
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
                const buyers = await prisma.realtorBuyer.findMany({ take: 2000 });
                const recent = await prisma.realtorListing.findMany({
                    where: { phone: null, sourceId: { not: null } },
                    orderBy: { listedAt: "desc" }, take: 1500,
                });
                await enrichMany(prelimCandidates(recent, buyers), 40);
            } catch { /* detal bo'lmasa ham hisobot yuboriladi */ }
            const report = await buildDailyReport();
            await Promise.all(allowedIds().map((id) => sendDailyReport(id, report)));
        }
        return;
    }

    const text = (msg.text || "").trim();

    if (text === "/start" || text === "/help") { await sendMessage(chatId, WELCOME); return; }
    if (text === "/report") {
        // Mos e'lonlar telefon bilan chiqsin — nomzodlarni (telefon yo'q) detallaymiz (cap 40)
        try {
            const buyers = await prisma.realtorBuyer.findMany({ take: 5000 });
            const recent = await prisma.realtorListing.findMany({
                where: { phone: null, sourceId: { not: null } },
                orderBy: { listedAt: "desc" }, take: 1500,
            });
            await enrichMany(prelimCandidates(recent, buyers), 40);
        } catch { /* detal bo'lmasa ham ko'rsatamiz */ }
        await sendDailyReport(chatId, await buildDailyReport());
        return;
    }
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
        const newListings = await scrapeNewPartials({});
        const newBuyers = await scrapeBuyers({ maxNew: 15 });
        if (!newListings.length && !newBuyers.length) {
            await sendMessage(chatId, "✅ Yangilandi — yangi e'lon yoki xaridor yo'q.");
            return;
        }
        const buyers = await prisma.realtorBuyer.findMany({ take: 5000 });
        const enrichedById = new Map<string, RealtorListing>();
        if (newListings.length) {
            for (const r of await enrichMany(prelimCandidates(newListings, buyers), 30)) enrichedById.set(r.id, r);
        }
        if (newBuyers.length) {
            const recent = await prisma.realtorListing.findMany({
                where: { sourceId: { not: null } }, orderBy: { listedAt: "desc" }, take: 1500,
            });
            for (const r of await enrichMany(prelimCandidates(recent, newBuyers), 30)) enrichedById.set(r.id, r);
        }
        const recs = [...enrichedById.values()];
        const report = recs.length ? buildNewMatchReport(recs, buyers) : { text: "", photos: [] };
        if (report.text) {
            await sendDailyReport(chatId, report);
        } else {
            await sendMessage(chatId, `✅ Yangilandi — ${newListings.length} yangi e'lon · ${newBuyers.length} yangi xaridor. Yangi mos juftlik yo'q.`);
        }
    } catch (e) {
        console.error("[realtor-bot] /yangilash", e);
        await sendMessage(chatId, "⚠️ Yangilashda xato bo'ldi. Birozdan so'ng qayta urining.");
    }
}

async function aiAnswer(chatId: number, question: string) {
    if (!aiAvailable()) { await sendMessage(chatId, "AI hozir mavjud emas. /report yoki /stats dan foydalaning."); return; }
    const [listings, buyers] = await Promise.all([
        prisma.realtorListing.findMany({ take: 80, select: { propertyType: true, price: true, currency: true, rooms: true, district: true, phone: true } }),
        prisma.realtorBuyer.findMany({ take: 80, select: { propertyType: true, budgetMin: true, budgetMax: true, currency: true, rooms: true, district: true, phone: true } }),
    ]);
    const ctx = JSON.stringify({ sotuv: listings, xaridor: buyers });
    const prompt =
        "Sen ko'chmas mulk rieltori uchun yordamchisan. Quyida joriy sotuv e'lonlari va xaridor so'rovlari (JSON). " +
        "Faqat shu ma'lumotga asoslanib rieltorga foydali, qisqa javob ber (o'zbekcha). Emoji ishlatma.\n\n" +
        `MA'LUMOT:\n${ctx}\n\nSAVOL: ${question}`;
    const ans = await aiText(prompt).catch(() => "");
    await sendMessage(chatId, ans || "Javob topilmadi.");
}
