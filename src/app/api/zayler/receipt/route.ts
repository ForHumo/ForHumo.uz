// Zayler Mini App: chek yuklash (multipart: order, file). Fayl ommaviy saqlanmaydi — to'g'ridan Telegram'ga ketadi.
import { NextResponse } from "next/server";
import sharp from "sharp";
import { fail, userOf } from "@/lib/zayler/api";
import { hashBytes, submitReceipt, toView, type Receipt } from "@/lib/zayler/shop";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

const MAX = 4 * 1024 * 1024; // Vercel so'rov chegarasi 4.5 MB

export async function POST(req: Request) {
    const u = userOf(req);
    if (!u) return fail("auth", 401);
    const form = await req.formData().catch(() => null);
    const file = form?.get("file"), order = form?.get("order");
    if (!(file instanceof File) || typeof order !== "string") return fail("bad_request");
    if (!file.size || file.size > MAX) return fail("too_big", 413);
    const bytes = Buffer.from(await file.arrayBuffer());
    let r: Receipt;
    if (bytes.subarray(0, 5).toString("latin1") === "%PDF-") {
        r = { kind: "document", hash: hashBytes(bytes), bytes, mime: "application/pdf", filename: "chek.pdf" };
    } else {
        // Haqiqiy rasm ekanini tekshiradi va Telegram qabul qiladigan JPEG'ga keltiradi (joylashuv metama'lumoti ham o'chadi).
        const jpg = await sharp(bytes).rotate().resize(1800, 1800, { fit: "inside", withoutEnlargement: true }).jpeg({ quality: 85 }).toBuffer().catch(() => null);
        if (!jpg) return fail("bad_image");
        r = { kind: "photo", hash: hashBytes(bytes), bytes: jpg, mime: "image/jpeg", filename: "chek.jpg" };
    }
    const res = await submitReceipt(order, String(u.id), r);
    return res.ok ? NextResponse.json({ order: toView(res.order) }) : fail(res.error, res.error === "notify_failed" ? 502 : 409);
}
