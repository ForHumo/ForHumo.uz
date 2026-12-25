// Zayler boshqaruvi: tovar yoki banner rasmi (multipart: file) → Blob'dagi webp.
import { NextResponse } from "next/server";
import { put } from "@vercel/blob";
import sharp from "sharp";
import { adminOf, fail } from "@/lib/zayler/api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

const MAX = 4 * 1024 * 1024; // Vercel so'rov chegarasi 4.5 MB

export async function POST(req: Request) {
    const denied = await adminOf(req);
    if (denied) return denied;
    const file = (await req.formData().catch(() => null))?.get("file");
    if (!(file instanceof File)) return fail("bad_request");
    if (!file.size || file.size > MAX) return fail("too_big", 413);
    const img = await sharp(Buffer.from(await file.arrayBuffer())).rotate().resize(1400, 1400, { fit: "inside", withoutEnlargement: true }).webp({ quality: 86 }).toBuffer().catch(() => null);
    if (!img) return fail("bad_image");
    // Foni olingan rasm karta emas, buyumning o'zi bo'lib ko'rinadi.
    const cutout = !(await sharp(img).stats()).isOpaque;
    const blob = await put(`zayler/${Date.now()}.webp`, img, { access: "public", addRandomSuffix: true, contentType: "image/webp" });
    return NextResponse.json({ url: blob.url, cutout });
}
