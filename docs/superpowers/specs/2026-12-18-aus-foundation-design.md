# AUS Realtor — Poydevor (1-loyiha) dizayni

> Sana: 2026-12-18
> Muallif: Claude (founder bilan brainstorm asosida)
> Holat: TASDIQLASH KUTILMOQDA — tasdiqlanmaguncha kod yozilmaydi.

## 1. Niyat va nega

AUS Realtor — faqat AUS rieltor xodimlari uchun ichki web platforma (`forhumo.uz/aus`).
Har xodimga login+parol beriladi; kartasi Humo ID ma'lumotlaridan (ism, familiya, rasm)
quriladi. Hammaning statistikasi hammaga ochiq ko'rinadi, maoshlar avtomatik hisoblanadi.

Bu 3 loyihadan birinchisi — **poydevor**. U o'z-o'zicha ishlaydigan, tugallangan bo'lak:
kim qanday ish qilganini va har bitimdan qancha pul chiqqanini yozib boradigan ma'lumot
ustuni. Keyingi loyihalar (ochiq leaderboard + yengil "Excel", so'ng telefon integratsiyasi)
shu ustun ustiga quriladi.

**Nega hozir muhim:** bugun AUS'da hech qanday ish-egaligi yozuvi yo'q —
`RealtorListing`/`RealtorBuyer`/`RealtorLead`da xodim-egasi maydoni yo'q va yopilgan
sotuv/pul yozuvi umuman yo'q. Shu sababli hozir per-xodim statistika ham, avtomatik
maosh ham mumkin emas. Poydevor shuni hal qiladi.

## 2. Maqsadlar / maqsad emas / anti-maqsad

**Maqsadlar:**
- Xodim kartasi Humo ID'dan (ism/familiya/rasm/@username) — alohida ism/rasm saqlanmaydi.
- "Kim ishga oldi" (taklif) bog'lami — xodim yaratilganda belgilanadi; +1% shundan.
- Yopilgan-sotuv yozuvi: sotuv summasi, AUS komissiyasi, mijoz rieltori (15%),
  uy rieltori (10%), taklif qilgan (+1%) — har biri yozuvda saqlanadi (audit uchun).
- Avtomatik maosh: har xodimning oy bo'yicha ulushlari yig'indisi.
- Per-xodim leaderboard — hammaga ochiq (sotuvlar, komissiya, maosh, takliflar).

**Maqsad emas (keyingi loyihalar):**
- Yengil "Excel" (Google Sheets uslubi) — 2-loyiha.
- Telefon ilovasi ↔ AUS qo'ng'iroq integratsiyasi — 3-loyiha (leaderboardda o'rni bo'sh qoladi).
- Bazaviy oylik, pog'onali stavka, yillik limit — "formatni keyin o'zgartiramiz" (hozir yo'q).

**Anti-maqsad (bo'lsa, muvaffaqiyatsizlik):**
- Scraped joymee ma'lumotini xodim ballariga aralashtirish.
- Har sotilgan uydan HAMMA xodimga ulush berish (miqyosda bankrot bo'ladi — faqat
  bitimda qatnashganlar oladi).
- Maosh raqamlarini kodga qattiq yozib, keyin o'zgartirishni qiyin qilish.

## 3. Cheklovlar

- AUS web UI **emojisiz** — faqat Lucide ikonkalar (realtor-bot/BN/Uzum istisnolari BU YERGA tegishli EMAS).
- Native `<select>` ishlatilmaydi — doim styled dropdown.
- AUS web **faqat o'zbekcha (lotin)**.
- Pul: `src/lib/money.ts` `formatMoney()`; valyuta USD yoki UZS.
- Sotuv kiritish/tasdiqlash **faqat admin (founder)** — `requireAusAdmin`. ("Faqat men.")
- Leaderboard — barcha tizimga kirgan AUS xodimlariga ochiq (`requireAusAuth`).
- Xodim ismi/rasmi Humo ID'dan (`AusUser.humoId` → `UserProfile`); `AusUser`da takror saqlanmaydi.
- Xodim/mijoz ism+telefonlari tashqi xizmatga yuborilmaydi (maxfiy, faqat lokal).
- DB o'zgarishi: `DATABASE_URL="..." npx prisma db push` (migrate dev yo'q).
- Prisma doim `src/lib/prisma.ts` singleton orqali.
- Haqiqiy pul mantig'i — ehtiyotkorlik; yozuvlar audit uchun o'zgarmas bo'lsin.

## 4. Ko'rib chiqilgan yondashuvlar

**A — yangi `AusSale` yozuvi (TANLANDI).** Har yopilgan sotuv alohida yozuv; maosh
to'g'ridan-to'g'ri shundan hisoblanadi. Quvur (`RealtorLead`) o'z ishida (matching) qoladi.

**B — mavjud `RealtorLead` quvurini kengaytirish (RAD ETILDI).** Leadlar asosan bot
tomonidan scraped e'lon ↔ xaridor juftligidan avtomatik yaratiladi, ko'pi real AUS
sotuvi emas va kim rieltor bo'lganini / qancha komissiya olinganini saqlamaydi. Pul
mantig'ini unga o'tirtirsak, aralash va ishonchsiz bo'lardi.

**Bir yo'lli qarorlar** (founder tasdiqladi, tanlov yo'q):
- E'lon/mijoz egasi: xodim o'zi qo'shganiga `ausOwnerId`; scraped joymee egasiz (ballsiz).
- Taklif bog'lami: `AusUser`ga o'ziga havola qiluvchi maydon.

