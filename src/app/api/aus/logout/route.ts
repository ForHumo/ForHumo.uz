// AUS Realtor — chiqish: aus_session cookie o'chiriladi.
import { NextResponse } from "next/server";
import { AUS_COOKIE } from "@/lib/aus-auth";

export async function POST() {
    const res = NextResponse.json({ ok: true });
    res.cookies.set(AUS_COOKIE, "", {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        path: "/",
        maxAge: 0,
    });
    return res;
}
