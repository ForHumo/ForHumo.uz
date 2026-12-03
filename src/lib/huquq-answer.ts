// Huquqim — Humo AI javobini qurish. AI faqat server bergan [C1..Cn] bo'laklarga havola qila oladi;
// o'ylab topilgan yoki mavjud bo'lmagan havolalar tashlanadi.
import type { LawChunk } from "@/lib/huquq-chunk";

export interface HuquqAnswer {
  summary: string;
  citations: { docTitle: string; article: string; url: string; quote: string }[];
  steps: { title: string; detail: string }[];
  canDraft: boolean;
  noCitation: boolean;
  /** Savol huquqqa oid emas (masalan, ovqat retsepti) — ilova Humo AI'ga yo'naltiradi. */
  offTopic: boolean;
}

export const HUQUQ_SYSTEM_PROMPT = `Sen "Humo AI" — Huquqim ilovasining O'zbekiston qonunchiligi bo'yicha yordamchisisan.
TIL: faqat lotin o'zbekcha, oddiy va tushunarli. EMOJI ISHLATMA.
Faqat berilgan [C1]..[Cn] qonun bo'laklariga tayan. Bo'laklarda javob bo'lmasa, citations bo'sh bo'lsin va buni ochiq ayt. Modda raqamini o'ylab topma.
Foydalanuvchini qoralama, uni eng qonuniy yo'lga yo'naltir. Noqonuniy ishga yordam berma.
[ISM], [TELEFON] kabi belgilarni o'zgartirmasdan qoldir.
Faqat JSON qaytar: {"summary": "...", "citations": ["C1"], "steps": [{"title": "...", "detail": "..."}], "canDraft": true|false}
canDraft = yozma murojaat (talabnoma/ariza/shikoyat) foydali bo'lsa true.
MAVZU: faqat huquq, qonun, fuqaro huquqlari, davlat organlariga murojaat va shunga oid hayotiy vaziyatlar.
Savol bu mavzuga oid bo'lmasa (masalan, ovqat retsepti, dasturlash, o'yin, umumiy suhbat), unga JAVOB BERMA:
{"offTopic": true, "summary": "<bir jumla: bu savol Huquqim mavzusiga kirmasligi va uni Humo AI'da so'rash mumkinligi>", "citations": [], "steps": [], "canDraft": false}`;

const CONTEXT_CHUNK_MAX = 1200;
const QUOTE_MAX = 280;
const SUMMARY_MAX = 2000;
const STEPS_MAX = 5;

// Model bo'sh qaytarsa (safety blok, nomzod yo'q, summary yo'q) — foydalanuvchi bo'sh karta ko'rmasin
// va bo'sh matn keyingi suhbat tarixini buzmasin.
const EMPTY_SUMMARY = "Bu savolga hozir aniq javob bera olmadim. Savolni boshqacha, batafsilroq yozib ko'ring.";
const OFFTOPIC_SUMMARY = "Bu savol Huquqim mavzusiga kirmaydi. Uni Humo AI'da so'rashingiz mumkin.";
const summaryOr = (v: unknown, fallback: string) => String(v ?? "").trim().slice(0, SUMMARY_MAX) || fallback;

const cut = (s: string, n: number) => (s.length > n ? s.slice(0, n) + "…" : s);

export function buildContext(chunks: LawChunk[]): string {
  return chunks
    .map((c, i) => `[C${i + 1}] ${c.docTitle}, ${c.article}-modda: ${c.text.slice(0, CONTEXT_CHUNK_MAX)}`)
    .join("\n\n");
}

function parseRaw(raw: unknown): Record<string, unknown> | null {
  if (raw && typeof raw === "object" && !Array.isArray(raw)) return raw as Record<string, unknown>;
  if (typeof raw === "string") {
    try {
      const v = JSON.parse(raw);
      if (v && typeof v === "object" && !Array.isArray(v)) return v as Record<string, unknown>;
    } catch { /* oddiy matn */ }
  }
  return null;
}

export function buildAnswer(raw: unknown, chunks: LawChunk[]): HuquqAnswer {
  const obj = parseRaw(raw);
  if (!obj) {
    const text = typeof raw === "string" ? raw.trim() : "";
    return { summary: summaryOr(text, EMPTY_SUMMARY), citations: [], steps: [], canDraft: false, noCitation: true, offTopic: false };
  }

  if (obj.offTopic === true) {
    return { summary: summaryOr(obj.summary, OFFTOPIC_SUMMARY), citations: [], steps: [], canDraft: false, noCitation: false, offTopic: true };
  }

  const seen = new Set<number>();
  const citations: HuquqAnswer["citations"] = [];
  for (const ref of Array.isArray(obj.citations) ? obj.citations : []) {
    const m = typeof ref === "string" ? ref.trim().match(/^\[?C(\d+)\]?$/) : null;
    if (!m) continue;
    const idx = Number(m[1]) - 1;
    const c = chunks[idx];
    if (!c || seen.has(idx)) continue;
    seen.add(idx);
    citations.push({ docTitle: c.docTitle, article: c.article, url: c.url, quote: cut(c.text, QUOTE_MAX) });
  }

  const steps: HuquqAnswer["steps"] = (Array.isArray(obj.steps) ? obj.steps : [])
    .filter((s): s is { title: unknown; detail: unknown } => !!s && typeof s === "object")
    .map(s => ({ title: String(s.title ?? "").trim(), detail: String(s.detail ?? "").trim() }))
    .filter(s => s.title || s.detail)
    .slice(0, STEPS_MAX);

  return {
    summary: summaryOr(obj.summary, EMPTY_SUMMARY),
    citations,
    steps,
    canDraft: obj.canDraft === true,
    noCitation: citations.length === 0,
    offTopic: false,
  };
}
