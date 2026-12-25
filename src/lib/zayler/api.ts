// Zayler Mini App API — umumiy kirish tekshiruvi.
import { NextResponse } from "next/server";
import { TOKEN } from "@/lib/uzum-bot/tg";
import { isAdmin } from "./admin";
import { verifyInitData, type TgWebUser } from "./initdata";

export const fail = (error: string, status = 400) => NextResponse.json({ error }, { status });
export const userOf = (req: Request): TgWebUser | null => verifyInitData(req.headers.get("x-telegram-init-data"), TOKEN());

/** Boshqaruv so'rovlari: ruxsat bo'lmasa javob, bo'lsa null. */
export async function adminOf(req: Request): Promise<NextResponse | null> {
    const u = userOf(req);
    if (!u) return fail("auth", 401);
    return (await isAdmin(u.id)) ? null : fail("forbidden", 403);
}
