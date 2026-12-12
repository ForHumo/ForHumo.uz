# Zayler Uzum bot Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Yopiq Telegram bot: founder rasm-fayllar va qisqa ma'lumot beradi, `/tugadi` bilan Uzum "Fayldan yuklash" shablonini 100% to'g'ri to'ldirilgan `.xlsm` qilib oladi.

**Architecture:** BN admin bot naqshi (`src/lib/bn-channel-agent.ts`): ingichka webhook route + `after()` + `src/lib/uzum-bot/*` logika, Prisma qoralama jadvallari, Vercel Blob (rasm + shablon), Gemini (`aiJSON`, tovarga 1 chaqiruv). Fayl `jszip` bilan zip darajasida tahrirlanadi: faqat `Лист1` XML'iga 4-satrdan yoziladi, qolgan hamma fayl bayt-bayt o'zgarmaydi.

**Tech Stack:** Next.js 15 route handlers, TypeScript, Prisma 5.19, @vercel/blob, jszip, sharp, vitest, Gemini (`src/lib/ai.ts`).

**Spec:** `docs/superpowers/specs/2026-12-12-uzum-listing-bot-design.md`

## Global Constraints

- Webhook URL faqat `https://www.forhumo.uz/api/telegram/uzum-bot/webhook` (apex `forhumo.uz` 307 qiladi, Telegram kuzatmaydi).
- Env: `UZUM_BOT_TOKEN` (majburiy), `UZUM_BOT_ALLOWED_IDS` (ixtiyoriy, vergul bilan). Webhook secret = `sha256("uzum-bot:" + token)` hex, birinchi 48 belgi.
- Ruxsat: kodda ega `"8090445018"` + `UZUM_BOT_ALLOWED_IDS`. Boshqa foydalanuvchiga bitta "Ruxsat yo'q." javobi, boshqa hech narsa.
- Bot xabarlarida EMOJI YO'Q (CLAUDE.md qoidasi; bu bot istisnolar ro'yxatida emas). Til: lotin o'zbekcha.
- Deploy faqat `git push origin main` (real prod auto-deploy). `vercel` CLI ishlatilmaydi (eski nusxaga ulangan).
- DB o'zgarishi: founder `prisma db push` qiladi; Claude prod DB'ga yozmaydi.
- Prisma: `import { prisma } from "@/lib/prisma"`.
- AI: tovarga ko'pi bilan 1 ta `aiJSON` chaqiruvi (+ "Tahrirlash"da kerak bo'lsa 1 ta). Model `src/lib/ai.ts` default.
- Shablon qoidalari: tovarlar 4-satrdan, maks 1000 tovar/fayl; 1 fayl = 1 kategoriya; raqamlar birliksiz butun son; havolalar `https://`; rasm JPG/PNG/WebP, <= 5 MB (5 242 880 bayt), 1080x1440 yoki undan katta, nisbat 3:4 ±1%.
- Majburiy ustunlar: A, C, D, E, F, G, I, J, K, L, M, T, V, Y, Z, AA, AB, AC, AD. B (sotuvchi ID) har doim to'ldiriladi.
- E = `Лист2` B (category_title), F = category_id; C1 = `"<full_path> | <id>"`, D1 = id (makros mantig'i).
- SKU kodi: `General Motors (GM)`→`GM`, `ACDelco`→`ACD`, `Chevrolet`→`CHV`, `GMC`→`GMC`, `Cadillac`→`CAD`, boshqa→brend nomidagi lotin harflardan birinchi 3 tasi katta harfda; kod = `<BREND_KODI><ARTIKUL>` (artikulda faqat `[A-Za-z0-9-]`).
- Filtrli kategoriya (Лист2 da D bo'sh bo'lmagan qatori bor) v1da rad etiladi.
- Rasm havolasi: `https://www.forhumo.uz/uzum-img/<UzumImage.id>.<ext>`.

## Review Focus

1. Founder rasmni "Rasm" (siqilgan photo) qilib yuboradi → bot qabul qilmaydi, "Fayl qilib yuboring" deydi (Task 7 testi).
2. Brend/mamlakat erkin yoziladi ("gm", "Америка", "USA") → ro'yxatdagi aniq qiymatga normallashadi yoki tugma bilan so'raladi, hech qachon ro'yxatda yo'q qiymat faylga tushmaydi (Task 6 testi).
3. Matnda `&`, `<`, qo'shtirnoq, yangi qator, kirill → XML to'g'ri escape, fayl buzilmaydi (Task 2 testi).
4. Narx "650 000 so'm", "650.000", "650k" ko'rinishida → 650000; "$" bo'lsa rad etib so'm so'raydi (Task 7 testi).
5. Telegram bir update'ni qayta yuboradi yoki album bir necha update'da keladi → bitta rasm ikki marta biriktirilmaydi (`file_unique_id` bo'yicha, Task 7 testi).

---

## File Structure

```
src/lib/uzum-bot/
  xlsx-read.ts          # zip ichidan varaq yo'lini topish + varaqni string[][] qilib o'qish
  template-lists.ts     # shablondan kategoriya/brend/mamlakat/filtr ro'yxatlari
  xlsm-fill.ts          # Лист1 ga qator yozish (zip darajasida)
  fields.ts             # UzumFields turi, majburiy maydonlar, skuCode, validateItem, buildRow
  image-check.ts        # sharp bilan rasm tekshiruvi
  extract.ts            # deterministik ajratish (narx/mm/g/artikul) + normalizeToList
  ai-extract.ts         # 1 ta Gemini chaqiruvi → Partial<UzumFields>
  tg.ts                 # Telegram API yordamchilari, ruxsat, webhook secret
  agent.ts              # handleUpdate: suhbat holat mashinasi
  __fixtures__/template.xlsm   # 2026-12-12 shablon nusxasi (faqat testlar)
src/app/api/telegram/uzum-bot/webhook/route.ts
src/app/uzum-img/[file]/route.ts
scripts/uzum-bot-setup.mjs
scripts/uzum-sample-file.mjs   # erta sinov: 1 qatorli fayl
scripts/uzum-verify.py         # openpyxl bilan mustaqil tekshirish
prisma/schema.prisma           # +5 model
```

---

### Task 1: Shablon o'qish va ro'yxatlar

**Files:**
- Create: `src/lib/uzum-bot/xlsx-read.ts`, `src/lib/uzum-bot/template-lists.ts`, `src/lib/uzum-bot/__fixtures__/template.xlsm` (nusxa: `C:\For Humo\Uzum Market\04-shablon\uzum-shablon-2026-12-12.xlsm`)
- Modify: `package.json` (dependencies: `"jszip": "^3.10.1"`, `"sharp"` — node_modules'dagi versiya bilan)
- Test: `src/lib/uzum-bot/template-lists.test.ts`

**Interfaces:**
- Produces:
  - `sheetPath(zip: JSZip, sheetName: string): Promise<string>` — `xl/workbook.xml` + `xl/_rels/workbook.xml.rels` orqali (masalan `"xl/worksheets/sheet1.xml"`); topilmasa throw.
  - `readSheet(zip: JSZip, sheetName: string): Promise<string[][]>` — sharedStrings + inlineStr + raqamlar; bo'sh katak `""`; 0-indeks = 1-satr/A ustun.
  - `type UzumCategory = { id: string; title: string; fullPath: string; hasFilters: boolean }`
  - `type TemplateLists = { categories: UzumCategory[]; brands: string[]; countries: string[] }`
  - `parseTemplateLists(bytes: Uint8Array): Promise<TemplateLists>` — kategoriya = `Лист2` A bo'sh emas va D bo'sh bo'lgan qatorlar (birinchi uchrashuvi); `hasFilters` = shu id uchun D bo'sh bo'lmagan qator bor. Brendlar `Лист3` C, mamlakatlar `Лист3` D (2-satrdan, bo'shlarsiz).

- [ ] **Step 1: Failing test**
```ts
test("parses categories, brands, countries from 2026-12-12 template", async () => {
  const lists = await parseTemplateLists(fixtureBytes);
  const pads = lists.categories.find(c => c.id === "16614")!;
  expect(pads.title).toBe("Тормозные колодки");
  expect(pads.fullPath).toBe("Автотовары > Автозапчасти > Тормозная система > Тормозные колодки");
  expect(pads.hasFilters).toBe(false);
  expect(lists.categories.find(c => c.id === "15983")!.hasFilters).toBe(true);
  expect(lists.brands).toContain("General Motors (GM)");
  expect(lists.brands).toContain("ACDelco");
  expect(lists.countries).toEqual(expect.arrayContaining(["США", "Мексика", "Южная Корея", "Узбекистан"]));
});
test("sheetPath throws for unknown sheet", async () => {
  await expect(sheetPath(await JSZip.loadAsync(fixtureBytes), "Нет")).rejects.toThrow();
});
```
- [ ] **Step 2:** `npx vitest run src/lib/uzum-bot/template-lists.test.ts` → FAIL (modul yo'q).
- [ ] **Step 3:** Implement. XML o'qish uchun regex/oddiy parser yetarli (`<c r="..." t="s|inlineStr|str"><v>..</v>` / `<is><t>..</t></is>`); `Лист3` ~72k satr — bir martalik o'qishda 3 s dan oshmasin.
- [ ] **Step 4:** Test → PASS.
- [ ] **Step 5:** Commit `feat(uzum-bot): template reader and lists`.

---

### Task 2: `Лист1` ga yozuvchi (eng muhim)

**Files:**
- Create: `src/lib/uzum-bot/xlsm-fill.ts`, `scripts/uzum-verify.py`
- Test: `src/lib/uzum-bot/xlsm-fill.test.ts`

**Interfaces:**
- Consumes: `sheetPath`, `readSheet` (Task 1).
- Produces:
  - `type CellValue = string | number`
  - `type SheetRow = Record<string, CellValue>` — kalit = ustun harfi (`"A"`, `"AD"`).
  - `fillTemplate(bytes: Uint8Array, opts: { category: UzumCategory; rows: SheetRow[] }): Promise<Uint8Array>` — `rows[i]` → satr `4 + i`; C1 = `"<fullPath> | <id>"` (matn), D1 = id (matn); `rows.length` 1..1000 bo'lmasa throw.

Algoritm (signatura belgilamaydi): `Лист1` XML'ida `<sheetData>` ichidan `<row r="N">` topiladi; yo'q bo'lsa to'g'ri tartibdagi joyga yangi `<row r="N">` qo'shiladi. Har katak uchun: shu `r` li `<c>` bor bo'lsa uning `s` (uslub) atributi saqlanib almashtiriladi, yo'q bo'lsa ustun tartibida qo'shiladi. Matn → `t="inlineStr"><is><t xml:space="preserve">ESCAPED</t></is>`; raqam → `<v>N</v>`. `sharedStrings.xml`, `vbaProject.bin`, boshqa varaqlar, `workbook.xml` va `[Content_Types].xml` TEGILMAYDI. Zip qayta yig'ilganda har yozuvning compression'i saqlanadi (`DEFLATE`), `vbaProject.bin` bayt-bayt bir xil.

- [ ] **Step 1: Failing tests**
```ts
test("writes values from row 4, leaves rows 2-3 and other parts untouched", async () => {
  const out = await fillTemplate(fixtureBytes, { category: PADS, rows: [{ A: "Колодки", C: "Kolodka", Y: 650000, AA: 1200 }] });
  const zin = await JSZip.loadAsync(fixtureBytes), zout = await JSZip.loadAsync(out);
  for (const name of Object.keys(zin.files)) {
    if (name === await sheetPath(zin, "Лист1")) continue;
    expect(await zout.file(name)!.async("uint8array")).toEqual(await zin.file(name)!.async("uint8array"));
  }
  const rows = await readSheet(zout, "Лист1"), before = await readSheet(zin, "Лист1");
  expect(rows[1]).toEqual(before[1]); expect(rows[2]).toEqual(before[2]);
  expect(rows[3][0]).toBe("Колодки"); expect(rows[3][24]).toBe("650000"); expect(rows[3][26]).toBe("1200");
  expect(rows[0][2]).toBe("Автотовары > Автозапчасти > Тормозная система > Тормозные колодки | 16614");
  expect(rows[0][3]).toBe("16614");
});
test("escapes XML special characters and keeps newlines", async () => {
  const txt = `A & B <C> "q" 'x'\nВторая строка`;
  const out = await fillTemplate(fixtureBytes, { category: PADS, rows: [{ J: txt }] });
  expect((await readSheet(await JSZip.loadAsync(out), "Лист1"))[3][9]).toBe(txt);
});
test("keeps data validations in Лист1 xml", async () => {
  const p = await sheetPath(await JSZip.loadAsync(fixtureBytes), "Лист1");
  const xml = await (await JSZip.loadAsync(await fillTemplate(fixtureBytes, { category: PADS, rows: [{ A: "x" }] }))).file(p)!.async("string");
  const orig = await (await JSZip.loadAsync(fixtureBytes)).file(p)!.async("string");
  expect(xml.match(/<dataValidation[ >]/g)?.length).toBe(orig.match(/<dataValidation[ >]/g)?.length);
  expect(xml.includes("<extLst>")).toBe(orig.includes("<extLst>"));
});
test("rejects 0 and 1001 rows", async () => {
  await expect(fillTemplate(fixtureBytes, { category: PADS, rows: [] })).rejects.toThrow();
  await expect(fillTemplate(fixtureBytes, { category: PADS, rows: Array(1001).fill({ A: "x" }) })).rejects.toThrow();
});
```
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implement `fillTemplate`.
- [ ] **Step 4:** Run → PASS.
- [ ] **Step 5:** `scripts/uzum-verify.py <file.xlsm>` — openpyxl (`keep_vba=True`, faqat o'qish) bilan 4-satrdan qiymatlarni, C1/D1 ni chop etadi va VBA mavjudligini tekshiradi. Testdan chiqqan faylni yozib, `python -I scripts/uzum-verify.py out.xlsm` → xatosiz ochiladi, `vba: True`.
- [ ] **Step 6:** Commit `feat(uzum-bot): xlsm row writer preserving macros`.

---

### Task 3: Maydonlar, SKU kodi, validator, satr yasash

**Files:**
- Create: `src/lib/uzum-bot/fields.ts`
- Test: `src/lib/uzum-bot/fields.test.ts`

**Interfaces:**
- Consumes: `UzumCategory`, `TemplateLists`, `SheetRow`.
- Produces:
```ts
export type UzumFields = {
  article: string; brand: string; categoryId: string; country: string; model?: string;
  nameRu: string; nameUz: string; descRu: string; descUz: string; shortRu: string; shortUz: string;
  mxik: string; price: number; oldPrice: number;
  weightG: number; heightMm: number; widthMm: number; lengthMm: number;
  imageUrls: string[]; skuSuffix?: string;   // "-2" kabi, arxiv to'qnashuvi uchun
};
export const REQUIRED: (keyof UzumFields)[];           // model va skuSuffix'dan boshqa hammasi
export function skuCode(brand: string, article: string, suffix?: string): string;
export function missingFields(f: Partial<UzumFields>): (keyof UzumFields)[]; // REQUIRED tartibida
export function validateItem(f: UzumFields, lists: TemplateLists): string[];  // o'zbekcha xato matnlari, bo'sh = ok
export function buildRow(f: UzumFields, cat: UzumCategory): SheetRow;
export function groupByCategory(items: UzumFields[]): Map<string, UzumFields[]>;
```
`buildRow` ustunlari: A nameRu, B skuCode, C nameUz, D skuCode, E cat.title, F cat.id, G brand, H model, I country, J descRu, K descUz, L shortRu, M shortUz, T imageUrls.join(SEP), V mxik, Y price, Z oldPrice, AA weightG, AB heightMm, AC widthMm, AD lengthMm. `SEP` = `fields.ts`dagi bitta eksport konstanta (`export const IMAGE_SEP = ","`), erta sinov (Task 5) natijasiga ko'ra o'zgartiriladi.
`validateItem` qoidalari: brend `lists.brands`da aniq bor; mamlakat `lists.countries`da aniq bor; kategoriya mavjud va `hasFilters=false`; mxik faqat raqam, uzunligi 16 yoki 17; narxlar butun > 0 va `price <= oldPrice`; og'irlik/o'lchamlar butun > 0; 1..10 ta rasm, har biri `https://www.forhumo.uz/uzum-img/` bilan boshlanadi; nom RU/UZ 1..255 belgi.

- [ ] **Step 1: Failing tests**
```ts
test("skuCode", () => {
  expect(skuCode("General Motors (GM)", "84847749")).toBe("GM84847749");
  expect(skuCode("ACDelco", "12-345")).toBe("ACD12-345");
  expect(skuCode("Mobis", "58101 3S", "-2")).toBe("MOB581013S-2");
});
test("validateItem accepts the 84847749 example", () => { expect(validateItem(GOOD, LISTS)).toEqual([]); });
test.each([
  [{ brand: "GM" }, "Brend"], [{ country: "Америка" }, "Mamlakat"], [{ categoryId: "15983" }, "filtr"],
  [{ mxik: "123" }, "MXIK"], [{ price: 900000, oldPrice: 800000 }, "narx"], [{ weightG: 0 }, "Og'irlik"],
  [{ imageUrls: [] }, "Rasm"], [{ imageUrls: ["http://x.uz/a.jpg"] }, "Rasm"],
])("validateItem rejects %o", (patch, word) => {
  expect(validateItem({ ...GOOD, ...patch } as UzumFields, LISTS).join(" ")).toContain(word);
});
test("buildRow maps columns", () => {
  const r = buildRow(GOOD, PADS);
  expect(r).toMatchObject({ B: "GM84847749", D: "GM84847749", E: "Тормозные колодки", F: "16614", Y: 650000, AD: GOOD.lengthMm });
});
test("missingFields lists empty required in order", () => {
  expect(missingFields({ article: "1", brand: "General Motors (GM)" })[0]).toBe("categoryId");
});
```
- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement. **Step 4:** Run → PASS.
- [ ] **Step 5:** Commit `feat(uzum-bot): fields, validator, row builder`.

---

### Task 4: Rasm tekshiruvi

**Files:**
- Create: `src/lib/uzum-bot/image-check.ts`
- Test: `src/lib/uzum-bot/image-check.test.ts`

**Interfaces:**
- Produces: `checkImage(buf: Buffer): Promise<{ ok: true; width: number; height: number; format: "jpeg" | "png" | "webp"; ext: "jpg" | "png" | "webp" } | { ok: false; reason: string }>` — `sharp(buf).metadata()`; qoidalar Global Constraints'dagidek; `reason` o'zbekcha va aniq ("Nisbat 3:4 emas (1500x1500)").

- [ ] **Step 1: Failing tests** — `sharp({ create: { width, height, channels: 3, background: "#fff" } })` bilan yasalgan buferlar:
```ts
test("accepts 1080x1440 jpeg", async () => expect((await checkImage(await img(1080, 1440, "jpeg"))).ok).toBe(true));
test("accepts 2160x2880 webp", async () => expect((await checkImage(await img(2160, 2880, "webp"))).ok).toBe(true));
test("rejects square", async () => expect(await checkImage(await img(1500, 1500, "jpeg"))).toMatchObject({ ok: false }));
test("rejects too small 3:4", async () => expect(await checkImage(await img(600, 800, "jpeg"))).toMatchObject({ ok: false }));
test("rejects > 5 MB", async () => expect(await checkImage(Buffer.concat([await img(1080, 1440, "png"), Buffer.alloc(5_300_000)]))).toMatchObject({ ok: false }));
test("rejects gif/garbage", async () => expect(await checkImage(Buffer.from("not an image"))).toMatchObject({ ok: false }));
```
- [ ] **Step 2:** FAIL. **Step 3:** Implement. **Step 4:** PASS.
- [ ] **Step 5:** Commit `feat(uzum-bot): image checks`.

---

### Task 5: DB modellari, rasm route'i va ERTA SINOV (to'xtash nuqtasi)

**Files:**
- Modify: `prisma/schema.prisma` (5 model, BnChannelPost'dan keyin)
- Create: `src/app/uzum-img/[file]/route.ts`, `scripts/uzum-sample-file.mjs`
- Modify: `CLAUDE.md` (Uzum bot bo'limi + modellar ro'yxati + env)

**Interfaces:**
- Produces (Prisma):
```prisma
model UzumTemplate { id String @id @default(cuid()); blobUrl String; listsUrl String; note String?; uploadedAt DateTime @default(now()) }
model UzumImage    { id String @id @default(cuid()); blobUrl String; ext String; width Int; height Int; bytes Int; fileUniqueId String?; createdAt DateTime @default(now()) }
model UzumBatch    { id String @id @default(cuid()); chatId String; status String @default("OPEN"); templateId String?; createdAt DateTime @default(now()); updatedAt DateTime @updatedAt; items UzumItem[]
                     @@index([chatId, status]) }
model UzumItem     { id String @id @default(cuid()); batchId String; batch UzumBatch @relation(fields: [batchId], references: [id], onDelete: Cascade)
                     order Int; notes String @default(""); imageIds String[]; fileUniqueIds String[]; fields Json @default("{}")
                     status String @default("DRAFT"); pendingField String?; previewMsgId Int?; createdAt DateTime @default(now()); updatedAt DateTime @updatedAt
                     @@index([batchId, order]) }
model UzumSkuMemo  { sku String @id; mxik String?; categoryId String?; brand String?; country String?
                     weightG Int?; heightMm Int?; widthMm Int?; lengthMm Int?; updatedAt DateTime @updatedAt }
```
  (statuslar: Batch `OPEN | REVIEW | DONE | CANCELLED`; Item `DRAFT | NEED_INFO | READY | APPROVED`)
- `GET /uzum-img/<id>.<ext>` → `UzumImage` topiladi, Blob'dan fetch qilib to'g'ri `Content-Type` (`image/jpeg|png|webp`) va `Cache-Control: public, max-age=31536000, immutable` bilan qaytaradi; yo'q → 404. Kengaytma `ext` bilan mos kelmasa 404.

- [ ] **Step 1:** Modellarni qo'shish, `npx prisma validate` → "The schema ... is valid".
- [ ] **Step 2:** Route'ni yozish, `npx tsc --noEmit` → 0 xato.
- [ ] **Step 3:** `scripts/uzum-sample-file.mjs --image <path> [--image <path>] --mxik <kod> --price N --old N --weight G --dims HxWxL --sep ","`: rasmlarni `checkImage`dan o'tkazadi, Blob'ga `uzum/sample/...` qilib yuklaydi, `UzumImage` yozadi, `fields.ts`/`fillTemplate` bilan 84847749 uchun 1 qatorli fayl yasaydi → `C:\For Humo\Uzum Market\03-tayyor\84847749-GM-old-kolodka\sinov-<sep>.xlsm`. Matnlar (nom/tavsif) skript ichida qo'lda yozilgan (AI'siz). `.env.local` dan o'qiydi. Skriptni FOUNDER ishga tushiradi (prod DB/Blob'ga yozadi).
- [ ] **Step 4:** Commit + push (`feat(uzum-bot): models, image route, sample-file script`). Founder: `prisma db push`, deploy tugagach `https://www.forhumo.uz/uzum-img/<id>.jpg` brauzerda ochilishini tekshiradi.
- [ ] **Step 5 — TO'XTASH:** Founder mavjud 84847749 kartochkasidan MXIK/narx/gabaritni ko'chiradi, kartochkani arxivlaydi, sinov faylini Uzum kabinetiga yuklaydi. Natijalar `fields.ts`ga yoziladi: `IMAGE_SEP` (rad etilsa `";"`, keyin `"\n"` bilan qayta), MXIK uzunligi, SKU arxiv to'qnashuvi (bo'lsa `skuSuffix`). Task 6 (sof kod) kutmasdan davom etishi mumkin; Task 7 push qilinishidan oldin erta sinov natijasi `fields.ts`ga kiritilgan bo'lishi SHART.

---

### Task 6: Deterministik ajratish va AI ajratish

**Files:**
- Create: `src/lib/uzum-bot/extract.ts`, `src/lib/uzum-bot/ai-extract.ts`
- Test: `src/lib/uzum-bot/extract.test.ts`, `src/lib/uzum-bot/ai-extract.test.ts`

**Interfaces:**
- Consumes: `UzumFields`, `TemplateLists`, `aiJSON` (`@/lib/ai`).
- Produces:
  - `parsePrice(text: string): number | null | "usd"` — "650 000 so'm", "650.000", "650k", "650 ming" → 650000; `$`/"dollar"/"usd" → `"usd"`.
  - `parseDims(text: string): { heightMm: number; widthMm: number; lengthMm: number } | null` — "180x130x70 mm", "18x13x7 sm" (sm → mm ×10).
  - `parseWeight(text: string): number | null` — "1.2 kg" → 1200, "850 g" → 850.
  - `parseArticle(text: string): string | null` — 6..20 belgili raqam/harf-raqam token (birinchi).
  - `normalizeToList(value: string, list: string[], aliases?: Record<string, string>): { exact: string } | { candidates: string[] }` — katta-kichik harf/bo'shliq farqsiz aniq moslik; alias (`gm`→"General Motors (GM)", `usa|америка|amerika|aqsh`→"США", `meksika`→"Мексика", `koreya|korea`→"Южная Корея"); bo'lmasa ≤4 ta eng yaqin (substring, keyin Levenshtein).
  - `aiExtractItem(input: { notes: string; memo: Partial<UzumFields> | null; categories: UzumCategory[]; brands: string[] }): Promise<Partial<UzumFields>>` — 1 ta `aiJSON` chaqiruvi, `temperature: 0.2`. Promptga faqat avto kategoriyalar (`fullPath` "Автотовары" bilan boshlanadigan, `hasFilters=false`) id+fullPath ro'yxati beriladi. Tizim ko'rsatmasi: moslik, mamlakat, MXIK, gabaritni FAQAT notes'dan; topilmasa maydonni qoldirish; nom RU ≤ 120 belgi, UZ lotin; tavsifda "Original" faqat notes'da bo'lsa. Natija `normalizeToList` dan o'tadi; aniq bo'lmagan brend/mamlakat qaytarilmaydi (keyin so'raladi). AI xato/null → `{}`.

- [ ] **Step 1: Failing tests** (Review Focus 2 va 4):
```ts
test.each([["650 000 so'm", 650000], ["650.000", 650000], ["650k", 650000], ["650 ming", 650000], ["$50", "usd"]])("parsePrice %s", (t, v) => expect(parsePrice(t)).toBe(v));
test("parseDims cm→mm", () => expect(parseDims("18x13x7 sm")).toEqual({ heightMm: 180, widthMm: 130, lengthMm: 70 }));
test("parseWeight", () => { expect(parseWeight("1.2 kg")).toBe(1200); expect(parseWeight("850 g")).toBe(850); });
test("normalize brand alias", () => expect(normalizeToList("gm", BRANDS, BRAND_ALIASES)).toEqual({ exact: "General Motors (GM)" }));
test("normalize country alias", () => expect(normalizeToList("Америка", COUNTRIES, COUNTRY_ALIASES)).toEqual({ exact: "США" }));
test("unknown gives candidates, never invents", () => expect(normalizeToList("Genral Motor", BRANDS)).toHaveProperty("candidates"));
test("aiExtractItem drops non-list brand and keeps notes facts", async () => {
  vi.mocked(aiJSON).mockResolvedValue({ brand: "GM Corp", country: "USA", nameRu: "Колодки", price: 650000 });
  const r = await aiExtractItem({ notes: "84847749 ...", memo: null, categories: CATS, brands: BRANDS });
  expect(r.brand).toBeUndefined(); expect(r.country).toBe("США"); expect(r.price).toBe(650000);
  expect(vi.mocked(aiJSON)).toHaveBeenCalledTimes(1);
});
```
- [ ] **Step 2:** FAIL. **Step 3:** Implement. **Step 4:** PASS.
- [ ] **Step 5:** Commit `feat(uzum-bot): deterministic + AI extraction`.

---

### Task 7: Bot suhbati, webhook, setup

**Files:**
- Create: `src/lib/uzum-bot/tg.ts`, `src/lib/uzum-bot/agent.ts`, `src/app/api/telegram/uzum-bot/webhook/route.ts`, `scripts/uzum-bot-setup.mjs`
- Test: `src/lib/uzum-bot/agent.test.ts`

**Interfaces:**
- Consumes: hamma oldingi tasklar.
- Produces:
  - `tg.ts`: `webhookSecret(): string | null`, `tg<T>(method, body)`, `say(chatId, text, extra?)`, `sendDocument(chatId, bytes: Uint8Array, filename: string, caption?)` (multipart), `downloadFile(fileId): Promise<Buffer | null>` (getFile, ≤20 MB), `isAllowed(userId: number): boolean`.
  - `agent.ts`: `handleUpdate(u: TgUpdate): Promise<void>` va test uchun sof funksiyalar:
    - `classifyMessage(m: TgMsg): "command" | "photo_compressed" | "image_file" | "template_file" | "text" | "other"` — `m.photo` → `photo_compressed`; `document` mime `image/*` → `image_file`; nomi `.xlsm` bilan tugaydigan document → `template_file`.
    - `nextQuestion(f: Partial<UzumFields>): { field: keyof UzumFields; text: string; buttons?: string[][] } | null` — `missingFields` birinchisi; brend/mamlakat uchun `normalizeToList` nomzodlari tugma bo'ladi.
    - `applyAnswer(f: Partial<UzumFields>, field: keyof UzumFields, text: string, lists: TemplateLists): { fields: Partial<UzumFields>; error?: string }` — narx `parsePrice` ("usd" → error "Narxni so'mda yozing"), raqamlar, ro'yxat maydonlari `normalizeToList` exact bo'lsagina.
  - Route: BN admin route nusxasi (secret header tekshiruvi, `after()`), `maxDuration = 60`.
  - Setup: `node scripts/uzum-bot-setup.mjs` → `setWebhook` (www URL, `secret_token`, `allowed_updates: ["message","callback_query"]`), `setMyCommands` (`yangi`, `keyingi`, `tugadi`, `shablon`, `bekor`, `start`).

Suhbat qoidalari:
- Ruxsatsiz → "Ruxsat yo'q." va tamom.
- Shablon yo'q holatda har qanday ishda: "Avval Uzum kabinetidan yangi shablonni yuklab, menga fayl qilib yuboring." `.xlsm` kelsa: Blob'ga saqlash, `parseTemplateLists` → JSON Blob'ga (`listsUrl`), `UzumTemplate` yozish, "Shablon saqlandi: N kategoriya, M brend."
- `/yangi` → oldingi OPEN partiya bo'lsa "Avvalgisini /tugadi yoki /bekor qiling."; aks holda `UzumBatch` OPEN.
- Rasm-fayl → `downloadFile` → `checkImage` → ok bo'lsa Blob `uzum/<batchId>/<cuid>.<ext>` + `UzumImage` + joriy itemga `imageIds`ga qo'shish; `fileUniqueId` itemda allaqachon bor bo'lsa jim o'tkazib yuboriladi (Review Focus 5). Album: har update alohida qayta ishlanadi, javob faqat oxirgisidan 2 s keyin bitta umumlashtirilgan xabar ("3 ta rasm qabul qilindi") — debounce `UzumItem.updatedAt` bo'yicha.
- Siqilgan photo → "Bu rasm siqilgan. Uni Fayl qilib yuboring (skrepka > Fayl)." (Review Focus 1).
- Matn → joriy item `notes`ga qo'shiladi; `parseArticle` yangi artikul topsa va joriy itemda boshqa artikul bo'lsa → "Bu yangi tovarmi?" [Ha, yangi] [Yo'q, shu tovar].
- `/keyingi` → joriy itemga `aiExtractItem` (memo bilan birlashtirib) → `fields`; keyin yangi item.
- `/tugadi` → AI chaqirilmagan itemlarga `aiExtractItem`; har item uchun `nextQuestion` bo'yicha bittadan savol (`pendingField`); hammasi to'lgach `validateItem`; keyin preview kartasi (asosiy rasm + nomUz + kategoriya + narx + notes'dagi moslik qatori) [Tasdiqlash] [Tahrirlash]. "Tahrirlash" → keyingi matn `applyAnswer` uchun "maydon: qiymat" yoki erkin ko'rsatma (erkin bo'lsa 1 ta `aiExtractItem` qayta). Hammasi APPROVED → `groupByCategory` → har kategoriyaga `fillTemplate` → `sendDocument` (`zayler-uzum-<catId>-<YYYYMMDD-HHmm>.xlsm`, Toshkent vaqti) → `UzumSkuMemo` upsert (mxik, kategoriya, brend, mamlakat, gabarit, og'irlik) → batch DONE.
- Fayl yasashdan oldin har rasm havolasiga `HEAD` so'rov (5 s timeout) → 200 va `image/*` bo'lmasa xato.
- Validator yoki HEAD xatosi bo'lsa fayl yuborilmaydi; xatolar ro'yxati va qaysi tovar.
- `/bekor` → batch CANCELLED.

- [ ] **Step 1: Failing tests** (sof funksiyalar):
```ts
test("compressed photo is rejected class", () => expect(classifyMessage({ photo: [{}] } as TgMsg)).toBe("photo_compressed"));
test("image document", () => expect(classifyMessage({ document: { mime_type: "image/jpeg", file_name: "1.jpg" } } as TgMsg)).toBe("image_file"));
test("template document", () => expect(classifyMessage({ document: { file_name: "template_210826.xlsm" } } as TgMsg)).toBe("template_file"));
test("nextQuestion offers country buttons", () => {
  const q = nextQuestion({ ...GOOD, country: undefined } as Partial<UzumFields>)!;
  expect(q.field).toBe("country"); expect(q.buttons?.flat()).toContain("США");
});
test("applyAnswer rejects dollars", () => expect(applyAnswer({}, "price", "$40", LISTS).error).toMatch(/so'm/));
test("applyAnswer parses price with spaces", () => expect(applyAnswer({}, "price", "650 000 so'm", LISTS).fields.price).toBe(650000));
test("applyAnswer never stores non-list country", () => expect(applyAnswer({}, "country", "Amerikaa", LISTS).fields.country).toBeUndefined());
```
- [ ] **Step 2:** FAIL. **Step 3:** Implement. **Step 4:** PASS, `npx tsc --noEmit` → 0, `npm run lint` → yangi fayllarda xato yo'q.
- [ ] **Step 5:** Commit + push `feat(uzum-bot): telegram conversation, webhook, setup`. `CLAUDE.md` Uzum bot bo'limini yakunlash.
- [ ] **Step 6:** Founder: BotFather → `UZUM_BOT_TOKEN` Vercel env → redeploy → `node scripts/uzum-bot-setup.mjs` → `POST /api/telegram/uzum-bot/webhook` secret'siz → 401 (tirik).

---

### Task 8: Uchidan-uchiga qabul sinovi

- [ ] **Step 1:** Founder botga: `/shablon` + yangi shablon, `/yangi`, 84847749 tayyor rasmlari (fayl), ma'lumot matni, `/tugadi`, savollarga javob, Tasdiqlash.
- [ ] **Step 2:** Bot yuborgan faylni `python -I scripts/uzum-verify.py <fayl>` bilan tekshirish → qiymatlar to'g'ri, `vba: True`.
- [ ] **Step 3:** Founder faylni Uzum kabinetiga yuklaydi → xatosiz qabul + kartochka yaratiladi (rasmlar ko'rinadi). Bu v1 tayyorligining mezoni.
- [ ] **Step 4:** Ikkinchi marta shu artikul bilan bot MXIK/gabaritni so'ramasligini tekshirish (xotira).
- [ ] **Step 5:** Xotira fayliga (`zayler-uzum-cards.md`) holatni yozish.
