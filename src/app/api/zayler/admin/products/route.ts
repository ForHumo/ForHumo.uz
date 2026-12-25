// Zayler boshqaruvi: tovar saqlash. {mode:"new"|"edit", item} — forma, {mode:"import", items} — fayl/Uzum ro'yxati.
import { NextResponse } from "next/server";
import { saveImported, saveProduct } from "@/lib/zayler/admin";
import { adminOf, fail } from "@/lib/zayler/api";
import { parseProduct, type ProductInput } from "@/lib/zayler/product";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function POST(req: Request) {
    const denied = await adminOf(req);
    if (denied) return denied;
    const b = await req.json().catch(() => null) as { mode?: string; item?: unknown; items?: unknown[] } | null;
    if (b?.mode === "import" && Array.isArray(b.items) && b.items.length && b.items.length <= 500) {
        const items: ProductInput[] = [];
        for (const x of b.items) {
            const p = parseProduct(x);
            if (!p.ok) return fail(p.error);
            items.push(p.value);
        }
        const saved = await saveImported(items.map(({ article, name, brand, price, category, cars, specs, images }) => ({ article, name, brand, price, category, cars, specs, images })));
        return NextResponse.json({ saved: saved.length });
    }
    if (b?.mode !== "new" && b?.mode !== "edit") return fail("bad_request");
    const p = parseProduct(b.item);
    if (!p.ok) return fail(p.error);
    const product = await saveProduct(p.value, b.mode === "new");
    return product ? NextResponse.json({ product }) : fail(b.mode === "new" ? "article_exists" : "not_found", 409);
}
