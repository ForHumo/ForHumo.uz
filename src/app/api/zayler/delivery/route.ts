// Zayler Mini App: POST {lat,lng} — kuryer masofasi va imzolangan narx.
import { NextResponse } from "next/server";
import { TOKEN } from "@/lib/uzum-bot/tg";
import { fail, userOf } from "@/lib/zayler/api";
import { quoteTo, signQuote } from "@/lib/zayler/delivery";
import { inUzbekistan } from "@/lib/zayler/order";
import { getTariff } from "@/lib/zayler/shop";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 20;

export async function POST(req: Request) {
    if (!userOf(req)) return fail("auth", 401);
    const p = (await req.json().catch(() => null)) as { lat?: unknown; lng?: unknown } | null;
    if (!inUzbekistan(p?.lat, p?.lng)) return fail("bad_location");
    const at = { lat: p!.lat as number, lng: p!.lng as number };
    const q = await quoteTo(at, await getTariff());
    return NextResponse.json(q ? { ...q, quote: signQuote(q, at, TOKEN()!) } : { far: true });
}
