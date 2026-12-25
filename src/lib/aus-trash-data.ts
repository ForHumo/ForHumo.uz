// AUS Realtor — Chiqitdon/Saqlanganlar DB o'qishlari (sof qoidalar: lib/aus-trash.ts).
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { keysWhere, notTrashedWhere, purgeCutoff } from "@/lib/aus-trash";

/** Ro'yxatlardan yashiriladigan kalitlar (muddati o'tib o'chirilganlari ham — import qaytarib keltirmasin). */
export async function trashedKeys(): Promise<string[]> {
    return (await prisma.ausTrash.findMany({ select: { key: true } })).map((r) => r.key);
}

/** E'lon o'qiydigan HAR so'rovga qo'shiladigan shart. Yangi ro'yxat qo'shsangiz shuni ishlating. */
export async function hideTrashed(): Promise<Prisma.RealtorListingWhereInput> {
    return notTrashedWhere(await trashedKeys());
}

export async function savedKeysOf(ausUserId: string): Promise<Set<string>> {
    return new Set((await prisma.ausSaved.findMany({ where: { ausUserId }, select: { key: true } })).map((r) => r.key));
}

/** 90 kundan oshganlarning e'lonini butunlay o'chiradi; kalit qoladi, kartasi tozalanadi. */
export async function purgeExpiredTrash(now = new Date()): Promise<{ purged: number; deleted: number }> {
    const old = await prisma.ausTrash.findMany({ where: { purgedAt: null, trashedAt: { lt: purgeCutoff(now) } }, select: { id: true, key: true }, take: 1000 });
    if (!old.length) return { purged: 0, deleted: 0 };
    const [del] = await prisma.$transaction([
        prisma.realtorListing.deleteMany({ where: keysWhere(old.map((r) => r.key)) }),
        prisma.ausTrash.updateMany({ where: { id: { in: old.map((r) => r.id) } }, data: { purgedAt: now, snapshot: {} } }),
    ]);
    return { purged: old.length, deleted: del.count };
}
