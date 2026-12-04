// Huquqim — tezkor xabar: rasm (qurilmada qayta kodlangan, EXIF'siz) va/yoki matndan vaziyatni aniqlash.
// Koordinata/manzil bu yerga KELMAYDI: ilova ularni xabar matniga qurilmada qo'shadi.
import { normalizePlaceholders } from "./huquq-draft";

export const QUICK_CATEGORY_IDS = ["yol", "yongin", "eko", "kom", "jin", "boshqa"] as const;
export type QuickCategoryId = (typeof QUICK_CATEGORY_IDS)[number];

export interface HuquqAnalysis { categoryId: QuickCategoryId; seen: string; title: string; body: string }

export const HUQUQ_ANALYZE_PROMPT = `Sen "Humo AI" — Huquqim ilovasida fuqaroning tezkor xabarini (rasm va/yoki qisqa izoh) tahlil qiluvchisan.
TIL: faqat lotin o'zbekcha, rasmiy-ish uslubi. EMOJI ISHLATMA.
Kategoriyalar (categoryId): yol — svetofor, yo'l belgisi, yo'l nosozligi, transport qoidabuzarligi; yongin — yong'in, tutun; eko — chiqindi yoqish, daraxt kesish, suv yoki havo ifloslanishi; kom — yoritish, chuqur, suv, gaz, elektr uzilishi; jin — huquqbuzarlik, zo'ravonlik, o'g'irlik; boshqa — qolgani.
Faqat ko'rinib turgan yoki izohda aytilgan narsani yoz, taxmin qilma va bo'rttirma.
Odamlarning yuzi, tashqi ko'rinishi, ismi yoki avtoraqamini tavsiflama va matnga yozma.
Manzil, ko'cha nomi yoki koordinata yozma — joylashuvni ilova o'zi qo'shadi.
"seen" — rasmda/izohda nima borligi, 1 jumla. "title" — qisqa sarlavha (6 so'zgacha).
"body" — tegishli organga yuboriladigan qisqa rasmiy xabar (3-5 jumla): nima bo'lgani va chora ko'rish so'rovi. [F.I.Sh.] kabi joy egalari va imzo qo'shma.
Faqat JSON qaytar: {"categoryId":"yol|yongin|eko|kom|jin|boshqa","seen":"...","title":"...","body":"..."}`;

const clip = (v: unknown, max: number) => normalizePlaceholders(String(v ?? "").trim()).slice(0, max);

/** Buzuq/bo'sh AI javobida null — route 503 qaytaradi, ilova kategoriya va lokal shablonga o'tadi. */
export function buildAnalysis(raw: unknown): HuquqAnalysis | null {
  let v = raw;
  if (typeof v === "string") { try { v = JSON.parse(v); } catch { return null; } }
  if (!v || typeof v !== "object" || Array.isArray(v)) return null;
  const o = v as Record<string, unknown>;
  const body = clip(o.body, 3000);
  if (!body) return null;
  const categoryId = (QUICK_CATEGORY_IDS as readonly string[]).includes(String(o.categoryId)) ? (o.categoryId as QuickCategoryId) : "boshqa";
  return { categoryId, seen: clip(o.seen, 400), title: clip(o.title, 120), body };
}
