// Huquqim — anonim qurilma tokeni bo'yicha kunlik tezlik cheklovi.
// Xom token saqlanmaydi: kalit = HMAC(secret, token:kun). Kun = Toshkent sanasi.
// true = cheklangan (429). DB xatosida fail-open (false).

import { createHmac } from "node:crypto";
import { prisma } from "@/lib/prisma";

export const HUQUQ_ASK_DAILY_LIMIT = 60;
export type HuquqRateKind = "ask" | "draft" | "review" | "analyze" | "vault";
const LIMITS: Record<HuquqRateKind, number> = { ask: HUQUQ_ASK_DAILY_LIMIT, draft: 20, review: 20, analyze: 20, vault: 5 };
export function limitFor(kind: HuquqRateKind): number { return LIMITS[kind]; }
// Qurilma tokeni mijozda yaratiladi — har so'rovda yangi token bilan chetlab o'tish mumkin.
// Shuning uchun butun xizmat bo'yicha kunlik shift (IP saqlamasdan) — AI xarajatining qattiq chegarasi.
export const HUQUQ_GLOBAL_DAILY_LIMIT = Number(process.env.HUQUQ_GLOBAL_DAILY_LIMIT) || 5000;

export function globalBucketKey(day: string): string {
  return `global:ask:${day}`;
}

export function deviceBucketKey(token: string, day: string, secret: string): string {
  return createHmac("sha256", secret).update(`${token}:${day}`).digest("hex");
}

function tashkentDay(d = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Tashkent" }).format(d); // YYYY-MM-DD
}

export async function huquqRateLimited(token: string | null, kind: HuquqRateKind): Promise<boolean> {
  if (!token || token.length < 16) return true;
  const secret = process.env.HUQUQ_RATE_SECRET ?? process.env.NEXTAUTH_SECRET ?? "";
  const day = tashkentDay();
  const key = deviceBucketKey(`${kind}:${token}`, day, secret);
  try {
    const row = await prisma.huquqRateBucket.upsert({
      where: { key },
      create: { key, day, count: 1 },
      update: { count: { increment: 1 } },
      select: { count: true },
    });
    const global = await prisma.huquqRateBucket.upsert({
      where: { key: globalBucketKey(day) },
      create: { key: globalBucketKey(day), day, count: 1 },
      update: { count: { increment: 1 } },
      select: { count: true },
    });
    if (Math.random() < 0.01) {
      prisma.huquqRateBucket.deleteMany({ where: { day: { lt: day } } }).catch(() => {});
    }
    return row.count > limitFor(kind) || global.count > HUQUQ_GLOBAL_DAILY_LIMIT;
  } catch {
    return false;
  }
}
