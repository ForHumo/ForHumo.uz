# AUS Realtor — 2-loyiha: Avtomatik faoliyat hisoboti, bellashuv va maosh dvigateli (dizayn)

**Sana:** 2026-12-21
**Holat:** Tasdiqlash kutilmoqda (raqamlar bo'limida founder tasdig'i kerak)
**Oldingi:** 1-loyiha (poydevor) — `docs/superpowers/specs/2026-12-18-aus-foundation-design.md` (tugadi, `main`da)

---

## 1. Niyat va "nega"

Founder platformaga kirib **barcha ishchilar haqida barcha ma'lumotni** ko'rishni xohlaydi — ham **tarix** (kim qancha ishlagan, nima qilgan), ham **hozirgi holat** (hozir kim qancha ishladi). Asosiy savol founderning o'z so'zi bilan: **"Bitta narsa bormi yo'qmi bilmoqchiman"** — ya'ni har bir ishchi aslida ishlayaptimi yoki yo'qmi, buni platforma **o'zi avtomatik** ko'rsatib bersin.

Eng muhim tamoyil: **maksimal avtomatlashtirish**. Ishchi har amaldan keyin "men buni qildim" deb hisobot bermaydi. Platforma amални o'zi aniqlaydi va yozadi, hisobotni o'zi tayyorlaydi.

Qo'shimcha maqsadlar (founder 2026-12-21 da qo'shdi):
- **Shaffoflik** — diagramma/vizual bilan har kim boshqaning faoliyatini ko'radi.
- **Bellashuv (motivatsiya)** — ishchilar bir-biri bilan musobaqalashib ko'proq sotsin; davriy 1-2-3 o'rin uchun **pul bonusi**.
- **Maosh dvigateli** — bazaviy oylik, stavka, bonus, davr/to'lov bir joyда hisoblanadigan tizim.
- **Humo AI tahlili** — faoliyatni tahlil qilib, samaradorlikni oshirish bo'yicha tavsiya berish.
- **Excel yuklash** — founder oflayn ishlashi uchun.

### Avtomatlashtirish chegarasi (muhim haqiqat)
Platforma faqat **o'z ichidagi** amallarni avtomatik yoza oladi. Bugungi kунда ikki haqiqiy ish signali bor:
1. **Mijozga uy yuborish** — ishchi platformadan (bot orqali) uy yuboradi. Tasdiqlangan: ishchilar aynan platforma ichidan yuboradi.
2. **Sotuv** — admin kiritadi (poydevorда bor, `AusSale`).

**Qo'ng'iroq** ("kim nechta odamga qo'ng'iroq qildi") — platforma tashqarisidagi amal, telefon integratsiyasini talab qiladi. Bu 2-loyihaда **qurilmaydi**; o'rniga yozma reja tayyorlanadi (§10) va hisobotда "Qo'ng'iroqlar" ustuni bo'sh joy sifatida turadi.

---

## 2. Maqsadlar / maqsad emas / anti-maqsad

