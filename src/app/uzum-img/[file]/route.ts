// Uzum "Fayldan yuklash" T ustuni uchun barqaror https havola: /uzum-img/<id>.<ext>
// Rasm Vercel Blob'da; bu yerda forhumo.uz domeni ostida qaytariladi (Blob URL o'zgarsa ham havola o'zgarmaydi).
// Nuqtali yo'l middleware'dan o'tmaydi (matcher nuqtali yo'llarni chiqarib tashlaydi) — locale prefiks yo'q.
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

const TYPES: Record<string, string> = { jpg: "image/jpeg", png: "image/png", webp: "image/webp" };

export async function GET(_req: Request, { params }: { params: Promise<{ file: string }> }) {
    const { file } = await params;
    const m = file.match(/^([a-z0-9]{10,40})\.(jpg|png|webp)$/);
    if (!m) return new Response("Not found", { status: 404 });
    const img = await prisma.uzumImage.findUnique({ where: { id: m[1] } });
    if (!img || img.ext !== m[2]) return new Response("Not found", { status: 404 });
    const res = await fetch(img.blobUrl);
    if (!res.ok || !res.body) return new Response("Not found", { status: 404 });
    return new Response(res.body, {
        headers: {
            "Content-Type": TYPES[img.ext],
            "Content-Length": String(img.bytes),
            "Cache-Control": "public, max-age=31536000, immutable",
        },
    });
}
