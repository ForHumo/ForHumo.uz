// AUS Realtor — faoliyat jurnali. Platforma ichidagi amal (hozir: uy yuborish) avtomatik yoziladi,
// ishchi qo'lda hisobot bermaydi. Jamlash funksiyalari sof; faqat logActivity DB'ga yozadi.
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { toTashkent } from "@/lib/aus-date";

export type ActivityType = "SEND" | "CALL";
export type ActivityRow = { ausUserId: string; type: ActivityType; createdAt: Date };
export type ActivitySummary = { sends: number; calls: number; lastAt: Date | null };

const DAY_MS = 86_400_000;
const dayKey = (d: Date) => d.toISOString().slice(0, 10);

/** Ishchi bo'yicha: yuborishlar, qo'ng'iroqlar, oxirgi amal vaqti. */
export function aggregateActivity(rows: ActivityRow[]): Record<string, ActivitySummary> {
  const out: Record<string, ActivitySummary> = {};
  for (const r of rows) {
    const s = (out[r.ausUserId] ??= { sends: 0, calls: 0, lastAt: null });
    if (r.type === "SEND") s.sends++;
    else s.calls++;
    if (!s.lastAt || r.createdAt > s.lastAt) s.lastAt = r.createdAt;
  }
  return out;
}

/** Oraliqdagi har kun (Toshkent sanasi; start/end — kalendar chegarasi) uchun amallar soni; bo'sh kun = 0, eskisi birinchi. */
export function activityByDay(rows: ActivityRow[], start: Date, end: Date): { day: string; count: number }[] {
  const counts: Record<string, number> = {};
  for (const r of rows) {
    const day = dayKey(toTashkent(r.createdAt));
    counts[day] = (counts[day] ?? 0) + 1;
  }
  const out: { day: string; count: number }[] = [];
  const first = Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), start.getUTCDate());
  for (let t = first; t <= end.getTime(); t += DAY_MS) {
    const day = dayKey(new Date(t));
    out.push({ day, count: counts[day] ?? 0 });
  }
  return out;
}

export interface LogActivityInput {
  ausUserId: string;
  type: ActivityType;
  listingId?: string | null;
  buyerId?: string | null;
  recipientKind?: string | null;
  recipientRef?: string | null;
  meta?: unknown;
}

/** Jurnalga yozadi. HECH QACHON throw qilmaydi — jurnal xatosi yuborishni buzmasligi shart. */
export async function logActivity(input: LogActivityInput): Promise<void> {
  try {
    await prisma.ausActivity.create({
      data: {
        ausUserId: input.ausUserId,
        type: input.type,
        listingId: input.listingId ?? null,
        buyerId: input.buyerId ?? null,
        recipientKind: input.recipientKind ?? null,
        recipientRef: input.recipientRef ?? null,
        meta: input.meta == null ? undefined : (input.meta as Prisma.InputJsonValue),
      },
    });
  } catch (e) {
    console.error("[aus-activity] yozilmadi:", e instanceof Error ? e.message : e);
  }
}
