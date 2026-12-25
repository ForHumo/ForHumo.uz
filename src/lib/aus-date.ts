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
