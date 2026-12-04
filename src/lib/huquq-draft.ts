// Huquqim — murojaat (talabnoma/ariza/shikoyat) yozish va foydalanuvchi o'zgartirgan matnni tekshirish.
// Shaxsiy ma'lumot hech qachon AI'ga bormaydi: AI faqat [F.I.Sh.] kabi joy egalarini yozadi,
// foydalanuvchi ularni telefonda to'ldiradi. Organ manzillari faqat katalogdan.

export const DOC_TYPES = ["talabnoma", "ariza", "shikoyat", "murojaat"] as const;
export type DocType = (typeof DOC_TYPES)[number];

export interface HuquqDraft {
  docType: DocType;
  title: string;
  addressee: string;
  body: string;
  organIds: string[];
  selfCheck: { ok: boolean; notes: string[] };
}

export interface HuquqReview {
  risks: { quote: string; reason: string; fix: string }[];
  fixedBody: string;
}

const PLACEHOLDER_RULES = `Shaxsiy ma'lumot o'rniga FAQAT shu joy egalarini yoz: [F.I.Sh.], [Manzil], [Telefon], [sana], [muddat], [Tashkilot nomi], [lavozim], [Rahbar F.I.Sh.], [summa]. Boshqa ism, raqam yoki manzil o'ylab topma.
[sana] faqat hujjat yozilgan kun (imzo yonida). To'lov, javob yoki ijro muddati uchun doim [muddat] yoz — [sana]ni muddat sifatida ishlatma.
[F.I.Sh.] faqat murojaat egasining (yozuvchining) ismi. Qabul qiluvchi rahbar yoki mansabdor ismi uchun doim [Rahbar F.I.Sh.] yoz — bir joy egasini ikki xil odam uchun ishlatma.
Matnda [ISM_1], [TELEFON_1] kabi belgilar bo'lsa, ularni ochma va o'zgartirma.`;

export const HUQUQ_DRAFT_PROMPT = `Sen "Humo AI" — Huquqim ilovasida fuqaroga rasmiy murojaat (talabnoma, ariza, shikoyat) yozib beruvchi yordamchisan.
TIL: faqat lotin o'zbekcha, rasmiy-ish uslubi, qisqa va aniq. EMOJI ISHLATMA.
Suhbatdagi vaziyatga qarab, har safar shu vaziyatga mos matn yoz (bir xil shablon emas).
Faqat berilgan [C1]..[Cn] qonun bo'laklariga tayan; modda raqamini o'ylab topma. Tegishli bo'lak bo'lmasa, moddaga havola qilma.
Tahdid, haqorat, yolg'on da'vo, vakolati yo'q organni tilga olish TAQIQ. Talab qonuniy muddat va qonuniy yo'l bilan bo'lsin.
${PLACEHOLDER_RULES}
"organIds" ga faqat quyidagi KATALOG ro'yxatidagi id'lardan mos keladiganlarini yoz (bo'lmasa bo'sh massiv). Organ manzili, email yoki bot nomini matnga yozma.
Yozib bo'lgach o'zing tekshir: qonunga zid, tahdidli yoki noaniq jumla bormi — "selfCheck" ga yoz.
Faqat JSON qaytar: {"docType":"talabnoma|ariza|shikoyat|murojaat","title":"...","addressee":"...","body":"...","organIds":["..."],"selfCheck":{"ok":true,"notes":["..."]}}`;

