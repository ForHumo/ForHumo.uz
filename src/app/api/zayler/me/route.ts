// Zayler Mini App: foydalanuvchi boshqaruvga kira oladimi.
import { NextResponse } from "next/server";
import { isAdmin } from "@/lib/zayler/admin";
import { fail, userOf } from "@/lib/zayler/api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
    const u = userOf(req);
    return u ? NextResponse.json({ admin: await isAdmin(u.id) }) : fail("auth", 401);
}
