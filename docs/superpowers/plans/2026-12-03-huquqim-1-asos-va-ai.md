# Huquqim — 1-bosqich: Asos va Humo AI maslahatchi. Amalga oshirish rejasi

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Android'da loginsiz ishlaydigan Huquqim ilovasining asosi (dizayn tizimi, navigatsiya, shifrlangan lokal xotira, tezkor chiqish, anonim profil) va to'liq ishlaydigan Humo AI huquqiy maslahatchi (qonunlar bazasiga tayangan, o'ylab topilgan moddasiz).

**Architecture:** Mobil ilova yangi Expo repoda (`C:\Users\abduv\Desktop\Huquqim`), eSport ilovasining naqshlari asosida quriladi. Backend ForHumo.uz'da yangi `/api/huquq/ask` route va `src/lib/huquq-*.ts` yordamchilari sifatida yoziladi: qonun bo'laklari pgvector'da, AI javobi faqat server bergan bo'lak ID'lariga havola qila oladi. Suhbat faqat telefonda (SQLCipher) saqlanadi, serverda log yo'q.

**Tech Stack:** Expo SDK 58 + expo-router, expo-sqlite (SQLCipher), expo-secure-store, jest-expo · Next.js 15, Prisma 5.19 + pgvector (raw SQL), Gemini (`src/lib/ai.ts`), vitest.

**Spec:** `docs/superpowers/specs/2026-12-03-huquqim-design.md` (dizayn kanvasi: https://claude.ai/artifact/9VQ9mEzXczk8bXXMpTFDZb)

**Bosqichlar (har biri alohida reja):**
1. **Asos va Humo AI maslahatchi** (shu reja)
2. Murojaat: tayyorlash, ikki marta tekshiruv, yuborish kanallari, tekshirilgan katalog
3. Tezkor xabar: media, xarita, AI orqali organni aniqlash
4. Muhrlangan dalil: Android yozuvchi modul, shifrlash, `EvidenceStore`, seyf, tiklash kodi

## Global Constraints

- Platforma: **faqat Android** (v1). Paket nomi `uz.forhumo.huquqim`, scheme `huquqim`.
- Ilova nomi **Huquqim**, AI nomi **Humo AI**. "Powered by For Humo": logo (`C:\For Humo\Logo\For Humo\For-Humo-Logo-1563x1563.png`) va gradient matn `#0A5CFF → #0AA8F5 → #12C8F0`.
- UI tili v1'da faqat **lotin o'zbekcha**, lekin har bir matn `tr("kalit")` orqali olinadi (keyin ru/en/xorazm/qoraqalpoq qo'shiladi).
- Ranglar: fon `#F4F2EC`, yuza `#FFFFFF`, chiziq `#E2DED4`, matn `#15171C`, ikkilamchi matn `#5B6070`, accent `#0F6B57` (yumshoq `#E3EEE9`, to'q `#0A4F40`), shoshilinch `#C2410C`, kamera foni `#0B0C0E`. Shriftlar: Fraunces (sarlavha), Inter (matn), JetBrains Mono (kod/hash).
- **Emoji yo'q**, faqat Lucide ikonkalar (`lucide-react-native`). Native `Alert` yo'q, o'z dialog komponenti.
- Login talab qilinmaydi. Akkaunt, ism yoki telefon so'ralmaydi.
- Serverda Huquqim so'rovlari matni, javobi va IP **hech qayerga yozilmaydi** (`console.log` ham yo'q). Rate-limit faqat aylanib turadigan qurilma tokenining hash'i bo'yicha.
- AI ko'rsatgan har bir modda server bazasidan topilgan bo'lak bo'lishi shart. Bazada yo'q havola javobdan olib tashlanadi.
- Toshkent vaqti (`Asia/Tashkent`). Sana qurilmadan olinadi.
- Native modulni ilova ochilishida yuklanadigan route faylida tepada import qilma: lazy `require` va `requireOptionalNativeModule` bilan tekshir (eSport darsi).
- `require()` qilingan rasm kengaytmasi uning haqiqiy formatiga mos bo'lsin (release AAPT darsi).
- Backend commitlari ForHumo.uz qoidasi bo'yicha: commit → `git push origin main`. Docs bo'lmagan o'zgarishda `npx tsc --noEmit` toza bo'lishi shart. DB o'zgarishi `npx prisma db push` (interaktiv migrate emas).

## Review Focus

1. **Juda uzun yoki bo'sh xabar** — 4000 belgidan uzun matn qisqartirilib yuboriladi, bo'sh xabar tugmasi o'chiq turadi; server 400 qaytaradi, ilova qulamaydi. (Task 5, Task 10 testlari)
2. **Internet yo'q yoki server 429/503** — foydalanuvchi xabari yo'qolmaydi, "Qayta urinish" tugmasi chiqadi, qoralama saqlanadi. (Task 10)
3. **AI JSON o'rniga matn qaytarsa yoki mavjud bo'lmagan bo'lak ID'sini ko'rsatsa** — javob baribir ko'rsatiladi, soxta havola tashlab yuboriladi, havolasiz javobda "aniq modda topilmadi" eslatmasi turadi. (Task 4)
4. **Tezkor chiqish tugmasi juda tez 2 marta bosilsa** — 2 bosish ogohlantirish oynasini ochadi (darhol chiqmaydi); 3+ bosish ogohlantirishsiz chiqadi; chiqishdan keyin qayta ochilganda eski suhbatlar ko'rinmaydi. (Task 8)
5. **Telefon raqami, pasport, JShShIR turli yozilishda** (`+998 90 123-45-67`, `90 1234567`, `AA 1234567`) — AI'ga ketmasdan oldin almashtiriladi va javobda joyiga qaytariladi. (Task 7)

---

## Backend (ForHumo.uz)

### Task 1: Qonun bo'laklari modeli va maqola bo'yicha bo'lish

**Files:**
- Modify: `prisma/schema.prisma` (oxiriga)
- Create: `src/lib/huquq-chunk.ts`
- Test: `src/lib/huquq-chunk.test.ts`

**Interfaces:**
- Produces: Prisma model `HuquqLawChunk`; `splitArticles(text: string, doc: LawDocMeta): LawChunk[]`; turlar `LawDocMeta { code: string; title: string; edition: string; url: string }`, `LawChunk { id: string; docCode: string; docTitle: string; article: string; edition: string; url: string; text: string }`.

- [ ] **Step 1: Failing test yoz**

```ts
import { describe, it, expect } from "vitest";
import { splitArticles } from "./huquq-chunk";

const doc = { code: "MK", title: "Mehnat kodeksi", edition: "2022-10-28", url: "https://lex.uz/docs/0" };
const text = "1-modda. Maqsad\nBirinchi matn.\n2-modda. Tushunchalar\nIkkinchi matn.\nDavomi.\n125-modda. Ish haqi\nUchinchi.";

describe("splitArticles", () => {
  it("har bir moddani alohida bo'lakka ajratadi", () => {
    const r = splitArticles(text, doc);
    expect(r.map(c => c.article)).toEqual(["1", "2", "125"]);
    expect(r[1].text).toBe("2-modda. Tushunchalar\nIkkinchi matn.\nDavomi.");
    expect(r[2].id).toBe("MK-125");
    expect(r[0].docTitle).toBe("Mehnat kodeksi");
  });
  it("3500 belgidan uzun moddani qismlarga bo'ladi, raqamni saqlab", () => {
    const long = "7-modda. Uzun\n" + "a".repeat(8000);
    const r = splitArticles(long, doc);
    expect(r.length).toBe(3);
    expect(r.every(c => c.article === "7")).toBe(true);
    expect(r.map(c => c.id)).toEqual(["MK-7", "MK-7.2", "MK-7.3"]);
  });
  it("modda topilmasa bo'sh ro'yxat", () => {
    expect(splitArticles("Kirish so'zi", doc)).toEqual([]);
  });
});
```

- [ ] **Step 2: Ishga tushir, yiqilishini ko'r**
Run: `npx vitest run src/lib/huquq-chunk.test.ts` · Expected: FAIL (modul yo'q)

- [ ] **Step 3: `splitArticles` ni yoz** — qator boshidagi `/^(\d+(?:-\d+)?)-modda\./m` bo'yicha bo'l; 3500 belgidan uzun bo'lakni 3500 lik qismlarga kes, ID `"<code>-<article>"`, keyingilari `".2"`, `".3"`.

- [ ] **Step 4: Prisma modelini qo'sh**

```prisma
// Huquqim — qonun bo'laklari (lex.uz). Embedding raw SQL orqali (nexus-embed naqshi).
model HuquqLawChunk {
  id        String                      @id   // "MK-125", "MK-7.2"
  docCode   String
  docTitle  String
  article   String
  edition   String
  url       String
  text      String
  embedding Unsupported("vector(768)")?
  updatedAt DateTime                    @updatedAt
  @@index([docCode])
}
```

- [ ] **Step 5: Test va tsc**
Run: `npx vitest run src/lib/huquq-chunk.test.ts && npx prisma generate && npx tsc --noEmit` · Expected: 3 PASS, tsc 0 xato

- [ ] **Step 6: DB'ga qo'llash va HNSW indeks**
Run: `npx prisma db push`, keyin `scripts/huquq-index.mjs` yoz va ishga tushir: `CREATE INDEX IF NOT EXISTS huquq_law_chunk_embedding_hnsw ON "HuquqLawChunk" USING hnsw (embedding vector_cosine_ops);` · Expected: "in sync" va indeks yaratildi

- [ ] **Step 7: Commit** — `git add prisma/schema.prisma src/lib/huquq-chunk* scripts/huquq-index.mjs && git commit -m "feat(huquq): qonun bo'laklari modeli va bo'lish" && git push origin main`

### Task 2: Qonun matnlarini yuklash (ingest) skripti

**Files:**
- Create: `data/huquq/laws/manifest.json`, `data/huquq/laws/<code>.txt` (har hujjat uchun)
- Create: `scripts/huquq-ingest.mts`

**Interfaces:**
- Consumes: `splitArticles` (Task 1), `aiEmbed(text): Promise<number[] | null>` (`src/lib/ai.ts`).
- Produces: to'ldirilgan `HuquqLawChunk` jadvali (embedding bilan).

- [ ] **Step 1: Manba matnlarni tayyorla** — lex.uz'dan quyidagilarning **amaldagi** tahririni oddiy UTF-8 matn sifatida `data/huquq/laws/` ga saqla: Konstitutsiya (2023), Mehnat kodeksi (2022), Jinoyat kodeksi, Ma'muriy javobgarlik to'g'risidagi kodeks, Fuqarolik kodeksi, Oila kodeksi, "Jismoniy va yuridik shaxslarning murojaatlari to'g'risida"gi qonun. Kodlar: `KONST`, `MK`, `JK`, `MJTK`, `FK`, `OK`, `MUROJAAT`. Har biri uchun `manifest.json` ga `{ code, title, edition, url }` yoz, `url` haqiqiy lex.uz havolasi bo'lsin (brauzerda ochib tekshir). Har bir fayl lotin yozuvida bo'lishi shart (lex.uz'da lotin versiyasi).

- [ ] **Step 2: Skript `scripts/huquq-ingest.mts`** — manifestni o'qiydi, har fayl uchun `splitArticles`, har bo'lakni `INSERT ... ON CONFLICT (id) DO UPDATE` bilan yozadi, `aiEmbed(docTitle + " " + article + "-modda. " + text)` natijasini `UPDATE "HuquqLawChunk" SET embedding = $1::vector WHERE id = $2` bilan qo'yadi. Faqat embedding'i NULL bo'laklar uchun embed (qayta ishga tushirish arzon). 429 bo'lsa 2s kutib davom. Oxirida hujjat bo'yicha bo'laklar soni va NULL embeddinglar sonini chiqaradi.

- [ ] **Step 3: Ishga tushir**
Run: `npx tsx scripts/huquq-ingest.mts` · Expected: har hujjat uchun bo'laklar soni > 0, "embedding NULL: 0"

- [ ] **Step 4: Tekshir** — `SELECT "docCode", count(*) FROM "HuquqLawChunk" GROUP BY 1` natijasi 7 qator, Konstitutsiya 150 dan ortiq bo'lak.

- [ ] **Step 5: Commit** — `data/huquq/` va skriptni commit qil, push.

### Task 3: Qonun qidiruvi va anonim rate-limit

**Files:**
- Create: `src/lib/huquq-law.ts`, `src/lib/huquq-rate.ts`
- Modify: `prisma/schema.prisma`
- Test: `src/lib/huquq-rate.test.ts`

**Interfaces:**
- Consumes: `aiEmbed` (`src/lib/ai.ts`), `prisma` (`src/lib/prisma.ts`).
- Produces: `searchLaw(query: string, k?: number): Promise<LawChunk[]>` (default `k = 8`); `deviceBucketKey(token: string, day: string, secret: string): string`; `huquqRateLimited(token: string | null, kind: "ask"): Promise<boolean>`; Prisma model `HuquqRateBucket { key String @id; count Int; day String }`.

- [ ] **Step 1: Failing test**

```ts
import { describe, it, expect } from "vitest";
import { deviceBucketKey, HUQUQ_ASK_DAILY_LIMIT } from "./huquq-rate";

describe("deviceBucketKey", () => {
  it("bir token va kun uchun barqaror, xom tokenni o'z ichiga olmaydi", () => {
    const a = deviceBucketKey("tok-123", "2026-12-03", "s");
    expect(a).toBe(deviceBucketKey("tok-123", "2026-12-03", "s"));
    expect(a).not.toContain("tok-123");
    expect(a).toMatch(/^[a-f0-9]{64}$/);
  });
  it("kun o'zgarsa kalit ham o'zgaradi", () => {
    expect(deviceBucketKey("t", "2026-12-03", "s")).not.toBe(deviceBucketKey("t", "2026-12-04", "s"));
  });
  it("kunlik limit 60", () => { expect(HUQUQ_ASK_DAILY_LIMIT).toBe(60); });
});
```

- [ ] **Step 2: Yiqilishini ko'r** — `npx vitest run src/lib/huquq-rate.test.ts` · FAIL

- [ ] **Step 3: Yoz** — `deviceBucketKey` = HMAC-SHA256(secret, `${token}:${day}`) hex. `huquqRateLimited`: token yo'q yoki 16 belgidan qisqa → `true`; kun = Toshkent sanasi `YYYY-MM-DD`; secret = `process.env.HUQUQ_RATE_SECRET ?? process.env.NEXTAUTH_SECRET`; `upsert` bilan `count` ni oshir, `count > HUQUQ_ASK_DAILY_LIMIT` bo'lsa `true`. DB xatosida `false` (fail-open). Kecha va undan eski bucket'larni har chaqiruvda emas, 1% ehtimol bilan `deleteMany({ where: { day: { lt: today } } })`.
`searchLaw`: `aiEmbed(query)` → `null` bo'lsa `[]`; aks holda `SELECT id, "docCode", "docTitle", article, edition, url, text FROM "HuquqLawChunk" WHERE embedding IS NOT NULL ORDER BY embedding <=> $1::vector LIMIT $2`.

- [ ] **Step 4: Model qo'sh, db push, test, tsc** — `npx prisma db push && npx vitest run src/lib/huquq-rate.test.ts && npx tsc --noEmit` · PASS, 0 xato

- [ ] **Step 5: Commit + push**

### Task 4: AI javobini yig'ish (soxta havolalarni tashlash)

**Files:**
- Create: `src/lib/huquq-answer.ts`
- Test: `src/lib/huquq-answer.test.ts`

**Interfaces:**
- Consumes: `LawChunk` (Task 1).
- Produces:
  - `HUQUQ_SYSTEM_PROMPT: string`
  - `buildContext(chunks: LawChunk[]): string` — bo'laklarni `[C1] Mehnat kodeksi, 125-modda: ...` ko'rinishida (har biri 1200 belgigacha)
  - `buildAnswer(raw: unknown, chunks: LawChunk[]): HuquqAnswer`
  - `interface HuquqAnswer { summary: string; citations: { docTitle: string; article: string; url: string; quote: string }[]; steps: { title: string; detail: string }[]; canDraft: boolean; noCitation: boolean }`

- [ ] **Step 1: Failing test**

```ts
import { describe, it, expect } from "vitest";
import { buildAnswer } from "./huquq-answer";

const chunks = [
  { id: "MK-125", docCode: "MK", docTitle: "Mehnat kodeksi", article: "125", edition: "2022", url: "https://lex.uz/x", text: "Ish haqi har oyda kamida ikki marta to'lanadi va hokazo uzun matn." },
];

describe("buildAnswer", () => {
  it("C-raqamni haqiqiy bo'lakka aylantiradi", () => {
    const a = buildAnswer({ summary: "S", citations: ["C1"], steps: [{ title: "T", detail: "D" }], canDraft: true }, chunks);
    expect(a.citations).toEqual([{ docTitle: "Mehnat kodeksi", article: "125", url: "https://lex.uz/x", quote: "Ish haqi har oyda kamida ikki marta to'lanadi va hokazo uzun matn." }]);
    expect(a.noCitation).toBe(false);
    expect(a.canDraft).toBe(true);
  });
  it("mavjud bo'lmagan havolani tashlaydi", () => {
    const a = buildAnswer({ summary: "S", citations: ["C1", "C9", "MK-999"], steps: [] }, chunks);
    expect(a.citations).toHaveLength(1);
  });
  it("JSON bo'lmagan matnni xulosa sifatida ko'rsatadi", () => {
    const a = buildAnswer("Oddiy matn javob", chunks);
    expect(a.summary).toBe("Oddiy matn javob");
    expect(a.citations).toEqual([]);
    expect(a.noCitation).toBe(true);
    expect(a.canDraft).toBe(false);
  });
  it("quote 280 belgidan oshmaydi", () => {
    const long = [{ ...chunks[0], text: "x".repeat(1000) }];
    expect(buildAnswer({ summary: "S", citations: ["C1"] }, long).citations[0].quote.length).toBeLessThanOrEqual(281);
  });
});
```

- [ ] **Step 2: Yiqilishini ko'r** — FAIL

- [ ] **Step 3: Yoz.** `steps` 5 tadan, `summary` 2000 belgidan oshmaydi; `quote` 280 belgida kesiladi va `…` qo'shiladi. `HUQUQ_SYSTEM_PROMPT` aynan quyidagi talablarni o'z ichiga oladi:

```
Sen "Humo AI" — Huquqim ilovasining O'zbekiston qonunchiligi bo'yicha yordamchisisan.
TIL: faqat lotin o'zbekcha, oddiy va tushunarli. EMOJI ISHLATMA.
Faqat berilgan [C1]..[Cn] qonun bo'laklariga tayan. Bo'laklarda javob bo'lmasa, citations bo'sh bo'lsin va buni ochiq ayt. Modda raqamini o'ylab topma.
Foydalanuvchini qoralama, uni eng qonuniy yo'lga yo'naltir. Noqonuniy ishga yordam berma.
[ISM], [TELEFON] kabi belgilarni o'zgartirmasdan qoldir.
Faqat JSON qaytar: {"summary": "...", "citations": ["C1"], "steps": [{"title": "...", "detail": "..."}], "canDraft": true|false}
canDraft = yozma murojaat (talabnoma/ariza/shikoyat) foydali bo'lsa true.
```

- [ ] **Step 4: PASS** — `npx vitest run src/lib/huquq-answer.test.ts`

- [ ] **Step 5: Commit + push**

### Task 5: `POST /api/huquq/ask` route

**Files:**
- Create: `src/app/api/huquq/ask/route.ts`
- Create: `src/lib/huquq-validate.ts`
- Test: `src/lib/huquq-validate.test.ts`

**Interfaces:**
- Consumes: `huquqRateLimited` (Task 3), `searchLaw` (Task 3), `buildContext`, `buildAnswer`, `HUQUQ_SYSTEM_PROMPT` (Task 4), `aiAvailable`, `aiChat` (`src/lib/ai.ts`).
- Produces: HTTP shartnoma — so'rov `POST /api/huquq/ask`, sarlavha `X-Huquq-Device: <token>`, tana `{ messages: { role: "user" | "model"; text: string }[] }`; javob `200 HuquqAnswer`, xatolar `400 {code:"BAD_INPUT"}`, `429 {code:"RATE"}`, `503 {code:"AI_UNAVAILABLE"}`. `parseAskBody(body: unknown): { ok: true; messages: ChatMsg[] } | { ok: false }`.

- [ ] **Step 1: Failing test (`parseAskBody`)**

```ts
import { describe, it, expect } from "vitest";
import { parseAskBody } from "./huquq-validate";

describe("parseAskBody", () => {
  it("oxirgi 10 xabarni oladi va har birini 4000 belgida kesadi", () => {
    const msgs = Array.from({ length: 14 }, (_, i) => ({ role: i % 2 ? "model" : "user", text: "x".repeat(5000) }));
    msgs[13].role = "user";
    const r = parseAskBody({ messages: msgs });
    expect(r.ok).toBe(true);
    if (r.ok) { expect(r.messages).toHaveLength(10); expect(r.messages[0].text.length).toBe(4000); }
  });
  it("oxirgi xabar foydalanuvchiniki bo'lmasa yoki bo'sh bo'lsa rad etadi", () => {
    expect(parseAskBody({ messages: [{ role: "model", text: "a" }] }).ok).toBe(false);
    expect(parseAskBody({ messages: [{ role: "user", text: "   " }] }).ok).toBe(false);
    expect(parseAskBody({}).ok).toBe(false);
    expect(parseAskBody(null).ok).toBe(false);
  });
});
```

- [ ] **Step 2: Yiqilishini ko'r** — FAIL

- [ ] **Step 3: `parseAskBody` va route'ni yoz.** Route tartibi: `aiAvailable()` → 503; `huquqRateLimited(header)` → 429; `parseAskBody` → 400; `searchLaw(oxirgi foydalanuvchi matni)`; `aiChat(messages, { system: HUQUQ_SYSTEM_PROMPT + "\n\nQONUN BO'LAKLARI:\n" + buildContext(chunks), temperature: 0.3, json: true })`; `buildAnswer(JSON.parse yoki xom matn, chunks)`. AI xatosida 503. Javob sarlavhasi `Cache-Control: no-store`. Route ichida **hech qanday** `console.*`, `aiUsage` yoki DB yozuvi yo'q (rate bucket'dan tashqari).

- [ ] **Step 4: Test va tsc** — `npx vitest run src/lib/huquq-validate.test.ts && npx tsc --noEmit` · PASS, 0

- [ ] **Step 5: Jonli tekshiruv (deploydan keyin)**
Run: `curl -s -X POST https://www.forhumo.uz/api/huquq/ask -H "Content-Type: application/json" -H "X-Huquq-Device: test-device-token-000001" -d "{\"messages\":[{\"role\":\"user\",\"text\":\"Ish haqim 3 oydan beri berilmayapti\"}]}"` · Expected: `summary` o'zbekcha, `citations` ichida Mehnat kodeksi moddasi, `url` lex.uz

- [ ] **Step 6: Commit + push** (Vercel avtomatik deploy qiladi; deploy holatini tekshir)

---

## Mobil ilova (yangi repo `C:\Users\abduv\Desktop\Huquqim`)

### Task 6: Loyiha skeleti, dizayn tokenlari, test muhiti

**Files:**
- Create: `package.json`, `app.json`, `eas.json`, `tsconfig.json`, `babel.config.js`, `jest.config.js`, `.gitignore`, `src/app/_layout.tsx`, `src/app/(tabs)/_layout.tsx`, `src/theme/tokens.ts`, `src/i18n/index.ts`, `src/i18n/uz.ts`, `src/components/PoweredBy.tsx`, `assets/brand/forhumo-logo.png`
- Copy (eSport'dan moslab): `src/components/ui/dialog.tsx`, `src/lib/prefs.ts`
- Test: `src/i18n/index.test.ts`

**Interfaces:**
- Produces: `T` (tokens obyekti, Global Constraints'dagi ranglar: `bg, surface, line, ink, muted, accent, accentSoft, accentInk, alert, dark`); `tr(key: keyof typeof uz, vars?: Record<string, string>): string`; `<PoweredBy />`; `uiAlert` (dialog); tablar: `index` (Bosh), `chats` (Suhbatlar), `vault` (Seyf — 4-bosqichgacha "tez kunda" ekrani), `profile` (Profil).

- [ ] **Step 1:** eSport `package.json` dagi Expo SDK 58 versiyalarini aynan ko'chir, faqat kerakli paketlar: expo, expo-router, expo-font, expo-splash-screen, expo-status-bar, expo-secure-store, expo-sqlite, expo-crypto, expo-localization, react-native-safe-area-context, react-native-screens, react-native-svg, lucide-react-native, `@expo-google-fonts/inter`, `@expo-google-fonts/fraunces`, `@expo-google-fonts/jetbrains-mono`; dev: jest-expo, jest, `@types/jest`, typescript. `app.json`: name "Huquqim", slug "huquqim", owner "for-humo", android.package `uz.forhumo.huquqim`, scheme `huquqim`, `userInterfaceStyle: "light"`, plugin `["expo-sqlite", { "useSQLCipher": true }]`. `eas.json`: eSport'dagi kabi `development`/`preview`(apk)/`production`, env `EXPO_PUBLIC_API_BASE=https://www.forhumo.uz`.

- [ ] **Step 2: Failing test**

```ts
import { tr } from "./index";
test("kalit bo'yicha matn va o'zgaruvchi qo'yish", () => {
  expect(tr("home.title")).toBe("Qonun nima deydi? Bemalol so‘rang.");
  expect(tr("chat.deleteConfirm", { n: "3" })).toContain("3");
});
test("yo'q kalitda kalitning o'zi qaytadi", () => {
  // @ts-expect-error ataylab noto'g'ri kalit
  expect(tr("yoq.kalit")).toBe("yoq.kalit");
});
```

- [ ] **Step 3: Yiqilishini ko'r** — `npx jest src/i18n` · FAIL

- [ ] **Step 4: Yoz** — `uz.ts` (dizayn kanvasidagi matnlar: home.title, home.privacyBadge "Akkauntsiz · Hech narsa saqlanmaydi", home.inputLabel "HUMO AI’GA YOZING", home.inputPlaceholder "O‘z so‘zingiz bilan yozing. Ism, manzil kerak emas.", chat.storedLocally "Faqat shu telefonda saqlanadi", chat.disclaimer "AI javobi umumiy yo‘l-yo‘riq. Murakkab ishda advokat bilan maslahatlashing.", chat.deleteConfirm "{n} ta suhbat o‘chiriladi" va boshqalar), `tr` `{name}` almashtirish bilan. Tokenlar, shriftlar (`_layout.tsx` da yuklanadi), 4 tabli layout (Lucide ikonlar: House, MessageCircle, Vault, User), `PoweredBy` (logo `assets/brand/forhumo-logo.png` + gradient matn; RN'da gradient matn uchun `react-native-svg` `<LinearGradient>` + `<Text>`).

- [ ] **Step 5: PASS va ishga tushish** — `npx jest && npx tsc --noEmit && npx expo export --platform android` · Expected: testlar PASS, tsc 0, export xatosiz (release bundling tekshiruvi)

- [ ] **Step 6: Commit** — `git init && git add -A && git commit -m "feat: Huquqim skeleti, tokenlar, i18n"` (remote founder yaratgach ulanadi)

### Task 7: PII-tozalagich (qurilmada)

**Files:**
- Create: `src/privacy/pii.ts`
- Test: `src/privacy/pii.test.ts`

**Interfaces:**
- Produces: `scrub(text: string): { clean: string; map: Record<string, string> }`; `restore(text: string, map: Record<string, string>): string`. Belgilar: `[TELEFON_1]`, `[PASPORT_1]`, `[JSHSHIR_1]`, `[KARTA_1]`, `[EMAIL_1]`, `[ISM_1]`.

- [ ] **Step 1: Failing test**

```ts
import { scrub, restore } from "./pii";

test.each([
  ["Raqamim +998 90 123-45-67", "Raqamim [TELEFON_1]"],
  ["tel 90 1234567 ga qo'ng'iroq", "tel [TELEFON_1] ga qo'ng'iroq"],
  ["pasport AA 1234567", "pasport [PASPORT_1]"],
  ["JShShIR 31234567890123", "JShShIR [JSHSHIR_1]"],
  ["karta 8600 1234 5678 9012", "karta [KARTA_1]"],
  ["pochta ali@mail.uz", "pochta [EMAIL_1]"],
  ["Mening ismim Aliyev Vali, yordam bering", "Mening ismim [ISM_1], yordam bering"],
])("%s", (input, expected) => {
  expect(scrub(input).clean).toBe(expected);
});

test("bir xil qiymat bitta belgi oladi, restore aslini qaytaradi", () => {
  const { clean, map } = scrub("+998901234567 va yana +998901234567, ikkinchisi 99 765 43 21");
  expect(clean).toBe("[TELEFON_1] va yana [TELEFON_1], ikkinchisi [TELEFON_2]");
  expect(restore("Siz [TELEFON_2] ga yozing", map)).toBe("Siz 99 765 43 21 ga yozing");
});

test("modda raqamlari va summalar tegilmaydi", () => {
  const t = "125-modda bo'yicha 3 oylik 4 500 000 so'm";
  expect(scrub(t).clean).toBe(t);
});
```

- [ ] **Step 2: Yiqilishini ko'r** — FAIL

- [ ] **Step 3: Yoz** — tartib: email → karta (16 raqam, bo'sh joy/chiziq bilan) → JShShIR (aniq 14 raqam) → pasport (`[A-Z]{2}\s?\d{7}`) → telefon (`(\+?998[\s-]?)?\(?(9\d|33|88|77|50|55|20)\)?[\s-]?\d{3}[\s-]?\d{2}[\s-]?\d{2}`) → ism (`\b(ismim|men|familiyam)\s+` dan keyingi 1–3 bosh harfli so'z; `\b` sababli "Mening" ichidagi "men" mos kelmaydi). Summa va "N-modda" naqshlari mos kelmasligi testlar bilan kafolatlanadi.

- [ ] **Step 4: PASS** — `npx jest src/privacy`

- [ ] **Step 5: Commit**

### Task 8: Shifrlangan lokal xotira va tezkor chiqish

**Files:**
- Create: `src/store/db.ts`, `src/store/chats.ts`, `src/safety/tapBurst.ts`, `src/safety/quickExit.ts`, `src/components/QuickExitButton.tsx`, `src/components/QuickExitSheet.tsx`
- Create: `modules/huquq-exit/` (lokal Expo modul: `expo-module.config.json`, `android/src/main/java/uz/forhumo/huquqexit/HuquqExitModule.kt`, `index.ts`)
- Test: `src/safety/tapBurst.test.ts`, `src/store/chats.test.ts`

**Interfaces:**
- Produces:
  - `openDb(): Promise<SQLiteDatabase>` — kalit `SecureStore` `huquq.dbkey` (yo'q bo'lsa `expo-crypto` 32 bayt yaratadi), `PRAGMA key`.
  - `chats.ts`: `type Chat = { id: string; title: string; updatedAt: number }`, `type Msg = { id: string; chatId: string; role: "user" | "model"; text: string; answer: HuquqAnswer | null; createdAt: number; failed: boolean }`; `createChat(title: string): Promise<Chat>`, `listChats(): Promise<Chat[]>`, `getMessages(chatId: string): Promise<Msg[]>`, `addMessage(m: Omit<Msg, "id" | "createdAt">): Promise<Msg>`, `markFailed(id: string, failed: boolean): Promise<void>`, `deleteChat(id: string): Promise<void>`, `titleFrom(text: string): string` (birinchi 48 belgi, so'z chegarasida).
  - `createTapBurst(opts: { windowMs: number; burst: number; onSingle: () => void; onBurst: () => void }): { tap(): void; dispose(): void }` — ilovada `windowMs = 450`, `burst = 3`.
  - `performQuickExit(): Promise<void>` — DB faylini yopib o'chiradi, `SecureStore` dagi `huquq.*` kalitlarni o'chiradi, keyin `HuquqExit.finishAndRemoveTask()` (modul yo'q bo'lsa `BackHandler.exitApp()`).

- [ ] **Step 1: Failing test (`tapBurst`)**

```ts
import { createTapBurst } from "./tapBurst";
jest.useFakeTimers();

test("bitta bosish 450ms dan keyin onSingle", () => {
  const s = jest.fn(), b = jest.fn();
  const t = createTapBurst({ windowMs: 450, burst: 3, onSingle: s, onBurst: b });
  t.tap(); jest.advanceTimersByTime(449); expect(s).not.toHaveBeenCalled();
  jest.advanceTimersByTime(1); expect(s).toHaveBeenCalledTimes(1); expect(b).not.toHaveBeenCalled();
});
test("ikki tez bosish ham onSingle (ogohlantirish), darhol chiqmaydi", () => {
  const s = jest.fn(), b = jest.fn();
  const t = createTapBurst({ windowMs: 450, burst: 3, onSingle: s, onBurst: b });
  t.tap(); jest.advanceTimersByTime(200); t.tap(); jest.advanceTimersByTime(450);
  expect(s).toHaveBeenCalledTimes(1); expect(b).not.toHaveBeenCalled();
});
test("uch tez bosish darhol onBurst, onSingle chaqirilmaydi", () => {
  const s = jest.fn(), b = jest.fn();
  const t = createTapBurst({ windowMs: 450, burst: 3, onSingle: s, onBurst: b });
  t.tap(); t.tap(); t.tap();
  expect(b).toHaveBeenCalledTimes(1);
  jest.advanceTimersByTime(1000); expect(s).not.toHaveBeenCalled();
});
```

- [ ] **Step 2: Yiqilishini ko'r** — FAIL

- [ ] **Step 3: `createTapBurst` ni yoz** — har bosishda taymer yangilanadi; hisob `burst` ga yetsa darhol `onBurst` va hisob nolga.

- [ ] **Step 4: `chats.test.ts`** — `titleFrom` uchun: `titleFrom("Ishxonam 3 oydan beri ish haqimni bermayapti, nima qilay?")` → `"Ishxonam 3 oydan beri ish haqimni bermayapti,"` (48 belgidan oshmaydi, so'z o'rtasida kesilmaydi); bo'sh matn → `"Yangi suhbat"`. Avval FAIL, keyin yoz.

- [ ] **Step 5: DB, repozitoriy va chiqish** — jadvallar `chats(id TEXT PK, title, updatedAt INTEGER)`, `messages(id TEXT PK, chatId, role, text, answer TEXT JSON, createdAt INTEGER, failed INTEGER)`. Kotlin modul: `Function("finishAndRemoveTask") { appContext.currentActivity?.finishAndRemoveTask() }`. `QuickExitButton` (bosh sahifa tepasi, qizil kontur, "Chiqish") `createTapBurst` ishlatadi: `onSingle` → `QuickExitSheet` (dizayn 9-ekran: matn, "Tushundim, ma’lumotlarim telefonda qolmaydi" belgisi, "Bekor qilish" / "Davom etish"; belgisiz "Davom etish" o'chiq), `onBurst` → `performQuickExit()`. Modulni lazy require bilan chaqir.

- [ ] **Step 6: PASS** — `npx jest && npx tsc --noEmit`

- [ ] **Step 7: Qurilmada tekshiruv (dev build)** — 3 marta tez bos → ilova yopiladi va so'nggi ilovalar ro'yxatida yo'q; qayta ochilganda suhbatlar ro'yxati bo'sh. 1 marta bos → oyna chiqadi, belgisiz "Davom etish" ishlamaydi.

- [ ] **Step 8: Commit**

### Task 9: API mijoz va aylanuvchi qurilma tokeni

**Files:**
- Create: `src/api/huquq.ts`, `src/api/deviceToken.ts`
- Test: `src/api/deviceToken.test.ts`

**Interfaces:**
- Consumes: `scrub`, `restore` (Task 7); `HuquqAnswer` turi (backend Task 4 bilan bir xil, `src/api/types.ts` ga ko'chiriladi).
- Produces: `currentDeviceToken(now: Date): Promise<string>` — har ISO-haftada yangi tasodifiy 32 belgili token (`SecureStore` `huquq.devtok` = `{week, token}`); `isoWeek(d: Date): string` (`"2026-W49"`); `ask(history: { role: "user" | "model"; text: string }[]): Promise<HuquqAnswer>` — har xabarni `scrub` qiladi, javobdagi `summary`, `steps[].title/detail` ni `restore` qiladi; xatolar `class AskError { code: "OFFLINE" | "RATE" | "UNAVAILABLE" | "BAD_INPUT" }`.

- [ ] **Step 1: Failing test** — `isoWeek(new Date("2026-12-03T10:00:00+05:00"))` → `"2026-W49"`; `isoWeek(new Date("2027-01-01T10:00:00+05:00"))` → `"2026-W53"`.
- [ ] **Step 2: Yiqilishini ko'r** — FAIL
- [ ] **Step 3: Yoz** — `ask` `fetch(API_BASE + "/api/huquq/ask")`, `X-Huquq-Device` sarlavhasi, 30s timeout (`AbortController`), status → `AskError` kodi; tarmoq xatosi → `OFFLINE`.
- [ ] **Step 4: PASS** — `npx jest src/api`
- [ ] **Step 5: Commit**

### Task 10: Bosh sahifa va Humo AI suhbat ekrani

**Files:**
- Create: `src/app/(tabs)/index.tsx`, `src/app/chat/[id].tsx`, `src/components/chat/AnswerCard.tsx`, `src/components/chat/Composer.tsx`, `src/components/home/QuickTile.tsx`, `src/app/soon.tsx`
- Test: `src/components/chat/composerState.test.ts` (+ `composerState.ts`)

**Interfaces:**
- Consumes: `chats.ts` (Task 8), `ask`, `AskError` (Task 9), `QuickExitButton` (Task 8), `PoweredBy`, `tr`, `T` (Task 6).
- Produces: `composerState(text: string, sending: boolean): { canSend: boolean; overLimit: boolean }` (limit 4000); route `chat/[id]` (`id = "new"` yangi suhbat ochadi).

- [ ] **Step 1: Failing test** — `composerState("", false).canSend === false`; `composerState("   ", false).canSend === false`; `composerState("salom", true).canSend === false`; `composerState("x".repeat(4001), false)` → `{ canSend: false, overLimit: true }`.
- [ ] **Step 2: Yiqilishini ko'r** — FAIL
- [ ] **Step 3: `composerState` ni yoz, PASS**
- [ ] **Step 4: Bosh sahifa (dizayn 1-ekran)** — logo + "Huquqim", til tugmasi "O‘Z" (hozircha faqat ko'rinish), `QuickExitButton`, maxfiylik belgisi, sarlavha, "HUMO AI’GA YOZING" kartasi (bosilsa `chat/new`), 2 ta tayyor savol chipi, "TEZKOR HIMOYA" 2×2 plitkalar: kamera va audio (4-bosqich), tezkor xabar (3-bosqich), advokatlar → hozircha `soon` ekraniga ("Tez kunda" + qisqa tavsif), `PoweredBy`.
- [ ] **Step 5: Suhbat ekrani (dizayn 2-ekran)** — sarlavha "Humo AI" + "Faqat shu telefonda saqlanadi", foydalanuvchi pufakchasi (qora), `AnswerCard`: xulosa, havola chiplari (bosilsa `url` brauzerda ochiladi), "QADAMLAR, TARTIB BILAN" raqamli ro'yxat, `noCitation` bo'lsa "Aniq modda topilmadi, advokat bilan maslahatlashing" eslatmasi, `canDraft` bo'lsa "Yozma talabni tayyorlash" tugmasi (2-bosqichgacha `soon` ga), pastida `chat.disclaimer`. Yuborish: xabar avval DB'ga, keyin `ask`; xatoda `markFailed` va pufakcha ostida "Qayta urinish" (OFFLINE: "Internet yo‘q", RATE: "Bugungi limit tugadi, ertaga urinib ko‘ring", UNAVAILABLE: "Humo AI band, birozdan keyin"). Javob kelguncha 3 nuqtali yuklanish.
- [ ] **Step 6: Tekshiruv** — `npx jest && npx tsc --noEmit`; dev build'da: savol → havolali javob; samolyot rejimida yuborish → "Qayta urinish" chiqadi, internet qaytgach bosilsa javob keladi; ilovani qayta ochganda suhbat joyida.
- [ ] **Step 7: Commit**

### Task 11: Suhbatlar ro'yxati, Profil va preview build

**Files:**
- Create: `src/app/(tabs)/chats.tsx`, `src/app/(tabs)/profile.tsx`, `src/app/(tabs)/vault.tsx`

**Interfaces:**
- Consumes: `listChats`, `deleteChat` (Task 8), `uiAlert` (Task 6), `PoweredBy`.

- [ ] **Step 1: Suhbatlar** — ro'yxat (sarlavha + sana `dd.MM.yyyy`), bosilsa `chat/[id]`, uzoq bosish → o'z dialogi bilan o'chirish tasdig'i; bo'sh holatda "Hali suhbat yo‘q" va "Humo AI'ga yozish" tugmasi.
- [ ] **Step 2: Profil (dizayn 13-ekran, anonim holat)** — "Siz anonimsiz" kartasi, "MyID bilan kirish" tugmasi o'chiq va yonida "Keyingi bosqich" belgisi, Sozlamalar: Til (O‘zbek), Tezkor chiqish ("3 marta bosish = darhol" + tushuntirish), `PoweredBy`.
- [ ] **Step 3: Seyf tabi** — 4-bosqichgacha `soon` mazmuni ("Muhrlangan dalil tez kunda").
- [ ] **Step 4: Preview build** — `npx eas build -p android --profile preview` · Expected: APK tayyor; founder telefonida: savol-javob, tezkor chiqish (1 va 3 bosish), suhbatlar ro'yxati, o'chirish, Profil ishlaydi.
- [ ] **Step 5: Commit**
