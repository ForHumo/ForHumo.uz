// AUS Realtor sessiya qatlami — 2 qulf tekshiruvi (faqat server).
// Qulf 1: aus_session cookie (login+parol bilan berilgan, imzolangan) + AusUser faol.
// Qulf 2: For Humo Google sessiyasidagi humoId == AusUser.humoId.
// belis-auth.ts naqshi (requireX → AusAuthCtx | NextResponse).

import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { AUS_COOKIE, passwordStamp, verifyAusToken } from "@/lib/aus-auth";

export interface AusAuthCtx {
    uid: string;
    username: string;
    role: string;        // manager | dealer | admin
    humoId: string;
    isAdmin: boolean;
    image?: string | null; // For Humo profil rasmi (faqat getAusAuth to'ldiradi)
}

/** Faqat QULF 1: aus_session cookie + AusUser faol. Humo ID tekshirmaydi.
 *  Layout redirect qarori uchun (cookie yo'q → login; cookie bor, Humo ID yo'q → humoid qadami). */
export async function getAusCookieUser(): Promise<AusAuthCtx | null> {
    const store = await cookies();
    const token = store.get(AUS_COOKIE)?.value;
    if (!token) return null;
    const payload = verifyAusToken(token);
    if (!payload) return null;
    const user = await prisma.ausUser.findUnique({
        where: { id: payload.uid },
        select: { id: true, username: true, role: true, humoId: true, active: true, passwordHash: true },
    });
    if (!user || !user.active || user.humoId !== payload.humoId) return null;
    if (payload.pv && payload.pv !== passwordStamp(user.passwordHash)) return null; // parol almashgan
    return { uid: user.id, username: user.username, role: user.role, humoId: user.humoId, isAdmin: user.role === "admin" };
}

/** Ikkala qulf: cookie (qulf 1) + For Humo Humo ID mosligi (qulf 2). Biror qulf yiqilsa null. */
export async function getAusAuth(): Promise<AusAuthCtx | null> {
    const ctx = await getAusCookieUser();
    if (!ctx) return null;
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) return null;
    const profile = await prisma.userProfile.findUnique({
        where: { email: session.user.email },
        select: { humoId: true, image: true },
    });
    if (!profile?.humoId || profile.humoId !== ctx.humoId) return null;
    return { ...ctx, image: profile.image ?? session.user.image ?? null };
}

/** API route guard — 2 qulf. Yiqilsa 401. */
export async function requireAusAuth(): Promise<AusAuthCtx | NextResponse> {
    const ctx = await getAusAuth();
    if (!ctx) return NextResponse.json({ error: "auth_required" }, { status: 401 });
    return ctx;
}

/** API route guard — 2 qulf + admin roli. Yiqilsa 401/403. */
export async function requireAusAdmin(): Promise<AusAuthCtx | NextResponse> {
    const ctx = await getAusAuth();
    if (!ctx) return NextResponse.json({ error: "auth_required" }, { status: 401 });
    if (!ctx.isAdmin) return NextResponse.json({ error: "forbidden" }, { status: 403 });
    return ctx;
}
