// Ovozli xabar → matn: bitta qisqa Gemini chaqiruvi. Natija hozirgi lotin alifbosida (yangi alifbo harflari o'giriladi).
import { aiVisionInline } from "@/lib/ai";
import { normalizeUzLatin } from "./extract";

const PROMPT = `Ovozli xabarni so'zma-so'z matnga aylantir. Til o'zbek yoki rus bo'lishi mumkin.
O'zbekcha — HOZIRGI lotin alifbosida (o', g', sh, ch, ng); ş ç ó ǵ ñ kabi yangi alifbo harflarini ishlatma.
Ruscha — kirillda. Narx, og'irlik, o'lcham, artikul, MXIK kabi sonlarni RAQAM bilan yoz (olti yuz ellik ming → 650000).
Faqat matnni qaytar, izohsiz.`;

export const MAX_VOICE_BYTES = 10 * 1024 * 1024;

export async function transcribeVoice(buf: Buffer, mime: string): Promise<string | null> {
    if (buf.length > MAX_VOICE_BYTES) return null;
    try {
        const txt = await aiVisionInline(PROMPT, [{ mime_type: mime || "audio/ogg", data: buf.toString("base64") }], { temperature: 0 });
        const t = normalizeUzLatin((txt || "").trim()).slice(0, 3000);
        return t || null;
    } catch {
        return null;
    }
}
