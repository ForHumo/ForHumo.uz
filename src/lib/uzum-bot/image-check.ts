// Uzum rasm talablari: JPG/PNG/WebP, <= 5 MB, kamida 1080x1440, nisbat 3:4 (±1%).
import sharp from "sharp";

export const MAX_IMAGE_BYTES = 5_242_880;
export const MIN_WIDTH = 1080;
export const MIN_HEIGHT = 1440;

const FORMATS = { jpeg: "jpg", png: "png", webp: "webp" } as const;
type Fmt = keyof typeof FORMATS;

export type ImageCheck =
    | { ok: true; width: number; height: number; format: Fmt; ext: (typeof FORMATS)[Fmt] }
    | { ok: false; reason: string };

export async function checkImage(buf: Buffer): Promise<ImageCheck> {
    if (buf.length > MAX_IMAGE_BYTES) return { ok: false, reason: `Hajm 5 MB dan katta (${(buf.length / 1048576).toFixed(1)} MB)` };
    let meta: sharp.Metadata;
    try {
        meta = await sharp(buf).metadata();
    } catch {
        return { ok: false, reason: "Rasm o'qilmadi (JPG, PNG yoki WebP yuboring)" };
    }
    const format = meta.format as string;
    if (!(format in FORMATS)) return { ok: false, reason: `Format qo'llanmaydi: ${format} (JPG, PNG yoki WebP kerak)` };
    const w = meta.width ?? 0, h = meta.height ?? 0;
    if (!w || !h || Math.abs(w / h - 3 / 4) / (3 / 4) > 0.01) return { ok: false, reason: `Nisbat 3:4 emas (${w}x${h})` };
    if (w < MIN_WIDTH || h < MIN_HEIGHT) return { ok: false, reason: `O'lcham kichik (${w}x${h}), kamida 1080x1440 kerak` };
    const f = format as Fmt;
    return { ok: true, width: w, height: h, format: f, ext: FORMATS[f] };
}
