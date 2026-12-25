// AUS Realtor — oylik maoshni "To'landi" deb belgilash ([id] = AusUser.id). FAQAT admin.
// Bu faqat BELGI — pul o'tkazilmaydi. Summa serverda hisoblanadi va snapshot bo'lib qotadi.
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { tashkentInstant } from "@/lib/aus-date";
import { requireAusAdmin } from "@/lib/aus-session";
import { loadPayouts } from "@/lib/aus-report-data";
import { isMonthKey } from "@/lib/aus-pay";

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
    const auth = await requireAusAdmin();
    if (auth instanceof NextResponse) return auth;

    const { id } = await params;
    const body = (await req.json().catch(() => null)) as { periodKey?: unknown; uid?: unknown } | null;
    const periodKey = typeof body?.periodKey === "string" ? body.periodKey : "";
    if (!isMonthKey(periodKey) || (body?.uid !== undefined && body.uid !== id)) {
        return NextResponse.json({ error: "invalid" }, { status: 400 });
    }

    const { range, rows } = await loadPayouts(periodKey);
    if (tashkentInstant(range.start!).getTime() > Date.now()) return NextResponse.json({ error: "period_future" }, { status: 400 });
    const row = rows.find((r) => r.uid === id);
    if (!row) return NextResponse.json({ error: "not_found" }, { status: 404 });
    if (row.status === "PAID") return NextResponse.json({ error: "already_paid" }, { status: 409 });

    const snapshot = { base: row.base, commission: row.commission, bonus: row.bonus, total: row.total, currency: row.currency };
    // Avval PENDING yozuv (unique: xodim+oy), so'ng CAS: ikki parallel bosishdan faqat bittasi PAID qiladi.
    const [, marked] = await prisma.$transaction([
        prisma.ausPayout.upsert({
            where: { ausUserId_periodKey: { ausUserId: id, periodKey } },
            create: { ausUserId: id, periodKey, periodStart: range.start!, periodEnd: range.end, ...snapshot },
            update: {},
        }),
        prisma.ausPayout.updateMany({
            where: { ausUserId: id, periodKey, status: "PENDING" },
            data: { ...snapshot, status: "PAID", paidAt: new Date(), paidBy: auth.username },
        }),
    ]);
    if (marked.count === 0) return NextResponse.json({ error: "already_paid" }, { status: 409 });
    return NextResponse.json({ ok: true });
}
