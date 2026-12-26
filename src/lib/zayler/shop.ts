// Zayler do'koni — server: mahsulot, buyurtma, chek va tasdiqlovchilarga xabar.
import { createHash } from "crypto";
import type { Prisma, ZaylerOrder, ZaylerProduct } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { OWNER_ID } from "@/lib/uzum-bot/access";
import { TOKEN, esc, say, sendFile, tg } from "@/lib/uzum-bot/tg";
import { MAX_QTY, som, type ShopProduct } from "./catalog";
import { DEFAULT_TARIFF, parseTariff, readQuote, type Tariff } from "./delivery";
import { FROM, REJECT_REASONS, courierLine, formatPhone, priceItems, splitItems, type OrderInput, type OrderItem, type OrderStatus } from "./order";
import { uzumImg } from "./product";
import { customerOrderKb, decideKb, nextStepKb } from "./ui";

/** Chekni tasdiqlaydi (founder qarori 2026-12-25). Unga xabar yetmasa — egaga. */
export const CONFIRMER_ID = "1817061199";
export const canConfirm = (tgId: number | string) => [CONFIRMER_ID, OWNER_ID].includes(String(tgId));

const MAX_OPEN = 5;
export type Card = { number: string; name: string };

export async function getSetting<T>(key: string): Promise<T | null> {
    return ((await prisma.zaylerSetting.findUnique({ where: { key } }))?.value as T | undefined) ?? null;
}
export async function setSetting(key: string, value: Prisma.InputJsonValue) {
    await prisma.zaylerSetting.upsert({ where: { key }, create: { key, value }, update: { value } });
}
export const getTariff = async (): Promise<Tariff> => parseTariff(await getSetting("delivery")) ?? DEFAULT_TARIFF;

export function toShopProduct(p: ZaylerProduct): ShopProduct {
    return {
        article: p.article, name: p.name, note: p.note, brand: p.brand, category: p.category, cars: p.cars,
        specs: Array.isArray(p.specs) ? (p.specs as [string, string][]) : [], price: p.price,
        soldOut: p.stock !== null && p.stock <= 0, max: Math.min(MAX_QTY, p.stock ?? MAX_QTY),
        images: p.images.map(uzumImg), cutout: p.cutout, uzumUrl: p.uzumUrl,
    };
}

export async function listProducts(): Promise<ShopProduct[]> {
    const rows = await prisma.zaylerProduct.findMany({ where: { active: true, price: { gt: 0 } }, orderBy: [{ sort: "asc" }, { createdAt: "desc" }], take: 200 });
    return rows.map(toShopProduct);
}

export type OrderView = { id: string; number: number; status: OrderStatus; total: number; delivery: string; deliveryFee: number; items: OrderItem[]; rejectReason: string | null; createdAt: string };
export const toView = (o: ZaylerOrder): OrderView => {
    const { items, courier } = splitItems(o.items as OrderItem[]);
    return {
        id: o.id, number: o.number, status: o.status as OrderStatus, total: o.total, delivery: o.delivery, deliveryFee: courier?.fee ?? 0, items,
        rejectReason: o.rejectReason, createdAt: o.createdAt.toISOString(),
    };
};

type Result<T> = ({ ok: true } & T) | { ok: false; error: string; article?: string };

