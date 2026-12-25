// AUS Realtor — e'lon chiqqan sana (sof). Kun hisobi Toshkent vaqti bilan (UTC+5, yozgi vaqt yo'q).
const DAY = 86_400_000;
const TZ = 5 * 3_600_000;
const FRESH_MS = 48 * 3_600_000;

const dayNo = (t: number) => Math.floor((t + TZ) / DAY);
const time = (v: string | Date | null | undefined) => (v ? new Date(v).getTime() : NaN);

/** rel — tarjima qilinadigan qisqa so'z (bugun/kecha), date — "11.12.2026". Sana noma'lum bo'lsa null. */
export function formatListedDate(v: string | Date | null | undefined, now = new Date()): { rel: "Bugun" | "Kecha" | null; date: string } | null {
    const t = time(v);
    if (Number.isNaN(t)) return null;
    const [y, m, d] = new Date(t + TZ).toISOString().slice(0, 10).split("-");
    const diff = dayNo(now.getTime()) - dayNo(t);
    return { rel: diff === 0 ? "Bugun" : diff === 1 ? "Kecha" : null, date: `${d}.${m}.${y}` };
}

/** "Yangi" belgisi — import vaqti emas, haqiqiy e'lon sanasi bo'yicha. */
export function isFreshListing(v: string | Date | null | undefined, now = new Date()): boolean {
    return now.getTime() - time(v) < FRESH_MS;
}

/** Toshkent soatiga surilgan vaqt: natijaning UTC sanasi = Toshkentdagi sana. */
export const toTashkent = (d: Date) => new Date(d.getTime() + TZ);
/** "2026-12-25" — Toshkentdagi kun (n kun oldingi). */
export const tashkentDay = (now = new Date(), daysAgo = 0) => new Date(now.getTime() + TZ - daysAgo * DAY).toISOString().slice(0, 10);
/** Kalendar chegarasi (UTC yarim tun) → Toshkent yarim tunining haqiqiy vaqti. Aniq vaqtli yozuvlar uchun. */
export const tashkentInstant = (d: Date) => new Date(d.getTime() - TZ);
