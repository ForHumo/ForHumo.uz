// BN kanal post matni — founder shabloni (2026-12-10) bo'yicha.
// AI faqat MAZMUNNI (JSON) beradi; formatlash (qalin/qiya/havola/iqtibos) shu yerda qat'iy kod bilan
// quriladi — shuning uchun har post bir xil ko'rinadi va AI formatni buzolmaydi.
//
// Shablon:
//   For Humo / Bozor Narxida (qiya havolalar)
//   Hook (qalin+qiya) → bo'limlar: sarlavha (qalin+qiya), "  Model" (qalin) - narx (qiya)
//   Manzil (qalin) + bozor havolasi (qiya) → yetkazib berish (iqtibos, qalin+qiya)
//   Murojaat / Telefon (qalin yorliq + qiya qiymat)
//   Heshteglar (iqtibos, qiya): #BozorNarxida → #Bozor → #Tovar
//   Footer: Telegram | YouTube | Instagram | WebSite (qalin+qiya havolalar)

import type { BnChannelPost } from "@prisma/client";
import { aiJSON, aiAvailable } from "@/lib/ai";

// ── Toshkent bozorlari (heshteg + xarita). Ro'yxatda yo'q bozor uchun AI o'zi CamelCase teg yasaydi. ──
export interface Bazaar { key: string; name: string; tag: string; aliases: string[]; maps?: string }
export const BAZAARS: Bazaar[] = [
    { key: "sergeli-avto", name: "Sergeli mashina bozor", tag: "SergeliAvtoBozor", aliases: ["sergeli avto bozor", "sergeli mashina bozori", "avtobozor", "mashina bozor", "sergeli avtomobil bozori"], maps: "https://maps.app.goo.gl/ndceWsFTkZm45y2P9" },
    { key: "sergeli-dehqon", name: "Sergeli dehqon bozori", tag: "SergeliBozori", aliases: ["sergeli bozori"] },
    { key: "chorsu", name: "Chorsu bozori", tag: "ChorsuBozori", aliases: ["chorsu", "eski shahar bozori"] },
    { key: "oloy", name: "Oloy bozori", tag: "OloyBozori", aliases: ["alay", "oloy"] },
    { key: "farhod", name: "Farhod dehqon bozori", tag: "FarhodDehqonBozori", aliases: ["farhod bozori", "farxod"] },
    { key: "yunusobod", name: "Yunusobod bozori", tag: "YunusobodBozori", aliases: ["yunusobod dehqon bozori"] },
    { key: "mirobod", name: "Mirobod bozori", tag: "MirobodBozori", aliases: ["mirabad"] },
    { key: "qoyliq", name: "Qo'yliq bozori", tag: "QoyliqBozori", aliases: ["kuyluk", "qo'yliq", "quyliq"] },
    { key: "abusahiy", name: "Abu Sahiy savdo majmuasi", tag: "AbuSahiy", aliases: ["abu saxiy", "abusaxiy", "abu sahiy bozori"] },
    { key: "malika", name: "Malika bozori", tag: "MalikaBozori", aliases: ["malika"] },
    { key: "ippodrom", name: "Ippodrom bozori", tag: "IppodromBozori", aliases: ["ippodrom"] },
    { key: "qadisheva", name: "Qadisheva bozori", tag: "QadishevaBozori", aliases: ["kadisheva", "kadishev"] },
    { key: "yangiobod", name: "Yangiobod bozori", tag: "YangiobodBozori", aliases: ["yangiobod", "baraxolka", "baraholka"] },
    { key: "uchtepa", name: "Uchtepa bozori", tag: "UchtepaBozori", aliases: ["uchtepa dehqon bozori"] },
    { key: "olmazor", name: "Olmazor bozori", tag: "OlmazorBozori", aliases: ["almazar"] },
    { key: "tinchlik", name: "Tinchlik bozori", tag: "TinchlikBozori", aliases: ["tinchlik"] },
    { key: "qorasuv", name: "Qorasuv bozori", tag: "QorasuvBozori", aliases: ["karasu", "qorasu"] },
    { key: "parkent", name: "Parkent bozori", tag: "ParkentBozori", aliases: ["parkentskiy"] },
    { key: "buyuk-ipak-yoli", name: "Buyuk Ipak Yo'li bozori", tag: "BuyukIpakYoliBozori", aliases: ["ipak yo'li bozori", "mirzo ulug'bek bozori"] },
];
const BAZAAR_BY_KEY = new Map(BAZAARS.map((b) => [b.key, b]));

