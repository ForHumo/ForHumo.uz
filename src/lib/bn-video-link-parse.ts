// Qisqa video havolalari (bozornarxida.uz/12 → YouTube, aynan shu daqiqadan) — sof yordamchilar.
// DB'siz, shuning uchun vitest bilan sinaladi. Amaliy qism: src/lib/bn-video-links.ts.

export interface VideoMoment { seconds: number; title: string }
export interface ParsedVideo { videoId: string; moments: VideoMoment[] }

const ID = /^[A-Za-z0-9_-]{11}$/;

/** YouTube havolasidan 11 belgili video ID (va bo'lsa ?t= soniyasi). Boshqa saytlar → null. */
export function parseYouTubeUrl(raw: string): { videoId: string; seconds: number } | null {
    let u: URL;
    try { u = new URL(raw); } catch { return null; }
    if (u.protocol !== "https:" && u.protocol !== "http:") return null;
    const host = u.hostname.toLowerCase().replace(/^(www|m)\./, "");
    const parts = u.pathname.split("/").filter(Boolean);
    let id: string | null = null;
    if (host === "youtu.be") id = parts[0] ?? null;
    else if (host === "youtube.com") id = parts[0] === "watch" ? u.searchParams.get("v") : ["shorts", "live", "embed"].includes(parts[0]) ? parts[1] ?? null : null;
    if (!id || !ID.test(id)) return null;
    return { videoId: id, seconds: parseParam(u.searchParams.get("t") || u.searchParams.get("start") || "") };
}
// ?t=754, ?t=754s, ?t=12m34s
function parseParam(t: string): number {
    if (/^\d+s?$/.test(t)) return parseInt(t, 10);
    const m = t.match(/^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?$/);
    return m ? Number(m[1] || 0) * 3600 + Number(m[2] || 0) * 60 + Number(m[3] || 0) : 0;
}

/** "12:34" yoki "1:02:03" → soniya. Noto'g'ri bo'lsa null. */
export function parseTime(s: string): number | null {
    const m = s.match(/^(?:(\d{1,2}):)?(\d{1,3}):(\d{2})$/);
    if (!m) return null;
    const h = Number(m[1] || 0), min = Number(m[2]), sec = Number(m[3]);
    if (sec > 59 || (m[1] && min > 59)) return null;
    return h * 3600 + min * 60 + sec;
}

export function formatTime(sec: number): string {
    const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
    const ss = String(s).padStart(2, "0");
    return h ? `${h}:${String(m).padStart(2, "0")}:${ss}` : `${m}:${ss}`;
}

/** Xabar YouTube havolasi bilan boshlansa: har "12:34 Nom" qatori alohida moment. Qator bo'lmasa bitta moment. */
export function parseVideoMessage(text: string): ParsedVideo | null {
    const t = text.trim();
    const first = t.split(/\s/)[0];
    const yt = parseYouTubeUrl(first);
    if (!yt) return null;
    const moments: VideoMoment[] = [];
    let loose = "";
    for (const line of t.slice(first.length).split("\n").map((l) => l.trim()).filter(Boolean)) {
        const m = line.match(/^[([]?((?:\d{1,2}:)?\d{1,3}:\d{2})[)\]]?\s*[-–—.:]?\s*(.*)$/);
        const sec = m ? parseTime(m[1]) : null;
        if (m && sec !== null) moments.push({ seconds: sec, title: m[2].slice(0, 100) });
        else if (!moments.length) loose = `${loose} ${line}`.trim();
    }
    if (!moments.length) moments.push({ seconds: yt.seconds, title: loose.slice(0, 100) });
    return { videoId: yt.videoId, moments };
}

export function youtubeTarget(videoId: string, seconds: number): string {
    return `https://www.youtube.com/watch?v=${videoId}${seconds > 0 ? `&t=${seconds}s` : ""}`;
}

// Havola ko'rinishini oldindan yuklaydigan botlar — o'tish deb sanalmaydi.
export function isPreviewBot(ua: string): boolean {
    return /bot|crawl|spider|facebookexternalhit|whatsapp|preview|slurp|headless/i.test(ua);
}

/** "12" ko'rinishidagi yo'l → kod. Faqat 1..999999. */
export function parseCode(s: string): number | null {
    return /^[1-9]\d{0,5}$/.test(s) ? Number(s) : null;
}
