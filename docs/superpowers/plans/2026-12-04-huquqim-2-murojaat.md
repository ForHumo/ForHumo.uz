# Huquqim — 2-bosqich: Murojaat. Amalga oshirish rejasi

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Humo AI javobidagi "Yozma talabni tayyorlash" tugmasidan boshlab, foydalanuvchi vaziyatiga moslab yozilgan murojaatni tayyorlash, ikki marta tekshirish va tanlangan kanal orqali yuborish (portal, Telegram bot, pochta, PDF/Word, nusxa).

**Architecture:** Backend (ForHumo.uz) ga ikki anonim AI route qo'shiladi: `/api/huquq/draft` (suhbatdan murojaat yozadi va o'zi tekshiradi) va `/api/huquq/review` (foydalanuvchi o'zgartirgan matndagi xavflarni topadi), hamda tekshirilgan organ katalogi `/api/huquq/catalog`. Mobil ilovada murojaatlar shu shifrlangan SQLite'da saqlanadi; ism va boshqa shaxsiy maydonlar faqat telefonda to'ldiriladi, serverga hech qachon ketmaydi. Kanal amallari (ilova/sayt ochish, `mailto:`, nusxa, PDF/Word) qurilmada bajariladi.

**Tech Stack:** Backend: Next 15 route, `lib/ai.ts aiChat`, vitest. Mobil: Expo SDK 58, expo-router, jest-expo; yangi native modullar `expo-clipboard`, `expo-print`, `expo-sharing`, `expo-file-system` (shu sabab bosqich oxirida yangi EAS build kerak), `docx` (sof JS).

**Spec:** `docs/superpowers/specs/2026-12-03-huquqim-design.md` (5-bo'lim "Humo AI va murojaat", "Yuborish", "Imzo"; 5a; 6-bo'lim). Dizayn kanvasi ekranlari: 3 · Murojaat, 10 · 2-tekshiruv va javobgarlik, 11 · Yuborish usuli va imzo, 12 · Telegram bot yo'riqnomasi — https://claude.ai/artifact/9VQ9mEzXczk8bXXMpTFDZb

## Global Constraints

- 1-bosqich rejasidagi barcha Global Constraints amal qiladi (faqat Android, lotin o'zbekcha `tr()` orqali, ranglar/shriftlar, emoji yo'q, Lucide ikonkalar, native Alert yo'q — `uiAlert`/o'z dialoglari).
- Maxfiylik: `draft` va `review` route'larida `console.*`, `aiUsage`, DB yozuvi YO'Q (faqat rate bucket). `Cache-Control: no-store`. AI'ga ketadigan har matn avval qurilmada `scrubMany` dan o'tadi, javob `restore` bilan qaytariladi.
- Murojaatdagi shaxsiy maydonlar (`[F.I.Sh.]`, `[Manzil]`, `[Telefon]` va h.k.) AI tomonidan faqat kvadrat qavsli joy egasi sifatida yoziladi; foydalanuvchi ularni telefonda to'ldiradi; to'ldirilgan matn hech qachon `draft`/`review` ga yuborilmaydi — review'ga joy egalari qaytarilgan (to'ldirilmagan) shakl yuboriladi.
- Organ nomi, bot manzili, email va portal bo'limi FAQAT katalogdan olinadi. AI ularni yozmaydi; AI faqat katalogdagi `organId` lardan birini taklif qiladi (yoki hech birini).
- Sana qurilmadan olinadi (`DD.MM.YYYY`, Toshkent).
- Imzo: portal → imzo kerak emas; qog'oz → PDF/Word'da imzo va sana joyi bo'sh; E-IMZO o'chiq, "keyingi bosqich" belgisi bilan. Ekranga chizilgan imzo yo'q.
- Javobgarlik belgisi: foydalanuvchi AI ogohlantirishiga qaramay o'z matnida qolsa, belgisiz davom etib bo'lmaydi.
- Kunlik limit: `draft` va `review` alohida bucket (`kind`), har biri 20/kun/qurilma; global shift umumiy.

## Review Focus