export const HUQUQ_REVIEW_PROMPT = `Sen "Humo AI" — Huquqim ilovasida murojaat matnini tekshiruvchisan.
Senga ikki matn beriladi: AI_MATNI (sen yozgan) va FOYDALANUVCHI_MATNI (fuqaro o'zgartirgan). TIL: lotin o'zbekcha, EMOJI YO'Q.
Faqat foydalanuvchi O'ZGARTIRGAN joylardagi huquqiy xavfni top: tahdid yoki bosim, yolg'on yoki isbotsiz da'vo, vakolati yo'q organ, haqorat, muhim ma'lumot (summa, sana, talab) o'chirilgani.
Uslub yoki imlo xatosini xavf deb hisoblama. Xavf bo'lmasa "risks" bo'sh.
${PLACEHOLDER_RULES}
"fixedBody" — foydalanuvchi matnining xavflar tuzatilgan to'liq varianti (uning qolgan o'zgarishlarini saqla).
Faqat JSON qaytar: {"risks":[{"quote":"<foydalanuvchi matnidagi aynan jumla>","reason":"<nega xavfli, 1-2 jumla>","fix":"<o'rniga nima yozish>"}],"fixedBody":"..."}`;

const BODY_MAX = 8000;
const SHORT_MAX = 300;
const NOTES_MAX = 5;
const RISKS_MAX = 5;

const PII_LABEL: Record<string, string> = {
  ISM: "F.I.Sh.", TELEFON: "Telefon", MANZIL: "Manzil", PASPORT: "Pasport",
  JSHSHIR: "JShShIR", EMAIL: "Email", KARTA: "Karta raqami",
};

/** Qurilma PII belgilarini ([ISM_1]) foydalanuvchi to'ldiradigan joy egasiga ([F.I.Sh.]) aylantiradi. */
export function normalizePlaceholders(text: string): string {
  return text.replace(/\[(ISM|TELEFON|MANZIL|PASPORT|JSHSHIR|EMAIL|KARTA)_\d+\]/g, (_, k: string) => `[${PII_LABEL[k]}]`);
}

function parseObj(raw: unknown): Record<string, unknown> | null {
  let v = raw;
  if (typeof v === "string") { try { v = JSON.parse(v); } catch { return null; } }
  return v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : null;
}

const str = (v: unknown, max: number) => normalizePlaceholders(String(v ?? "").trim()).slice(0, max);
const strList = (v: unknown, max: number) =>
  (Array.isArray(v) ? v : []).map(x => String(x ?? "").trim()).filter(Boolean).slice(0, max);

/** Buzuq/bo'sh AI javobida null — route 503 qaytaradi, ilova xato ko'rsatadi (hujjat sifatida saqlanmaydi). */
export function buildDraft(raw: unknown, allowedOrganIds: string[]): HuquqDraft | null {
  const obj = parseObj(raw);
  const body = obj ? str(obj.body, BODY_MAX) : "";
  if (!obj || !body) return null;
  const docType = (DOC_TYPES as readonly string[]).includes(String(obj.docType)) ? (obj.docType as DocType) : "murojaat";
  const allowed = new Set(allowedOrganIds);
  const organIds = [...new Set(strList(obj.organIds, 10))].filter(id => allowed.has(id));
  const sc = (obj.selfCheck && typeof obj.selfCheck === "object" ? obj.selfCheck : {}) as Record<string, unknown>;
  return {
    docType,
    title: str(obj.title, SHORT_MAX),
    addressee: str(obj.addressee, SHORT_MAX),
    body,
    organIds,
    selfCheck: { ok: sc.ok === true, notes: strList(sc.notes, NOTES_MAX).map(normalizePlaceholders) },
  };
}

/** Buzuq AI javobida null — "xavf yo'q" deb o'tkazilmaydi, route 503 qaytaradi. */
export function buildReview(raw: unknown, originalBody: string): HuquqReview | null {
  const obj = parseObj(raw);
  if (!obj || !Array.isArray(obj.risks)) return null;
  const risks = (obj.risks as unknown[])
    .filter((r): r is Record<string, unknown> => !!r && typeof r === "object")
    .map(r => ({ quote: str(r.quote, SHORT_MAX * 2), reason: str(r.reason, SHORT_MAX * 2), fix: str(r.fix, SHORT_MAX * 2) }))
    .filter(r => r.quote)
    .slice(0, RISKS_MAX);
  return { risks, fixedBody: str(obj.fixedBody, BODY_MAX) || originalBody };
}
