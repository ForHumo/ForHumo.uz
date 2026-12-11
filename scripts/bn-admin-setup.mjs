// Bozor Narxida kanal agenti — admin bot webhook + menyu sozlash.
// Ishga tushirish: node scripts/bn-admin-setup.mjs
// Token .env.local'dagi BN_ADMIN_BOT_TOKEN'dan o'qiladi (ekranga chiqarilmaydi).
// Secret = sha256("bn-admin:" + token)[0..48] — src/lib/bn-channel-agent.ts webhookSecret() bilan bir xil.

import { readFileSync } from "fs";
import { createHash } from "crypto";

const env = Object.fromEntries(
    readFileSync(new URL("../.env.local", import.meta.url), "utf8")
        .split(/\r?\n/).filter((l) => /^[A-Z0-9_]+=/.test(l))
        .map((l) => { const i = l.indexOf("="); return [l.slice(0, i), l.slice(i + 1).replace(/^["']|["']$/g, "")]; }),
);
const TOKEN = process.env.BN_ADMIN_BOT_TOKEN || env.BN_ADMIN_BOT_TOKEN;
const CHANNEL = process.env.BN_CHANNEL_ID || env.BN_CHANNEL_ID || "@BozorNarxidauz";
const BASE = "https://www.forhumo.uz"; // ⚠️ www SHART (apex 307 redirect — Telegram kuzatmaydi)
if (!TOKEN) { console.error("BN_ADMIN_BOT_TOKEN topilmadi (.env.local)"); process.exit(1); }

const secret = createHash("sha256").update(`bn-admin:${TOKEN}`).digest("hex").slice(0, 48);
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
    url: `${BASE}/api/telegram/bn-admin/webhook`, secret_token: secret,
    allowed_updates: ["message", "callback_query"], drop_pending_updates: true,
});
console.log("setWebhook:", wh.ok ? "OK" : wh.description);

const cmds = await call("setMyCommands", { commands: [
    { command: "start", description: "Yordam va ko'rsatma" },
    { command: "navbat", description: "Navbatdagi postlar" },
    { command: "jadval", description: "Post vaqtlari" },
    { command: "havola", description: "YouTube qisqa havolalari va QR" },
] });
console.log("setMyCommands:", cmds.ok ? "OK" : cmds.description);

const mem = await call("getChatMember", { chat_id: CHANNEL, user_id: me.result.id });
if (mem.ok) {
    const st = mem.result.status;
    const canPost = st === "administrator" && mem.result.can_post_messages !== false;
    console.log(`Kanal ${CHANNEL}: bot holati = ${st}${canPost ? " (post yozish mumkin)" : " — ⚠️ botni kanalga ADMIN qiling (post yozish ruxsati bilan)"}`);
} else {
    console.log(`Kanal ${CHANNEL}: tekshirib bo'lmadi (${mem.description}) — botni kanalga admin qiling`);
}
const info = await call("getWebhookInfo");
console.log("Webhook:", info.result?.url, info.result?.last_error_message ? `| oxirgi xato: ${info.result.last_error_message}` : "");
