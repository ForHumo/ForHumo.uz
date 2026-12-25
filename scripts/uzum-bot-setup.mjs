// Uzum listing bot (Zayler) — webhook + menyu sozlash.
// Ishga tushirish: node scripts/uzum-bot-setup.mjs
// Token .env.local'dagi ZAYLER_BOT'dan o'qiladi (ekranga chiqarilmaydi).
// Secret = sha256("uzum-bot:" + token)[0..48] — src/lib/uzum-bot/tg.ts webhookSecret() bilan bir xil.
import { readFileSync } from "fs";
import { createHash } from "crypto";

const env = Object.fromEntries(
    readFileSync(new URL("../.env.local", import.meta.url), "utf8")
        .split(/\r?\n/).filter((l) => /^[A-Z0-9_]+=/.test(l))
        .map((l) => { const i = l.indexOf("="); return [l.slice(0, i), l.slice(i + 1).replace(/^["']|["']$/g, "")]; }),
);
const TOKEN = process.env.ZAYLER_BOT || env.ZAYLER_BOT || process.env.UZUM_BOT_TOKEN || env.UZUM_BOT_TOKEN;
const BASE = "https://www.forhumo.uz"; // www SHART (apex 307 redirect — Telegram kuzatmaydi)
if (!TOKEN) { console.error("ZAYLER_BOT topilmadi (.env.local)"); process.exit(1); }

const secret = createHash("sha256").update(`uzum-bot:${TOKEN}`).digest("hex").slice(0, 48);
const call = async (method, body = {}) => {
    const r = await fetch(`https://api.telegram.org/bot${TOKEN}/${method}`, {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
    });
    return r.json();
};

const me = await call("getMe");
if (!me.ok) { console.error("getMe xato:", me.description); process.exit(1); }
console.log(`Bot: @${me.result.username} (id ${me.result.id})`);

const wh = await call("setWebhook", {
    url: `${BASE}/api/telegram/uzum-bot/webhook`, secret_token: secret,
    allowed_updates: ["message", "callback_query"], drop_pending_updates: true,
});
console.log("setWebhook:", wh.ok ? "OK" : wh.description);

// Menyu: begonalarga faqat /start; ega va a'zolar menyusi chat-scope bilan (a'zolarga bot /start'da o'zi qo'yadi).
// Ro'yxat src/lib/uzum-bot/access.ts bilan bir xil bo'lsin.
const MEMBER = [
    { command: "yangi", description: "Yangi partiya" },
    { command: "keyingi", description: "Keyingi tovar" },
    { command: "tugadi", description: "Yakunlash va Uzum fayl olish" },
    { command: "shablon", description: "Shablon holati" },
    { command: "nusxa", description: "Oldingi tovardan nusxa: /nusxa <artikul>" },
    { command: "xato", description: "Uzum xatosini tuzatish" },
    { command: "bekor", description: "Partiyani bekor qilish" },
    { command: "dokon", description: "Do'kon: tovar, narx, qoldiq" },
    { command: "start", description: "Yordam" },
];
const OWNER = [...MEMBER,
    { command: "qosh", description: "Odam qo'shish: /qosh <Telegram ID> <ism>" },
    { command: "ochir", description: "Odamni olib tashlash: /ochir <Telegram ID>" },
    { command: "ruxsat", description: "Ruxsatli odamlar ro'yxati" },
];
const pub = await call("setMyCommands", { commands: [{ command: "start", description: "Boshlash" }] });
console.log("setMyCommands (hamma):", pub.ok ? "OK" : pub.description);
const own = await call("setMyCommands", { commands: OWNER, scope: { type: "chat", chat_id: 8090445018 } });
console.log("setMyCommands (ega):", own.ok ? "OK" : own.description);

// Chat pastidagi doimiy tugma — Zayler do'koni (Mini App). ZAYLER_APP_URL bilan src/lib/zayler/ui.ts appUrl() bir xil bo'lsin.
const app = await call("setChatMenuButton", {
    menu_button: { type: "web_app", text: "Do'kon", web_app: { url: process.env.ZAYLER_APP_URL || env.ZAYLER_APP_URL || `${BASE}/zayler` } },
});
console.log("setChatMenuButton:", app.ok ? "OK" : app.description);

const info = await call("getWebhookInfo");
console.log("Webhook:", info.result?.url, info.result?.last_error_message ? `oxirgi xato: ${info.result.last_error_message}` : "");
