// Qisqa video havolasining QR kodi (PNG) — videoga qo'yish uchun.
import { NextResponse } from "next/server";
import QRCode from "qrcode";
import { prisma } from "@/lib/prisma";
import { parseCode } from "@/lib/bn-video-link-parse";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(_req: Request, ctx: { params: Promise<{ code: string }> }) {
    const code = parseCode((await ctx.params).code);
    const row = code ? await prisma.bnVideoLink.findUnique({ where: { code }, select: { code: true } }) : null;
    if (!row) return NextResponse.json({ error: "not_found" }, { status: 404 });
    const png = await QRCode.toBuffer(`https://bozornarxida.uz/${row.code}`, { errorCorrectionLevel: "Q", margin: 3, width: 1024 });
    return new Response(new Uint8Array(png), {
        headers: { "Content-Type": "image/png", "Cache-Control": "public, max-age=86400", "Content-Disposition": `inline; filename="bn-qr-${row.code}.png"` },
    });
}