// ── Doimiy sotuvchi ma'lumoti (material boshqasini aytmasa ishlatiladi) ──
const SELLER = {
    username: "jaloliddin_zayniddinov",
    phone: "+998946240990",
    bazaarKey: "sergeli-avto",
    shopDetail: "1-2-15-magazin",
    delivery: ["Toshkent bo'ylab yetkazib berish mutlaqo bepul.", "Viloyatlarga pochta orqali yetkazib berish xizmati mavjud."],
};
const LINKS = {
    forHumo: "https://t.me/ForHumo",
    channel: "https://t.me/BozorNarxidauz",
    youtube: "https://www.youtube.com/@BozorNarxida",
    instagram: "https://www.instagram.com/bozor.narxida/",
    site: "https://bozornarxida.uz/",
};

// ── HTML yordamchilar ──
export function esc(s: string): string {
    return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}
const escAttr = (s: string) => esc(s).replace(/"/g, "&quot;");
const a = (href: string, text: string) => `<a href="${escAttr(href)}">${esc(text)}</a>`;
export function plain(s: string): string {
    return s.replace(/<[^>]+>/g, "").replace(/&quot;/g, '"').replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
}
export function formatPrice(n: number): string {
    return `${String(n).replace(/\B(?=(\d{3})+(?!\d))/g, " ")} uzs`;
}
// "220000", "220 000 so'm", "220 ming" → "220 000 uzs"; raqamsiz ("kelishilgan") — o'zicha.
function normPrice(p: string | number | null | undefined): string | null {
    if (p === null || p === undefined || p === "") return null;
    const s = String(p).trim();
    const ming = /ming/i.test(s);
    const digits = s.replace(/[^\d]/g, "");
    if (!digits) return s.slice(0, 40);
    let n = Number(digits);
    if (ming && n < 100_000) n *= 1000;
    return n >= 100 ? formatPrice(n) : s.slice(0, 40);
}
const tagify = (s: string) =>
    s.replace(/[ʻʼ'‘’`]/g, "").split(/[^A-Za-z0-9]+/).filter(Boolean).map((w) => w[0].toUpperCase() + w.slice(1)).join("").slice(0, 40);

// ── AI natijasi (faqat mazmun) ──
export interface CaptionData {
    hook: string;
    sections: { title: string; items: { name: string; price?: string | null }[] }[];
    bazaar?: string | null;      // BAZAARS key yoki boshqa bozor nomi
    shopDetail?: string | null;  // "1-2-15-magazin"
    productTag?: string | null;  // "Termostat"
    delivery?: string[] | null;
    username?: string | null;
    phone?: string | null;
}

type PostLike = Pick<BnChannelPost, "kind" | "link" | "price">;

export function renderCaption(post: PostLike, d: CaptionData): string {
    const isUzum = post.kind === "UZUM";
    const header = `<b><i>${a(LINKS.forHumo, "For Humo")}</i></b>\n<b><i>${a(LINKS.channel, "Bozor Narxida")}</i></b>`;
    const hashtagsFor = (bz: string) => {
        const tags = ["BozorNarxida", bz, d.productTag ? tagify(d.productTag) : ""].filter(Boolean);
        return `<blockquote><i>${[...new Set(tags)].map((t) => `#${t}`).join("\n")}</i></blockquote>`;
    };
    const footer = `<b><i>${a(LINKS.channel, "Telegram")} | ${a(LINKS.youtube, "YouTube")} | ${a(LINKS.instagram, "Instagram")} | ${a(LINKS.site, "WebSite")}</i></b>`;

    // Bozor
    let bazaarName: string | null = null, bazaarTag = "", bazaarMaps: string | undefined;
    if (isUzum && !d.bazaar) { bazaarTag = "UzumMarket"; }
    else {
        const known = BAZAAR_BY_KEY.get(d.bazaar || "") || (!d.bazaar ? BAZAAR_BY_KEY.get(SELLER.bazaarKey) : undefined);
        if (known) { bazaarName = known.name; bazaarTag = known.tag; bazaarMaps = known.maps; }
        else if (d.bazaar) { bazaarName = d.bazaar.slice(0, 60); bazaarTag = tagify(d.bazaar); }
    }
    const sellerBazaar = !d.bazaar || d.bazaar === SELLER.bazaarKey;
    const shopDetail = (d.shopDetail || (bazaarName && sellerBazaar ? SELLER.shopDetail : null))?.trim() || null;
    const delivery = (d.delivery?.length ? d.delivery : isUzum ? ["Uzum Market orqali buyurtma bering — tugma pastda."] : SELLER.delivery).slice(0, 3);
    const username = (d.username || SELLER.username).replace(/^@/, "");
    const phone = d.phone || SELLER.phone;

    const sectionBlocks = (secs: CaptionData["sections"]) => secs.map((s) => {
        const items = s.items.map((it) => {
            const pr = normPrice(it.price ?? null);
            return `  <b>${esc(it.name)}</b>${pr ? ` - <i>${esc(pr)}</i>` : ""}`;
        });
        return [s.title ? `<b><i>${esc(s.title.replace(/:\s*$/, ""))}:</i></b>` : "", ...items].filter(Boolean).join("\n");
    });

    const build = (secs: CaptionData["sections"], withDelivery: boolean) => {
        const parts: string[] = [header, `<b><i>${esc(d.hook.trim())}</i></b>`];
        parts.push(...sectionBlocks(secs).filter(Boolean));
        if (isUzum && post.price) parts.push(`<b>Narxi:</b> <i>${esc(formatPrice(post.price))}</i>`);
        const addrLine = bazaarName
            ? `<b>Manzil:</b> <i>${bazaarMaps ? a(bazaarMaps, bazaarName) : esc(bazaarName)}${shopDetail ? `, ${esc(shopDetail)}` : ""}.</i>`
            : "";
        const deliv = withDelivery ? `<blockquote><b><i>${delivery.map(esc).join("\n")}</i></b></blockquote>` : "";
        if (addrLine || deliv) parts.push([addrLine, deliv].filter(Boolean).join("\n"));
        parts.push(`<b>Murojaat uchun:</b> <i>@${esc(username)}</i>\n<b>Telefon raqam:</b> <i>${esc(phone)}</i>`);
        parts.push(`${hashtagsFor(bazaarTag)}\n${footer}`);
        return parts.join("\n\n");
    };

    // Telegram media izohi ≤1024 belgi (teglarsiz). Sig'masa: oxirgi qatorlardan qisqartiramiz.
    const secs = d.sections.map((s) => ({ ...s, items: [...s.items] }));
    let out = build(secs, true);
    while (plain(out).length > 1024) {
        const last = [...secs].reverse().find((s) => s.items.length > 1);
        if (last) last.items.pop();
        else if (secs.length > 1) secs.pop();
        else { out = build(secs, false); break; }
        out = build(secs, true);
    }
    return out;
}

// ── AI: materialdan mazmun ajratish ──
const SYSTEM = `Sen "Bozor Narxida" Telegram kanalining muharririsan. Post shabloni qat'iy — sen faqat MAZMUNNI JSON qilib berasan.
Til: faqat LOTIN o'zbek, savodli (imlo/grammatika xatolarini tuzat, masalan "Mutojaat"→"Murojaat", "Termoster"→"Termostat"). Kirill harf yo'q. Emoji yo'q.
JSON:
{
 "hook": "1-3 gap. Xaridorning muammosidan boshlab yechimga olib boradi (savol + javob uslubi). Masalan: \\"Mashinangizni qishga tayyorlab, pechkasini tozalattirdingiz, lekin haliyam yaxshi isitmayaptimi? Unda termostatni almashtirish vaqti keldi.\\"",
 "sections": [{"title":"Original GM termostat","items":[{"name":"Spark","price":"220000"}]}],
 "bazaar": "ro'yxatdagi key YOKI ro'yxatda yo'q bozor nomi YOKI null",
 "shopDetail": "do'kon raqami/joyi (masalan \\"1-2-15-magazin\\") yoki null",
 "productTag": "tovarning qisqa nomi, 1-2 so'z (heshteg uchun, masalan \\"Termostat\\")",
 "delivery": ["materialda yetkazib berish haqida aytilgan bo'lsa shu gaplar"] yoki null,
 "username": "materialda boshqa telegram manzil bo'lsa" yoki null,
 "phone": "materialda boshqa telefon bo'lsa" yoki null
}
Qoidalar:
- Narxlarni FAQAT materialdan ol (raqam bilan, valyutasiz). O'ylab topma. Narx bo'lmasa sections bo'sh massiv yoki narxsiz itemlar.
- Bir xil tovarning turlari (original/xitoy, model bo'yicha) alohida section bo'lsin; item.name = mashina modeli yoki variant.
- Modellarni materialda qanday guruhlangan bo'lsa SHUNDAY qoldir: alohida aytilgan model alohida item (narxi bir xil bo'lsa ham birlashtirma); birga aytilganlar bitta itemda vergul bilan ("Cobalt, Nexia 3, Gentra").
- Model nomlarini to'liq va to'g'ri yoz (masalan "Tracker 2", "Nexia 3"), har section'da bir xil yozilsin.
- Bozor aytilmagan bo'lsa bazaar=null (standart manzil qo'yiladi).
- delivery: har bandni TO'LIQ gap qilib, nuqta bilan yoz (masalan "Toshkent bo'ylab yetkazib berish mutlaqo bepul.", "Viloyatlarga pochta orqali yetkazib berish xizmati mavjud.").
- Kafolat, chegirma, aksiya va'da qilma (materialda bo'lmasa).`;

export interface CaptionInput { kind: string; link: string | null; price: number | null; note: string | null }

export async function generateCaptionData(post: CaptionInput, opts: { regen?: boolean; instruction?: string; previous?: string | null } = {}): Promise<CaptionData> {
    const lines: string[] = [];
    lines.push(`Bozorlar ro'yxati (key: nomi): ${BAZAARS.map((b) => `${b.key}: ${b.name}`).join("; ")}`);
    if (post.kind === "REEL") lines.push("Post turi: video (reel). Tugma Instagram'ga olib boradi.");
    else {
        lines.push("Post turi: Uzum Market'dagi tovar (rasm). Narx alohida qo'shiladi — sections'ga narx YOZMA, faqat tovar xususiyatlari (narxsiz item) yoki bo'sh.");
        const m = post.link?.match(/\/product\/([^/?#]+)/i);
        if (m) lines.push(`Uzum linkidagi nom (taxminiy): ${decodeURIComponent(m[1]).split("-").filter((w) => !/^\d+$/.test(w)).join(" ")}`);
    }
    lines.push(post.note ? `MATERIAL (admin izohi va videodagi gap):\n${post.note}` : "Material yo'q — qisqa umumiy hook yoz, sections bo'sh.");
    if (opts.previous) lines.push(`Avvalgi post matni:\n${opts.previous}`);
    if (opts.instruction) lines.push(`ADMIN TUZATISHI (albatta bajar): ${opts.instruction}`);
    if (opts.regen) lines.push("Hook'ni avvalgisidan boshqacha, yangi uslubda yoz.");

    let d: CaptionData | null = null;
    if (aiAvailable()) {
        try { d = await aiJSON<CaptionData>(lines.join("\n\n"), { system: SYSTEM, temperature: opts.regen ? 0.9 : 0.5 }); }
        catch (e) { console.error("[bn-channel] ai", e); }
    }
    if (!d || typeof d.hook !== "string" || !d.hook.trim()) {
        d = { hook: post.kind === "REEL" ? "Yangi video! To'liq ko'rish uchun pastdagi tugmani bosing." : "Yangi tovar! Uzum Market orqali buyurtma bering.", sections: [] };
    }
    d.sections = Array.isArray(d.sections)
        ? d.sections.filter((s) => s && Array.isArray(s.items)).slice(0, 4).map((s) => ({
            title: String(s.title || "").slice(0, 60),
            items: s.items.filter((i) => i && i.name).slice(0, 6).map((i) => ({ name: String(i.name).slice(0, 50), price: i.price == null ? null : String(i.price) })),
        }))
        : [];
    return d;
}

export async function generateCaption(post: CaptionInput, opts: { regen?: boolean; instruction?: string; previous?: string | null } = {}): Promise<string> {
    const d = await generateCaptionData(post, opts);
    return renderCaption(post as PostLike, d);
}

// ── Telegram entities → HTML (admin formatli matnni nusxalab tahrirlaganda formatlash saqlanadi) ──
export interface TgEntity { type: string; offset: number; length: number; url?: string }
export function entitiesToHtml(text: string, entities: TgEntity[] = []): string {
    const tagOf = (e: TgEntity): [string, string] | null => {
        switch (e.type) {
            case "bold": return ["<b>", "</b>"];
            case "italic": return ["<i>", "</i>"];
            case "underline": return ["<u>", "</u>"];
            case "strikethrough": return ["<s>", "</s>"];
            case "spoiler": return ["<tg-spoiler>", "</tg-spoiler>"];
            case "code": return ["<code>", "</code>"];
            case "pre": return ["<pre>", "</pre>"];
            case "blockquote": return ["<blockquote>", "</blockquote>"];
            case "expandable_blockquote": return ["<blockquote expandable>", "</blockquote>"];
            case "text_link": return e.url ? [`<a href="${escAttr(e.url)}">`, "</a>"] : null;
            default: return null;
        }
    };
    const ents = entities.map((e, i) => ({ e, i, t: tagOf(e) })).filter((x) => x.t)
        .sort((x, y) => x.e.offset - y.e.offset || y.e.length - x.e.length || x.i - y.i);
    const opens = new Map<number, string[]>();
    const closes = new Map<number, string[]>();
    for (const x of ents) {
        const end = x.e.offset + x.e.length;
        (opens.get(x.e.offset) || opens.set(x.e.offset, []).get(x.e.offset)!).push(x.t![0]);
        (closes.get(end) || closes.set(end, []).get(end)!).unshift(x.t![1]); // keyin ochilgan — avval yopiladi
    }
    let out = "";
    for (let pos = 0; pos <= text.length; pos++) {
        if (closes.has(pos)) out += closes.get(pos)!.join("");
        if (pos < text.length) {
            if (opens.has(pos)) out += opens.get(pos)!.join("");
            out += esc(text[pos]);
        }
    }
    return out;
}

// ── Instagram uchun oddiy matn (formatlash/havolalarsiz) ──
export function instagramText(captionHtml: string): string {
    const lines = plain(captionHtml.replace(/<\/blockquote>/g, "\n")).split("\n");
    const body = lines.filter((l) => !/^(For Humo|Bozor Narxida)$/.test(l.trim()) && !/^Telegram \| YouTube/.test(l.trim()));
    return `${body.join("\n").replace(/\n{3,}/g, "\n\n").trim()}\n\nTelegram: t.me/BozorNarxidauz`;
}
