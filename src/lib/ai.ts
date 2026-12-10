// Gemini (Google Generative AI) — REST orqali (SDK shart emas, serverless'da ishlaydi)
// Kalit: GEMINI_API_KEY (Google AI Studio'dan bepul). Model: GEMINI_MODEL (default gemini-2.0-flash)

const GEMINI_KEY = process.env.GEMINI_API_KEY;
// Kuchli, kam-xato model (rasm/mahsulot aniqlash + chuqur javob uchun). flash-lite juda sayoz edi.
const GEMINI_MODEL = process.env.GEMINI_MODEL || "gemini-3.8-flash";
const EMBED_MODEL = process.env.GEMINI_EMBED_MODEL || "gemini-embedding-001";

export const EMBED_DIM = 768;   // outputDimensionality (NexusPostEmbedding vector(768) bilan mos)

export function aiAvailable() { return !!GEMINI_KEY; }

// Matnni embedding vektoriga (768 o'lcham) aylantiradi. Kalit yo'q / xato → null (fail-safe).
export async function aiEmbed(text: string): Promise<number[] | null> {
    if (!GEMINI_KEY) return null;
    const clean = (text || "").trim().slice(0, 8000);
    if (!clean) return null;
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${EMBED_MODEL}:embedContent?key=${GEMINI_KEY}`;
    const body = { model: `models/${EMBED_MODEL}`, content: { parts: [{ text: clean }] }, outputDimensionality: EMBED_DIM };
    try {
        for (let attempt = 0; attempt < 3; attempt++) {
            const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
            if (res.ok) {
                const data = await res.json();
                const values: number[] | undefined = data?.embedding?.values;
                return Array.isArray(values) && values.length ? values : null;
            }
            if (res.status === 503 || res.status === 429) { await new Promise(r => setTimeout(r, 700 * (attempt + 1))); continue; }
            return null;
        }
    } catch { /* tarmoq xatosi */ }
    return null;
}

type Part = { text: string } | { inline_data: { mime_type: string; data: string } } | { file_data: { mime_type: string; file_uri: string } };

interface GenOpts { system?: string; json?: boolean; temperature?: number; search?: boolean }

type Content = { role?: "user" | "model"; parts: Part[] };

async function callGemini(contents: Content[], opts: GenOpts = {}): Promise<string> {
    if (!GEMINI_KEY) throw new Error("AI_NO_KEY");
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${GEMINI_KEY}`;
    const body: Record<string, unknown> = {
        contents,
        generationConfig: {
            temperature: opts.temperature ?? 0.7,
            // ⚠️ google_search grounding JSON bilan birlashmaydi — search bo'lsa json'ni o'tkazamiz
            ...(opts.json && !opts.search ? { responseMimeType: "application/json" } : {}),
        },
    };
    // Web-qidiruv grounding (Saytlardan qidirish) — dolzarb/faktik ma'lumot uchun
    if (opts.search) body.tools = [{ google_search: {} }];
    if (opts.system) body.systemInstruction = { parts: [{ text: opts.system }] };

    // 503/429 (vaqtinchalik yuklama) — qisqa kutib qayta urinish
    let lastErr = "AI_ERR";
    for (let attempt = 0; attempt < 3; attempt++) {
        const res = await fetch(url, {
            method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
        });
        if (res.ok) {
            const data = await res.json();
            return data?.candidates?.[0]?.content?.parts?.[0]?.text ?? "";
        }
        lastErr = `AI_ERR ${res.status}`;
        if (res.status === 503 || res.status === 429) {
            await new Promise(r => setTimeout(r, 700 * (attempt + 1)));
            continue;
        }
        const t = await res.text().catch(() => "");
        throw new Error(`AI_ERR ${res.status}: ${t.slice(0, 300)}`);
    }
    throw new Error(`${lastErr} — model band, birozdan keyin urinib ko'ring`);
}

