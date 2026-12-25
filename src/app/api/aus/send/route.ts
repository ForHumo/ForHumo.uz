// AUS Realtor — tanlangan e'lonni botda qabul qiluvchiga yuboradi. RealtorListing TEGILMAYDI.
// Qabul qiluvchi SERVER tomonda qayta hisoblanadi — mijoz ixtiyoriy chatId/noma'lum qabul qiluvchi yubora olmaydi.
import { NextRequest, NextResponse, after } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAusAuth } from "@/lib/aus-session";
import { buildSendPlan, eligibleRecipients, parseRecipientKey, type PlanListing, type SendFields } from "@/lib/aus-send";
import { sendListingSelection } from "@/lib/realtor-bot";
import { listingKey } from "@/lib/aus-trash";
import { logActivity } from "@/lib/aus-activity";

export async function POST(req: NextRequest) {
    const auth = await requireAusAuth();
    if (auth instanceof NextResponse) return auth;

    let body: unknown;
    try {
        body = await req.json();
    } catch {
        return NextResponse.json({ error: "invalid" }, { status: 400 });
    }
    const b = (body ?? {}) as Record<string, unknown>;
    const listingId = typeof b.listingId === "string" ? b.listingId : "";
    const recipientKey = typeof b.recipientKey === "string" ? b.recipientKey : "";
    const rf = (b.fields ?? {}) as Record<string, unknown>;
    const fields: SendFields = { photos: !!rf.photos, location: !!rf.location, full: !!rf.full, phone: !!rf.phone };
    const photoIndexes = Array.isArray(b.photoIndexes)
        ? b.photoIndexes.filter((n): n is number => Number.isInteger(n))
        : undefined;

    if (!listingId || !recipientKey) return NextResponse.json({ error: "invalid" }, { status: 400 });
    if (!fields.photos && !fields.location && !fields.full && !fields.phone) {
        return NextResponse.json({ error: "empty" }, { status: 400 });
    }

    const listing = await prisma.realtorListing.findUnique({ where: { id: listingId } });
    if (!listing) return NextResponse.json({ error: "not_found" }, { status: 404 });
    if (await prisma.ausTrash.findUnique({ where: { key: listingKey(listing) }, select: { id: true } })) {
        return NextResponse.json({ error: "trashed" }, { status: 409 });
    }

    const [agents, buyers, self] = await Promise.all([
        prisma.realtorAgent.findMany({ where: { active: true }, select: { id: true, name: true, telegramId: true } }),
        prisma.realtorBuyer.findMany({ where: { telegramChatId: { not: null } }, select: { id: true, name: true, telegramChatId: true } }),
        prisma.ausUser.findUnique({ where: { id: auth.uid }, select: { username: true, telegramId: true } }),
    ]);
    const elig = eligibleRecipients(agents, buyers, self ? { username: self.username, telegramId: self.telegramId } : null);
    const target = elig.find((x) => x.key === recipientKey);
    if (!target) return NextResponse.json({ error: "recipient_invalid" }, { status: 400 });

    const plan = buildSendPlan(listing as unknown as PlanListing, fields, photoIndexes);
    const ok = await sendListingSelection(target.chatId, plan);
    if (!ok) return NextResponse.json({ error: "send_failed" }, { status: 502 });

    // Hisobot uchun avtomatik yozuv — javobdan keyin, xatosi yuborishga ta'sir qilmaydi.
    const rec = parseRecipientKey(recipientKey);
    after(() =>
        logActivity({
            ausUserId: auth.uid,
            type: "SEND",
            listingId,
            buyerId: rec?.kind === "BUYER" ? rec.ref : null,
            recipientKind: rec?.kind ?? null,
            recipientRef: rec?.ref ?? null,
            meta: fields,
        }),
    );

    return NextResponse.json({ ok: true });
}
