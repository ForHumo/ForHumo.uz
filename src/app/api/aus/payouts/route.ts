// AUS Realtor — oylik maoshlar (baza + komissiya + bonus, so'mda). FAQAT admin.
import { NextResponse } from "next/server";
import { tashkentInstant } from "@/lib/aus-date";
import { requireAusAdmin } from "@/lib/aus-session";
import { loadPayouts } from "@/lib/aus-report-data";
import { isMonthKey } from "@/lib/aus-pay";

export async function GET(req: Request) {
    const auth = await requireAusAdmin();
    if (auth instanceof NextResponse) return auth;
    const period = new URL(req.url).searchParams.get("period") ?? "";
    if (!isMonthKey(period)) return NextResponse.json({ error: "period_invalid" }, { status: 400 });

    const { range, rate, rows } = await loadPayouts(period);
    return NextResponse.json({ period: range.key, rate, ended: tashkentInstant(range.end).getTime() < Date.now(), rows });
}
