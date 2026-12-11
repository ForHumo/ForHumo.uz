// Qisqa video havolalari: bozornarxida.uz/<kod> → YouTube videoning aynan shu daqiqasi.
// O'tish: src/app/api/bn/v/[code]/route.ts (middleware raqamli yo'lni shu yerga buradi).
// Boshqaruv: admin Telegram bot (bn-channel-agent.ts) — YouTube havolasi yoki /havola buyrug'i.

import { prisma } from "@/lib/prisma";
import { say, tg } from "@/lib/bn-channel-agent";
import { esc } from "@/lib/bn-channel-caption";
import { formatTime, parseCode, parseTime, parseYouTubeUrl, type ParsedVideo } from "@/lib/bn-video-link-parse";

const MAX_MOMENTS = 25;
export const shortLink = (code: number) => `bozornarxida.uz/${code}`;
const qrUrl = (code: number) => `https://www.forhumo.uz/api/bn/v/${code}/qr`;

const HELP_LINK = `🔗 <b>Video havolalari</b>

YouTube havolasini bo'lim vaqtlari bilan yuboring:
<pre>https://youtu.be/...
00:00 Kirish
12:34 GM injektor</pre>
Har bo'limga qisqa havola va QR beraman.

<b>/havola</b> — ro'yxat va o'tishlar soni
<b>/havola 12 12:50</b> — 12-havola vaqtini o'zgartirish
<b>/havola 12 https://youtu.be/...</b> — videosini almashtirish`;

export async function createFromMessage(chatId: number, v: ParsedVideo): Promise<void> {
    const list = v.moments.slice(0, MAX_MOMENTS);
    // Bir xil video+vaqt qayta yuborilsa yangi kod ochilmaydi (videodagi QR o'zgarmasin).
    const rows = [];
    for (const m of list) {
        const row = await prisma.bnVideoLink.upsert({
            where: { videoId_seconds: { videoId: v.videoId, seconds: m.seconds } },
            create: { videoId: v.videoId, seconds: m.seconds, title: m.title || null },
            update: m.title ? { title: m.title } : {},
        });
        rows.push(row);
    }
    const lines = rows.map((r) => `<b>${shortLink(r.code)}</b> · ${formatTime(r.seconds)}${r.title ? ` ${esc(r.title)}` : ""}`);
    const cut = v.moments.length > list.length ? `\n\n⚠️ Bir xabarda ${MAX_MOMENTS} tagacha, qolgan ${v.moments.length - list.length} tasini alohida yuboring.` : "";
    await say(chatId, `✅ Havolalar tayyor:\n\n${lines.join("\n")}${cut}`);
    for (const r of rows) {
        const res = await tg("sendPhoto", { chat_id: chatId, photo: qrUrl(r.code), caption: `${shortLink(r.code)} · ${formatTime(r.seconds)}${r.title ? ` ${r.title}` : ""}` });
        if (!res.ok) { await say(chatId, `⚠️ QR rasmlarini yuborib bo'lmadi. Brauzerda oching: ${qrUrl(r.code)}`); break; }
    }
}

export async function handleLinkCommand(chatId: number, text: string): Promise<void> {
    const [, codeArg, value] = text.trim().split(/\s+/);
    if (!codeArg) return sendList(chatId);
    const code = parseCode(codeArg);
    if (!code || !value) return void say(chatId, HELP_LINK);
    const row = await prisma.bnVideoLink.findUnique({ where: { code } });
    if (!row) return void say(chatId, `${code}-havola topilmadi.`);

    const time = parseTime(value);
    const yt = parseYouTubeUrl(value);
    if (time === null && !yt) return void say(chatId, HELP_LINK);
    const next = { videoId: yt ? yt.videoId : row.videoId, seconds: time ?? (yt!.seconds || row.seconds) };
    const clash = await prisma.bnVideoLink.findUnique({ where: { videoId_seconds: next } });
    if (clash && clash.code !== code) return void say(chatId, `Bu video va vaqt uchun havola bor: <b>${shortLink(clash.code)}</b>`);
    await prisma.bnVideoLink.update({ where: { code }, data: next });
    await say(chatId, `✅ <b>${shortLink(code)}</b> endi ${formatTime(next.seconds)} dan ochiladi. QR o'zgarmadi.`);
}

async function sendList(chatId: number): Promise<void> {
    const rows = await prisma.bnVideoLink.findMany({ orderBy: { code: "desc" }, take: 30 });
    if (!rows.length) return void say(chatId, HELP_LINK);
    const lines = rows.map((r) => `<b>${shortLink(r.code)}</b> · ${formatTime(r.seconds)}${r.title ? ` ${esc(r.title)}` : ""} — ${r.clicks} o'tish`);
    await say(chatId, `🔗 <b>Oxirgi havolalar</b>\n\n${lines.join("\n")}`);
}
