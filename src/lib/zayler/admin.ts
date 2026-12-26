// Zayler do'koni — boshqaruv: kim kira oladi va tovarlarni saqlash.
import type { ZaylerProduct } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { canUse } from "@/lib/uzum-bot/members";
import { uzumImg, type Banner, type ImportItem, type ProductInput } from "./product";
import { canConfirm, getSetting } from "./shop";

/** Bot jamoasi va to'lov tasdiqlovchisi (Jaloliddin). */
export const isAdmin = async (tgId: number): Promise<boolean> => canConfirm(tgId) || canUse(tgId);

export const getBanners = async (): Promise<Banner[]> => (await getSetting<Banner[]>("banners")) ?? [];

export type AdminProduct = ProductInput & { updatedAt: string };
export const toAdmin = (p: ZaylerProduct): AdminProduct => ({
    article: p.article, name: p.name, note: p.note, brand: p.brand, category: p.category, cars: p.cars, price: p.price, stock: p.stock,
    specs: Array.isArray(p.specs) ? (p.specs as [string, string][]) : [], images: p.images.map(uzumImg), cutout: p.cutout, uzumUrl: p.uzumUrl, active: p.active, updatedAt: p.updatedAt.toISOString(),
});

/** Formadan: hamma maydon yoziladi. `fresh` bo'lsa mavjud artikul ustiga yozilmaydi. */
export async function saveProduct(v: ProductInput, fresh: boolean): Promise<AdminProduct | null> {
    const { article, ...data } = v;
    if (!fresh) {
        const r = await prisma.zaylerProduct.updateMany({ where: { article }, data });
        if (!r.count) return null;
    } else {
        const r = await prisma.zaylerProduct.createMany({ data: [v], skipDuplicates: true });
        if (!r.count) return null;
    }
    return toAdmin(await prisma.zaylerProduct.findUniqueOrThrow({ where: { article } }));
}

export type Saved = { article: string; name: string; price: number; cars: string[] };
/** Fayl/Uzum'dan: qo'lda sozlangan qoldiq, havola, moslik, izoh va ko'rinish saqlanadi. */
export async function saveImported(items: ImportItem[]): Promise<Saved[]> {
    const old = new Map((await prisma.zaylerProduct.findMany({ where: { article: { in: items.map((i) => i.article) } } })).map((p) => [p.article, p]));
    const out: Saved[] = [];
    for (const i of items) {
        const p = old.get(i.article);
        const data = p ? {
            name: i.name, price: i.price || p.price, brand: i.brand || p.brand, category: p.category === "boshqa" ? i.category : p.category,
            cars: p.cars.length ? p.cars : i.cars, specs: (p.specs as unknown[]).length ? undefined : i.specs,
            // Shaffof (qo'lda tayyorlangan) rasmni oddiysi bosib ketmasin.
            ...(i.images.length && !(p.cutout && p.images.length) ? { images: i.images, cutout: false } : {}),
        } : i;
        const r = await prisma.zaylerProduct.upsert({ where: { article: i.article }, create: i, update: data });
        out.push({ article: r.article, name: r.name, price: r.price, cars: r.cars });
    }
    return out;
}