## 5. Qaror qilingan "qanday" (ma'lumot modeli)

### 5.1 `AusUser` ga qo'shiladi
```
recruitedById String?   // kim ishga oldi — AusUser.id (o'ziga havola); null = tog'ri (founder/eski)
recruitedBy   AusUser?  @relation("AusRecruit", fields: [recruitedById], references: [id])
recruits      AusUser[] @relation("AusRecruit")
```
Admin xodim yaratganda "kim taklif qildi"ni tanlaydi (ixtiyoriy). +1% shundan keladi.

### 5.2 `RealtorListing` va `RealtorBuyer` ga qo'shiladi
```
ausOwnerId String?   // shu e'lon/mijozni kiritgan AUS xodimi (AusUser.id); scraped = null
```
Leaderboarddagi "e'lonlari / mijozlari" soni shundan. Scraped joymee egasiz, ballsiz.

### 5.3 Yangi `AusSale` modeli
```
id              String   @id @default(cuid())
saleAmount      Float               // uy sotuv narxi (misol: 50000)
commission      Float               // AUS ishlab topgan komissiya = BAZA (misol: 500)
currency        String   @default("USD")   // USD | UZS

buyerAgentId    String              // mijoz rieltori (AusUser.id) — 15%
listerAgentId   String?             // uy rieltori (AusUser.id) — 10% (ixtiyoriy)
recruiterAgentId String?            // sotuv paytida buyerAgent.recruitedById nusxasi — +1%

buyerPct        Float    @default(0.15)   // sotuv paytidagi stavka (audit; keyin o'zgarsa yangilarga)
listerPct       Float    @default(0.10)
recruiterPct    Float    @default(0.01)

listingId       String?             // RealtorListing.id (FK'siz — e'lon prune bo'lishi mumkin)
buyerId         String?             // RealtorBuyer.id (FK'siz)
note            String?
soldAt          DateTime            // bitim yopilgan sana (oylik davr uchun)
createdBy       String              // kiritgan admin username (= founder)
createdAt       DateTime @default(now())

@@index([soldAt])
@@index([buyerAgentId])
```

**Nega stavkalar yozuvda saqlanadi:** haqiqiy maosh — o'tgan oylar qayta hisoblanmasin.
Stavka sotuv paytida `src/lib/aus-commission.ts` dagi standartdan (0.15/0.10/0.01) olinadi,
yozuvga ko'chiriladi. "Formatni keyin o'zgartiramiz" = standartni o'zgartirish → faqat
yangi sotuvlarga ta'sir qiladi, tarix o'zgarmaydi.