1. **Juda uzun suhbat yoki matn.** `draft` ga 10 xabardan ortiq, `review` ga 8000 belgidan uzun matn kelsa — 400 emas, oxirgi 10 xabar / birinchi 8000 belgi bilan ishlashi kerak; mobil tomonda tahrir maydoni 8000 belgida to'xtaydi.
2. **AI joy egasini yo'qotib yuborishi.** Model `[F.I.Sh.]` o'rniga o'ylab topilgan ism yozsa yoki PII belgisini (`[ISM_1]`) ochib qo'ysa — `buildDraft` `[ISM_n]`, `[TELEFON_n]` kabi belgilarni `[F.I.Sh.]`/`[Telefon]` ga almashtiradi; restore'dan keyin foydalanuvchining haqiqiy ismi hujjatga avtomatik tushmaydi.
3. **Tezkor chiqish murojaat ustida.** Draft/review so'rovi davomida chiqilsa, javob DB'ga yozilmaydi (exitGate), ekranlar bo'sh holatga qaytadi.
4. **Katalog yuklanmasa (oflayn).** Yuborish ekrani ilova ichidagi zaxira katalog bilan ishlaydi; Telegram/pochta organi bo'lmasa bu kanallar "organ tanlanmagan" holatida o'chiq bo'ladi, PDF/nusxa doim ishlaydi.
5. **Ilova o'rnatilmagan.** pm.gov.uz / my.gov.uz / Telegram ilovasi bo'lmasa sayt brauzerda ochiladi; `mailto:` ochadigan ilova bo'lmasa matn nusxalanadi va xabar chiqadi.

---

## Fayl tuzilmasi

**ForHumo.uz**
- Create `src/lib/huquq-draft.ts` — draft prompti, `buildDraft()`, `buildReview()`, joy egasi normalizatsiyasi. Test: `src/lib/huquq-draft.test.ts`.
- Create `src/lib/huquq-catalog.ts` — tekshirilgan katalog (seed), `publicCatalog()`. Test: `src/lib/huquq-catalog.test.ts`.
- Create `src/app/api/huquq/draft/route.ts`, `src/app/api/huquq/review/route.ts`, `src/app/api/huquq/catalog/route.ts`.
- Modify `src/lib/huquq-rate.ts` — `kind: "ask" | "draft" | "review"`, kind bo'yicha limit.
- Modify `src/lib/huquq-validate.ts` — `parseDraftBody`, `parseReviewBody`.
- Create `docs/superpowers/specs/huquqim-katalog-qoralama.md` — founder tasdiqlashi uchun organ/bot/email qoralamasi (manba havolasi bilan).

