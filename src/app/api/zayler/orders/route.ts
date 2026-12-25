// Zayler Mini App: GET — mening buyurtmalarim, POST — yangi buyurtma, DELETE ?id= — bekor qilish.
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { fail, userOf } from "@/lib/zayler/api";
import { parseOrderInput } from "@/lib/zayler/order";
import { cancelOrder, createOrder, getSetting, toView, type Card } from "@/lib/zayler/shop";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
    const u = userOf(req);
    if (!u) return fail("auth", 401);
    const [orders, card] = await Promise.all([
        prisma.zaylerOrder.findMany({ where: { tgId: String(u.id), status: { not: "CANCELED" } }, orderBy: { createdAt: "desc" }, take: 20 }),
        getSetting<Card>("card"),
    ]);
    return NextResponse.json({ orders: orders.map(toView), card });
}

export async function POST(req: Request) {
    const u = userOf(req);
    if (!u) return fail("auth", 401);
    const input = parseOrderInput(await req.json().catch(() => null));
    if (!input.ok) return fail(input.error);
    const name = [u.first_name, u.last_name].filter(Boolean).join(" ") || "Mijoz";
    const r = await createOrder({ id: u.id, name, username: u.username }, input.value);
    if (!r.ok) return NextResponse.json({ error: r.error, article: r.article }, { status: 409 });
    return NextResponse.json({ order: toView(r.order), card: r.card });
}

export async function DELETE(req: Request) {
    const u = userOf(req);
    if (!u) return fail("auth", 401);
    const id = new URL(req.url).searchParams.get("id") ?? "";
    return (await cancelOrder(id, String(u.id))) ? NextResponse.json({ ok: true }) : fail("bad_status", 409);
}
