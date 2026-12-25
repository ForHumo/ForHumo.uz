// AUS Realtor — admin: foydalanuvchilar ro'yxati + yangi yaratish.
// Admin login+parol beradi (parol javobda BIR MARTA qaytadi, hash saqlanadi). O'z-o'zidan ro'yxatdan o'tish YO'Q.
import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { randomBytes } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { requireAusAdmin } from "@/lib/aus-session";
import { hashPassword, normalizeUsername } from "@/lib/aus-auth";
import { normalizeRecruiter, userFieldError } from "@/lib/aus-users";

const PRESET_ROLES = ["manager", "dealer", "admin", "client_manager", "deal_realtor"];
// Maxsus (custom) rol: harf (shu jumladan o'zbek), raqam, bo'sh joy, _ - ; 2-32 belgi.
const ROLE_RE = /^[\p{L}\p{N} _-]{2,32}$/u;

export async function GET() {
    const auth = await requireAusAdmin();
    if (auth instanceof NextResponse) return auth;

    const items = await prisma.ausUser.findMany({
        orderBy: { createdAt: "asc" },
        select: { id: true, username: true, role: true, humoId: true, telegramId: true, active: true, createdAt: true, recruitedById: true },
    });
    return NextResponse.json({ items, me: auth.uid });
}

export async function POST(req: NextRequest) {
    const auth = await requireAusAdmin();
    if (auth instanceof NextResponse) return auth;

    let body: unknown;
    try {
        body = await req.json();
    } catch {
        return NextResponse.json({ error: "invalid" }, { status: 400 });
    }
    const b = (body ?? {}) as Record<string, unknown>;
    const username = normalizeUsername(b.username);
    const humoId = (typeof b.humoId === "string" ? b.humoId : "").trim().toUpperCase();
    const rawRole = (typeof b.role === "string" ? b.role : "manager").trim();
    // Preset rollar slug sifatida saqlanadi (kichik harf); custom rol yozilganidek saqlanadi.
    const role = PRESET_ROLES.includes(rawRole.toLowerCase()) ? rawRole.toLowerCase() : rawRole;
    const telegramId = typeof b.telegramId === "string" && b.telegramId.trim() ? b.telegramId.trim() : null;
    const givenPass = typeof b.password === "string" ? b.password : "";

    if (!username) return NextResponse.json({ error: "username_invalid" }, { status: 400 });
    if (!/^UZ\d{7}$/.test(humoId)) return NextResponse.json({ error: "humoid_invalid" }, { status: 400 });
    const fieldErr = userFieldError(b);
    if (fieldErr) return NextResponse.json({ error: fieldErr }, { status: 400 });
    if (!ROLE_RE.test(role)) return NextResponse.json({ error: "role_invalid" }, { status: 400 });

    const dup = await prisma.ausUser.findUnique({ where: { username }, select: { id: true } });
    if (dup) return NextResponse.json({ error: "username_taken" }, { status: 409 });

    // Taklifchi (kim ishga oldi) — faqat mavjud AusUser id'si. Yangi xodim hali id'siz → o'ziga taklif imkonsiz.
    const existing = await prisma.ausUser.findMany({ select: { id: true } });
    const recruitedById = normalizeRecruiter(b.recruitedById, existing.map((e) => e.id));

    const generated = !givenPass;
    const password = givenPass || randomBytes(12).toString("base64url");
    const user = await prisma.ausUser.create({
        data: { username, passwordHash: hashPassword(password), role, humoId, telegramId, active: true, createdBy: auth.username, recruitedById },
        select: { id: true, username: true, role: true, humoId: true, telegramId: true, active: true },
    }).catch((e: unknown) => {
        // Ikki admin bir vaqtda bir xil username yaratsa
        if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") return null;
        throw e;
    });
    if (!user) return NextResponse.json({ error: "username_taken" }, { status: 409 });

    // Parol javobda BIR MARTA — admin yangi foydalanuvchiga beradi (keyin ko'rsatilmaydi)
    return NextResponse.json({ ok: true, user, password, generated });
}
