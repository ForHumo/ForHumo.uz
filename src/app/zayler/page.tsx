// Zayler do'koni — ingichka server sahifa. ?p=ARTIKUL (tovar), ?s=order (buyurtmalar).
import { ShopApp } from "@/components/zayler/shop-app";
import type { ShopProduct } from "@/lib/zayler/catalog";
import { getSetting, listProducts } from "@/lib/zayler/shop";

export const dynamic = "force-dynamic";

export default async function ZaylerPage({ searchParams }: { searchParams: Promise<{ p?: string; s?: string }> }) {
    const { p, s } = await searchParams;
    let products: ShopProduct[] = [], uzumShop: string | null = null, failed = false;
    try {
        const [list, shop] = await Promise.all([listProducts(), getSetting<{ url: string }>("uzumShop")]);
        products = list;
        uzumShop = shop?.url ?? null;
    } catch (e) {
        console.error("[zayler] sahifa", e);
        failed = true;
    }
    return <ShopApp products={products} uzumShop={uzumShop} failed={failed} openArticle={p ?? null} openOrders={s === "order"} />;
}