async function generate(parts: Part[], opts: GenOpts = {}): Promise<string> {
    return callGemini([{ parts }], opts);
}

export async function aiText(prompt: string, opts: GenOpts = {}): Promise<string> {
    return generate([{ text: prompt }], opts);
}

// Ko'p-turli suhbat (chat) + JSON javob
export interface ChatMsg { role: "user" | "model"; text: string }
export async function aiChatJSON<T>(messages: ChatMsg[], opts: GenOpts = {}): Promise<T | null> {
    const contents: Content[] = messages.map(m => ({ role: m.role, parts: [{ text: m.text }] }));
    const txt = await callGemini(contents, { ...opts, json: true });
    return parseJson<T>(txt);
}

// Ko'p-turli suhbat (chat) + oddiy matn javob (system prompt bilan)
export async function aiChat(messages: ChatMsg[], opts: GenOpts = {}): Promise<string> {
    const contents: Content[] = messages.map(m => ({ role: m.role, parts: [{ text: m.text }] }));
    return callGemini(contents, opts);
}

function parseJson<T>(txt: string): T | null {
    try { return JSON.parse(txt) as T; } catch { /* try extract */ }
    const m = txt.match(/\{[\s\S]*\}|\[[\s\S]*\]/);
    if (m) { try { return JSON.parse(m[0]) as T; } catch { /* noop */ } }
    return null;
}

export async function aiJSON<T>(prompt: string, opts: GenOpts = {}): Promise<T | null> {
    const txt = await generate([{ text: prompt }], { ...opts, json: true });
    return parseJson<T>(txt);
}

// Rasmni URL'dan olib, Gemini inline formatiga (base64) o'tkazadi
export async function fetchImageInline(url: string): Promise<{ mime_type: string; data: string } | null> {
    try {
        const r = await fetch(url);
        if (!r.ok) return null;
        const mime = r.headers.get("content-type") || "image/jpeg";
        if (!mime.startsWith("image/")) return null;
        const buf = Buffer.from(await r.arrayBuffer());
        if (buf.length > 4_000_000) return null; // juda katta rasmni o'tkazib yuboramiz
        return { mime_type: mime, data: buf.toString("base64") };
    } catch { return null; }
}

// Vision + JSON: rasm (ixtiyoriy) + matn → JSON
export async function aiVisionJSON<T>(prompt: string, imageUrl: string | null, opts: GenOpts = {}): Promise<T | null> {
    const parts: Part[] = [{ text: prompt }];
    if (imageUrl) {
        const img = await fetchImageInline(imageUrl);
        if (img) parts.push({ inline_data: img });
    }
    const txt = await generate(parts, { ...opts, json: true });
    return parseJson<T>(txt);
}

// Vision: inline rasm(lar) (base64) + matn → xom javob. URL fetch yo'q (maxfiy oqimlar uchun).
export async function aiVisionInline(prompt: string, images: { mime_type: string; data: string }[], opts: GenOpts = {}): Promise<string> {
    const parts: Part[] = [{ text: prompt }, ...images.map(img => ({ inline_data: img }))];
    return generate(parts, opts);
}

// Faylni (PDF/rasm) URL'dan olib Gemini inline formatiga o'tkazadi (document understanding).
export async function fetchFileInline(url: string, maxBytes = 15_000_000): Promise<{ mime_type: string; data: string } | null> {
    try {
        const r = await fetch(url);
        if (!r.ok) return null;
        const mime = r.headers.get("content-type") || "application/octet-stream";
        const buf = Buffer.from(await r.arrayBuffer());
        if (buf.length > maxBytes) return null;   // juda katta fayl — o'tkazib yuboramiz
        return { mime_type: mime, data: buf.toString("base64") };
    } catch { return null; }
}

