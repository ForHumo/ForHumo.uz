// GET /api/cron/huquq-evidence-expire — kunlik. Muddati o'tgan Huquqim dalillarini butunlay o'chiradi
// (yozilayotganiga tegmaydi). Himoya: Vercel cron yoki CRON_SECRET. MAXFIYLIK: console.* yo'q.
import { NextResponse } from "next/server";
import { purgeExpired } from "@/lib/huquq-evidence-service";
import { evStore } from "@/lib/huquq-evidence-http";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  const isVercelCron = req.headers.get("x-vercel-cron") != null;
  if (!isVercelCron && (!secret || req.headers.get("authorization") !== `Bearer ${secret}`)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  return NextResponse.json(await purgeExpired(evStore), { headers: { "Cache-Control": "no-store" } });
}