export async function createOrder(user: { id: number; name: string; username?: string }, input: OrderInput): Promise<Result<{ order: ZaylerOrder; card: Card }>> {
    const card = await getSetting<Card>("card");
    if (!card) return { ok: false, error: "no_card" };
    const tgId = String(user.id);
    const same = await prisma.zaylerOrder.findUnique({ where: { clientKey: input.clientKey } });
    if (same) return same.tgId === tgId ? { ok: true, order: same, card } : { ok: false, error: "bad_request" };
    if ((await prisma.zaylerOrder.count({ where: { tgId, status: { in: ["AWAIT_RECEIPT", "REJECTED"] } } })) >= MAX_OPEN) return { ok: false, error: "too_many" };
    const db = await prisma.zaylerProduct.findMany({ where: { article: { in: input.items.map((i) => i.article) } } });
    const priced = priceItems(input.items, db);
    if (!priced.ok) return priced;
    const { clientKey, delivery, phone, lat, lng, address } = input;
    // Kuryer narxi — mijozga ko'rsatilgan imzoli narx. Pochtada yetkazish puli olinmaydi.
    const ship = delivery === "KURYER" ? readQuote(input.quote, { lat, lng }, TOKEN()!) : null;
    if (delivery === "KURYER" && !ship) return { ok: false, error: "quote_expired" };
    const order = await prisma.zaylerOrder.create({
        data: { clientKey, tgId, tgName: user.name.slice(0, 80), tgUsername: user.username, phone, delivery, address, lat, lng, items: ship ? [...priced.items, courierLine(ship)] : priced.items, total: priced.total + (ship?.fee ?? 0) },
    });
    return { ok: true, order, card };
}

export function orderCaption(o: ZaylerOrder, warn = ""): string {
    const { items: goods, courier } = splitItems(o.items as OrderItem[]);
    const items = goods.map((i) => `• ${esc(i.name)} (<code>${esc(i.article)}</code>) x ${i.qty} = ${som(i.price * i.qty)}`);
    const who = o.tgUsername ? `@${esc(o.tgUsername)}` : `<a href="tg://user?id=${o.tgId}">${esc(o.tgName)}</a>`;
    // Rasm izohi chegarasi 1024 belgi: uzun ro'yxat qisqaradi.
    const shown = items.slice(0, 6);
    if (items.length > 6) shown.push(`• yana ${items.length - 6} ta tovar`);
    return [
        `🧾 <b>Buyurtma №${o.number}</b>`, ...shown, `💰 Jami: <b>${som(o.total)} so'm</b>`, "",
        `👤 ${who}`, `📞 <code>${formatPhone(o.phone)}</code>`,
        o.delivery === "KURYER" ? `🚚 Kuryer${courier ? `, ${courier.km} km: ${som(courier.fee)} so'm (jamida bor)` : ""}` : "📮 Pochta (viloyat): pochta haqini mijoz o'zi to'laydi",
        `📍 <a href="https://maps.google.com/?q=${o.lat},${o.lng}">${esc(o.address.slice(0, 120) || "Xaritada ko'rish")}</a>`,
        warn && `\n${warn}`,
    ].filter((x) => x !== "").join("\n");
}

type Sent = { message_id: number; photo?: { file_id: string }[]; document?: { file_id: string } };
export type Receipt = { kind: "photo" | "document"; fileId?: string; hash: string; bytes?: Buffer; mime?: string; filename?: string };

export const hashBytes = (b: Buffer) => createHash("sha256").update(b).digest("hex");

/** Chekni buyurtmaga bog'laydi va tasdiqlovchiga yuboradi. Hech kimga yetmasa holat ortga qaytadi. */
export async function submitReceipt(orderId: string, tgId: string, r: Receipt): Promise<Result<{ order: ZaylerOrder }>> {
    const before = await prisma.zaylerOrder.findUnique({ where: { id: orderId } });
    if (!before || before.tgId !== tgId) return { ok: false, error: "not_found" };
    const claim = await prisma.zaylerOrder.updateMany({ where: { id: orderId, status: { in: FROM.CHECKING } }, data: { status: "CHECKING" } });
    if (!claim.count) return { ok: false, error: "bad_status" };
    const back = () => prisma.zaylerOrder.updateMany({ where: { id: orderId, status: "CHECKING" }, data: { status: before.status } });
    try {
        const dup = await prisma.zaylerOrder.findFirst({ where: { receiptHash: r.hash, id: { not: orderId } }, select: { number: true } });
        const caption = orderCaption(before, dup ? `⚠️ <b>Diqqat: aynan shu chek №${dup.number} buyurtmada ham yuborilgan.</b>` : "");
        const method = r.kind === "photo" ? "sendPhoto" : "sendDocument";
        for (const chat of [CONFIRMER_ID, OWNER_ID]) {
            const extra = { caption, parse_mode: "HTML", reply_markup: decideKb(orderId).reply_markup };
            const sent = r.fileId
                ? await tg<Sent>(method, { chat_id: chat, [r.kind]: r.fileId, ...extra })
                : await sendFile<Sent>(method, chat, r.kind, r.bytes!, r.filename!, r.mime!, extra);
            if (!sent.ok || !sent.result) { console.error("[zayler] chek yuborilmadi", chat, sent.description); continue; }
            const fileId = r.fileId ?? sent.result.photo?.at(-1)?.file_id ?? sent.result.document?.file_id ?? null;
            const order = await prisma.zaylerOrder.update({
                where: { id: orderId },
                data: { receiptFileId: fileId, receiptKind: r.kind, receiptHash: r.hash, rejectReason: null, adminMsgs: [{ chat, id: sent.result.message_id }] },
            });
            return { ok: true, order };
        }
    } catch (e) {
        await back();
        throw e;
    }
    await back();
    return { ok: false, error: "notify_failed" };
}

