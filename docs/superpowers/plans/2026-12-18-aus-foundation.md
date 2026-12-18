# AUS Realtor Poydevor — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** AUS xodimlari uchun ish-egaligi + yopilgan-sotuv/komissiya yozuvi + avtomatik maosh + hammaga ochiq per-xodim leaderboard quriladi.

**Architecture:** Yangi `AusSale` modeli har bitimni (summa, komissiya=baza, mijoz rieltori 15%, uy rieltori 10%, taklif +1%, stavkalar yozuvda) saqlaydi. Sof maosh-matematikasi `src/lib/aus-commission.ts` da (DB'siz, TDD). Sotuv kiritish faqat admin; leaderboard barcha xodimga ochiq, kartalar Humo ID'dan (`AusUser.humoId` → `UserProfile`).

**Tech Stack:** Next.js 15 App Router, Prisma 5 + PostgreSQL, React 19, Tailwind v4, vitest, Lucide, AUS UI primitivlari (`src/components/aus/aus-ui.tsx`).

**Spec:** `docs/superpowers/specs/2026-12-18-aus-foundation-design.md`

## Global Constraints

- AUS web UI **emojisiz** — faqat Lucide ikonkalar.
- Native `<select>` YO'Q — `AusSelect`/`AusMultiSelect` (styled dropdown).
- AUS web **faqat o'zbekcha (lotin)**.
- Valyuta ko'rsatish: `src/lib/aus-currency.ts` (`formatAusPrice`, `convertAusPrice`, `AusCur = "USD"|"UZS"`).
- Sotuv kiritish/o'chirish = **faqat admin** (`requireAusAdmin`); leaderboard = barcha (`requireAusAuth`).
- Xodim ismi/rasmi Humo ID'dan; `AusUser`da takror saqlanmaydi.
- Prisma doim `src/lib/prisma.ts` singleton orqali.
- DB: `DATABASE_URL="<.env.local>" npx prisma db push` (migrate dev yo'q); unique o'zgarsa `--accept-data-loss`.
- Workflow (founder): har task oxirida `git add -A && git commit && git push origin main`; push oldidan `npx tsc --noEmit`. Yangi worktree YO'Q — to'g'ridan main (founder uslubi). Kod o'zgarsa Vercel auto-deploy; docs-only deploy shart emas.
- Stavkalar standarti bir joyda (`AUS_RATES`), sotuv paytida yozuvga ko'chiriladi — "formatni keyin o'zgartirish" faqat yangi sotuvlarga ta'sir qiladi.

## Review Focus

- **Bitta xodim ikkala rolda** (buyerAgent == listerAgent): ikkala ulush (15%+10%=25%) qo'shiladi, bitta hisoblanib qolmasin → Task 1 testi.
- **Taklifchisi yo'q** buyerAgent (`recruitedById = null`): +1% yo'q, crash yo'q → Task 1 testi.
- **Aralash valyuta** bir davrda (USD+UZS): leaderboard USD'ga konvert qilib qo'shadi, xom USD+UZS ni qo'shib yubormaydi → Task 3 testi.
- **recruitedById o'ziga/mavjud bo'lmaganga**: xodim yaratishda o'z-o'ziga taklif rad etiladi; mavjud bo'lmagan id rad etiladi → Task 4 testi.
- **humoId'ga mos `UserProfile` yo'q yoki ism/rasm null**: karta baribir chiqadi (fallback `@username`) → Task 3 testi.

---

### Task 1: Schema + maosh matematikasi (`aus-commission.ts`)

**Files:**
- Modify: `prisma/schema.prisma`
- Create: `src/lib/aus-commission.ts`
- Test: `src/lib/aus-commission.test.ts`

**Interfaces:**
- Produces:
  - `AUS_RATES = { buyer: 0.15, lister: 0.10, recruiter: 0.01 }`
  - `interface SaleShareInput { commission: number; buyerPct: number; listerPct: number; recruiterPct: number; buyerAgentId: string; listerAgentId: string | null; recruiterAgentId: string | null }`
  - `saleShares(sale: SaleShareInput): Record<string, number>` — agentId → shu bitimdagi puli (bir agent bir nechta rolda bo'lsa yig'iladi).
  - `aggregateSalaries(sales: SaleShareInput[]): Record<string, number>` — agentId → davr bo'yicha yig'indi.
  - Prisma model `AusSale` (maydonlar spec §5.3), `AusUser.recruitedById`+relation `AusRecruit`, `RealtorListing.ausOwnerId`, `RealtorBuyer.ausOwnerId`.

- [ ] **Step 1: Write failing tests** `src/lib/aus-commission.test.ts`
```ts
// commission=500, buyer != lister, recruiter set
test("saleShares: uch rol alohida agentlar", () => {
  const s = saleShares({ commission: 500, buyerPct: .15, listerPct: .10, recruiterPct: .01,
    buyerAgentId: "b", listerAgentId: "l", recruiterAgentId: "r" });
  expect(s).toEqual({ b: 75, l: 50, r: 5 });
});
test("saleShares: bitta xodim ikkala rolda → 25%", () => {
  const s = saleShares({ commission: 500, buyerPct: .15, listerPct: .10, recruiterPct: .01,
    buyerAgentId: "x", listerAgentId: "x", recruiterAgentId: null });
  expect(s).toEqual({ x: 125 });
});
test("saleShares: taklifchisi yo'q → +1% yo'q", () => {
  const s = saleShares({ commission: 500, buyerPct: .15, listerPct: .10, recruiterPct: .01,
    buyerAgentId: "b", listerAgentId: null, recruiterAgentId: null });
  expect(s).toEqual({ b: 75 });
});
test("aggregateSalaries: ikki bitim bo'yicha yig'indi", () => {
  const out = aggregateSalaries([
    { commission: 500, buyerPct: .15, listerPct: .10, recruiterPct: .01, buyerAgentId: "b", listerAgentId: "l", recruiterAgentId: "r" },
    { commission: 1000, buyerPct: .15, listerPct: .10, recruiterPct: .01, buyerAgentId: "l", listerAgentId: null, recruiterAgentId: null },
  ]);
  expect(out).toEqual({ b: 75, l: 50 + 150, r: 5 });
});
```

- [ ] **Step 2: Run tests, verify fail** — `npx vitest run src/lib/aus-commission.test.ts` → FAIL (module/function yo'q).

- [ ] **Step 3: Implement `aus-commission.ts`** — `saleShares` har rolni `commission*pct` ga aylantirib, agentId bo'yicha qo'shadi (listerAgentId/recruiterAgentId null bo'lsa o'tkazadi); `aggregateSalaries` har bitim `saleShares` natijasini qo'shadi.

- [ ] **Step 4: Run tests, verify pass** — `npx vitest run src/lib/aus-commission.test.ts` → PASS.

- [ ] **Step 5: Schema** — `prisma/schema.prisma` ga spec §5.1/§5.2/§5.3 maydonlarini qo'sh (`AusSale`, `AusUser.recruitedById`+`recruitedBy`/`recruits` `@relation("AusRecruit")`, `RealtorListing.ausOwnerId`, `RealtorBuyer.ausOwnerId`).

- [ ] **Step 6: Push schema** — `DATABASE_URL="<.env.local>" npx prisma db push` → "in sync", keyin `npx prisma generate`.

- [ ] **Step 7: Commit** — `git add -A && git commit -m "feat(aus): AusSale schema + maosh matematikasi (aus-commission)"`.

---

### Task 2: Sotuv lib + API (`aus-sales.ts`, `/api/aus/sales`)

**Files:**
- Create: `src/lib/aus-sales.ts`, `src/app/api/aus/sales/route.ts`, `src/app/api/aus/sales/[id]/route.ts`
- Test: `src/lib/aus-sales.test.ts`

**Interfaces:**
- Consumes: `AUS_RATES` (Task 1), `AusSale` model, `requireAusAdmin` (`src/lib/aus-session.ts`), `prisma`.
- Produces:
  - `interface NewSaleInput { saleAmount: number; commission: number; currency: "USD"|"UZS"; buyerAgentId: string; listerAgentId: string|null; listingId: string|null; buyerId: string|null; note: string|null; soldAt: Date }`
  - `validateSaleInput(raw: unknown): NewSaleInput | { error: string }` — commission>0, saleAmount>0, currency∈{USD,UZS}, buyerAgentId bo'sh emas.
  - `buildSaleData(input: NewSaleInput, buyerAgentRecruitedById: string|null, createdBy: string)` — stavkalarni `AUS_RATES` dan ko'chiradi; `recruiterAgentId = buyerAgentRecruitedById` (agar u `buyerAgentId` ga teng bo'lsa → null); create-data obyektini qaytaradi.
  - `GET /api/aus/sales` (admin) — ro'yxat; `POST` (admin) — yaratish; `DELETE /api/aus/sales/[id]` (admin) — o'chirish (xato tuzatish uchun).

- [ ] **Step 1: Write failing tests** `src/lib/aus-sales.test.ts`
```ts
test("validateSaleInput: komissiya 0 → xato", () => {
  expect(validateSaleInput({ saleAmount: 50000, commission: 0, currency: "USD", buyerAgentId: "b" }))
    .toEqual({ error: "commission_invalid" });
});
test("validateSaleInput: to'g'ri kirish", () => {
  const r = validateSaleInput({ saleAmount: 50000, commission: 500, currency: "USD", buyerAgentId: "b", soldAt: "2026-12-18" });
  expect(r).toMatchObject({ commission: 500, currency: "USD", buyerAgentId: "b", listerAgentId: null });
});
test("buildSaleData: stavkalar + taklifchi nusxalanadi", () => {
  const d = buildSaleData({ saleAmount: 50000, commission: 500, currency: "USD", buyerAgentId: "b",
    listerAgentId: null, listingId: null, buyerId: null, note: null, soldAt: new Date("2026-12-18") }, "rec", "abduvoris");
  expect(d).toMatchObject({ buyerPct: 0.15, listerPct: 0.10, recruiterPct: 0.01, recruiterAgentId: "rec", createdBy: "abduvoris" });
});
test("buildSaleData: taklifchi == buyer bo'lsa null", () => {
  const d = buildSaleData({ saleAmount: 1, commission: 1, currency: "USD", buyerAgentId: "b",
    listerAgentId: null, listingId: null, buyerId: null, note: null, soldAt: new Date() }, "b", "abduvoris");
  expect(d.recruiterAgentId).toBeNull();
});
```

- [ ] **Step 2: Run tests, verify fail** — `npx vitest run src/lib/aus-sales.test.ts` → FAIL.

- [ ] **Step 3: Implement `aus-sales.ts`** — `validateSaleInput` (tiplar/chegaralar; `soldAt` yo'q bo'lsa `new Date()`), `buildSaleData` (stavkalar `AUS_RATES` dan, recruiter nusxa + self-guard).

- [ ] **Step 4: Run tests, verify pass** — → PASS.

- [ ] **Step 5: Implement routes** — `route.ts`: `GET` (requireAusAdmin) sotuvlar ro'yxati `orderBy soldAt desc`; `POST` (requireAusAdmin) → `validateSaleInput` → `buyerAgent`ning `recruitedById`ni o'qib → `buildSaleData` → `prisma.ausSale.create`. `[id]/route.ts`: `DELETE` (requireAusAdmin) → `prisma.ausSale.delete`. `src/app/api/aus/report/route.ts` naqshidagi guard.

- [ ] **Step 6: Verify** — `npx tsc --noEmit` → 0; `npx vitest run src/lib/aus-sales.test.ts` → PASS.

- [ ] **Step 7: Commit** — `git add -A && git commit -m "feat(aus): sotuv lib + /api/aus/sales (admin)"`.

---

### Task 3: Leaderboard lib + API (`aus-workers.ts`, `/api/aus/leaderboard`)

**Files:**
- Create: `src/lib/aus-workers.ts`, `src/app/api/aus/leaderboard/route.ts`
- Test: `src/lib/aus-workers.test.ts`

**Interfaces:**
- Consumes: `aggregateSalaries` (Task 1), `AusSale`/`AusUser`/`UserProfile`/`RealtorListing`/`RealtorBuyer`, `convertAusPrice` (`src/lib/aus-currency.ts`), `requireAusAuth`, `prisma`.
- Produces:
  - `interface WorkerProfileLite { name: string|null; firstName: string|null; lastName: string|null; username: string|null; image: string|null }`
  - `buildWorkerCard(user: { id: string; username: string; role: string; humoId: string }, profile: WorkerProfileLite | null): { uid: string; username: string; displayName: string; image: string | null; humoId: string; role: string }` — `displayName = profile?.name || [firstName,lastName].filter(Boolean).join(" ") || "@"+username`.
  - `GET /api/aus/leaderboard?period=month|all` (requireAusAuth) → `{ isAdmin, rows: [{ ...card, recruitedByName, recruitsCount, salesCount, commissionUsd, earnedUsd, listingsCount, clientsCount }] }`.

- [ ] **Step 1: Write failing tests** `src/lib/aus-workers.test.ts`
```ts
test("buildWorkerCard: to'liq profil", () => {
  expect(buildWorkerCard({ id:"u1", username:"aziz", role:"dealer", humoId:"UZ1234567" },
    { name:"Aziz Valiyev", firstName:null, lastName:null, username:"aziz", image:"/a.jpg" }))
    .toEqual({ uid:"u1", username:"aziz", displayName:"Aziz Valiyev", image:"/a.jpg", humoId:"UZ1234567", role:"dealer" });
});
test("buildWorkerCard: profil null → @username fallback", () => {
  expect(buildWorkerCard({ id:"u1", username:"aziz", role:"dealer", humoId:"UZ1234567" }, null))
    .toMatchObject({ displayName:"@aziz", image:null });
});
test("buildWorkerCard: ism yo'q, first+last bor", () => {
  expect(buildWorkerCard({ id:"u1", username:"aziz", role:"dealer", humoId:"UZ1234567" },
    { name:null, firstName:"Aziz", lastName:"Valiyev", username:"aziz", image:null }).displayName).toBe("Aziz Valiyev");
});
```

- [ ] **Step 2: Run tests, verify fail** — `npx vitest run src/lib/aus-workers.test.ts` → FAIL.

- [ ] **Step 3: Implement `aus-workers.ts`** — `buildWorkerCard` (yuqoridagi fallback zanjiri).

- [ ] **Step 4: Run tests, verify pass** — → PASS.

- [ ] **Step 5: Implement route** — `GET /api/aus/leaderboard`: barcha `active` AusUser (recruitedById bilan); `humoId`lar bo'yicha `UserProfile` (name/firstName/lastName/username/image) ni bitta so'rovda olib map; davr filtri (`month` = oy boshidan) bilan `AusSale`larni o'qib, har sotuvning `commission`ini `convertAusPrice(commission, currency, "USD", rate)` bilan USD'ga keltirib `SaleShareInput` yasash → `aggregateSalaries` → `earnedUsd`; `salesCount`/`commissionUsd` (agent qatnashgan sotuvlar); `listingsCount`/`clientsCount` = `ausOwnerId` bo'yicha `count`; `recruitsCount` = shu userni `recruitedById` qilganlar soni; `recruitedByName` = taklifchi kartasining displayName. FX kursi `convertAusPrice` uchun mavjud AUS kurs manbaidan (`/api/fx/rate` yoki `usdUzsRate()`), kurs yo'q bo'lsa 1:1 (lib o'zi shu holatda o'zgartirmaydi). `isAdmin = auth.isAdmin`.

- [ ] **Step 6: Verify** — `npx tsc --noEmit` → 0; `npx vitest run src/lib/aus-workers.test.ts` → PASS.

- [ ] **Step 7: Commit** — `git add -A && git commit -m "feat(aus): leaderboard lib + /api/aus/leaderboard"`.

---

### Task 4: Taklif bog'lami — admin xodim yaratishda

**Files:**
- Modify: `src/app/api/aus/users/route.ts`, `src/components/aus/aus-admin.tsx`
- Test: `src/lib/aus-users.test.ts` (yangi — `normalizeRecruiter` sof funksiyasi)

**Interfaces:**
- Consumes: mavjud `/api/aus/users` (Task hech narsa sindirmasin), `AusUser.recruitedById` (Task 1), `AusSelect`.
- Produces:
  - `src/lib/aus-users.ts` → `normalizeRecruiter(raw: unknown, validIds: string[]): string | null` — string va `validIds` ichida bo'lsa qaytaradi, aks holda null.
  - `/api/aus/users` POST `recruitedById` ni qabul qiladi + create'ga yozadi; GET javobiga `recruitedById` qo'shiladi.

- [ ] **Step 1: Write failing tests** `src/lib/aus-users.test.ts`
```ts
test("normalizeRecruiter: mavjud id", () => { expect(normalizeRecruiter("u2", ["u1","u2"])).toBe("u2"); });
test("normalizeRecruiter: mavjud emas → null", () => { expect(normalizeRecruiter("zzz", ["u1"])).toBeNull(); });
test("normalizeRecruiter: bo'sh/boshqa tur → null", () => { expect(normalizeRecruiter(undefined, ["u1"])).toBeNull(); });
```

- [ ] **Step 2: Run tests, verify fail** — `npx vitest run src/lib/aus-users.test.ts` → FAIL.

- [ ] **Step 3: Implement `aus-users.ts`** — `normalizeRecruiter` (yuqoridagi qoida).

- [ ] **Step 4: Run tests, verify pass** — → PASS.

- [ ] **Step 5: Wire route** — `/api/aus/users` POST: mavjud AusUser id'larini olib `normalizeRecruiter(b.recruitedById, ids)` → `create.data.recruitedById`. GET `select`ga `recruitedById` qo'sh. (Yangi yaratilayotgan xodim hali id'siz — o'z-o'ziga taklif imkonsiz; shuning uchun validIds mavjudlardan.)

- [ ] **Step 6: Wire UI** — `aus-admin.tsx` `CreateForm`: `recruitedById` state + "Kim taklif qildi (ixtiyoriy)" `AusSelect` (options = mavjud `users` dan `@username`), POST body'ga qo'sh. `AusUserRow` tipiga `recruitedById` qo'sh.

- [ ] **Step 7: Verify** — `npx tsc --noEmit` → 0; `npx vitest run src/lib/aus-users.test.ts` → PASS.

- [ ] **Step 8: Commit** — `git add -A && git commit -m "feat(aus): xodim yaratishda taklif bog'lami (recruitedById)"`.

---

### Task 5: UI — leaderboard (hammaga) + sotuv formasi (admin)

**Files:**
- Modify: `src/components/aus/aus-report.tsx`
- Create: `src/components/aus/aus-sale-form.tsx`

**Interfaces:**
- Consumes: `GET /api/aus/leaderboard` (Task 3), `GET/POST /api/aus/sales` (Task 2), `AusSelect`/`AusSegment`/`AusPriceRange` (`aus-ui.tsx`), `formatAusPrice` (`aus-currency.ts`), Lucide ikonkalar, `AUS` tema (`aus-theme.ts`).

- [ ] **Step 1: Leaderboard bo'limi** — `aus-report.tsx` ga davr segmenti (`Shu oy`/`Hammasi`) + xodim qatorlari: rasm (`image` yoki bosh harf fallback), displayName, `@username`, rol, "Taklif qilgan: X · Ishga olgan: N", `Sotuvlar: N`, `Komissiya: formatAusPrice(commissionUsd,"USD")`, `Maosh: formatAusPrice(earnedUsd,"USD")`, `E'lonlari/Mijozlari`, `Qo'ng'iroqlar: —`. Emojisiz, Lucide.

- [ ] **Step 2: Sotuv formasi (admin)** — `aus-sale-form.tsx`: `isAdmin` bo'lsa Hisobot tepasida "Yangi sotuv" tugma → modal/forma (spec §6.2): narx+valyuta, komissiya, mijoz rieltori (`AusSelect`, options=leaderboard rows), uy rieltori (ixtiyoriy), e'lon/mijoz (ixtiyoriy — hozircha bo'sh qoldirsa bo'ladi), sana, izoh; jonli taqsimot preview (`saleShares` emas — oddiy `commission*0.15/0.10/0.01` ko'rsatkichi); `POST /api/aus/sales` → muvaffaqiyatda leaderboard qayta yuklanadi.

- [ ] **Step 3: Verify build** — `npx tsc --noEmit` → 0.

- [ ] **Step 4: Verify suite** — `npx vitest run` → barcha testlar PASS.

- [ ] **Step 5: Visual check** — dev serverda `/aus/hisobot`: leaderboard chiqadi, admin sifatida sotuv qo'shilsa maosh yangilanadi. (ui-consistency:verifying + emojisiz/Lucide.)

- [ ] **Step 6: Commit + push** — `git add -A && git commit -m "feat(aus): leaderboard UI + admin sotuv formasi" && git push origin main`.

## Self-Review

1. **Spec coverage:** §5.1 recruitedById → T1/T4; §5.2 ausOwnerId → T1 (+T3 count); §5.3 AusSale → T1; §5.4 maosh → T1; §6.1 leaderboard → T3/T5; §6.2 sotuv formasi → T2/T5; §6.3 taklif → T4. Qamrab olingan.
2. **Step scan:** har qadam bitta aniq amal; sof funksiyalarda test+signatura, UI'da amaliy qadamlar. OK.
3. **Type consistency:** `SaleShareInput` (T1) ↔ T3 route yasaydi; `NewSaleInput`/`buildSaleData` (T2) ↔ route; `buildWorkerCard` (T3) ↔ UI row. Nomlar mos.
4. **Review Focus:** 5 holat T1/T3/T4 testlariga bog'landi.
5. **Proportion:** reja spec'dan uzun emas; kod bloklari faqat test-assert + signatura.
