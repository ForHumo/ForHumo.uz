// Zayler boshqaruvi: GET — tovarlar, bannerlar, faol shablon maydonlari (?brand= — brend qidirish). POST — bannerlarni saqlash, PUT — yetkazish tarifi.
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { templateInfo } from "@/lib/uzum-bot/template-store";
import { getBanners, toAdmin } from "@/lib/zayler/admin";
import { adminOf, fail } from "@/lib/zayler/api";
import { parseBanners } from "@/lib/zayler/product";
import { parseTariff } from "@/lib/zayler/delivery";
import { getTariff, setSetting } from "@/lib/zayler/shop";
import { hasUzumKey } from "@/lib/zayler/uzum-api";
import { countryUz } from "@/lib/zayler/uzum-file";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

export async function GET(req: Request) {
    const denied = await adminOf(req);
    if (denied) return denied;
    const q = new URL(req.url).searchParams.get("brand")?.trim().toLowerCase();
    // Shablon o'qilmasa ham tovarlar boshqariladi.
    const tpl = await templateInfo().catch((e) => { console.error("[zayler] shablon", e); return null; });
    if (q) {
        const hit = (tpl?.brands ?? []).filter((b) => b.toLowerCase().includes(q));
        return NextResponse.json({ brands: hit.sort((a, b) => Number(!a.toLowerCase().startsWith(q)) - Number(!b.toLowerCase().startsWith(q)) || a.length - b.length).slice(0, 8) });
    }
    const [products, banners, tariff] = await Promise.all([prisma.zaylerProduct.findMany({ orderBy: [{ sort: "asc" }, { createdAt: "desc" }], take: 1000 }), getBanners(), getTariff()]);
    return NextResponse.json({
        products: products.map(toAdmin), banners, tariff, uzumKey: hasUzumKey(),
        template: tpl && { date: tpl.date, columns: tpl.columns, countries: tpl.countries.filter((c) => !/[;,]/.test(c)).map(countryUz) },
    });
}

export async function POST(req: Request) {
    const denied = await adminOf(req);
    if (denied) return denied;
    const b = parseBanners(await req.json().catch(() => null));
    if (!b.ok) return fail(b.error);
    await setSetting("banners", b.value);
    return NextResponse.json({ banners: b.value });
}

export async function PUT(req: Request) {
    const denied = await adminOf(req);
    if (denied) return denied;
    const t = parseTariff(await req.json().catch(() => null));
    if (!t) return fail("bad_tariff");
    await setSetting("delivery", t);
    return NextResponse.json({ tariff: t });
}
