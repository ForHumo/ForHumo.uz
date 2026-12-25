// AUS Realtor — yopilgan sotuvlar. Kiritish/ro'yxat FAQAT admin (founder) — requireAusAdmin.
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAusAdmin } from "@/lib/aus-session";
import { validateSaleInput, buildSaleData } from "@/lib/aus-sales";
import { loadPayConfig } from "@/lib/aus-report-data";

export async function GET() {
    const auth = await requireAusAdmin();
    if (auth instanceof NextResponse) return auth;

    const sales = await prisma.ausSale.findMany({ orderBy: { soldAt: "desc" }, take: 500 });
    return NextResponse.json({ sales });
}

export async function POST(req: Request) {
    const auth = await requireAusAdmin();
    if (auth instanceof NextResponse) return auth;

    let body: unknown;
    try {
        body = await req.json();
    } catch {
        return NextResponse.json({ error: "invalid_body" }, { status: 400 });
    }

    const parsed = validateSaleInput(body);
    if ("error" in parsed) return NextResponse.json({ error: parsed.error }, { status: 400 });

    // Mijoz rieltorining (buyerAgent) taklifchisi — +1% shundan. Mavjudligini ham tekshiradi.
    const buyerAgent = await prisma.ausUser.findUnique({
        where: { id: parsed.buyerAgentId },
        select: { recruitedById: true },
    });
    if (!buyerAgent) return NextResponse.json({ error: "buyer_not_found" }, { status: 400 });

    if (parsed.listerAgentId && !(await prisma.ausUser.findUnique({ where: { id: parsed.listerAgentId }, select: { id: true } }))) {
        return NextResponse.json({ error: "lister_not_found" }, { status: 400 });
    }

    const cfg = await loadPayConfig();
    const data = buildSaleData(parsed, buyerAgent.recruitedById, auth.username, {
        buyer: cfg.buyerRate,
        lister: cfg.listerRate,
        recruiter: cfg.recruiterRate,
    });
    const sale = await prisma.ausSale.create({ data });
    return NextResponse.json({ sale }, { status: 201 });
}
