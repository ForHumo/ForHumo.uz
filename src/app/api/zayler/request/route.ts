// Zayler Mini App: do'konda yo'q qismni so'rash → tasdiqlovchiga xabar. Bir odam 10 daqiqada 3 tagacha.
import { NextResponse } from "next/server";
import { fail, userOf } from "@/lib/zayler/api";
import { OWNER_ID } from "@/lib/uzum-bot/access";
import { esc, say } from "@/lib/uzum-bot/tg";
import { CONFIRMER_ID } from "@/lib/zayler/shop";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const recent = new Map<number, number[]>(); // instansiya ichida; oddiy spam uchun yetarli

export async function POST(req: Request) {
    const u = userOf(req);
    if (!u) return fail("auth", 401);
    const b = (await req.json().catch(() => null)) as { text?: unknown; car?: unknown } | null;
    const text = typeof b?.text === "string" ? b.text.trim().slice(0, 300) : "";
    if (text.length < 2) return fail("bad_request");
    const now = Date.now(), mine = (recent.get(u.id) ?? []).filter((t) => now - t < 600_000);
    if (mine.length >= 3) return fail("too_many", 429);
    recent.set(u.id, [...mine, now]);
    const who = u.username ? `@${esc(u.username)}` : `<a href="tg://user?id=${u.id}">${esc(u.first_name ?? "Mijoz")}</a>`;
    const msg = `🔎 <b>Qism so'rovi</b>\n${esc(text)}${typeof b?.car === "string" && b.car ? `\n🚗 ${esc(b.car.slice(0, 60))}` : ""}\n👤 ${who}`;
    for (const id of [CONFIRMER_ID, OWNER_ID]) if ((await say(id, msg)).ok) return NextResponse.json({ ok: true });
    return fail("notify_failed", 502);
}
