// AUS Realtor — botga yuborish uchun mumkin bo'lgan qabul qiluvchilar.
// FAQAT Telegram chat id'si borlar (ishchi /start bosgan, mijoz botga ulangan, yoki o'zim).
// chatId mijozga qaytarilmaydi — faqat key/label/sub.
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAusAuth } from "@/lib/aus-session";
import { eligibleRecipients } from "@/lib/aus-send";

export async function GET() {
    const auth = await requireAusAuth();
    if (auth instanceof NextResponse) return auth;

    const [agents, buyers, self] = await Promise.all([
        prisma.realtorAgent.findMany({ where: { active: true }, select: { id: true, name: true, telegramId: true } }),
        prisma.realtorBuyer.findMany({ where: { telegramChatId: { not: null } }, select: { id: true, name: true, telegramChatId: true } }),
        prisma.ausUser.findUnique({ where: { id: auth.uid }, select: { username: true, telegramId: true } }),
    ]);

    const elig = eligibleRecipients(agents, buyers, self ? { username: self.username, telegramId: self.telegramId } : null);
    return NextResponse.json({ items: elig.map(({ key, label, sub }) => ({ key, label, sub })) });
}
