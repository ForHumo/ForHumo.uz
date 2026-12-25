// GET /api/cron/aus-trash-purge — kunlik. Chiqitdonda 90 kundan oshgan e'lonlarni butunlay o'chiradi.
// Himoya: CRON_SECRET (Vercel cron uni o'zi yuboradi; x-vercel-cron sarlavhasini esa har kim yoza oladi).
import { NextResponse } from "next/server";
import { purgeExpiredTrash } from "@/lib/aus-trash-data";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(req: Request) {
    const secret = process.env.CRON_SECRET;
    if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) {
        return NextResponse.json({ error: "unauthorized" }, { status: 401 });
    }
    return NextResponse.json(await purgeExpiredTrash(), { headers: { "Cache-Control": "no-store" } });
}
