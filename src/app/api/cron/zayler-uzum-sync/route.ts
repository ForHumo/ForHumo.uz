// GET /api/cron/zayler-uzum-sync — kunlik: Uzum kabinetidagi yangi tovarlar do'konga tushadi, egaga xabar boradi.
import { NextResponse } from "next/server";
import { syncAndTell } from "@/lib/zayler/bot";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(req: Request) {
    const secret = process.env.CRON_SECRET;
    if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
    const r = await syncAndTell(true);
    return NextResponse.json({ added: r?.added.length ?? 0, total: r?.total ?? 0, error: r?.error ?? null }, { headers: { "Cache-Control": "no-store" } });
}
