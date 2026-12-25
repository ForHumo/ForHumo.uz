// AUS Realtor — davr faoliyati: kunma-kun trend + ishchi bo'yicha jamlanma. HAMMAGA ochiq (requireAusAuth).
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAusAuth } from "@/lib/aus-session";
import { periodRange } from "@/lib/aus-pay";
import { dateWhere } from "@/lib/aus-report-data";
import { activityByDay, aggregateActivity } from "@/lib/aus-activity";
import { compactTrend } from "@/lib/aus-report-rows";

export async function GET(req: Request) {
    const auth = await requireAusAuth();
    if (auth instanceof NextResponse) return auth;

    const range = periodRange(new URL(req.url).searchParams.get("period") ?? "month");
    const rows = await prisma.ausActivity.findMany({
        where: { createdAt: dateWhere(range) },
        select: { ausUserId: true, type: true, createdAt: true },
        orderBy: { createdAt: "asc" },
    });
    // "Hammasi" birinchi yozuvdan boshlanadi; hali kelmagan kunlar chizilmaydi.
    const start = range.start ?? rows[0]?.createdAt ?? null;
    const end = new Date(Math.min(range.end.getTime(), Date.now()));
    const trend = start && rows.length ? compactTrend(activityByDay(rows, start, end)) : [];
    return NextResponse.json({ period: range.key, trend, byWorker: aggregateActivity(rows) });
}
