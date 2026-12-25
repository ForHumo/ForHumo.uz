// AUS Realtor — maosh/bonus sozlamasi (yagona qator). FAQAT admin.
// Stavkalar faqat YANGI sotuvlarga ta'sir qiladi (AusSale'da nusxasi saqlanadi).
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAusAdmin } from "@/lib/aus-session";
import { validatePayConfig } from "@/lib/aus-pay";
import { toPayConfig } from "@/lib/aus-report-data";

export async function GET() {
    const auth = await requireAusAdmin();
    if (auth instanceof NextResponse) return auth;
    const c = await prisma.ausPayConfig.upsert({ where: { id: "default" }, create: {}, update: {} });
    return NextResponse.json(toPayConfig(c));
}

export async function PUT(req: Request) {
    const auth = await requireAusAdmin();
    if (auth instanceof NextResponse) return auth;
    const data = validatePayConfig(await req.json().catch(() => null));
    if ("error" in data) return NextResponse.json(data, { status: 400 });
    const c = await prisma.ausPayConfig.upsert({ where: { id: "default" }, create: data, update: data });
    return NextResponse.json(toPayConfig(c));
}
