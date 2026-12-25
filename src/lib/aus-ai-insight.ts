// AUS Realtor — Humo AI faoliyat tahlili. AI'ga FAQAT anonim jadval boradi ("Ishchi N" + sonlar);
// ism/login/Humo ID/telefon hech qachon yuborilmaydi. Ismlar javob kelgach serverda qayta qo'yiladi.
import { aiAvailable, aiJSON } from "@/lib/ai";

export type WorkerStat = { displayName: string; username: string; humoId: string; sends: number; salesCount: number; commissionUsd: number };
export type AnonStat = { label: string; sends: number; sales: number; commission: number };
export type InsightResult = { summary: string; topLabel: string; lowLabel: string; tips: string[] };

const label = (i: number) => `Ishchi ${i + 1}`;
const ordered = (workers: WorkerStat[]) => [...workers].sort((a, b) => b.commissionUsd - a.commissionUsd);

/** Maydonlar birma-bir ko'chiriladi (spread EMAS) — ortiqcha maydon tasodifan sizib chiqmasin. */
export function anonymizeStats(workers: WorkerStat[]): AnonStat[] {
  return ordered(workers).map((w, i) => ({
    label: label(i),
    sends: w.sends,
    sales: w.salesCount,
    commission: Math.round(w.commissionUsd),
  }));
}

/** "Ishchi N" → haqiqiy ism. Faqat serverda qoladi, AI'ga berilmaydi. */
export function insightLabels(workers: WorkerStat[]): Record<string, string> {
  return Object.fromEntries(ordered(workers).map((w, i) => [label(i), w.displayName]));
}

export function restoreNames(r: InsightResult, labels: Record<string, string>): InsightResult {
  const fix = (s: string) => s.replace(/Ishchi \d+/g, (m) => labels[m] ?? m);
  return { summary: fix(r.summary), topLabel: fix(r.topLabel), lowLabel: fix(r.lowLabel), tips: r.tips.map(fix) };
}

export function buildInsightPrompt(anon: AnonStat[]): string {
  const table = anon.map((a) => `${a.label}: yuborishlar=${a.sends}, sotuvlar=${a.sales}, komissiya=${a.commission}$`).join("\n");
  return `Sen ko'chmas mulk agentligi rahbariga yordam beradigan tahlilchisan. Quyida bitta davr uchun ishchilar ko'rsatkichlari berilgan.
"Yuborishlar" = mijoz yoki hamkorga yuborilgan uylar soni, "komissiya" = ishchi qatnashgan bitimlar komissiyasi.

${table}

Qoidalar:
- Faqat shu sonlarga tayan, yo'q sabab yoki voqeani o'ylab topma. Ma'lumot kam bo'lsa, shuni ayt.
- Ishchilarni aynan "Ishchi N" deb yoz.
- Toza lotin o'zbekchada, qisqa va hurmat bilan yoz. Emoji ishlatma.

Faqat JSON qaytar:
{"summary": "2-3 jumlali xulosa", "topLabel": "eng faol ishchi yorlig'i", "lowLabel": "ko'proq yordam kerak bo'lgan ishchi yorlig'i", "tips": ["3 tagacha aniq tavsiya"]}`;
}

/** Xom AI javobini xavfsiz shaklga keltiradi; xulosasi yo'q bo'lsa null. */
export function normalizeInsight(raw: unknown): InsightResult | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const str = (v: unknown) => (typeof v === "string" ? v.trim() : "");
  const summary = str(r.summary);
  if (!summary) return null;
  const tips = Array.isArray(r.tips) ? r.tips.map(str).filter(Boolean).slice(0, 5) : [];
  return { summary, topLabel: str(r.topLabel), lowLabel: str(r.lowLabel), tips };
}

/** Bitta Gemini chaqiruvi. Kalit yo'q yoki xato → null. */
export async function analyzePerformance(anon: AnonStat[]): Promise<InsightResult | null> {
  if (!aiAvailable()) return null;
  try {
    return normalizeInsight(await aiJSON<unknown>(buildInsightPrompt(anon), { temperature: 0.3 }));
  } catch {
    return null;
  }
}
