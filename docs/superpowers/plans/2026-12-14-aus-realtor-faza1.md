# AUS Realtor — Faza 1 qurilish rejasi

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** AUS rieltor ishchilari uchun ichki web platforma (`/aus`) — 2 qulfli kirish, uylar va mijozlar kartalari, matching/pipeline, kartadan AUS bot orqali tanlab yuborish — hozirgi bot bilan bir xil baza ustida.

**Architecture:** For Humo Next.js (15, App Router) ilovasi ichida `src/app/[locale]/aus/*` bo'limi + `src/app/api/aus/*` route'lari. Kirish ikki mustaqil qulf: (1) sayt bergan login+parol → HMAC-imzolangan `aus_session` cookie (NextAuth'dan alohida); (2) For Humo Google sessiyasidagi `humoId` `AusUser.humoId`ga teng bo'lishi. Uylar/mijozlar ma'lumoti mavjud `Realtor*` modellaridan; matching `realtor-match`, suv belgi `realtor-watermark`, Telegram yuborish `realtor-bot` dan qayta ishlatiladi. Uylar web'da faqat KO'RISH+YUBORISH (scraper qayta yozadi); mijoz va pipeline TAHRIRLANADI.

**Tech Stack:** Next.js 15.1.6, React 19, Prisma 5.19.1 + PostgreSQL (Neon), Tailwind v4, Node `crypto` (scrypt parol + HMAC cookie — yangi dependency YO'Q), vitest (testlar). AI chaqiruvi qo'shilmaydi.

**Spec:** `docs/superpowers/specs/2026-12-14-aus-realtor-platform-design.md`

## Global Constraints

- WEB UI'da EMOJI YO'Q — faqat Lucide ikonkalar (emoji istisnosi faqat bot fayllariga). Telegram logosi = `public/` ga qo'yiladigan rasm asset.
- Native `<select>` yo'q — custom styled dropdown. Joylashuv har doim kartada/xaritada (text input emas).
- Telefon raqam ko'rsatilgan HAR joyda yoniga nusxalash (copy) tugmasi (Lucide `copy` → bosilганda `check` + "nusxalandi").
- Dizayn tokenlari (vizual dizaynda tasdiqlangan): AUS bronza `#B07D3C` (accent), siyoh `#17181C`, qog'oz `#F3F2ED`, hairline chegara, narx/raqamlar uchun Space Grotesk, matn Inter; `realtor-watermark` AUS suv belgisi.
- Asosiy For Humo NextAuth Google oqimiga TEGILMAYDI — `auth.ts`ga provider qo'shilmaydi. `/aus` o'z cookie qulfiga ega.
- Uylar (`RealtorListing`) web'da O'ZGARTIRILMAYDI (hech bir yozuv endpoint'i); faqat `RealtorBuyer` va `RealtorLead` tahrirlanadi.
- Prisma singleton: `import { prisma } from "@/lib/prisma"`. Locale `Link`/`useRouter`: `@/i18n/routing` dan.
- i18n: web UI matnlari `realtor-i18n` `t(lang, key)` orqali (uz/ru/en bitta joyda), yangi kalitlar shu faylga qo'shiladi; lang `aus_lang` cookie (default uz). next-intl messages ishlatilmaydi (ichki asbob, realtor moduli uslubi).
- Deploy: `git push origin main` → Vercel. DB: `DATABASE_URL="..." npx prisma db push`. Skriptlar: `npx tsx scripts/<nom>.mts`.
- Testlar: `npm test` (`vitest run`, `src/**/*.test.ts`). Bitta fayl: `npx vitest run <path>`.
- Commit attribution: `Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>`.

## Review Focus

- **Humo ID 2-qulf har API'da:** cookie haqiqiy, lekin NextAuth sessiyasi yo'q yoki `humoId` mos kelmasa — HAR `/api/aus/*` route bloklanishi shart (layout emas, route to'g'ridan chaqirilishi mumkin). Test: `requireAusAuth` sessiyasiz/mos kelmas humoId'da 401/403.
- **Botni ochmagan qabul qiluvchi:** `telegramChatId`/`telegramId` yo'q qabul qiluvchiga yuborish bloklanadi (eligibility), aks holda Telegram 403 bilan yiqiladi. Test: `eligibleRecipients` faqat chatId borlarni qaytaradi; `/api/aus/send` noto'g'ri qabul qiluvchida 400.
- **Parol xavfsizligi:** `verifyPassword` doimiy-vaqtli (timing-safe) taqqoslash; `active:false` AusUser kira olmaydi; noma'lum username'da ham bir xil javob (user-enumeration yo'q). Test: noto'g'ri parol/inactive → false.
- **Suv belgi muvaffaqiyatsiz:** `watermarkTiled` `null` qaytarsa, yuborish o'sha rasmni tashlab ketadi yoki asl URL bilan davom etadi — butun yuborish yiqilmaydi. Test: `buildSendPlan`/yuborish null watermark'da ham ishlaydi.
- **Uylar faqat-o'qish:** hech bir `/api/aus/*` endpoint `RealtorListing`ni `update`/`create`/`delete` qilmaydi. Test: listing endpoint'lari faqat `findMany`/`findUnique`.

---

## Task 1: `AusUser` modeli + parol hash (scrypt)

**Files:**
- Modify: `prisma/schema.prisma` (yangi model, `RealtorAgent` dan keyin ~5090)
- Create: `src/lib/aus-auth.ts` (parol qismi)
- Test: `src/lib/aus-auth.test.ts`

**Interfaces:**
- Produces: `hashPassword(plain: string): string` (format `scrypt$<saltB64>$<hashB64>`), `verifyPassword(plain: string, stored: string): boolean` (timing-safe, noto'g'ri format'da `false`). `AusUser` modeli: `id String @id @default(cuid())`, `username String @unique`, `passwordHash String`, `role String @default("manager")` (manager|dealer|admin), `humoId String`, `telegramId String?` ("o'zimga" yuborish uchun), `active Boolean @default(true)`, `createdBy String?`, `createdAt DateTime @default(now())`, `@@index([active])`.

- [ ] **Step 1: Failing test** — `src/lib/aus-auth.test.ts`:
```ts
test("hashPassword/verifyPassword round-trips and rejects wrong", () => {
  const h = hashPassword("Secret123");
  expect(h).toMatch(/^scrypt\$/);
  expect(verifyPassword("Secret123", h)).toBe(true);
  expect(verifyPassword("nope", h)).toBe(false);
  expect(verifyPassword("x", "garbage")).toBe(false);
});
```
- [ ] **Step 2: Run, verify FAIL** — `npx vitest run src/lib/aus-auth.test.ts` → Expected: FAIL (module/exports yo'q).
- [ ] **Step 3: Implement** `hashPassword`/`verifyPassword` in `src/lib/aus-auth.ts` using Node `crypto.scryptSync` (16-bayt tasodifiy salt) + `crypto.timingSafeEqual`. `verifyPassword` noto'g'ri format yoki uzunlik mos kelmasa `false`.
- [ ] **Step 4: Run, verify PASS.**
- [ ] **Step 5:** Add `AusUser` model to schema; run `DATABASE_URL="<.env.local>" npx prisma db push` then `npx prisma generate`. Expected: `AusUser` jadvali yaratildi, client generatsiya bo'ldi.
- [ ] **Step 6: Commit** (`feat(aus): AusUser model + parol hash`).

## Task 2: Sessiya token + 2-qulf guard

**Files:**
- Modify: `src/lib/aus-auth.ts`
- Test: `src/lib/aus-auth.test.ts`

**Interfaces:**
- Consumes: Task 1 hash; `getServerSession(authOptions)` + `prisma.userProfile` (belis-auth.ts naqshi); secret = `NEXTAUTH_SECRET`.
- Produces: `signAusToken(p: {uid:string;username:string;role:string;humoId:string}, ttlMs?:number): string` (payloadB64`.`HMAC-SHA256 base64url), `verifyAusToken(token: string): AusTokenPayload | null` (imzo+muddat tekshiradi, timing-safe). `AusAuthCtx = { uid; username; role; humoId; isAdmin }`. `getAusAuth(): Promise<AusAuthCtx | null>` — `aus_session` cookie'ni `verifyAusToken` qiladi, AusUser'ni `active` deb tekshiradi, SO'NG For Humo sessiyasidagi `humoId` token `humoId`ga teng ekanini talab qiladi (2-qulf); mos kelmasa `null`. `requireAusAuth()`/`requireAusAdmin()` → `AusAuthCtx | NextResponse` (401/403), belis-auth naqshi.
- Cookie nomi `aus_session`, `src/lib/aus-cookie.ts` konstanta (HttpOnly/Secure/SameSite=Lax/path=/ — set qilish route'da).

- [ ] **Step 1: Failing test** — token round-trip + buzilgan imzo + muddati o'tgan:
```ts
test("signAusToken/verifyAusToken validates signature and expiry", () => {
  const tok = signAusToken({ uid:"u1", username:"a", role:"admin", humoId:"UZ1" });
  expect(verifyAusToken(tok)?.humoId).toBe("UZ1");
  expect(verifyAusToken(tok + "x")).toBeNull();
  expect(verifyAusToken(signAusToken({uid:"u1",username:"a",role:"admin",humoId:"UZ1"}, -1))).toBeNull();
});
```
- [ ] **Step 2: Run, verify FAIL.**
- [ ] **Step 3: Implement** `signAusToken`/`verifyAusToken` (Node `crypto.createHmac`, timing-safe compare, exp tekshiruvi). `getAusAuth`/`requireAusAuth`/`requireAusAdmin` (belis-auth naqshida; 2-qulf humoId mosligi). `isAdmin = role==="admin"`.
- [ ] **Step 4: Run, verify PASS** (token testlari; guard'lar session'ga bog'liq — integ. keyin).
- [ ] **Step 5: Commit** (`feat(aus): session token + 2-qulf guard`).

## Task 3: Kirish oqimi (login/logout + sahifa)

**Files:**
- Create: `src/app/api/aus/login/route.ts`, `src/app/api/aus/logout/route.ts`, `src/app/[locale]/aus/login/page.tsx`, `src/components/aus/aus-login.tsx`
- Test: `src/lib/aus-auth.test.ts` (eligibility/validation pure qismlari bo'lsa)

**Interfaces:**
- Consumes: Task 1–2 (`verifyPassword`, `signAusToken`, cookie const).
- `POST /api/aus/login` {username, password} → AusUser topish (`findUnique username`), `active` + `verifyPassword` tekshirish; ok → `aus_session` cookie set, `{ ok:true, humoId }` qaytaradi (klient 2-qulf uchun Humo ID holatini ko'rsatadi). Xato → 401 bir xil `{error:"invalid"}` (enumeration yo'q). Noto'g'ri urinish rate-limit (oddiy, IP/username bo'yicha — mavjud `bn-rate`/`nexus-rate` naqshi yoki kichik in-memory).
- `POST /api/aus/logout` → cookie o'chiradi.
- `aus-login.tsx` — vizual dizayndagi login ekrani (AUS logo, stepper 1→2, login/parol, "Davom etish", "administrator beradi" izohi, himoya qatori). Styled inputs, emojisiz.

- [ ] **Step 1: Failing test** — login payload validatsiyasi (bo'sh username/parol rad etiladi) agar pure helper ajratilsa (`validateLoginInput`); aks holda route integratsiyasi qo'lda tekshiriladi va bu qadam o'tkazib yuboriladi (ledger'ga yoz).
- [ ] **Step 2–4:** (helper bo'lsa) RED→GREEN.
- [ ] **Step 5: Implement** route'lar + `aus-login.tsx` + thin `login/page.tsx` (setRequestLocale, metadata `robots: noindex`).
- [ ] **Step 6: Manual verify** — `npm run build` toza; login POST noto'g'ri parolda 401, to'g'risida cookie o'rnatiladi (`npx tsc --noEmit`).
- [ ] **Step 7: Commit** (`feat(aus): login/logout + kirish sahifasi`).

## Task 4: `/aus` layout (module shell + 2-qulf gate)

**Files:**
- Create: `src/app/[locale]/aus/layout.tsx`, `src/components/aus/aus-shell.tsx`
- Modify: `src/app/robots.ts` (`/aus` disallow)

**Interfaces:**
- Consumes: `getAusAuth()` (Task 2).
- `layout.tsx` (server): `getAusAuth()` — null bo'lsa: cookie yo'q/yaroqsiz → `redirect` `/aus/login`; cookie bor lekin For Humo Humo ID mos emas → `/aus/login?step=humoid` (klient 2-qulf holatini ko'rsatadi, Google kirish/Humo ID taklifi). Ok → `AusShell` (module shell `fixed inset-0 z-[100]` opaque fon + chap panel: Uylar/Mijozlar/Bitimlar/Hisobot + rol/chiqish). `metadata.robots = noindex`.
- `login` sahifasi bu gate'dan TASHQARIDA bo'lishi uchun `aus/login` ni layout ichida maxsus holat sifatida emas, alohida tekshiruv bilan (login sahifasi o'z pathida gate'siz).

- [ ] **Step 1:** Implement `aus-shell.tsx` (nav + active state, Lucide ikonkalar, dizayn tokenlari).
- [ ] **Step 2:** Implement `layout.tsx` gate (getAusAuth + redirectlar; login pathini chiqarib tashlash).
- [ ] **Step 3:** `robots.ts` ga `/aus` disallow qo'shish.
- [ ] **Step 4: Verify** — `npm run build`, `npx tsc --noEmit` toza; gate login'siz `/aus` ni login'ga yo'naltiradi (qo'lda).
- [ ] **Step 5: Commit** (`feat(aus): layout + 2-qulf gate + robots`).

## Task 5: Uylar kartalari (ko'rish) + telefon-nusxa

**Files:**
- Create: `src/app/api/aus/listings/route.ts`, `src/app/[locale]/aus/page.tsx`, `src/components/aus/aus-listings.tsx`, `src/components/aus/aus-listing-card.tsx`, `src/components/aus/phone-copy.tsx`
- Modify: `src/lib/realtor-i18n.ts` (aus.* kalitlar)
- Test: `src/app/api/aus/listings/route.test.ts` (filtr→where pure helper), `src/components/aus/phone-copy` manual

**Interfaces:**
- Consumes: `requireAusAuth`, `prisma.realtorListing`, `DISTRICTS` (realtor-i18n).
- `GET /api/aus/listings?deal&district&minPrice&maxPrice&rooms&q&skip&limit` → `requireAusAuth` → `prisma.realtorListing.findMany` (filtr+paginatsiya, FAQAT o'qish). Pure helper `buildListingWhere(params): Prisma.RealtorListingWhereInput` — TDD.
- `aus-listing-card.tsx` — vizual dizayndagi karta (rasm+AUS suv belgisi+rasm soni yoki 1 joylashuv xarita varianti, narx Space Grotesk, SALE/RENT chip, xona/maydon/qavat, tuman, holat). Suv belgi: web'da rasmlar `realtor-watermark` orqali keshlanadi (yoki `/api/aus/photo?...` proxy — Task 8 bilan bir helper).
- `phone-copy.tsx` — `{phone: string}` → raqam + Lucide copy tugma (`navigator.clipboard.writeText` → `check` 1.5s). Hamma joyda ishlatiladi.

- [ ] **Step 1: Failing test** — `buildListingWhere`:
```ts
test("buildListingWhere maps filters", () => {
  const w = buildListingWhere({ deal:"SALE", district:"Yunusobod", minPrice:"50000" });
  expect(w.dealType).toBe("SALE");
  expect(w.district).toBe("Yunusobod");
  expect(w.price).toMatchObject({ gte: 50000 });
});
```
- [ ] **Step 2: Run, verify FAIL.**
- [ ] **Step 3: Implement** `buildListingWhere` + route (requireAusAuth) + components + i18n kalitlar.
- [ ] **Step 4: Run, verify PASS** + `npx tsc --noEmit`.
- [ ] **Step 5: Commit** (`feat(aus): uylar kartalari + telefon nusxa`).

## Task 6: Mijozlar + matching + pipeline (tahrir)

**Files:**
- Create: `src/app/api/aus/buyers/route.ts`, `src/app/api/aus/buyers/[id]/matches/route.ts`, `src/app/api/aus/leads/route.ts`, `src/app/[locale]/aus/mijozlar/page.tsx`, `src/components/aus/aus-buyers.tsx`, `src/components/aus/aus-buyer-card.tsx`
- Test: `src/app/api/aus/leads/route.test.ts`

**Interfaces:**
- Consumes: `requireAusAuth`, `prisma.realtorBuyer`/`realtorLead`/`realtorListing`, `findMatches`/`scoreMatch` (realtor-match).
- `GET /api/aus/buyers` → buyers ro'yxati + har biriga mos uy soni (`findMatches` yoki `prelimCandidates`).
- `GET /api/aus/buyers/[id]/matches` → shu mijozga mos uylar (scoreMatch tartibida) + mavjud `RealtorLead.status`.
- `POST /api/aus/leads` {listingId, buyerId, status, note?} → `prisma.realtorLead.upsert` (`@@unique([listingId,buyerId])`), status enum tekshiruvi (`NEW|CONTACTED|VIEWING|DEAL|CLOSED|DEAD`). Pure `isValidLeadStatus(s): boolean` — TDD.
- `aus-buyer-card.tsx` — vizual dizayndagi mijoz kartasi (ism, telefon+copy, "Qidirmoqda" chiplari, N mos uy, holat chipi, "Mos uylarni ko'rish").

- [ ] **Step 1: Failing test** — `isValidLeadStatus` ("DEAL"→true, "x"→false).
- [ ] **Step 2: Run, verify FAIL.**
- [ ] **Step 3: Implement** helper + route'lar + komponentlar (pipeline holatini styled dropdown bilan o'zgartirish → POST /leads).
- [ ] **Step 4: Run, verify PASS** + tsc.
- [ ] **Step 5: Commit** (`feat(aus): mijozlar + matching + pipeline`).

## Task 7: Uy kartasi (to'liq sahifa) + yuborish paneli UI

**Files:**
- Create: `src/app/[locale]/aus/uy/[id]/page.tsx`, `src/components/aus/aus-listing-detail.tsx`, `src/components/aus/aus-send-panel.tsx`
- Modify: `src/app/api/aus/listings/route.ts` yoki yangi `[id]` route (bitta e'lon)

**Interfaces:**
- Consumes: `requireAusAuth`, `prisma.realtorListing.findUnique`, Task 8 recipients/send API (UI hozir tayyorlanadi, amal Task 8).
- `GET /api/aus/listings/[id]` → bitta e'lon (o'qish).
- `aus-listing-detail.tsx` — galereya (rasmlar+suv belgi+thumbnail tanlash), ma'lumot (narx/specs/tavsif/egasi+telefon copy+manba), xarita; o'ngda `aus-send-panel.tsx`.
- `aus-send-panel.tsx` — "Nimalarni yuborish" (Rasmlar [qaysi rasmlar: thumbnail tanlash] / Joylashuv / To'liq ma'lumot / Egasi telefoni), "Kimga" (styled dropdown: o'zim / ishchi / mijoz — Task 8 recipients'dan), "Bot shuni yuboradi" preview, "Botda yuborish" tugmasi (Telegram logo asset). Responsive: tor ekranda panel pastga.

- [ ] **Step 1:** `GET /api/aus/listings/[id]` (requireAusAuth, o'qish).
- [ ] **Step 2:** detail + send-panel komponentlari (UI; yuborish amali Task 8'ga ulanadi).
- [ ] **Step 3: Verify** — `npm run build` + tsc toza.
- [ ] **Step 4: Commit** (`feat(aus): uy kartasi + yuborish paneli UI`).

## Task 8: Botda yuborish (asosiy amal)

**Files:**
- Create: `src/app/api/aus/send/route.ts`, `src/app/api/aus/recipients/route.ts`
- Modify: `src/lib/realtor-bot.ts` (eksport qilinadigan `sendListingSelection`), `src/lib/aus-send.ts` (pure helper'lar)
- Test: `src/lib/aus-send.test.ts`

**Interfaces:**
- Consumes: `requireAusAuth`, `prisma.realtorAgent`/`realtorBuyer`/`realtorListing`/`ausUser`, `tg`/`sendMessage` (realtor-bot), `watermarkTiled` (realtor-watermark).
- Pure (TDD): `buildSendPlan(listing, fields:{photos,location,full,phone}, photoIndexes?:number[]): { text?:string; photoUrls:string[]; location?:{lat:number;lng:number} }` — tanlangan maydonlarni rejaga aylantiradi (photos tanlangan indekslar; location faqat lat/lng bor bo'lsa; watermark bu yerda EMAS — yuborishda). `eligibleRecipients(agents, buyers, self): Recipient[]` — faqat `telegramId`/`telegramChatId` borlarни (self faqat AusUser.telegramId bo'lsa).
- `GET /api/aus/recipients` → `eligibleRecipients` (ishchilar `RealtorAgent active && telegramId`, mijozlar `RealtorBuyer telegramChatId`, o'zim agar `ausUser.telegramId`).
- `POST /api/aus/send` {listingId, fields, photoIndexes?, recipient:{type,id}} → `requireAusAuth`; recipient chatId'ni eligibility bilan tekshirish (yo'q bo'lsa 400); `buildSendPlan` → `sendListingSelection(chatId, plan)`: rasmlar `watermarkTiled` (null bo'lsa o'sha rasmni o'tkazib yuboradi/asl bilan), album/single, location `tg("sendLocation")`, matn `sendMessage`. Xato bo'lsa `{ok:false}` + sabab.
- `realtor-bot.ts`: `export async function sendListingSelection(chatId, plan)` — mavjud ichki album/watermark mantiqini qayta ishlatadi (Telegram'ning yagona manbai shu fayl).

- [ ] **Step 1: Failing test** — `src/lib/aus-send.test.ts`:
```ts
test("buildSendPlan selects chosen photos and skips location without coords", () => {
  const l = { photos:["a","b","c"], lat:null, lng:null, price:62000, currency:"y.e", rooms:3, district:"Yunusobod" } as any;
  const p = buildSendPlan(l, { photos:true, location:true, full:true, phone:false }, [0,2]);
  expect(p.photoUrls).toEqual(["a","c"]);
  expect(p.location).toBeUndefined();
  expect(p.text).toContain("Yunusobod");
});
test("eligibleRecipients drops those without chat ids", () => {
  const r = eligibleRecipients([{id:"ag1",name:"A",telegramId:"1"},{id:"ag2",name:"B",telegramId:null}] as any, [], null);
  expect(r.map(x=>x.id)).toEqual(["ag1"]);
});
```
- [ ] **Step 2: Run, verify FAIL.**
- [ ] **Step 3: Implement** `aus-send.ts` (pure) → PASS; so'ng `sendListingSelection` (realtor-bot) + route'lar.
- [ ] **Step 4: Run, verify PASS** + tsc. Manual: send panel tanlovi bo'yicha botga yetib borishi (founder test).
- [ ] **Step 5: Commit** (`feat(aus): botda tanlab yuborish`).

## Task 9: Birinchi admin seed + admin foydalanuvchi boshqaruvi

**Files:**
- Create: `scripts/aus-create-user.mts`, `src/app/api/aus/users/route.ts`, `src/app/[locale]/aus/admin/page.tsx`, `src/components/aus/aus-admin.tsx`
- Test: — (pure qism bo'lsa validatsiya; aks holda manual)

**Interfaces:**
- Consumes: Task 1 `hashPassword`, `prisma.ausUser`, `requireAusAdmin`.
- `scripts/aus-create-user.mts` — `npx tsx scripts/aus-create-user.mts <username> <humoId> <role> <parol> [telegramId]` → `prisma.ausUser.create` (hash bilan). Birinchi admin shu bilan yaratiladi.
- `GET/POST /api/aus/users` → `requireAusAdmin`; ro'yxat + yangi AusUser yaratish (admin login+parol beradi; parol javobda bir marta ko'rsatiladi, hash saqlanadi). Parolni admin beradi — o'zi ro'yxatdan o'tmaydi.
- `aus-admin.tsx` — foydalanuvchilar ro'yxati + "Yangi foydalanuvchi" (username/humoId/rol/telegramId; parol avtomatik yoki qo'lda). Faqat admin ko'radi.

- [ ] **Step 1:** `scripts/aus-create-user.mts` + ishga tushirib birinchi adminni yaratish (founder Humo ID bilan). Expected: AusUser yaratildi.
- [ ] **Step 2:** `/api/aus/users` (requireAusAdmin) + admin UI.
- [ ] **Step 3: Verify** — build + tsc toza; admin bo'lmagan user `/aus/admin` ga kira olmaydi.
- [ ] **Step 4: Commit** (`feat(aus): admin foydalanuvchi boshqaruvi + seed`).

---

## Yakuniy

Hamma task tugagach: `npm test` (to'liq) + `npx tsc --noEmit` + `npm run build` toza bo'lishi; so'ng branch'ni to'liq review (superpowers:requesting-code-review / executing-plans yakuniy review). Deploy: `git push origin main`. DB o'zgarishi allaqachon `db push` bilan qo'llangan. Founder E2E: login (2 qulf) → kartalar → botda yuborish → mijoz pipeline.
