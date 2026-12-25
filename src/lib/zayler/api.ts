// Zayler Mini App API — umumiy kirish tekshiruvi.
import { NextResponse } from "next/server";
import { TOKEN } from "@/lib/uzum-bot/tg";
import { verifyInitData, type TgWebUser } from "./initdata";

export const fail = (error: string, status = 400) => NextResponse.json({ error }, { status });
export const userOf = (req: Request): TgWebUser | null => verifyInitData(req.headers.get("x-telegram-init-data"), TOKEN());