### Maqsadlar
- Ishchi mijozga uy yuborganда platforma buni **avtomatik yozadi** (`AusActivity` jurnali).
- `/aus/hisobot` sahifasi: davr tanlab (bugun/hafta/oy/o'tgan oy/yil/ixtiyoriy), har ishchining faoliyati + sotuvi + pulини ko'rsatadi — tarix ham, tirik ham.
- **Leaderboard (bellashuv):** davr ichida ishchilar reyting bilan; 1-2-3 o'rin pul bonusi ajratiladi va ko'rinadi.
- **Ishchi kartasi:** bitta ishchiga bosilsa — nechta uy yuborgan, nechta sotgan, qancha pul topgan (so'm va $ alohida), faoliyat tarixi.
- **Shaffoflik vizuallari:** oddiy ustun-diagrammalar (BN `MiniBars` uslubida, chart kutubxonasisiz) — ishchilarni va davrlarni solishtirish.
- **Maosh dvigateli:** har ishchi uchun davr bo'yicha maosh = bazaviy + komissiya + bonus; admin "to'landi" deб belgilaydi. Raqamlar admin sahifasida **tahrirlanadigan** (kodда qotib qolmagan).
- **Humo AI tahlili:** founder tugmani bosganда davр faoliyatini tahlil qiladi (anonim jamlangan ma'lumot bilan) → samaradorlik tavsiyalari.
- **Excel yuklash:** joriy ko'rinishni CSV (UTF-8 BOM) qilib yuklaydi.
- **Telefon rejasi:** yozma hujjat (§10).

### Maqsad emas (2-loyihaда qilinmaydi)
- Telefon/qo'ng'iroq integratsiyasini **qurish** — faqat yozma reja (3-loyiha).
- To'liq jadval muharriri (Google Sheets uslubi) — "Excel" = avtomatik hisobot + CSV eksport, jadval dasturi emas.
- Ishchi tomonidan mijoz yoki e'lon qo'shish — ular scraper'dan keladi, ishchi qo'shmaydi.
- Real pul o'tkazmasi/payout to'lovи — "to'landi" faqat **belgi** (platforma pul ushlamaydi).
- Chiqitdon (Trash) va Saqlanganlar — bular alohida v2 ishlari (bu loyihaда emas).

### Anti-maqsad (bo'lsa — muvaffaqiyatsizlik)
- Ishchini qo'lда hisobot berishga majburlaydigan hech narsa qo'shilmasin.
- Mijoz/ishchi ism va telefonи **tashqi xizmatga** (Gemini/AI) yuborilmasin.
- Soxta/aldamchi faollik ko'rsatkichи bo'lmasin (faqat haqiqiy amallardan).
- Emoji ishlatilmasin (AUS web — faqat Lucide).

---

## 3. Cheklovlar (texnik + qoidaviy)

- **Stack:** Next.js 15 App Router, React 19, Prisma + PostgreSQL (Neon ap-southeast-1), Vitest, Tailwind v4, NextAuth (Google). Region `sin1`.
- **AUS UI qoidalari:** emojisiz (faqat Lucide); native `<select>` yo'q (AusSelect/AusMultiSelect); native `<input type="date">` ruxsat; **UZ-lotin only**.
- **Pul:** `src/lib/aus-currency.ts` (`formatAusPrice`/`convertAusPrice`) + `src/lib/money.ts` (`formatMoney`); so'm va $ **alohida** ko'rsatiladi (FX bilan qo'shib yuborilmaydi — founder talabi).
- **Maxfiylik:** ishchi/mijoz ism+telefonи local-only; Humo AI chaqiruvига faqat **anonim jamlangan** ko'rsatkich boradi (handle/`Ishchi N`, sonlar, pul jami) — ism/telefon/mijoz ismи YO'Q.
- **AI xarajati:** minimal — Humo AI tahlili faqat **talab bo'yicha** (tugma bosilganда), avtomatik har yuklanishда emas.
- **Auth:** `requireAusAuth()` (barcha staff) / `requireAusAdmin()` (admin). `AusAuthCtx = { uid, username, role, humoId, isAdmin }`. Har ishchi o'zi login — `auth.uid` orqali atribut.
- **Prisma:** `src/lib/prisma.ts` singleton. DB o'zgarishi: `DATABASE_URL="..." npx prisma db push` (migrate dev emas).
- **Vercel Hobby:** cron faqat kунlik — shu sabab "tirik" ko'rinish **cron emas, client polling** bilan (BN order-tracker uslubi).
- **Deploy oqimi:** `npx tsc --noEmit` → `git add -A && commit` → `push origin main` → `npx vercel deploy --prod`. `main`да ishlanadi (founder doimiy roziligi).
- **Qayta ishlatish:** poydevordagilarни qayta yozmaslik — `src/lib/aus-commission.ts` (`AUS_RATES`, `saleShares`, `aggregateSalaries`), `aus-sales.ts`, `aus-workers.ts` (`buildWorkerCard`), `aus-users.ts` (`normalizeRecruiter`), `AusSale` modeli.

---

## 4. Yondashuvlar (ko'rib chiqilgan va tanlangan)

Asosiy texnik qaror — **ishchi faoliyatini qanday avtomatik yozamiz**.

**A — Alohida faoliyat jurnali (`AusActivity` jadvali). ✅ TANLANDI.**
Har muhim amal bitta qator (hozir SEND; keyin CALL). Yuborish nuqtasiga ulanadi ([`api/aus/send/route.ts:46`](../../../src/app/api/aus/send/route.ts) — `sendListingSelection` muvaffaqiyatidan keyin, `after()` bilan). Hisobot = jurnal + `AusSale` ni ishchi/davr bo'yicha yig'ish.
- *Afzal:* tarix = jurnalning o'zi; tirik = "bugungi qatorlar"; ishchi kartasi drill-down; qo'ng'iroq keyin yangi tur sifatida joyни buzmay qo'shiladi. Aynan "platforma o'zi aniqlab yozadi".
- *Kamchilik:* yangi jadval + har amal joyiga bitta yozuv (hozir bitta joy — yuborish).

**B — Yangi jadvalsiz, mavjud yozuvlardan hisoblash. ✗**
Ishlamaydi: yuborishlar hozir hech qayerда saqlanmaydi (send route botga yuboradi, hech narsa yozmaydi). Sotuvdan boshqa signal yo'q. Asosiy savolни bera olmaydi.

**C — Faqat kунlik sanagich (ishchi/kun → son). ✗**
Kичик, tez, lekin qaysi uy/mijoz/qachon detali yo'qoladi. Shaffoflik kartasi va AI tahlili uchun detal kerak; qo'ng'iroq ham detal bilan keladi.

**Tanlov sababi:** faqat A ham tirik "kim ishlayapti", ham ishchi kartasi + tarix beradi, va qo'ng'iroq keyin toza ulanadi.

---

## 5. Ma'lumotlar modeli (`prisma/schema.prisma` ga qo'shiladi)

### 5.1 `AusActivity` — faoliyat jurnali (yangi)
```
model AusActivity {
  id           String   @id @default(cuid())
  ausUserId    String                        // → AusUser.id (auth.uid)
  type         AusActivityType               // SEND (hozir), CALL (kelajak)
  listingId    String?                       // RealtorListing.id (SEND uchun)
  buyerId      String?                       // RealtorBuyer.id (mijozga yuborilgan bo'lsa)
  recipientKind String?                      // "SELF" | "AGENT" | "BUYER"
  recipientRef  String?                      // chatId yoki agent/buyer id (label uchun)
  meta         Json?                         // SEND: {photos,location,full,phone} nimalar yuborilgani
  createdAt    DateTime @default(now())

  @@index([ausUserId, createdAt])
  @@index([type, createdAt])
}

enum AusActivityType { SEND CALL }
```
> `CALL` enum qiymati bor, lekin v1'да HECH NARSA uni yozmaydi (3-loyiha telefon integratsiyasigача bo'sh joy). Sotuvlar `AusActivity`ga **ko'chirilmaydi** — pul manbai `AusSale` bo'lib qoladi; hisobot ikkisini birlashtiradi.

### 5.2 `AusPayConfig` — maosh/bonus sozlamasi (yangi, admin tahrirlaydigan, yagona qator)
```
model AusPayConfig {
  id            String  @id @default("default")    // singleton
  baseSalary    Decimal @default(0)   @db.Decimal(18,2)   // bazaviy oylik (so'm)
  buyerRate     Decimal @default(0.15)                    // mijoz rieltori
  listerRate    Decimal @default(0.10)                    // uy rieltori
  recruiterRate Decimal @default(0.01)                    // taklif qilgan
  tiers         Json?                                     // ixtiyoriy [{minSales, rate}] — bo'sh=tekis
  annualCap     Decimal? @db.Decimal(18,2)                // yillik limit (null=yo'q)
  bonus1        Decimal @default(0) @db.Decimal(18,2)     // 1-o'rin davr bonusi
  bonus2        Decimal @default(0) @db.Decimal(18,2)     // 2-o'rin
  bonus3        Decimal @default(0) @db.Decimal(18,2)     // 3-o'rin
  currency      String  @default("UZS")
  periodType    String  @default("MONTHLY")              // davr turi
  updatedAt     DateTime @updatedAt
}
```
> Default = bugungi model (15/10/+1%, bazaviy 0, limit yo'q). Raqamlar kodда emas — admin UIда o'zgaradi ("formatni keyin o'zgartiramiz" talabi shunday bajariladi). Bonus default 0 — founder §9'да haqiqiy summani kiritadi.

### 5.3 `AusPayout` — davr bo'yicha to'lov yozuvi (yangi)
```
model AusPayout {
  id          String   @id @default(cuid())
  ausUserId   String
  periodKey   String                 // masalan "2026-12"
  periodStart DateTime
  periodEnd   DateTime
  base        Decimal @db.Decimal(18,2)
  commission  Decimal @db.Decimal(18,2)
  bonus       Decimal @db.Decimal(18,2)
  total       Decimal @db.Decimal(18,2)
  status      String   @default("PENDING")   // PENDING | PAID
  paidAt      DateTime?
  createdAt   DateTime @default(now())

  @@unique([ausUserId, periodKey])
}
```
> "To'landi" = faqat belgi (real pul o'tkazmasi yo'q). Hisob snapshot — keyin konfiguratsiya o'zgarsa eski to'lovlar o'zgarmaydi.

---

## 6. Kutubxona (yangi `src/lib/`)

- **`aus-activity.ts`:** `logActivity(input)` (yozish — send route `after()`да chaqiriladi); `aggregateActivity(rows)` (ishchi bo'yicha son/oxirgi vaqt); `activityTimeline(ausUserId, range)` (karta uchun).
- **`aus-pay.ts`:** `computePayout(worker, periodSales, periodActivity, config)` → `{ base, commission, bonus, total }`; `rankPeriod(workers)` → reyting + 1-2-3 bonus (poydevor `aggregateSalaries`/`saleShares` ustiga quriladi); `periodRange(periodKey | preset)` → `{start,end}`.
- **`aus-ai-insight.ts`:** `buildInsightPrompt(anonStats)` + `analyzePerformance(anonStats)` — `src/lib/ai.ts` `aiJSON` ni chaqiradi; kiritma **anonim** (ism/telefon yo'q).
- **`aus-report-export.ts`:** `toCsv(rows)` — UTF-8 BOM bilan (BN `waitlist/export` uslubi).

Hammasi sof funksiyalar bilan testlanadi (TDD) — I/O qatlamidan ajratilgan.

---

## 7. API marshrutlari

- **Hook:** [`api/aus/send/route.ts`](../../../src/app/api/aus/send/route.ts) — yuborish muvaffaqiyatidan keyin `after(() => logActivity({ ausUserId: auth.uid, type:"SEND", listingId, buyerId?, recipientKind, recipientRef, meta:fields }))`. Javobni kechiktirmaydi; xato bo'lsa jim (fail-safe).
- `GET /api/aus/activity?period=<preset|key>` — barcha staff; davр bo'yicha ishchi-jamlanмa (sends, oxirgi faollik).
- `GET /api/aus/leaderboard?period=...` — poydevornи kengaytirish: reyting + davr bonusi + faollik qo'shiladi.
- `GET /api/aus/worker/<id>?period=...` — ishchi kartasi (faoliyat tarixi + sotuv + pul).
- `GET /api/aus/report/export?period=...` — CSV (BOM), barcha staff.
- `POST /api/aus/ai-analyze` — talab bo'yicha; davр anonim jamlanмasi → Gemini → tavsiyalar. Rate-cheklov (masalan 1/daqiqa) xarajat uchun.
- **Admin:** `GET/PUT /api/aus/pay-config` (sozlama), `GET /api/aus/payouts?period=...` (hisoblaydi), `POST /api/aus/payouts/<id>/mark-paid`.

---

## 8. UI (`/aus/hisobot` — `aus-report.tsx` kengaytiriladi + yangi komponentlar)

**Yuqori qism — boshqaruv:**
- **Davr tanlagich** (AusSelect): Bugun / Shu hafta / Shu oy / O'tgan oy / Yil / Ixtiyoriy (native date oralig'i).
- O'ng tomonda: **Excel yuklash** tugma, **Humo AI tahlil** tugma.

**1-blok — Bellashuv (leaderboard):**
- Davр ichida ishchilar reyting bilan: 1-o'rin Crown, 2-3 Medal (Lucide), keyin raqam (BN referral-leaderboard uslubi).
- Har qatorда: ism/rasm (Humo ID'dan), yuborishlar soni, sotuvlar soni, **Qo'ng'iroqlar: —** (bo'sh joy), topgan puli (so'm + $ alohida), **bonus** (agar 1-2-3 bo'lsa tilla chip).
- Maqsad: shaffof musobaqa — har kim o'rinini ko'radi.

**2-blok — Shaffoflik diagrammalari:**
- Ishchilar bo'yicha yuborish/sotuv ustun-diagrammasi (div asosida, `MiniBars` uslubi — chart kutubxonasi YO'Q).
- Davр trendи (kунма-kun yoki haftalar).

**3-blok — Ishchi kartalari:**
- Har ishchiga bosilsa → modal/panel: nechta uy yuborgan, kimlarga (o'zi/ishchi/mijoz turи bo'yicha), nechta sotgan, qancha topgan (so'm/$ alohida), faoliyat vaqt chizig'i (oxirgi amallar).

**Tirik ko'rinish:** "Bugun" tanlanganда client polling (~30-60s) bilan yangilanadi (BN order-tracker uslubi; cron emas). Boshqa davrlarда polling yo'q.

**Admin qism (faqat admin ko'radi):**
- **Maosh sozlamasi** muharriri: baza, stavkalar, bonus 1/2/3, yillik limit, davр turи — `AusPayConfig` PUT.
- **To'lovlar:** davр tanlab har ishchi maoshи hisoblanadi (baza+komissiya+bonus); "To'landi" tugma → `AusPayout` PAID.

**Humo AI tahlil paneli:** tugма bosilganда `/api/aus/ai-analyze` → natija panelда (masalan: "Eng faol: X; past faollik: Y; tavsiya: ..."). Anonim ma'lumot bilan.

---

## 9. ⚠️ Founder tasdig'i kerak bo'lgan raqamlar (men taxmin qildim — to'g'rilang)

Bular kodда qotmaydi (admin UIда tahrirlanadi), lekin **default qiymat** sifatida kerak:

| Sozlama | Mening taklifim (default) | Tasdiqlang / o'zgartiring |
|---|---|---|
| Bazaviy oylik | 0 so'm (faqat komissiya) | ? |
| Davर turи | Oylik (MONTHLY) | ? |
| Stavkalar | 15% / 10% / +1% (bugungi) | ? (o'zgarmasa shundaygina) |
| Yillik limit | Yo'q (null) | ? |
| 1-o'rin bonusi | 1 000 000 so'm | ? |
| 2-o'rin bonusi | 500 000 so'm | ? |
| 3-o'rin bonusi | 250 000 so'm | ? |
| Pog'onali stavka (tiers) | Bo'sh (tekis stavka) — v1'да dvigatel qo'llab-quvvatlaydi, lekin default tekis | ? kerakmi hozir, yoki keyin admin'да? |

---

## 10. Telefon / qo'ng'iroq — kelajak rejasi (hujjat, qurilmaydi)

`docs/aus-telefon-qongiroq-rejasi.md` fayли yoziladi. Founder savollariga javob:

**A variant — telefon ilovasiz, platforma ichidagi "Qo'ng'iroq" tugmasi.**
- Ishчи kartasiда "Qo'ng'iroq" tugма → `tel:` havola orqали telefonning umolchaniye ilovasi qo'ng'iroq qiladi.
- Platformaga qaytganда tugmalar chiqadi: "Gaplashdim" / "Ko'tarmadi" / "Keyin" / izoh → `AusActivity` (type=CALL) yoziladi.
- *Afzal:* arzon, telefon ilovasi shart emas, bugungi qurilmaда ishlaydi. *Kamchilik:* qo'ng'iroq faktини platforma emas, ishchi tasdiqlaydi (yarim-avtomatik).

**B variant — ofis telefonи / operator integratsiyasi (to'liq avtomatik).**
- Kompyuterда "Qo'ng'iroq" → ofis IP-PBX (masalan Asterisk/FreePBX yoki SIP-provayder) orqали qo'ng'iroq boshlanadi; qo'ng'iroq tafsilotи (davomiylik, javob bor/yo'q) avtomatik `AusActivity`ga tushadi (CDR webhook).
- *Qanday telefon/brend:* arzon SIP IP-telefon yoki softphone + mahalliy SIP-trunk; yoki Android qo'ng'iroq-jurnal API'li gateway. *Afzal:* to'liq avtomatik, aniq. *Kamchilik:* qurilma + sozlash + oylik SIP xarajati.

**Tavsiya:** boshида A (arzon, tez), ofisга o'tганда B. Real vaziyatга qarab to'g'rilanadi, keyin 3-loyihада quriladi. Shу payтгача hisobotда "Qo'ng'iroqlar" ustuni bo'sh.

---

## 11. Quruvchiga qoladigan narsalar

- Aniq funksiya imzolari va test holatlari — reja (`writing-plans`) bosqichида belgilanadi.
- `aus-report.tsx` ni qanday bo'laklarга bo'lish (katta komponent) — quruvchi hozirgi naqshга qarab hal qiladi.
- Diagramma bo'yoqlari/tartibi — AUS token/uslubига mos (quruvchi tanlaydi).
- i18n: AUS web UZ-only — yangi matnlar to'g'ridan-to'g'ri lotin o'zbekcha (messages JSON shart emasligини poydevor naqshидан tekshir).

---

## 12. Fayllar (yuqori ko'rinish)

**Yangi:** `src/lib/aus-activity.ts`, `aus-pay.ts`, `aus-ai-insight.ts`, `aus-report-export.ts` (+ testlar); `api/aus/activity`, `worker/[id]`, `report/export`, `ai-analyze`, `pay-config`, `payouts` route'lari; yangi UI komponentlar (leaderboard/karta/diagramma/AI-panel/maosh-admin); `docs/aus-telefon-qongiroq-rejasi.md`.
**O'zgaradi:** `prisma/schema.prisma` (3 model + 1 enum); `api/aus/send/route.ts` (+`after()` log); `api/aus/leaderboard/route.ts` (davr/bonus/faollik); `src/components/aus/aus-report.tsx` (katta kengaytirish).
**Qayta ishlatiladi:** `aus-commission.ts`, `aus-sales.ts`, `aus-workers.ts`, `aus-users.ts`, `aus-session.ts`, `aus-currency.ts`, `money.ts`, `ai.ts`.
