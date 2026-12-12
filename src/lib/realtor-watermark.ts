// AUS rieltor — uy rasmlariga diagonal takror suv belgisi (watermark).
// Maqsad: raqobatchilar rasmni o'g'irlab ishlatmasligi. Logo bazada emas, repoda
// (public/realtor/aus-logo.png); so'rov bo'yicha rasmlar shu yerda suv belgili qilinadi.
import sharp from "sharp";
import path from "node:path";
import { readFile } from "node:fs/promises";

const LOGO_URL = process.env.REALTOR_WM_LOGO_URL || "https://www.forhumo.uz/realtor/aus-logo.png";
const MAX_W = 1600; // katta rasmni kichraytiramiz (tezlik + Telegram limiti)

let logoBasePromise: Promise<Buffer | null> | null = null;

// Logo asosini bir marta yuklab, keshlaydi (avval fayl tizimi, bo'lmasa public URL).
async function loadLogoBase(): Promise<Buffer | null> {
    if (!logoBasePromise) {
        logoBasePromise = (async () => {
            let raw: Buffer | null = null;
            try {
                raw = await readFile(path.join(process.cwd(), "public", "realtor", "aus-logo.png"));
            } catch {
                try {
                    const r = await fetch(LOGO_URL);
                    if (r.ok) raw = Buffer.from(await r.arrayBuffer());
                } catch { /* e'tiborsiz */ }
            }
            if (!raw) return null;
            try {
                return await sharp(raw).trim().png().toBuffer(); // shaffof chekkalarni kesamiz
            } catch {
                return raw;
            }
        })();
    }
    return logoBasePromise;
}

// Logoni berilgan kenglik + shaffoflik bilan tayyorlab, diagonal buradi.
async function semiTile(base: Buffer, widthPx: number, opacity: number): Promise<{ buf: Buffer; w: number; h: number } | null> {
    try {
        const sized = await sharp(base).resize({ width: widthPx }).ensureAlpha().png().toBuffer();
        const semi = await sharp(sized)
            .composite([{
                input: Buffer.from([255, 255, 255, Math.round(255 * opacity)]),
                raw: { width: 1, height: 1, channels: 4 },
                tile: true,
                blend: "dest-in", // logo alfasini opacity ga ko'paytiradi
            }])
            .png()
            .toBuffer();
        const rotated = await sharp(semi)
            .rotate(-28, { background: { r: 0, g: 0, b: 0, alpha: 0 } })
            .png()
            .toBuffer();
        const meta = await sharp(rotated).metadata();
        return { buf: rotated, w: meta.width ?? widthPx, h: meta.height ?? widthPx };
    } catch {
        return null;
    }
}

// Rasm URL'ini olib, diagonal takror suv belgisi bilan JPEG buffer qaytaradi.
// Har qanday xatoda null (chaqiruvchi asl rasmni yuboradi).
export async function watermarkTiled(photoUrl: string): Promise<Buffer | null> {
    try {
        const base = await loadLogoBase();
        if (!base) return null;
        const resp = await fetch(photoUrl);
        if (!resp.ok) return null;
        const photoBuf = Buffer.from(await resp.arrayBuffer());
        const meta = await sharp(photoBuf, { failOn: "none" }).rotate().metadata();
        if (!meta.width || !meta.height) return null;
        const scale = meta.width > MAX_W ? MAX_W / meta.width : 1;
        const W = Math.round(meta.width * scale);
        // Asl rasmni normallashtiramiz (auto-orient + o'lcham + JPEG)
        const flat = await sharp(photoBuf, { failOn: "none" }).rotate().resize({ width: W }).jpeg().toBuffer();
        const H = (await sharp(flat).metadata()).height ?? Math.round(meta.height * scale);
        const lw = Math.round(W * 0.16);
        const tile = await semiTile(base, lw, 0.16);
        if (!tile) return null;
        const stepX = Math.round(lw * 1.55);
        const stepY = Math.round(lw * 1.15);
        const ops: sharp.OverlayOptions[] = [];
        let rowIdx = 0;
        for (let y = -tile.h; y < H + tile.h; y += stepY) {
            const offset = (rowIdx % 2) * Math.round(stepX / 2);
            for (let x = -tile.w + offset; x < W + tile.w; x += stepX) {
                ops.push({ input: tile.buf, top: Math.round(y), left: Math.round(x) });
            }
            rowIdx++;
        }
        return await sharp(flat).composite(ops).jpeg({ quality: 85 }).toBuffer();
    } catch {
        return null;
    }
}
