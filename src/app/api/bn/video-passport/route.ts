import { NextResponse } from "next/server";
import { passportSecret, ingestReelFromMontaj, type VideoPassport } from "@/lib/bn-channel-agent";

// Montaj sessiyasi (scripts/bn-push-reel.mjs) chaqiradi: video + muqova blob'ga yuklangan,
// bu yerga {videoUrl, coverUrl, passport} keladi. Maxfiy kalit bot tokenidan hosil bo'ladi
// (alohida env YO'Q) — scripts/bn-push-reel.mjs aynan shu formula bilan hisoblaydi.
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const MAX_VIDEO = 55 * 1024 * 1024; // ~55 MB (Telegram sendVideo ≈ 50 MB chegarasi)

export async function POST(req: Request): Promise<NextResponse> {
    const secret = passportSecret();
    if (!secret) return NextResponse.json({ ok: false, error: "bot_not_configured" }, { status: 503 });
    if ((req.headers.get("x-bn-secret") || "") !== secret) {
        return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
    }

    let body: { videoUrl?: string; coverUrl?: string | null; passport?: VideoPassport };
    try { body = await req.json(); } catch { return NextResponse.json({ ok: false, error: "bad_json" }, { status: 400 }); }
    const { videoUrl, coverUrl, passport } = body;
    if (!videoUrl || !passport || (!passport.transcript && !passport.facts)) {
        return NextResponse.json({ ok: false, error: "videoUrl va passport (transcript/facts) shart" }, { status: 400 });
    }

    let videoBuffer: Buffer;
    let coverBuffer: Buffer | null = null;
    try {
        const vr = await fetch(videoUrl);
        if (!vr.ok) return NextResponse.json({ ok: false, error: `video olinmadi (${vr.status})` }, { status: 400 });
        videoBuffer = Buffer.from(await vr.arrayBuffer());
        if (videoBuffer.length > MAX_VIDEO) {
            return NextResponse.json({ ok: false, error: `video juda katta (${Math.round(videoBuffer.length / 1048576)} MB > 50 MB)` }, { status: 400 });
        }
        if (coverUrl) {
            const cr = await fetch(coverUrl);
            if (cr.ok) coverBuffer = Buffer.from(await cr.arrayBuffer());
        }
    } catch (e) {
        return NextResponse.json({ ok: false, error: String(e).slice(0, 200) }, { status: 502 });
    }

    const res = await ingestReelFromMontaj({ videoBuffer, coverBuffer, passport, videoFilename: `${passport.slug || "reel"}.mp4` });

    // Muvaffaqiyatda blob'ni tozalaymiz (bayt Telegram'ga o'tdi — endi kerak emas).
    if (res.ok) {
        try {
            const { del } = await import("@vercel/blob");
            await del([videoUrl, ...(coverUrl ? [coverUrl] : [])]);
        } catch { /* best-effort */ }
    }

    return NextResponse.json(res, { status: res.ok ? 200 : 500 });
}