// Fayl (PDF/rasm) + matn → matn javob. AI hujjatni o'qib javob beradi.
// Fayl olinmasa yoki xato bo'lsa — faqat matn bilan javob (fail-safe).
export async function aiAnalyzeFile(prompt: string, fileUrl: string, opts: GenOpts = {}): Promise<string> {
    const parts: Part[] = [{ text: prompt }];
    const file = await fetchFileInline(fileUrl);
    if (file) parts.push({ inline_data: file });
    return generate(parts, opts);
}

// BIR NECHTA fayl (rasm/PDF) + matn → matn javob. Har fayl inline yuboriladi (max 6).
export async function aiAnalyzeMulti(prompt: string, fileUrls: string[], opts: GenOpts = {}): Promise<string> {
    const parts: Part[] = [{ text: prompt }];
    for (const url of fileUrls.slice(0, 6)) {
        const file = await fetchFileInline(url);
        if (file) parts.push({ inline_data: file });
    }
    return generate(parts, opts);
}

/**
 * Gemini bilan rasm YARATISH (Gen Pic) — gemini-2.5-flash-image ("Nano Banana").
 * Matn prompt (+ ixtiyoriy kiritiladigan rasmlar) → rasm (base64). Rasm(lar) berilsa model
 * ularni manba/uslub sifatida ishlatadi (tahrir/kompozitsiya). Kalit yo'q / xato → null.
 */
export async function aiGenerateImage(
    prompt: string,
    images?: { mime: string; base64: string }[],
): Promise<{ mime: string; base64: string } | null> {
    if (!GEMINI_KEY) return null;
    const model = "gemini-2.5-flash-image";
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${GEMINI_KEY}`;
    try {
        const reqParts: Record<string, unknown>[] = [{ text: prompt }];
        for (const im of images ?? []) {
            if (im?.base64) reqParts.push({ inline_data: { mime_type: im.mime || "image/jpeg", data: im.base64 } });
        }
        const res = await fetch(url, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                contents: [{ parts: reqParts }],
                generationConfig: { responseModalities: ["TEXT", "IMAGE"] },
            }),
        });
        if (!res.ok) {
            console.error("[aiGenerateImage]", res.status, (await res.text().catch(() => "")).slice(0, 200));
            return null;
        }
        const data = await res.json();
        const parts = data?.candidates?.[0]?.content?.parts ?? [];
        for (const p of parts) {
            const inline = p?.inlineData ?? p?.inline_data;
            if (inline?.data) return { mime: inline.mimeType || inline.mime_type || "image/png", base64: inline.data };
        }
        return null;
    } catch (e) {
        console.error("[aiGenerateImage]", e);
        return null;
    }
}

/**
 * Gemini bilan audio transkribatsiya. Kirish: OGG/Opus/WAV/MP3 buffer.
 * Til: auto-detect (Gemini o'zi aniqlaydi), o'zbek/rus/ingliz uchun aniq ishlaydi.
 * Kalit yo'q yoki xato → null (fail-safe).
 */
export async function aiTranscribeAudio(
    buffer: Buffer,
    mimeType: string,
    opts: { language?: "uz" | "ru" | "en" | "auto" } = {},
): Promise<string | null> {
    if (!GEMINI_KEY) return null;
    if (buffer.length > 15_000_000) return null;  // 15 MB limiti (Gemini 20 MB, xavfsiz zaxira)

    const lang = opts.language ?? "auto";
    const prompt = lang === "uz"
        ? "Transcribe this audio in Uzbek (Latin script). Only the transcript, no extra text."
        : lang === "ru"
        ? "Transcribe this audio in Russian. Only the transcript, no extra text."
        : lang === "en"
        ? "Transcribe this audio in English. Only the transcript."
        : "Transcribe this audio verbatim. Detect the language (Uzbek/Russian/English) and transcribe in that language's script. Only the transcript, no extra text or translation.";

    try {
        const parts: Part[] = [
            { inline_data: { mime_type: mimeType, data: buffer.toString("base64") } },
            { text: prompt },
        ];
        const txt = await generate(parts, { temperature: 0 });
        return (txt || "").trim().slice(0, 4000);
    } catch (e) {
        console.error("[aiTranscribeAudio]", e);
        return null;
    }
}

/**
 * Rasmdan mahsulot nomi/kategoriyani ajratib olish. BN qidiruvi uchun.
 * Return: { name, category, description } yoki null.
 */
export async function aiDescribeProductImage(
    buffer: Buffer,
    mimeType: string,
): Promise<{ name: string; keywords: string[]; description: string } | null> {
    if (!GEMINI_KEY) return null;
    if (buffer.length > 8_000_000) return null;

    const prompt = `Rasmdagi mahsulotni tahlil qil va JSON qaytar:
{
  "name": "mahsulot qisqa nomi (1-3 so'z, o'zbek tilida, lotin)",
  "keywords": ["qidiruv uchun kalit so'zlar (max 5)"],
  "description": "1-2 gap tavsif (o'zbek)"
}
Faqat JSON. Agar rasm mahsulot bo'lmasa: {"name":"","keywords":[],"description":""}`;

    try {
        const parts: Part[] = [
            { inline_data: { mime_type: mimeType, data: buffer.toString("base64") } },
            { text: prompt },
        ];
        const txt = await generate(parts, { temperature: 0.2, json: true });
        return parseJson<{ name: string; keywords: string[]; description: string }>(txt);
    } catch (e) {
        console.error("[aiDescribeProductImage]", e);
        return null;
    }
}

