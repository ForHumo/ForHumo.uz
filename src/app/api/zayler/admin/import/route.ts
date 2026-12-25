// Zayler boshqaruvi: ro'yxatni O'QIYDI, saqlamaydi (saqlash — products, mode import).
// ?auto=1 — ilova ochilganda: Uzum'dagi YANGI tovarlar darhol do'konga tushadi (10 daqiqada bir marta).
// multipart file = to'ldirilgan Uzum .xlsm; JSON so'rov = Uzum kabinetidagi do'kon (Seller API).
import { NextResponse } from "next/server";
import JSZip from "jszip";
import { readSheet } from "@/lib/uzum-bot/xlsx-read";
import { adminOf, fail } from "@/lib/zayler/api";
import { syncAndTell } from "@/lib/zayler/bot";
import { pullUzum } from "@/lib/zayler/uzum-api";
import { itemsFromSheet } from "@/lib/zayler/uzum-file";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function POST(req: Request) {
    const denied = await adminOf(req);
    if (denied) return denied;
    if (new URL(req.url).searchParams.has("auto")) {
        const r = await syncAndTell();
        return NextResponse.json({ added: r?.added.length ?? 0, error: r?.error ?? null });
    }
    if (!(req.headers.get("content-type") ?? "").startsWith("multipart/")) {
        const r = await pullUzum();
        return r.ok ? NextResponse.json({ items: r.items }) : fail(r.error, 409);
    }
    const file = (await req.formData().catch(() => null))?.get("file");
    if (!(file instanceof File)) return fail("bad_request");
    if (file.size > 4 * 1024 * 1024) return fail("file_big", 413);
    try {
        const items = itemsFromSheet(await readSheet(await JSZip.loadAsync(await file.arrayBuffer()), "Лист1"));
        return items.length ? NextResponse.json({ items }) : fail("empty_file");
    } catch {
        return fail("bad_file");
    }
}
