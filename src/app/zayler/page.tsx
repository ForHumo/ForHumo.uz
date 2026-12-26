// Zayler do'koni — ingichka server sahifa. ?p=ARTIKUL (tovar), ?c=… (saytdan o'tgan savat), ?s=order (buyurtmalar), ?s=admin (boshqaruv).
import { ShopApp } from "@/components/zayler/shop-app";
import { getBanners } from "@/lib/zayler/admin";
import type { ShopProduct } from "@/lib/zayler/catalog";
import type { Banner } from "@/lib/zayler/product";
import { getSetting, listProducts } from "@/lib/zayler/shop";

export const dynamic = "force-dynamic";

export default async function ZaylerPage({ searchParams }: { searchParams: Promise<{ p?: string; s?: string; c?: string }> }) {
    const { p, s, c } = await searchParams;
    let products: ShopProduct[] = [], banners: Banner[] = [], uzumShop: string | null = null, failed = false;
    try {
        const [list, ads, shop] = await Promise.all([listProducts(), getBanners(), getSetting<{ url: string }>("uzumShop")]);
        products = list;
        banners = ads.filter((b) => b.active);
        uzumShop = shop?.url ?? null;
    } catch (e) {
        console.error("[zayler] sahifa", e);
        failed = true;
    }
    return <ShopApp products={products} banners={banners} uzumShop={uzumShop} failed={failed} openArticle={p ?? null} openCart={typeof c === "string" ? c : null} openScreen={s === "order" || s === "admin" ? s : null} />;
}
