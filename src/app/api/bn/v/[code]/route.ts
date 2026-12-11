// bozornarxida.uz/<kod> → YouTube (middleware raqamli yo'lni shu yerga rewrite qiladi).
import { NextResponse, after } from "next/server";
import { prisma } from "@/lib/prisma";
import { isPreviewBot, parseCode, youtubeTarget } from "@/lib/bn-video-link-parse";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const HOME = "https://www.bozornarxida.uz/";

export async function GET(req: Request, ctx: { params: Promise<{ code: string }> }) {
    const code = parseCode((await ctx.params).code);
    // Baza ishlamasa ham odam xato sahifani emas, saytni ko'rsin.
    const row = code ? await prisma.bnVideoLink.findUnique({ where: { code } }).catch((e) => { console.error("[bn-v]", e); return null; }) : null;
    if (row && !isPreviewBot(req.headers.get("user-agent") || "")) {
        after(() => prisma.bnVideoLink.update({ where: { code: row.code }, data: { clicks: { increment: 1 } } }).catch((e) => console.error("[bn-v]", e)));
    }
    // 302 + no-store: manzil keyin o'zgarishi mumkin.
    return NextResponse.redirect(row ? youtubeTarget(row.videoId, row.seconds) : HOME, { status: 302, headers: { "Cache-Control": "no-store" } });
}