### 5.4 Maosh hisobi (`src/lib/aus-commission.ts`)
Bir sotuvdan ulushlar:
- mijoz rieltori: `commission × buyerPct`
- uy rieltori: `commission × listerPct` (bo'lsa)
- taklif qilgan: `commission × recruiterPct` (buyerAgent.recruitedBy bo'lsa)

Xodim maoshi (oy) = o'sha davrdagi barcha sotuvlarda uning (mijoz rieltori + uy rieltori
+ taklifchi sifatidagi) ulushlari yig'indisi. Faqat qatnashganlar oladi.

Misol (50000$ / 500$): mijoz rieltori 75$, uy rieltori 50$, taklifchi 5$. Jami 130$ — qolgan
370$ AUS'da qoladi.

## 6. Ekranlar

### 6.1 Leaderboard / Hisobot — hammaga ochiq (`/aus/report` kengaytiriladi yoki `/aus/leaderboard`)
Davr tanlagich: `Shu oy` / `Hammasi`. Har xodim qatori:
```
┌───────────────────────────────────────────────────────────────┐
│ [rasm] Ism Familiya  @username   rol: dealer                    │
│        Taklif qilgan: Ism F.   ·   Ishga olgan: 3 xodim         │
│        Sotuvlar: 4   Komissiya: 2 000$   Maosh: 390$            │
│        E'lonlari: 12   Mijozlari: 7   Qo'ng'iroqlar: —          │
└───────────────────────────────────────────────────────────────┘
```
("Qo'ng'iroqlar" ustuni bo'sh — 3-loyihada to'ldiriladi.) Karta Humo ID'dan quriladi
(`humoId` → `UserProfile`: `image`/Google rasm, `name` yoki `firstName+lastName`, `username`).

### 6.2 Sotuv kiritish — faqat admin (`/aus/sales` yoki Hisobot ichida admin tugma)
```
Yangi sotuv
 Uy sotuv narxi:   [ 50000 ]  valyuta: [ USD ▾ ]
 AUS komissiyasi:  [ 500 ]
 Mijoz rieltori:   [ xodim tanlash ▾ ]      (15%)
 Uy rieltori:      [ xodim tanlash ▾ ]      (10%, ixtiyoriy)
 E'lon (ixtiyoriy):[ qidirib tanlash ]
 Mijoz (ixtiyoriy):[ qidirib tanlash ]
 Sotilgan sana:    [ 2026-12-18 ]
 Izoh:             [ ............ ]

 Taqsimot (avto):  mijoz rieltori 75$ · uy rieltori 50$ · taklif 5$ · AUS 370$
 [ Saqlash ]
```
Saqlashda `recruiterAgentId` = mijoz rieltorining `recruitedById` nusxasi; stavkalar
standartdan ko'chiriladi. Darhol maoshga sanaladi (alohida tasdiq yo'q — kirituvchi founder).

### 6.3 Xodim yaratish (mavjud admin oqimiga qo'shiladi)
Mavjud login/parol/rol/Humo ID yoniga: **"Kim taklif qildi"** (styled dropdown, ixtiyoriy).

## 7. Builderga qoldiriladi
- Aniq Tailwind uslub (emojisiz, Lucide, styled dropdown, `formatMoney`), i18n uz.
- Sotuv formasining dropdown qidiruvi (xodim/e'lon/mijoz) — mavjud AUS dropdown naqshida.
- API route'lar (`/api/aus/sales` CRUD, `/api/aus/leaderboard`) — `requireAusAdmin`/`requireAusAuth` bilan.
- Testlar: maosh hisobi (ulushlar, +1% taklif, ikkala rol bitta xodimda) — TDD.
- **Aralash valyuta:** har sotuv o'z valyutasini saqlaydi; leaderboardda bitta
  taqqoslanadigan son uchun USD'ga `money.ts convert()` bilan keltiriladi (xom qiymat
  o'zgarmaydi). Agar barcha sotuv bir valyutada bo'lsa — konvert kerak emas.

## 8. Ochiq/nozik qarorlar (founder ko'rib chiqsin)
- **Maosh hammaga ko'rinadi:** "hammaga ochiq" qoidangiz bo'yicha har xodim boshqalarning
  maoshini ham ko'radi. (Agar maosh faqat o'ziga/adminga ko'rinsin desangiz — ayting.)
- **Bitta xodim ikkala rolda:** mijoz rieltori ham, uy rieltori ham o'zi bo'lsa — ikkala
  ulushni oladi (15%+10%=25%). To'g'rimi?
- **+1% muddati:** hozir cheksiz (taklifchi har sotuvdan 1% oladi). Keyin "formatni
  o'zgartirish"da cheklasa bo'ladi.
