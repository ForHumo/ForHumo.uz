// AUS Realtor — shaxsiy Saqlanganlar. Har xodim faqat O'ZINIKINI ko'radi va o'zgartiradi.
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAusAuth } from "@/lib/aus-session";
import { keysWhere, listingKey, listingSnapshot } from "@/lib/aus-trash";
import { trashedKeys } from "@/lib/aus-trash-data";

export async function GET() {
    const auth = await requireAusAuth();
    if (auth instanceof NextResponse) return auth;
    const rows = await prisma.ausSaved.findMany({ where: { ausUserId: auth.uid }, orderBy: { savedAt: "desc" }, take: 500 });
    const [live, trashed] = rows.length
        ? await Promise.all([prisma.realtorListing.findMany({ where: keysWhere(rows.map((r) => r.key)) }), trashedKeys()])
        : [[], []];
    const hidden = new Set(trashed);
    const byKey = new Map(live.map((l) => [listingKey(l), l]));
    return NextResponse.json({
        items: rows.map((r) => {
            const l = hidden.has(r.key) ? undefined : byKey.get(r.key);
            // listingId null = uy endi ro'yxatda yo'q (sotilgan, bazadan ketgan yoki chiqitdonda)
            return { id: r.id, savedAt: r.savedAt, listingId: l?.id ?? null, snapshot: l ? listingSnapshot(l) : r.snapshot };
        }),
    });
}

export async function POST(req: NextRequest) {
    const auth = await requireAusAuth();
    if (auth instanceof NextResponse) return auth;
    const b = (await req.json().catch(() => null)) as { listingId?: unknown; saved?: unknown } | null;
    if (typeof b?.listingId !== "string" || typeof b.saved !== "boolean") return NextResponse.json({ error: "invalid" }, { status: 400 });
    const l = await prisma.realtorListing.findUnique({ where: { id: b.listingId } });
    if (!l) return NextResponse.json({ error: "not_found" }, { status: 404 });
    const key = listingKey(l);
    if (b.saved) {
        const snapshot = { ...listingSnapshot(l) };
        await prisma.ausSaved.upsert({
            where: { ausUserId_key: { ausUserId: auth.uid, key } },
            update: { snapshot },
            create: { ausUserId: auth.uid, key, snapshot },
        });
    } else {
        await prisma.ausSaved.deleteMany({ where: { ausUserId: auth.uid, key } });
    }
    return NextResponse.json({ ok: true, saved: b.saved });
}

/** ?id= — ro'yxatda qolmagan uyni saqlanganlardan olib tashlash (e'lonning o'zi yo'q, shuning uchun yozuv id'si bilan). */
export async function DELETE(req: NextRequest) {
    const auth = await requireAusAuth();
    if (auth instanceof NextResponse) return auth;
    const id = req.nextUrl.searchParams.get("id") ?? "";
    const r = await prisma.ausSaved.deleteMany({ where: { id, ausUserId: auth.uid } });
    if (!r.count) return NextResponse.json({ error: "not_found" }, { status: 404 });
    return NextResponse.json({ ok: true });
}