export async function cancelOrder(orderId: string, tgId: string): Promise<boolean> {
    return (await prisma.zaylerOrder.updateMany({ where: { id: orderId, tgId, status: { in: FROM.CANCELED } }, data: { status: "CANCELED" } })).count > 0;
}

const CUSTOMER_TEXT: Partial<Record<OrderStatus, (o: ZaylerOrder) => string>> = {
    PAID: (o) => `✅ <b>To'lov tasdiqlandi</b>\nBuyurtma №${o.number} tayyorlanyapti.`,
    REJECTED: (o) => `❌ <b>Chek qabul qilinmadi</b>\nBuyurtma №${o.number}. Sabab: ${esc((o.rejectReason ?? "").toLowerCase())}.\n\nTo'g'ri chekni shu yerga rasm qilib yuboring.`,
    SHIPPED: (o) => `🚚 Buyurtma №${o.number} yo'lga chiqdi.`,
    DONE: (o) => `📦 Buyurtma №${o.number} topshirildi. Xaridingiz uchun rahmat!`,
};
const DONE_LINE: Partial<Record<OrderStatus, string>> = { PAID: "✅ To'lov tasdiqlandi", REJECTED: "❌ Rad etildi", SHIPPED: "🚚 Yo'lda", DONE: "📦 Topshirildi" };

/** Tasdiqlovchi qarori. Atomik: ikkinchi bosish false qaytaradi, qoldiq bir marta kamayadi. */
export async function decide(orderId: string, to: "PAID" | "REJECTED" | "SHIPPED" | "DONE", by: string, reason?: string): Promise<boolean> {
    const order = await prisma.$transaction(async (tx) => {
        const r = await tx.zaylerOrder.updateMany({ where: { id: orderId, status: { in: FROM[to] } }, data: { status: to, decidedBy: by, rejectReason: reason ? REJECT_REASONS[reason] : null } });
        if (!r.count) return null;
        const o = await tx.zaylerOrder.findUniqueOrThrow({ where: { id: orderId } });
        if (to === "PAID") {
            for (const i of o.items as OrderItem[]) {
                await tx.$executeRaw`UPDATE "ZaylerProduct" SET "stock" = GREATEST("stock" - ${i.qty}, 0) WHERE "article" = ${i.article} AND "stock" IS NOT NULL`;
            }
        }
        return o;
    });
    if (!order) return false;
    const line = `${DONE_LINE[to]}${order.rejectReason ? `: ${esc(order.rejectReason)}` : ""}`;
    for (const m of order.adminMsgs as { chat: string; id: number }[]) {
        await tg("editMessageCaption", { chat_id: m.chat, message_id: m.id, caption: `${orderCaption(order)}\n\n<b>${line}</b>`, parse_mode: "HTML", ...nextStepKb(orderId, to) });
    }
    await say(order.tgId, CUSTOMER_TEXT[to]!(order), customerOrderKb(to));
    return true;
}
