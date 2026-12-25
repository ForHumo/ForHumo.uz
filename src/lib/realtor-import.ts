// Rieltor bazasi — CSV importi rejasi. Import e'lonlarni almashtiradi, lekin:
//  • bazada bor e'lonning id'si SAQLANADI (bitim, sotuv va yuborilgan havolalar id'ga bog'langan);
//  • mijoz (ownerChatId) yoki xodim (ausOwnerId) qo'shgan va faol bitimdagi e'lon o'chmaydi;
//  • chala fayl (mavjudining yarmidan kam) faqat yangilaydi/qo'shadi, qolganini o'chirmaydi.
import type { Prisma } from "@prisma/client";

export type ImportRow = Omit<Prisma.RealtorListingCreateManyInput, "id"> & { dealType: string };
export interface ExistingListing {
    id: string; link: string | null; sourceId: string | null; dealType: string;
    price: number | null; currency: string | null; prevPrice: number | null; priceChangedAt: Date | null;
    importedAt: Date; ownerChatId: string | null; ausOwnerId: string | null;
}
export interface ImportPlan { create: Prisma.RealtorListingCreateManyInput[]; deleteIds: string[]; partial: boolean }

const PARTIAL_RATIO = 0.5;
const DROP_RATIO = 0.97; // narx shundan ko'proq tushsa — "narx tushdi"

/** Joymee havolasidan e'lon raqami (/announcement/, /announcements/, slug'li ko'rinish ham). */
export function joymeeId(link: string | null | undefined): string | null {
    return /joymee\.uz\/(?:[a-z]{2}\/)?announcements?\/(?:[^/?#]*-)?(\d+)\/?(?:[?#]|$)/i.exec(link ?? "")?.[1] ?? null;
}

function keyOf(l: { link?: string | null; sourceId?: string | null }): string | null {
    const id = joymeeId(l.link) ?? l.sourceId;
    return id ? `joymee:${id}` : l.link?.trim() || null;
}

export function planImport(existing: ExistingListing[], rows: ImportRow[], keepIds: Set<string>, now = new Date()): ImportPlan {
    const deals = new Set(rows.map((r) => r.dealType));
    const isOwned = (e: ExistingListing) => !!(e.ownerChatId || e.ausOwnerId);
    const byKey = new Map<string, ExistingListing>();
    for (const e of existing) {
        const k = keyOf(e);
        if (k && (!byKey.has(k) || isOwned(e))) byKey.set(k, e);
    }

    const create: Prisma.RealtorListingCreateManyInput[] = [];
    const matched = new Set<string>();
    const seen = new Set<string>();
    for (const r of rows) {
        const k = keyOf(r);
        if (k && seen.has(k)) continue;
        if (k) seen.add(k);
        const old = k ? byKey.get(k) : undefined;
        if (!old) { create.push(r); continue; }
        if (isOwned(old)) continue;
        matched.add(old.id);
        const dropped = old.price != null && r.price != null && old.currency === r.currency && r.price < old.price * DROP_RATIO;
        create.push({
            ...r, id: old.id, importedAt: old.importedAt,
            prevPrice: dropped ? old.price : old.prevPrice,
            priceChangedAt: dropped ? now : old.priceChangedAt,
        });
    }

    const replaceable = existing.filter((e) => !isOwned(e) && deals.has(e.dealType));
    const partial = rows.length < replaceable.length * PARTIAL_RATIO;
    const stale = partial ? [] : replaceable.filter((e) => !matched.has(e.id) && !keepIds.has(e.id)).map((e) => e.id);
    return { create, deleteIds: [...matched, ...stale], partial };
}

const CHUNK = 2000; // Postgres bitta so'rovda 65535 parametrgacha oladi
const EXISTING_SELECT = {
    id: true, link: true, sourceId: true, dealType: true, price: true, currency: true, prevPrice: true,
    priceChangedAt: true, importedAt: true, ownerChatId: true, ausOwnerId: true,
} as const;

/** Faol bitimi yoki sotuvi bor e'lonlar — import ham, eskirganini tozalash ham ularga tegmaydi. */
export async function protectedListingIds(db: Prisma.TransactionClient): Promise<string[]> {
    const leads = await db.realtorLead.findMany({ where: { status: { notIn: ["NEW", "DEAD"] } }, select: { listingId: true } });
    const sales = await db.ausSale.findMany({ where: { listingId: { not: null } }, select: { listingId: true } });
    return [...new Set([...leads, ...sales].map((x) => x.listingId as string))];
}

/** Rejani bitta tranzaksiya ichida bajaradi. */
export async function applyImport(tx: Prisma.TransactionClient, rows: ImportRow[]): Promise<ImportPlan> {
    const existing = await tx.realtorListing.findMany({ select: EXISTING_SELECT });
    const plan = planImport(existing, rows, new Set(await protectedListingIds(tx)));
    for (let i = 0; i < plan.deleteIds.length; i += CHUNK) {
        await tx.realtorListing.deleteMany({ where: { id: { in: plan.deleteIds.slice(i, i + CHUNK) } } });
    }
    for (let i = 0; i < plan.create.length; i += CHUNK) {
        await tx.realtorListing.createMany({ data: plan.create.slice(i, i + CHUNK) });
    }
    return plan;
}

/** Mijozlar CSV'si: telefoni bir xil mijozning id'si saqlanadi — bitimlari uzilmaydi. */
export function reuseBuyerIds<R extends { phone?: string | null }>(existing: { id: string; phone: string | null }[], rows: R[]): (R & { id?: string })[] {
    const digits = (p?: string | null) => (p ?? "").replace(/\D/g, "").slice(-9);
    const ids = new Map<string, string>();
    for (const e of existing) if (digits(e.phone).length === 9) ids.set(digits(e.phone), e.id);
    return rows.map((r) => {
        const k = digits(r.phone);
        const id = ids.get(k);
        if (!id) return r;
        ids.delete(k);
        return { ...r, id };
    });
}
