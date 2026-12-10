// Bozor Narxida kanali — navbatdagi bitta postni chiqaradi.
// vercel.json'da 5 ta KUNLIK cron (Hobby: faqat kunlik jadval ishlaydi):
// /9 /12 /15 /18 /21 — Toshkent soati (UTC 04/07/10/13/16).

import { NextResponse } from "next/server";
import { runSlot } from "@/lib/bn-channel-agent";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(req: Request, { params }: { params: Promise<{ slot: string }> }) {
    const auth = req.headers.get("authorization");
    if (process.env.CRON_SECRET && auth !== `Bearer ${process.env.CRON_SECRET}`) {
        return NextResponse.json({ error: "unauthorized" }, { status: 401 });
    }
    const { slot } = await params;
    const n = Number(slot);
    try {
        return NextResponse.json(await runSlot(Number.isFinite(n) ? n : 0));
    } catch (e) {
        console.error("[bn-channel-post]", e);
        return NextResponse.json({ ok: false, error: String(e).slice(0, 200) }, { status: 500 });
    }
}