**Huquqim**
- Create `src/store/drafts.ts` (+ `db.ts` da `drafts` jadvali). Test: `src/store/draftText.test.ts` (sof funksiyalar `src/store/draftText.ts`).
- Create `src/api/draft.ts` (draft/review/catalog mijozi, `huquq.ts` naqshi).
- Create `src/catalog/fallback.ts` (ilova ichidagi zaxira katalog — server seed nusxasi).
- Create `src/send/channels.ts` (kanal amallari), `src/send/docx.ts`, `src/send/pdf.ts`. Test: `src/send/channels.test.ts`.
- Create ekranlar: `src/app/draft/[id].tsx` (3), `src/app/draft/review.tsx` (10), `src/app/draft/send.tsx` (11), `src/app/draft/telegram.tsx` (12), `src/app/drafts.tsx` (Murojaatlarim ro'yxati).
- Modify `src/components/chat/AnswerCard.tsx` (tugma → draft yaratish), `src/app/(tabs)/chats.tsx` (Murojaatlarim bo'limi), `src/i18n/uz.ts`.

---

### Task 1: Backend — draft va review mantiqi

**Files:** Create `src/lib/huquq-draft.ts`, `src/lib/huquq-draft.test.ts`; Modify `src/lib/huquq-validate.ts` (+test).

**Interfaces:**
- Produces:
  - `interface HuquqDraft { docType: "talabnoma" | "ariza" | "shikoyat" | "murojaat"; title: string; addressee: string; body: string; organIds: string[]; selfCheck: { ok: boolean; notes: string[] } }`
  - `interface HuquqReview { risks: { quote: string; reason: string; fix: string }[]; fixedBody: string }`
  - `HUQUQ_DRAFT_PROMPT: string`, `HUQUQ_REVIEW_PROMPT: string`
  - `buildDraft(raw: unknown, allowedOrganIds: string[]): HuquqDraft`
  - `buildReview(raw: unknown, originalBody: string): HuquqReview`
  - `normalizePlaceholders(text: string): string`
  - `parseDraftBody(body: unknown): { ok: true; messages: ChatMsg[] } | { ok: false }` (= `parseAskBody` qoidalari)
  - `parseReviewBody(body: unknown): { ok: true; aiBody: string; userBody: string } | { ok: false }` (har biri bo'sh emas, 8000 belgigacha kesiladi)

- [ ] **Step 1: Failing testlar** (`huquq-draft.test.ts`):
  - `buildDraft` to'g'ri JSON → maydonlar o'tadi; `docType` ro'yxatda bo'lmasa `"murojaat"`.
  - `organIds` dan `allowedOrganIds` da yo'qlari tashlanadi (`["pm","fake"]`, allowed `["pm"]` → `["pm"]`).
  - `normalizePlaceholders("Men [ISM_1], tel [TELEFON_2]")` → `"Men [F.I.Sh.], tel [Telefon]"`; `[MANZIL_1]`→`[Manzil]`, `[PASPORT_1]`→`[Pasport]`, `[JSHSHIR_1]`→`[JShShIR]`, `[EMAIL_1]`→`[Email]`, `[KARTA_1]`→`[Karta raqami]`. `buildDraft` body va addressee'ga shuni qo'llaydi.
  - Bo'sh/buzuq javob → `body` bo'sh emas fallback (`"Murojaat matnini hozir tayyorlay olmadim. Birozdan keyin qayta urining."`), `selfCheck.ok=false`.
  - `buildReview`: `risks` 5 tagacha, `quote` bo'sh bo'lsa tashlanadi; `fixedBody` bo'sh bo'lsa `originalBody`.
  - `parseReviewBody({aiBody:"a",userBody:""})` → `{ok:false}`; 9000 belgili matn → 8000 ga kesiladi.
- [ ] **Step 2:** `npx vitest run src/lib/huquq-draft.test.ts` → FAIL (modul yo'q).
- [ ] **Step 3:** Yoz. Prompt talablari: lotin o'zbekcha, emoji yo'q; faqat berilgan qonun bo'laklariga tayanadi; shaxsiy ma'lumot o'rniga faqat `[F.I.Sh.]`, `[Manzil]`, `[Telefon]`, `[sana]`, `[Tashkilot nomi]`, `[lavozim]`, `[summa]` joy egalari; tahdid, haqorat, vakolatsiz organni tilga olish yo'q; javob JSON `{docType,title,addressee,body,organIds,selfCheck:{ok,notes}}`; `organIds` faqat promptga berilgan katalog ro'yxatidan. Review prompti: AI yozgan va foydalanuvchi o'zgartirgan matnni solishtiradi, faqat o'zgargan joylardagi huquqiy xavfni (tahdid, yolg'on da'vo, noto'g'ri organ, muhim maydon o'chirilgani) `{risks:[{quote,reason,fix}],fixedBody}` qaytaradi.
- [ ] **Step 4:** `npx vitest run` → hammasi PASS; `npx tsc --noEmit` → 0.
- [ ] **Step 5:** Commit `feat(huquq): murojaat draft va review mantiqi`.

### Task 2: Backend — katalog va route'lar

**Files:** Create `src/lib/huquq-catalog.ts` (+test), `src/app/api/huquq/{draft,review,catalog}/route.ts`, `docs/superpowers/specs/huquqim-katalog-qoralama.md`; Modify `src/lib/huquq-rate.ts` (+test).

**Interfaces:**
- Consumes: Task 1 hammasi; `searchLaw`, `buildContext`, `aiChat`, `aiAvailable`.
- Produces:
  - `interface CatalogOrgan { id: string; name: string; kind: "portal" | "organ"; url?: string; androidPackage?: string; email?: string; telegram?: string; topics: string[]; verifiedAt: string; source: string }`
  - `CATALOG: CatalogOrgan[]` — faqat `verifiedAt` to'ldirilganlar `publicCatalog()` da chiqadi.
  - `publicCatalog(): { version: string; organs: Omit<CatalogOrgan,"source">[] }`
  - `huquqRateLimited(token, kind: "ask" | "draft" | "review")` — limit: ask 60, draft 20, review 20.
  - `POST /api/huquq/draft` body `{messages}` → `HuquqDraft`; `POST /api/huquq/review` body `{aiBody,userBody}` → `HuquqReview`; `GET /api/huquq/catalog` → `publicCatalog()` (`Cache-Control: public, max-age=3600`).
  - Xato kodlari `ask` bilan bir xil: 429 `RATE`, 400 `BAD_INPUT`, 503 `AI_UNAVAILABLE`.

- [ ] **Step 1: Failing testlar:** `publicCatalog()` da `verifiedAt` bo'sh yozuv yo'q, `source` maydoni chiqmaydi, `id`lar takrorlanmaydi; `huquq-rate.test.ts` ga `limitFor("draft")===20`, `limitFor("ask")===60`.
- [ ] **Step 2:** vitest → FAIL.
- [ ] **Step 3:** Yoz. Seed'da hozircha faqat ikki portal tekshirilgan sifatida: `pm` (Virtual qabulxona, `https://pm.gov.uz`) va `my` (`https://my.gov.uz`); qolgan organlar (Davlat mehnat inspeksiyasi, IIV, prokuratura, iste'molchilar huquqlari agentligi va h.k.) `verifiedAt: ""` bilan, `docs/.../huquqim-katalog-qoralama.md` ga manba havolasi bilan yoziladi — founder tasdiqlagach to'ldiriladi. `draft` route: `searchLaw(oxirgi user xabari + oldingi xulosa)`, promptga `publicCatalog().organs` ning `id: name` ro'yxati qo'shiladi, `buildDraft(raw, ids)`. `review` route qonun qidiruvisiz, `buildReview`. Ikkalasida `ask` route'idagi maxfiylik izohi va `NO_STORE`.
- [ ] **Step 4:** vitest PASS, tsc 0. Lokal `npm run dev` bilan `curl` smoke: draft → JSON `body` bor; review → `risks` massiv; catalog → 2 organ.
- [ ] **Step 5:** Commit `feat(huquq): draft/review/catalog route'lar, kind bo'yicha limit`; push + deploy (CLAUDE.md ish uslubi); prod smoke `curl`.

### Task 3: Mobil — murojaat saqlash va matn yordamchilari

**Files:** Create `src/store/draftText.ts` (+test), `src/store/drafts.ts`; Modify `src/store/db.ts`.

**Interfaces:**
- Produces:
  - `type DraftStatus = "draft" | "sent"`; `type Draft = { id: string; chatId: string | null; docType: string; title: string; addressee: string; aiBody: string; body: string; fields: Record<string, string>; organIds: string[]; channel: string | null; signMode: "portal" | "paper" | null; acceptedRisk: boolean; status: DraftStatus; createdAt: number; sentAt: number | null }`
  - `draftText.ts`: `placeholdersIn(text: string): string[]` (takrorsiz, tartib bilan, `[...]` ichidagilar), `fillPlaceholders(text: string, fields: Record<string,string>): string`, `unfilled(text: string, fields): string[]`, `deviceDate(d?: Date): string` (`DD.MM.YYYY`, Asia/Tashkent).
  - `drafts.ts`: `createDraft(d: Omit<Draft,"id"|"createdAt"|"status"|"sentAt"|"channel"|"signMode"|"acceptedRisk"|"fields">): Promise<Draft>`, `getDraft(id)`, `listDrafts()`, `updateDraft(id, patch: Partial<Draft>)`, `markSent(id, channel)`, `deleteDraft(id)`.
  - `db.ts` `open()` ga `CREATE TABLE IF NOT EXISTS drafts (... json ustunlar: fields, organIds)`.

- [ ] **Step 1: Failing testlar** (`draftText.test.ts`): `placeholdersIn("A [F.I.Sh.] B [sana] C [F.I.Sh.]")` → `["F.I.Sh.","sana"]`; `fillPlaceholders` to'ldirilganini qo'yadi, to'ldirilmaganini qoldiradi; `unfilled` qolganlarni beradi; `deviceDate(new Date("2026-12-03T20:30:00Z"))` → `"04.12.2026"` (Toshkent +5).
- [ ] **Step 2:** `npx jest src/store/draftText` → FAIL.
- [ ] **Step 3:** Yoz (drafts.ts chats.ts naqshida; tezkor chiqish `destroyDb` bilan butun bazani o'chiradi — qo'shimcha ish kerak emas).
- [ ] **Step 4:** jest PASS, tsc 0.
- [ ] **Step 5:** Commit `feat: murojaatlar jadvali va joy egasi yordamchilari`.

### Task 4: Mobil — API mijozi va zaxira katalog

**Files:** Create `src/api/draft.ts`, `src/catalog/fallback.ts`, `src/catalog/catalog.ts`; Modify `src/api/types.ts`.

**Interfaces:**
- Consumes: Task 2 javob shakllari; `scrubMany`/`restore`, `currentDeviceToken`, `trackRequest`, `AskError`.
- Produces: `requestDraft(history): Promise<HuquqDraft>`, `requestReview(aiBody: string, userBody: string): Promise<HuquqReview>` (ikkalasi `ask` kabi PII scrub/restore, 45s timeout); `getCatalog(): Promise<CatalogOrgan[]>` (serverdan oladi va ilova ochiq turganda xotirada saqlaydi; tarmoq xatosida `FALLBACK_CATALOG` qaytaradi; diskka yozilmaydi).

- [ ] **Step 1: Failing test** `src/catalog/catalog.test.ts`: `fetch` rad etilsa `getCatalog()` `FALLBACK_CATALOG` qaytaradi; server 2 organ bersa shuni qaytaradi.
- [ ] **Step 2:** FAIL. **Step 3:** Yoz. **Step 4:** jest PASS, tsc 0.
- [ ] **Step 5:** Commit `feat: draft/review mijozi, katalog zaxirasi`.

### Task 5: Mobil — Murojaat ekrani (dizayn 3) va tahrir + 2-tekshiruv (dizayn 10)

**Files:** Create `src/app/draft/[id].tsx`, `src/app/draft/review.tsx`, `src/components/draft/DocPaper.tsx`, `src/components/draft/reviewGate.ts` (+test); Modify `AnswerCard.tsx`, `uz.ts`.

**Interfaces:**
- Consumes: Task 3, Task 4.
- Produces: `reviewGate({ changed: boolean; risks: number; keepOwn: boolean; agreed: boolean }): "send" | "review" | "blocked"` — o'zgarish yo'q → `send`; o'zgargan, xavf yo'q → `send`; xavf bor, `keepOwn` yo'q → `review`; `keepOwn` va `agreed` yo'q → `blocked`; `keepOwn && agreed` → `send`.

- [ ] **Step 1: Failing test** `reviewGate.test.ts` — yuqoridagi 5 holat.
- [ ] **Step 2:** FAIL. **Step 3:** Yoz:
  - `AnswerCard` "Yozma talabni tayyorlash" → `/draft/new?chatId=` ; ekran suhbat tarixini (`historyFor` oxirgi model javobigacha) `requestDraft` ga beradi, yuklanishda "Humo AI murojaat yozyapti…", natijani `createDraft` qiladi va `/draft/[id]` ga `replace`.
  - Dizayn 3: qog'oz ko'rinishli `DocPaper` (PT Serif o'rniga Fraunces/Inter — yangi shrift yuklamaymiz; qaror: matn Inter, sarlavha Fraunces), joy egalari sariq fonda bosiladigan; bosilsa o'z dizayn bottom-sheet'ida qiymat kiritiladi (`fields` ga saqlanadi), sana avtomatik `deviceDate()`. Sariq eslatma "Ismingiz faqat shu hujjatga yoziladi va serverga yuborilmaydi". `selfCheck.ok` bo'lsa yashil "Humo AI tekshirdi: qonunga zid jumla yo'q", aks holda `notes` ro'yxati. Tugmalar: Tahrirlash / Yuborishga o'tish (to'ldirilmagan joy qolsa ogohlantirish dialogi: "Bo'sh joylar qoldi: … Baribir davom etasizmi?").
  - Tahrirlash: to'liq matn muharriri (joy egalari ko'rinishida, 8000 belgi), "Tekshirish" → matn o'zgargan bo'lsa `requestReview(aiBody, body)`.
  - Dizayn 10: qadam chiplari, xavf kartalari (eski jumla ustidan chizilgan, sabab), "Humo AI tuzatishini qabul qilish" (`body=fixedBody`) / "O'zimnikini qoldiraman" → javobgarlik belgisi (to'q sariq ramka), belgisiz "Tasdiqlab davom etish" o'chiq; tasdiqlansa `acceptedRisk=true`.
- [ ] **Step 4:** jest PASS, tsc 0.
- [ ] **Step 5:** Commit `feat: murojaat va 2-tekshiruv ekranlari`.

### Task 6: Mobil — Yuborish (dizayn 11), Telegram yo'riqnomasi (12), fayl va Murojaatlarim

**Files:** Create `src/send/channels.ts` (+test), `src/send/pdf.ts`, `src/send/docx.ts`, `src/app/draft/send.tsx`, `src/app/draft/telegram.tsx`, `src/app/drafts.tsx`; Modify `(tabs)/chats.tsx`, `uz.ts`, `package.json` (`expo-clipboard`, `expo-print`, `expo-sharing`, `expo-file-system`, `docx`).

**Interfaces:**
- Consumes: Task 3–5, `openPreferApp` naqshi (`appLinks.ts` ni `openUrlPreferApp(url, androidPackage?)` ga umumlashtirish).
- Produces:
  - `mailtoUrl(to: string, subject: string, body: string): string` (RFC 6068 kodlash, `\n`→`%0D%0A`)
  - `telegramUrl(handle: string): string` (`https://t.me/<handle>`, `@` olib tashlanadi, faqat `[A-Za-z0-9_]{5,32}`, aks holda `null`)
  - `channelsFor(organs: CatalogOrgan[], organId: string | null): { id: "pm"|"my"|"tg"|"mail"|"file"; enabled: boolean; recommended: boolean }[]` — pm/my doim yoqiq (katalogda bo'lsa), tg/mail faqat tanlangan organda `telegram`/`email` bo'lsa, file doim.
  - `makePdf(draft, signMode): Promise<string>` (fayl URI), `makeDocx(draft, signMode): Promise<string>`.

- [ ] **Step 1: Failing testlar** `channels.test.ts`: `mailtoUrl` o'zbekcha apostrof va yangi qatorni kodlaydi; `telegramUrl("@bad-name")` → `null`, `telegramUrl("@uz_gov_bot")` → `"https://t.me/uz_gov_bot"`; `channelsFor` organ yo'q bo'lsa tg/mail `enabled:false`.
- [ ] **Step 2:** FAIL. **Step 3:** Yoz:
  - Dizayn 11: kanal ro'yxati (radio, "TAVSIYA" pm), organ tanlash (o'z dizayn bottom-sheet; AI taklif qilgan `organIds` tepada), IMZO segment (Portal / Qog'ozda / E-IMZO o'chiq "keyingi bosqich"), "Sana: … · telefondan olindi".
  - Portal (pm/my): matn nusxalanadi, ilova bo'lsa ilova, bo'lmasa sayt ochiladi, oldin qisqa yo'riqnoma sheet ("Murojaat bo'limini oching → matnni joylang"), har maydon (sarlavha, matn) uchun alohida nusxa tugmasi.
  - Pochta: `mailtoUrl(organ.email, title, filledBody)`; ochilmasa nusxa + `uiAlert`.
  - Telegram (dizayn 12): bot kartasi "Rasmiy · manzil tekshirilgan", qadamlar, nusxa tugmalari ("Nusxa olish" → "Olindi"), pastda "Bot manzillarini Humo AI o'ylab topmaydi…", "Yubordim, murojaatlarimga qo'sh" → `markSent`.
  - Fayl: PDF yoki Word tanlash sheet; qog'oz imzo rejimida "Imzo: ________  Sana: ________" bo'sh; `expo-sharing` bilan ulashish. Nusxa: to'liq to'ldirilgan matn clipboard'ga.
  - Har kanal oxirida "Yubordingizmi?" → `markSent`.
  - Murojaatlarim: Suhbatlar tabida yuqorida segment "Suhbatlar / Murojaatlar"; murojaat kartasi (sarlavha, holat "Qoralama"/"Yuborildi · kanal", sana), bosilsa `/draft/[id]`, o'chirish.
- [ ] **Step 4:** jest PASS, tsc 0.
- [ ] **Step 5:** Commit `feat: yuborish kanallari, Telegram yo'riqnomasi, PDF/Word, Murojaatlarim`.

### Task 7: Yangi APK va qurilmada sinov

- [ ] `npx expo install expo-clipboard expo-print expo-sharing expo-file-system` versiyalari SDK 58 ga mos ekanini `npx expo install --check` bilan tekshir.
- [ ] `eas build --profile preview --platform android` (native modullar sabab OTA yetmaydi).
- [ ] Founderga APK havolasi va sinov ro'yxati: (1) ish haqi savoli → "Yozma talabni tayyorlash" → talabnoma; (2) joy egalarini to'ldirish; (3) jumlaga tahdid qo'shib tekshirish → xavf chiqadi, belgisiz davom etmaydi; (4) pm.gov.uz ochilishi; (5) PDF ulashish; (6) Murojaatlarim'da "Yuborildi"; (7) murojaat ustida tezkor chiqish → hammasi o'chadi.
