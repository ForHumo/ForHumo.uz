// Jamoa a'zoligi — bot va do'kon boshqaruvi (Mini App) uchun bitta manba.
import { prisma } from "@/lib/prisma";
import { isStaticAllowed } from "./tg";

export async function canUse(userId: number): Promise<boolean> {
    if (isStaticAllowed(userId)) return true;
    return !!(await prisma.uzumBotUser.findUnique({ where: { tgId: String(userId) } }));
}