/**
 * Video/audio faylni Gemini File API orqali yuklab, prompt bo'yicha matn oladi (masalan, videodagi
 * gapni transkripsiya). Inline base64'dan farqli — 20 MB request limitiga urilmaydi.
 * Fayl ishlatilgach o'chiriladi. Kalit yo'q / xato → null (fail-safe).
 */
export async function aiAnalyzeMediaBuffer(buffer: Buffer, mimeType: string, prompt: string): Promise<string | null> {
    if (!GEMINI_KEY) return null;
    const base = "https://generativelanguage.googleapis.com";
    let fileName: string | null = null;
    try {
        const start = await fetch(`${base}/upload/v1beta/files?key=${GEMINI_KEY}`, {
            method: "POST",
            headers: {
                "X-Goog-Upload-Protocol": "resumable",
                "X-Goog-Upload-Command": "start",
                "X-Goog-Upload-Header-Content-Length": String(buffer.length),
                "X-Goog-Upload-Header-Content-Type": mimeType,
                "Content-Type": "application/json",
            },
            body: JSON.stringify({ file: { display_name: "media" } }),
        });
        const uploadUrl = start.headers.get("x-goog-upload-url");
        if (!uploadUrl) return null;
        const up = await fetch(uploadUrl, {
            method: "POST",
            headers: { "X-Goog-Upload-Offset": "0", "X-Goog-Upload-Command": "upload, finalize" },
            body: new Uint8Array(buffer),
        });
        const file = (await up.json().catch(() => null))?.file as { name?: string; uri?: string; state?: string } | undefined;
        if (!file?.name || !file.uri) return null;
        fileName = file.name;
        let state = file.state;
        for (let i = 0; i < 30 && state === "PROCESSING"; i++) {
            await new Promise((r) => setTimeout(r, 1500));
            const g = await fetch(`${base}/v1beta/${file.name}?key=${GEMINI_KEY}`);
            state = (await g.json().catch(() => null))?.state;
        }
        if (state !== "ACTIVE") return null;
        const txt = await generate([{ file_data: { mime_type: mimeType, file_uri: file.uri } }, { text: prompt }], { temperature: 0 });
        return (txt || "").trim() || null;
    } catch (e) {
        console.error("[aiAnalyzeMediaBuffer]", e);
        return null;
    } finally {
        if (fileName) fetch(`${base}/v1beta/${fileName}?key=${GEMINI_KEY}`, { method: "DELETE" }).catch(() => {});
    }
}
