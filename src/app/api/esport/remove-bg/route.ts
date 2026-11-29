import { NextResponse, after } from "next/server";
import { put } from "@vercel/blob";
import { resolveMobileProfileId } from "@/lib/auth-request";
import { prisma } from "@/lib/prisma";
import { aiGenerateImage } from "@/lib/ai";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

// POST /api/esport/remove-bg — mobil ilova (Bearer) rasm fonini olib tashlash.
// body { url, kind? } — url bizning Vercel Blob'imizdagi allaqachon yuklangan rasm.
// Gemini flash-image ("Nano Banana") kirish rasmni qabul qiladi — fonni olib, subyektni
// saqlaydi. Natija yana Blob'ga saqlanadi, yangi public URL qaytadi. Kalit yo'q/xato -> 5xx
// (mobil ilova asl rasmga qaytadi, karta buzilmaydi).

const PROMPT =
    "Remove the background from this image completely. Keep ONLY the main subject (the person, logo, mascot or object) fully intact with clean, sharp edges and natural colors. Put the subject on a fully transparent background. Do NOT crop, stylize, recolor, add text, or change the subject in any way. Return a clean PNG cutout with alpha transparency.";

const MAX_PER_DAY = 40;
const DAY_MS = 24 * 60 * 60 * 1000;

export async function POST(req: Request) {
    const profileId = await resolveMobileProfileId();
    if (!profileId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (!process.env.GEMINI_API_KEY) return NextResponse.json({ error: "ai_not_configured" }, { status: 503 });
    if (!process.env.BLOB_READ_WRITE_TOKEN) return NextResponse.json({ error: "storage_not_configured" }, { status: 503 });

    const body = await req.json().catch(() => ({}));
    const srcUrl = String(body?.url || "");
    const kind = String(body?.kind || "team").replace(/[^a-z0-9]/gi, "").slice(0, 20) || "team";

    // SSRF himoyasi — faqat o'z Vercel Blob hostimiz.
    let host = "";
    try { host = new URL(srcUrl).host; } catch { return NextResponse.json({ error: "invalid_url" }, { status: 400 }); }
    if (!host.endsWith(".blob.vercel-storage.com")) return NextResponse.json({ error: "invalid_host" }, { status: 400 });

    // Kunlik chegara (abuse/cost) — aiUsage kind="esport_removebg".
    const used = await prisma.aiUsage.count({
        where: { profileId, kind: "esport_removebg", createdAt: { gt: new Date(Date.now() - DAY_MS) } },
    }).catch(() => 0);
    if (used >= MAX_PER_DAY) return NextResponse.json({ error: `Kuniga ${MAX_PER_DAY} ta chegara. Ertaga urinib ko'ring.` }, { status: 429 });

    // Manba rasmni olib base64 ga
    let base64 = "", mime = "image/jpeg";
    try {
        const r = await fetch(srcUrl);
        if (!r.ok) return NextResponse.json({ error: "fetch_failed" }, { status: 400 });
        mime = r.headers.get("content-type") || "image/jpeg";
        if (!mime.startsWith("image/")) return NextResponse.json({ error: "not_image" }, { status: 400 });
        const ab = await r.arrayBuffer();
        if (ab.byteLength > 6 * 1024 * 1024) return NextResponse.json({ error: "too_large" }, { status: 413 });
        base64 = Buffer.from(ab).toString("base64");
    } catch { return NextResponse.json({ error: "fetch_failed" }, { status: 400 }); }

    const out = await aiGenerateImage(PROMPT, [{ mime, base64 }]);
    if (!out?.base64) return NextResponse.json({ error: "removebg_failed" }, { status: 502 });

    const buf = Buffer.from(out.base64, "base64");
    const outMime = out.mime || "image/png";
    const ext = outMime.includes("png") ? "png" : outMime.includes("webp") ? "webp" : "jpg";
    const filename = `esport/${kind}/nobg_${profileId}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}.${ext}`;
    const blob = await put(filename, buf, { access: "public", contentType: outMime, addRandomSuffix: true });

    after(() => prisma.aiUsage.create({ data: { profileId, kind: "esport_removebg" } }).catch(() => { }));

    return NextResponse.json({ url: blob.url });
}
