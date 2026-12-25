# AUS Realtor 2-loyiha — Avtomatik hisobot, bellashuv, maosh dvigateli (Implementation Plan)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** `/aus/hisobot` sahifasini kengaytirib, ishchi faoliyatini (mijozga uy yuborish) avtomatik yozadigan jurnal, davrli bellashuv (1-2-3 pul bonusi), maosh dvigateli (admin tahrirlaydigan sozlama + to'lov yozuvi), Humo AI tahlili va Excel (CSV) eksportini qo'shish.

**Architecture:** Poydevor (`AusSale`, `aus-commission.ts`) o'zgarmaydi. Yangi `AusActivity` jurnali [`api/aus/send`](../../../src/app/api/aus/send/route.ts) muvaffaqiyatida `after()` bilan to'ldiriladi. Butun matematika (davr oralig'i, maosh, reyting, CSV, AI promptи) **sof funksiyalar** sifatida `src/lib/`da yoziladi va TDD bilan testlanadi; API route'lar va UI ularning ustida ingichka qatlam. "Tirik" ko'rinish client polling bilan (Vercel Hobby cron faqat kunlik).

**Tech Stack:** Next.js 15.1.6 (App Router), React 19.2.3, Prisma 5.19.1 + PostgreSQL (Neon ap-southeast-1), NextAuth v4 (Google), Vitest, Tailwind v4, Lucide. Region `sin1`.

**Spec:** [`docs/superpowers/specs/2026-12-21-aus-project2-hisobot-design.md`](../specs/2026-12-21-aus-project2-hisobot-design.md) — dizayn tasdiqlangan, §9 raqamlari founder tomonidan tasdiqlangan (2026-12-25).

## Global Constraints

Har task'ning talablari quyidagilarni **o'z ichiga oladi** (spec va `CLAUDE.md`dan aynan ko'chirilgan):

- **Emoji YO'Q** — AUS web faqat Lucide ikonkalar. (Rieltor-bot/BN-kanal/Uzum-bot emoji istisnolari AUS webга **tegishli emas**.)
- **Native `<select>` YO'Q** — `AusSelect`/`AusMultiSelect` (`@/components/aus/aus-ui`). Native `<input type="date">` RUXSAT.
- **Til: UZ-lotin only** — founderга va UIга toza lotin o'zbekcha, kirill harf aralashmaydi. AUS web UZ-only (messages JSON shart emas — poydevor naqshi).
- **Pul ko'rsatish:** so'm va $ **alohida** ko'rsatiladi; displayда FX bilan **qo'shib yuborilmaydi**. `formatAusPrice(amount, "USD"|"UZS")` (`@/lib/aus-currency`) ishlatiladi.
- **Maxfiylik:** ishchi/mijoz ism+telefonи local-only. Humo AI (Gemini) chaqiruvига faqat **anonim** (`Ishchi N` + sonlar) boradi — ism/username/humoId/telefon/mijoz ismи YO'Q.
- **AI xarajati minimal** — AI tahlil faqat **talab bo'yicha** (tugma), avtomatik emas. `/api/aus/ai-analyze` rate-cheklovи bo'ladi.
- **Auth:** `requireAusAuth()` (barcha staff) / `requireAusAdmin()` (admin) — `@/lib/aus-session`. `AusAuthCtx = { uid, username, role, humoId, isAdmin }`. Ishchi atributи = `auth.uid`.
- **Prisma:** doimo `src/lib/prisma.ts` singleton. DB o'zgarishi: `DATABASE_URL="<.env.localdagi URL>" npx prisma db push` (`migrate dev` EMAS; unique constraint o'zgarsa `--accept-data-loss`).
- **Decimal ustunlar:** pul maydonlari `@db.Decimal(18,2)`.
- **Deploy oqimi:** `npx tsc --noEmit` → `git add -A && git commit` → `git push origin main` → kod o'zgarsa `npx vercel deploy --prod` (docs-only → deploy shart emas). `main`да ishlanadi.
- **Qayta ishlatiladi (qayta YOZILMAYDI):** `aus-commission.ts` (`AUS_RATES`, `saleShares`, `aggregateSalaries`), `aus-sales.ts`, `aus-workers.ts` (`buildWorkerCard`), `aus-currency.ts` (`convertAusPrice`, `formatAusPrice`), `fx.ts` (`getUsdUzsRate`), `ai.ts` (`aiJSON`, `aiAvailable`), `aus-session.ts`.
- **Commit trailer:** `Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>`.
- **Loyiha yo'li:** `C:\Users\abduv\Desktop\ForHumo.uz`. Bash: `cd "/c/Users/abduv/Desktop/ForHumo.uz" && ...`.

**Tasdiqlangan default raqamlar (§9 — `AusPayConfig` default'lari; keyin admin UIда o'zgaradi):** `baseSalary=0`, `periodType="MONTHLY"`, `buyerRate=0.15`, `listerRate=0.10`, `recruiterRate=0.01`, `annualCap=null`, `bonus1=1000000`, `bonus2=500000`, `bonus3=250000`, `currency="UZS"`, `tiers=null` (tekis stavka).

## Review Focus

Spec talab qiladigan, lekin hech bir task testи to'liq tekshirmaydigan, foydalanuvchiга eng ko'p zarar beradigan holatlar (eng ehtimoliydan boshlab). Har biriga test egalik qiluvchi task'ga qo'shilgan:

1. **Send-hook fail-safe** — `logActivity` ichida xato bo'lsa (DB tushgan, yomon ma'lumot) yuborish javobi baribir muvaffaqiyatli qaytishi shart; xato ishchига ko'rinmaydi. → Test Task 2'да (`logActivity` hech qachon throw qilmaydi).
2. **AI maxfiyligi** — `anonymizeStats` chiqishida ism/username/humoId/telefon/mijoz ismi BO'LMASLIGI shart, kiritmада bo'lса ham. → Test Task 6'да; route (Task 6) raw emas, anon yuboradi.
3. **Aralash valyuta maoshi** — maosh = baza (UZS) + komissiya (USD/UZS sotuvlar) + bonus (UZS): hammasi **bitta config valyutaга** (UZS) o'giriladi, xom qo'shilmaydi. Faqat USD sotuvlari bor davr + config UZS edge case. → Test Task 4 (`computePayout` bir valyutada) + route Task 8 konversiyani bajaradi; leaderboard displayда so'm va $ baribir alohida.
4. **Nol-faoliyatга bonus yo'q** — 1-2-3 bonus faqat shu davrда komissiyasi > 0 ishchига; default saralashда yuqoriда turган, lekin 0 sotuvли ishchи bonus OLMAYDI. → Test Task 4 (`rankPeriod`).
5. **To'lov snapshotи o'zgarmas + ikki marta to'lamaslik** — `AusPayout` hisoblangan base/commission/bonus/total'ni saqlaydi; keyin config o'zgarса PAID yozuv o'zgarmaydi. `@@unique([ausUserId, periodKey])` + `mark-paid` CAS (`updateMany where status:"PENDING"`) ikki martaни bloklaydi. → Test Task 8 route mantig'i + schema unique (Task 1).

---

## Task 1: Schema — `AusActivity`, `AusPayConfig`, `AusPayout` + enum

**Files:**
- Modify: `prisma/schema.prisma` (AusSale modelidan keyin qo'shiladi)

**Interfaces:**
- Produces: Prisma modellari `AusActivity`, `AusPayConfig`, `AusPayout`; enum `AusActivityType { SEND CALL }`. Client aksessorlar: `prisma.ausActivity`, `prisma.ausPayConfig`, `prisma.ausPayout`. Maydon nomlari keyingi task'lar uchun aynan spec §5'даgi kabi.

> AusSale/RealtorListing naqshи kabi **FK relation YO'Q** — bare `String` id'lar (`ausUserId`, `listingId`, `buyerId`). AusUserга relation qo'shilmaydi.

- [ ] **Step 1: `prisma/schema.prisma`ga uch model + enum qo'shish** (AusSale blokidan keyin, spec §5.1–5.3 aynan):
  - `AusActivity`: `id String @id @default(cuid())`, `ausUserId String`, `type AusActivityType`, `listingId String?`, `buyerId String?`, `recipientKind String?`, `recipientRef String?`, `meta Json?`, `createdAt DateTime @default(now())`, `@@index([ausUserId, createdAt])`, `@@index([type, createdAt])`.
  - `enum AusActivityType { SEND CALL }`.
  - `AusPayConfig`: `id String @id @default("default")`, `baseSalary Decimal @default(0) @db.Decimal(18,2)`, `buyerRate Decimal @default(0.15) @db.Decimal(6,4)`, `listerRate Decimal @default(0.10) @db.Decimal(6,4)`, `recruiterRate Decimal @default(0.01) @db.Decimal(6,4)`, `tiers Json?`, `annualCap Decimal? @db.Decimal(18,2)`, `bonus1 Decimal @default(0) @db.Decimal(18,2)`, `bonus2 Decimal @default(0) @db.Decimal(18,2)`, `bonus3 Decimal @default(0) @db.Decimal(18,2)`, `currency String @default("UZS")`, `periodType String @default("MONTHLY")`, `updatedAt DateTime @updatedAt`.
  - `AusPayout`: `id String @id @default(cuid())`, `ausUserId String`, `periodKey String`, `periodStart DateTime`, `periodEnd DateTime`, `base Decimal @db.Decimal(18,2)`, `commission Decimal @db.Decimal(18,2)`, `bonus Decimal @db.Decimal(18,2)`, `total Decimal @db.Decimal(18,2)`, `currency String @default("UZS")`, `status String @default("PENDING")`, `paidAt DateTime?`, `paidBy String?`, `createdAt DateTime @default(now())`, `@@unique([ausUserId, periodKey])`.

- [ ] **Step 2: Schema'ni tekshirish**

Run: `cd "/c/Users/abduv/Desktop/ForHumo.uz" && npx prisma validate`
Expected: `The schema at prisma/schema.prisma is valid`

- [ ] **Step 3: Client generatsiya + DB push**

Run: `cd "/c/Users/abduv/Desktop/ForHumo.uz" && npx prisma generate && DATABASE_URL="<.env.localdagi DATABASE_URL>" npx prisma db push`
Expected: `generated Prisma Client` + `Your database is now in sync with your Prisma schema` (uch yangi jadval yaratiladi). Yangi unique constraint yangi jadvalда — `--accept-data-loss` shart emas.

- [ ] **Step 4: Tip tekshiruvi**

Run: `cd "/c/Users/abduv/Desktop/ForHumo.uz" && npx tsc --noEmit`
Expected: xatosiz (0 error).

- [ ] **Step 5: Commit**

```bash
git add -A && git commit -m "AUS 2-loyiha: AusActivity/AusPayConfig/AusPayout schema"
```

---

## Task 2: `aus-activity.ts` — faoliyat jurnalи (yozish + jamlash)

**Files:**
- Create: `src/lib/aus-activity.ts`
- Test: `src/lib/aus-activity.test.ts`

**Interfaces:**
- Consumes: `prisma.ausActivity` (Task 1).
- Produces:
  - `type ActivityRow = { ausUserId: string; type: "SEND" | "CALL"; createdAt: Date }`
  - `aggregateActivity(rows: ActivityRow[]): Record<string, { sends: number; calls: number; lastAt: Date | null }>`
  - `activityByDay(rows: ActivityRow[], start: Date, end: Date): { day: string; count: number }[]` — `day` = `"YYYY-MM-DD"`; `start`..`end` oralig'идаgi HAR kun chiqadi (bo'sh kun = 0), eng eski kun birinchi.
  - `logActivity(input: { ausUserId: string; type: "SEND" | "CALL"; listingId?: string | null; buyerId?: string | null; recipientKind?: string | null; recipientRef?: string | null; meta?: unknown }): Promise<void>` — `prisma.ausActivity.create` ni try/catch ичида o'raydi; **hech qachon throw qilmaydi** (fail-safe; send-hook javobини buzmaydi).

- [ ] **Step 1: Failing testlar** (`aus-activity.test.ts`)

```ts
import { describe, test, expect } from "vitest";
import { aggregateActivity, activityByDay, type ActivityRow } from "./aus-activity";

const d = (s: string) => new Date(s);

describe("aggregateActivity", () => {
  test("ishchi bo'yicha sends/calls/oxirgi vaqt", () => {
    const rows: ActivityRow[] = [
      { ausUserId: "a", type: "SEND", createdAt: d("2026-12-01T10:00:00Z") },
      { ausUserId: "a", type: "SEND", createdAt: d("2026-12-03T10:00:00Z") },
      { ausUserId: "b", type: "SEND", createdAt: d("2026-12-02T10:00:00Z") },
    ];
    const out = aggregateActivity(rows);
    expect(out.a).toEqual({ sends: 2, calls: 0, lastAt: d("2026-12-03T10:00:00Z") });
    expect(out.b).toEqual({ sends: 1, calls: 0, lastAt: d("2026-12-02T10:00:00Z") });
  });
  test("bo'sh ro'yxat → bo'sh obyekt", () => {
    expect(aggregateActivity([])).toEqual({});
  });
});

describe("activityByDay", () => {
  test("oraliqdagi har kun chiqadi, bo'sh kun 0", () => {
    const rows: ActivityRow[] = [
      { ausUserId: "a", type: "SEND", createdAt: d("2026-12-01T09:00:00Z") },
      { ausUserId: "a", type: "SEND", createdAt: d("2026-12-01T20:00:00Z") },
    ];
    const out = activityByDay(rows, d("2026-12-01T00:00:00Z"), d("2026-12-03T00:00:00Z"));
    expect(out).toEqual([
      { day: "2026-12-01", count: 2 },
      { day: "2026-12-02", count: 0 },
      { day: "2026-12-03", count: 0 },
    ]);
  });
});
```

- [ ] **Step 2: Testlar yiqilishини tasdiqlash**

Run: `cd "/c/Users/abduv/Desktop/ForHumo.uz" && npx vitest run src/lib/aus-activity.test.ts`
Expected: FAIL — "Failed to resolve import ./aus-activity" / funksiyalar aniqlanmagan.

- [ ] **Step 3: `aus-activity.ts`ни yozish** — `aggregateActivity`, `activityByDay` (sof; `day` kalit UTC sana `toISOString().slice(0,10)` bilan), `logActivity` (thin `prisma.ausActivity.create({ data: {...} })` try/catch bilan, `meta` ni `Prisma.InputJsonValue` sifatida; import `prisma` `@/lib/prisma`dan).

- [ ] **Step 4: Testlar o'tishини tasdiqlash**

Run: `cd "/c/Users/abduv/Desktop/ForHumo.uz" && npx vitest run src/lib/aus-activity.test.ts`
Expected: PASS (barcha testlar).

- [ ] **Step 5: Commit**

```bash
git add -A && git commit -m "AUS 2-loyiha: aus-activity jurnal libi + testlar"
```

---

## Task 3: Send-route hook — yuborishни avtomatik yozish

**Files:**
- Modify: `src/lib/aus-send.ts` (sof helper qo'shiladi)
- Modify: `src/app/api/aus/send/route.ts` (`after()` hook)
- Test: `src/lib/aus-send.test.ts` (mavjud faylга qo'shiladi)

**Interfaces:**
- Consumes: `logActivity` (Task 2).
- Produces: `parseRecipientKey(key: string): { kind: "SELF" | "AGENT" | "BUYER"; ref: string } | null` — `aus-send.ts`да. Kalit formatи: `self:<telegramId>` → `{kind:"SELF", ref:<telegramId>}`, `agent:<id>` → `{kind:"AGENT", ref:<id>}`, `buyer:<id>` → `{kind:"BUYER", ref:<id>}`. Noma'lum prefiks yoki bo'sh ref → `null`.

- [ ] **Step 1: Failing test** (`aus-send.test.ts`ga `describe` qo'shish)

```ts
import { parseRecipientKey } from "./aus-send";

describe("parseRecipientKey", () => {
  test("self/agent/buyer ajratadi", () => {
    expect(parseRecipientKey("self:12345")).toEqual({ kind: "SELF", ref: "12345" });
    expect(parseRecipientKey("agent:ckxyz")).toEqual({ kind: "AGENT", ref: "ckxyz" });
    expect(parseRecipientKey("buyer:ckabc")).toEqual({ kind: "BUYER", ref: "ckabc" });
  });
  test("ref id ichida ':' bo'lsa saqlanadi", () => {
    expect(parseRecipientKey("self:a:b")).toEqual({ kind: "SELF", ref: "a:b" });
  });
  test("noto'g'ri → null", () => {
    expect(parseRecipientKey("x:1")).toBeNull();
    expect(parseRecipientKey("agent:")).toBeNull();
    expect(parseRecipientKey("")).toBeNull();
  });
});
```

- [ ] **Step 2: Yiqilishини tasdiqlash**

Run: `cd "/c/Users/abduv/Desktop/ForHumo.uz" && npx vitest run src/lib/aus-send.test.ts`
Expected: FAIL — `parseRecipientKey` eksport qilinmagan.

- [ ] **Step 3: `parseRecipientKey`ни `aus-send.ts`ga yozish** — birinchi `:` bo'yicha bo'lish (`key.indexOf(":")`), prefiksни `SELF/AGENT/BUYER`ga map qilish, ref bo'sh bo'lsa null.

- [ ] **Step 4: O'tishини tasdiqlash**

Run: `cd "/c/Users/abduv/Desktop/ForHumo.uz" && npx vitest run src/lib/aus-send.test.ts`
Expected: PASS (yangi + mavjud testlar).

- [ ] **Step 5: Route'ga hook ulash** — `src/app/api/aus/send/route.ts`:
  - Import: `import { NextRequest, NextResponse, after } from "next/server";` + `import { buildSendPlan, eligibleRecipients, parseRecipientKey, type PlanListing, type SendFields } from "@/lib/aus-send";` + `import { logActivity } from "@/lib/aus-activity";`.
  - `const ok = await sendListingSelection(...)` muvaffaqiyatидан keyin (`return NextResponse.json({ ok: true })`дан oldin):
    ```ts
    const rec = parseRecipientKey(recipientKey);
    after(() =>
      logActivity({
        ausUserId: auth.uid,
        type: "SEND",
        listingId,
        buyerId: rec?.kind === "BUYER" ? rec.ref : null,
        recipientKind: rec?.kind ?? null,
        recipientRef: rec?.ref ?? null,
        meta: fields,
      }),
    );
    ```

- [ ] **Step 6: Tip tekshiruvи**

Run: `cd "/c/Users/abduv/Desktop/ForHumo.uz" && npx tsc --noEmit`
Expected: 0 error.

- [ ] **Step 7: Commit**

```bash
git add -A && git commit -m "AUS 2-loyiha: send-route faoliyatni avtomatik yozadi (after hook)"
```

---

## Task 4: `aus-pay.ts` — davr oralig'и, maosh, reyting

**Files:**
- Create: `src/lib/aus-pay.ts`
- Test: `src/lib/aus-pay.test.ts`

**Interfaces:**
- Produces:
  - `type PeriodPreset = "today" | "week" | "month" | "lastmonth" | "year" | "all"`
  - `periodRange(period: string, now?: Date): { key: string; start: Date | null; end: Date }` — preset yoki `"YYYY-MM"` kalitини oralиqга aylantiradi. `"all"` → `start: null` (cheksiz), `end: now`. `key` = oylик davr uchun `"YYYY-MM"` (payout kalitи), boshqalarга o'zи (`"today"` v.h.). Hafta = dushanbадан. `"month"`/`"lastmonth"`/`"YYYY-MM"` → oy chegaralari.
  - `computePayout(input: { base: number; commission: number; bonus: number; annualCap?: number | null; priorYearPaid?: number }): { base: number; commission: number; bonus: number; total: number }` — hammasi BITTA valyutaда (route config valyutасига o'giradi). `total = base + commission + bonus`, so'ngra `annualCap` berilса `total + priorYearPaid`ни cap'га clamp qiladi (faqat `total` kamayadi, manfiy bo'lmaydi).
  - `rankPeriod(rows: { uid: string; commission: number; salesCount: number }[], bonuses: [number, number, number]): Record<string, { rank: number; bonus: number }>` — `commission` kamayиши bo'yicha, teng bo'lса `salesCount` bo'yicha saralaydi. 1/2/3-o'ringa `bonuses[0/1/2]`; lekin `commission <= 0` ishchи reytingга kiradi, ammo **bonus 0** (nol-faoliyatга bonus yo'q). Built-in saralash barqaror.

- [ ] **Step 1: Failing testlar** (`aus-pay.test.ts`)

```ts
import { describe, test, expect } from "vitest";
import { periodRange, computePayout, rankPeriod } from "./aus-pay";

describe("periodRange", () => {
  const now = new Date("2026-12-25T12:00:00Z");
  test("month → oy boshi..now, key YYYY-MM", () => {
    const r = periodRange("month", now);
    expect(r.key).toBe("2026-12");
    expect(r.start?.toISOString().slice(0, 10)).toBe("2026-12-01");
  });
  test("lastmonth → oldingi oy to'liq", () => {
    const r = periodRange("lastmonth", now);
    expect(r.key).toBe("2026-11");
    expect(r.start?.toISOString().slice(0, 10)).toBe("2026-11-01");
    expect(r.end.toISOString().slice(0, 10)).toBe("2026-11-30");
  });
  test("YYYY-MM kaliti o'sha oy", () => {
    const r = periodRange("2026-10", now);
    expect(r.key).toBe("2026-10");
    expect(r.start?.toISOString().slice(0, 10)).toBe("2026-10-01");
  });
  test("all → start null", () => {
    expect(periodRange("all", now).start).toBeNull();
  });
});

describe("computePayout", () => {
  test("baza + komissiya + bonus", () => {
    expect(computePayout({ base: 1000000, commission: 500000, bonus: 250000 }))
      .toEqual({ base: 1000000, commission: 500000, bonus: 250000, total: 1750000 });
  });
  test("yillik limit total'ni clamp qiladi", () => {
    const out = computePayout({ base: 0, commission: 800000, bonus: 0, annualCap: 1000000, priorYearPaid: 600000 });
    expect(out.total).toBe(400000); // 600000 + 400000 = cap
  });
  test("limit oshib ketган → 0, manfiy emas", () => {
    const out = computePayout({ base: 0, commission: 500000, bonus: 0, annualCap: 1000000, priorYearPaid: 1000000 });
    expect(out.total).toBe(0);
  });
});

describe("rankPeriod", () => {
  test("komissiya bo'yicha 1-2-3 bonus", () => {
    const out = rankPeriod(
      [{ uid: "a", commission: 300, salesCount: 2 }, { uid: "b", commission: 500, salesCount: 1 }, { uid: "c", commission: 100, salesCount: 1 }],
      [1000000, 500000, 250000],
    );
    expect(out.b).toEqual({ rank: 1, bonus: 1000000 });
    expect(out.a).toEqual({ rank: 2, bonus: 500000 });
    expect(out.c).toEqual({ rank: 3, bonus: 250000 });
  });
  test("nol komissiyali ishchi bonus olmaydi", () => {
    const out = rankPeriod(
      [{ uid: "a", commission: 100, salesCount: 1 }, { uid: "z", commission: 0, salesCount: 0 }],
      [1000000, 500000, 250000],
    );
    expect(out.a.bonus).toBe(1000000);
    expect(out.z.bonus).toBe(0);
  });
});
```

- [ ] **Step 2: Yiqilishини tasdiqlash**

Run: `cd "/c/Users/abduv/Desktop/ForHumo.uz" && npx vitest run src/lib/aus-pay.test.ts`
Expected: FAIL — import aniqlanmagan.

- [ ] **Step 3: `aus-pay.ts`ни yozish** — uch funksiya. `periodRange`да oylик chegaralар `new Date(y, m, 1)` / oxirги kun `new Date(y, m+1, 0)` bilan; `key` `` `${y}-${String(m+1).padStart(2,"0")}` ``. Test UTC sana ishlatadi — oralиqни UTC bilan hisobla (`Date.UTC`) aks holда timezone sinadi.

- [ ] **Step 4: O'tishини tasdiqlash**

Run: `cd "/c/Users/abduv/Desktop/ForHumo.uz" && npx vitest run src/lib/aus-pay.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add -A && git commit -m "AUS 2-loyiha: aus-pay (davr/maosh/reyting) libi + testlar"
```

---

## Task 5: `aus-report-export.ts` — CSV eksport (sof)

**Files:**
- Create: `src/lib/aus-report-export.ts`
- Test: `src/lib/aus-report-export.test.ts`

**Interfaces:**
- Produces:
  - `type ReportCsvRow = { displayName: string; username: string; role: string; sends: number; calls: number; salesCount: number; commissionUzs: number; commissionUsd: number; bonusUzs: number }`
  - `toCsv(rows: ReportCsvRow[]): string` — RFC 4180 (qo'shtirnoq/vergul/newline bo'lса `"..."`, ичидаги `"`→`""`), qatorlar `\r\n` bilan. BOM QO'SHMAYDI (route qo'shadi). Birinchи qator sarlavha: `Ism,Login,Rol,Yuborishlar,Q'ng'iroqlar,Sotuvlar,Komissiya (so'm),Komissiya ($),Bonus (so'm)`.

- [ ] **Step 1: Failing test** (`aus-report-export.test.ts`)

```ts
import { describe, test, expect } from "vitest";
import { toCsv, type ReportCsvRow } from "./aus-report-export";

describe("toCsv", () => {
  test("sarlavha + qator, verguli matn qo'shtirnoqlanadi", () => {
    const rows: ReportCsvRow[] = [
      { displayName: "Ali, V.", username: "ali", role: "dealer", sends: 5, calls: 0, salesCount: 2, commissionUzs: 0, commissionUsd: 300, bonusUzs: 1000000 },
    ];
    const csv = toCsv(rows);
    const lines = csv.split("\r\n");
    expect(lines[0]).toBe("Ism,Login,Rol,Yuborishlar,Qo'ng'iroqlar,Sotuvlar,Komissiya (so'm),Komissiya ($),Bonus (so'm)");
    expect(lines[1]).toBe('"Ali, V.",ali,dealer,5,0,2,0,300,1000000');
  });
  test("bo'sh ro'yxat → faqat sarlavha", () => {
    expect(toCsv([]).split("\r\n").length).toBe(1);
  });
});
```

> Eslatma: sarlavhадаgи apostrof (`Qo'ng'iroqlar`, `so'm`) oddий ASCII `'` — qo'shtirnoqlanmaydi (faqat `"`,`,`,CR,LF qo'shtirnoqlanadi). Implementatsiya va test bir xil literal ishlatsин.

- [ ] **Step 2: Yiqilishини tasdiqlash**

Run: `cd "/c/Users/abduv/Desktop/ForHumo.uz" && npx vitest run src/lib/aus-report-export.test.ts`
Expected: FAIL.

- [ ] **Step 3: `aus-report-export.ts`ни yozish** — BN `waitlist/export`дагі `csvCell`/`csvRow` naqshини (`/[",\r\n]/` test) qayta ishlatib, sarlavha + qatorlar.

- [ ] **Step 4: O'tishини tasdiqlash**

Run: `cd "/c/Users/abduv/Desktop/ForHumo.uz" && npx vitest run src/lib/aus-report-export.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add -A && git commit -m "AUS 2-loyiha: CSV eksport libi + testlar"
```

---

## Task 6: `aus-ai-insight.ts` + `/api/aus/ai-analyze`

**Files:**
- Create: `src/lib/aus-ai-insight.ts`
- Create: `src/app/api/aus/ai-analyze/route.ts`
- Test: `src/lib/aus-ai-insight.test.ts`

**Interfaces:**
- Consumes: `aiJSON`, `aiAvailable` (`@/lib/ai`); `requireAusAuth` (`@/lib/aus-session`).
- Produces:
  - `type WorkerStat = { displayName: string; username: string; humoId: string; sends: number; salesCount: number; commissionUsd: number }`
  - `type AnonStat = { label: string; sends: number; sales: number; commission: number }`
  - `anonymizeStats(workers: WorkerStat[]): AnonStat[]` — `label = "Ishchi 1"..."Ishchi N"` (komissия kamayиши bo'yicha tartиб). Chiqishда ism/username/humoId YO'Q.
  - `buildInsightPrompt(anon: AnonStat[]): string` — o'zbekча prompt; anon jadval + "JSON qaytar: {summary, topLabel, lowLabel, tips:[]}".
  - `type InsightResult = { summary: string; topLabel: string; lowLabel: string; tips: string[] }`
  - `analyzePerformance(anon: AnonStat[]): Promise<InsightResult | null>` — `aiJSON<InsightResult>(buildInsightPrompt(anon))`; kalit yo'q → null (`aiAvailable()` false bo'lса ham null). Testlanmaydi (I/O).

- [ ] **Step 1: Failing testlar** (`aus-ai-insight.test.ts`)

```ts
import { describe, test, expect } from "vitest";
import { anonymizeStats, buildInsightPrompt, type WorkerStat } from "./aus-ai-insight";

const workers: WorkerStat[] = [
  { displayName: "Alisher Valiyev", username: "alisher", humoId: "UZ1111111", sends: 3, salesCount: 1, commissionUsd: 200 },
  { displayName: "Bek", username: "bek", humoId: "UZ2222222", sends: 9, salesCount: 3, commissionUsd: 800 },
];

describe("anonymizeStats", () => {
  test("Ishchi N yorliqlari, komissiya bo'yicha", () => {
    const out = anonymizeStats(workers);
    expect(out[0]).toEqual({ label: "Ishchi 1", sends: 9, sales: 3, commission: 800 });
    expect(out[1]).toEqual({ label: "Ishchi 2", sends: 3, sales: 1, commission: 200 });
  });
  test("chiqishda ism/username/humoId YO'Q", () => {
    const blob = JSON.stringify(anonymizeStats(workers));
    expect(blob).not.toMatch(/Alisher|alisher|UZ1111111|Bek|bek|UZ2222222/);
  });
});

describe("buildInsightPrompt", () => {
  test("anon yorliqlarni o'z ichiga oladi, ism yo'q", () => {
    const p = buildInsightPrompt(anonymizeStats(workers));
    expect(p).toContain("Ishchi 1");
    expect(p).not.toMatch(/Alisher|UZ1111111/);
  });
});
```

- [ ] **Step 2: Yiqilishини tasdiqlash**

Run: `cd "/c/Users/abduv/Desktop/ForHumo.uz" && npx vitest run src/lib/aus-ai-insight.test.ts`
Expected: FAIL.

- [ ] **Step 3: `aus-ai-insight.ts`ни yozish** — `anonymizeStats` (saralab, `Ishchi ${i+1}`), `buildInsightPrompt` (sof matn), `analyzePerformance` (thin `aiJSON`).

- [ ] **Step 4: O'tishини tasdiqlash**

Run: `cd "/c/Users/abduv/Desktop/ForHumo.uz" && npx vitest run src/lib/aus-ai-insight.test.ts`
Expected: PASS.

- [ ] **Step 5: `/api/aus/ai-analyze/route.ts`ни yozish** — `POST`:
  - `requireAusAuth()` (barcha staff).
  - Oddий rate-cheklov: modul-scope `Map<uid, number>` oxirги chaqiruv vaqti; 60s ичидə qayta → `429 { error: "rate" }` (serverless cold-start fail-open — yetarlи).
  - `period` body'дан; leaderboard mantиqини qayta ishlatиб (yoki ички `fetch` emas, balки to'g'ridan hisoblab) `WorkerStat[]` yig'adi → `anonymizeStats` → `analyzePerformance`. AI yo'q → `503 { error: "ai_unavailable" }`.
  - Javob: `{ result: InsightResult }`.
  - ⚠️ Raw ishchi ma'lumotи (ism/username/humoId) AIга UZATILMAYDI — faqat `anonymizeStats` chiqишi.

- [ ] **Step 6: Tip tekshiruvи**

Run: `cd "/c/Users/abduv/Desktop/ForHumo.uz" && npx tsc --noEmit`
Expected: 0 error.

- [ ] **Step 7: Commit**

```bash
git add -A && git commit -m "AUS 2-loyiha: Humo AI tahlil (anonim) libi + route + testlar"
```

---

## Task 7: Hisobot o'qish API'lari — leaderboard kengaytirish + activity + worker/[id] + export

**Files:**
- Modify: `src/app/api/aus/leaderboard/route.ts`
- Create: `src/app/api/aus/activity/route.ts`
- Create: `src/app/api/aus/worker/[id]/route.ts`
- Create: `src/app/api/aus/report/export/route.ts`

**Interfaces:**
- Consumes: `periodRange` (Task 4), `rankPeriod` (Task 4), `aggregateActivity`/`activityByDay` (Task 2), `toCsv`/`ReportCsvRow` (Task 5), `convertAusPrice` (`@/lib/aus-currency`), `getUsdUzsRate` (`@/lib/fx`), `aggregateSalaries`/`SaleShareInput` (`@/lib/aus-commission`), `buildWorkerCard` (`@/lib/aus-workers`), `prisma.ausActivity`/`ausSale`/`ausUser`/`ausPayConfig`.
- Produces (javob shakllari UI Task 10 uchun):
  - `leaderboard` qatorига qo'shiladi: `sends: number`, `callsCount: number` (= 0, bo'sh joy), `rank: number`, `bonusUzs: number`, `lastActivityAt: string | null`. Javобга `payConfig: { currency: string; bonus1: number; bonus2: number; bonus3: number }` qo'shiladi.
  - `GET /api/aus/activity?period=` → `{ period: string; trend: { day: string; count: number }[]; byWorker: Record<string, { sends: number; calls: number; lastAt: string | null }> }`.
  - `GET /api/aus/worker/[id]?period=` → `{ card: WorkerCard; sends: number; salesCount: number; commissionUsd: number; commissionUzs: number; earnedUsd: number; timeline: { type: string; at: string; recipientKind: string | null }[] }` (timeline = oxирги ~50 `AusActivity`).
  - `GET /api/aus/report/export?period=` → CSV fayl (text/csv, UTF-8 BOM).

- [ ] **Step 1: `leaderboard/route.ts`ни kengaytirish** — mavjud mantиqни saqlab:
  - `period`ни `periodRange(period)` bilan hal qil (eski `"month"`/`"all"` ortga mos: `"month"`→shu oy, `"all"`→cheksiz; qo'shimcha `today/week/lastmonth/year/YYYY-MM` qabul qilinadi). `saleWhere = range.start ? { soldAt: { gte: range.start, lte: range.end } } : {}`.
  - `AusActivity`ни davр bo'yicha o'qib (`createdAt gte/lte`), `aggregateActivity` bilan ishchи-sends.
  - `AusPayConfig`ни o'qi (`findUnique id:"default"`, yo'q bo'lса default qiymatlar — Task 8 upsert qiladi, bu yerда yo'q bo'lса spec default'lari ishlatiladi).
  - `rankPeriod(rows→{uid,commission:commissionUsd,salesCount}, [bonus1,bonus2,bonus3])` → har qatorга `rank`,`bonusUzs`. ⚠️ bonus so'mда (config currency); commissionUsd faqat SARALASH mezonи — bonus valyutasи emas.
  - Qatorга `sends`, `callsCount:0`, `rank`, `bonusUzs`, `lastActivityAt` qo'shib qaytar; javобга `payConfig` qo'sh.
- [ ] **Step 2: `activity/route.ts`** — `requireAusAuth`; `periodRange`; `AusActivity` o'qib `activityByDay` (trend) + `aggregateActivity` (byWorker).
- [ ] **Step 3: `worker/[id]/route.ts`** — `requireAusAuth`; `params` `await` (Next 15); shu `id` uchun card (user+profil→`buildWorkerCard`), davр sends/sales/komissия (so'm va USD alohida), oxирги 50 activity timeline.
- [ ] **Step 4: `report/export/route.ts`** — `requireAusAuth`; leaderboard bilan bир xил hisoblab `ReportCsvRow[]` yasaydi → `toCsv` → `"\ufeff" + csv`, `Content-Type: text/csv; charset=utf-8`, `Content-Disposition: attachment; filename="aus-hisobot-<period>-YYYY-MM-DD.csv"`, `Cache-Control: no-store`. `export const dynamic = "force-dynamic"`.

- [ ] **Step 5: Tip tekshiruvи**

Run: `cd "/c/Users/abduv/Desktop/ForHumo.uz" && npx tsc --noEmit`
Expected: 0 error.

- [ ] **Step 6: To'liq test suiteи buzilmaganини tasdiqlash**

Run: `cd "/c/Users/abduv/Desktop/ForHumo.uz" && npm test`
Expected: barcha testlar PASS (yangi libllar + mavjudlar).

- [ ] **Step 7: Commit**

```bash
git add -A && git commit -m "AUS 2-loyiha: hisobot o'qish API'lari (leaderboard+activity+worker+export)"
```

---

## Task 8: Admin maosh API'lari — pay-config + payouts + mark-paid

**Files:**
- Create: `src/app/api/aus/pay-config/route.ts` (GET + PUT)
- Create: `src/app/api/aus/payouts/route.ts` (GET)
- Create: `src/app/api/aus/payouts/[id]/mark-paid/route.ts` (POST)

**Interfaces:**
- Consumes: `requireAusAdmin`/`requireAusAuth` (`@/lib/aus-session`), `periodRange`/`computePayout`/`rankPeriod` (Task 4), `convertAusPrice`/`getUsdUzsRate`, `aggregateSalaries`, `prisma.ausPayConfig`/`ausPayout`/`ausSale`/`ausUser`.
- Produces:
  - `GET /api/aus/pay-config` (admin) → `AusPayConfig` (number sifatida: `Number(c.baseSalary)` v.h.). Yo'q bo'lса `prisma.ausPayConfig.upsert({ where:{id:"default"}, create:{}, update:{} })` bilan default yaratadi.
  - `PUT /api/aus/pay-config` (admin) — body'dagi raqamlarни validatsiya qilib (manfiy emas, stavkalar 0..1) `update`.
  - `GET /api/aus/payouts?period=YYYY-MM` (admin) → har ishchи uchun `{ uid, displayName, base, commission, bonus, total, currency, status, paidAt }`. Komissия config valyutасига (`currency`, default UZS) `convertAusPrice` bilan o'giriladi; bonus `rankPeriod`dan; `computePayout` bilan total. Mavjud `AusPayout` (shu `periodKey`) bo'lса uning **saqlangan** qiymatларини qaytaradi (snapshot — hisoblanган emas), aks holда hisoblangan (status `PENDING`).
  - `POST /api/aus/payouts/[id]/mark-paid` (admin) — body: `{ periodKey, uid }`. `AusPayout`ни `upsert`/`create` bilan hozirги hisob snapshotини yozadi, so'ng `updateMany({ where:{ ausUserId, periodKey, status:"PENDING" }, data:{ status:"PAID", paidAt:new Date(), paidBy:auth.username } })` (CAS — ikki marta bloklaydi). `@@unique([ausUserId, periodKey])` dublikat yozuvni bloklaydi.

> ⚠️ Review Focus #5: PAID yozuv o'zgarmas — `payouts` GET mavjud yozuvning saqlangан base/commission/bonus/total'ини qaytaradi, config keyin o'zgarса ham qayta HISOBLAMAYDI.

- [ ] **Step 1: `pay-config/route.ts` (GET+PUT)** — yuqоридаgи shakl; Decimal→Number.
- [ ] **Step 2: `payouts/route.ts` (GET)** — davр ishchи maoshини hisoblaydi; mavjud snapshot ustun.
- [ ] **Step 3: `payouts/[id]/mark-paid/route.ts` (POST)** — snapshot create/upsert + CAS update.

- [ ] **Step 4: Tip tekshiruvи**

Run: `cd "/c/Users/abduv/Desktop/ForHumo.uz" && npx tsc --noEmit`
Expected: 0 error.

- [ ] **Step 5: Commit**

```bash
git add -A && git commit -m "AUS 2-loyiha: admin maosh API'lari (pay-config/payouts/mark-paid)"
```

---

## Task 9: Hisobot UI — davr, bellashuv, shaffoflik, ishchi kartasi, tirik, Excel, AI

**Files:**
- Modify: `src/components/aus/aus-report.tsx`
- Create (builder xohishига ko'ra bo'laklash — §11): masalan `src/components/aus/report/leaderboard-rows.tsx`, `transparency-bars.tsx`, `worker-card-modal.tsx`, `ai-panel.tsx`.

**Interfaces:**
- Consumes: leaderboard/activity/worker/export/ai-analyze API'lari (Task 6,7), `AusSelect`/`AusOpt` (`@/components/aus/aus-ui`), `AUS`/`AUS_FONT_DISPLAY` (`@/lib/aus-theme`), `formatAusPrice` (`@/lib/aus-currency`), Lucide (`Crown`, `Medal`, `Phone`, `Download`, `Sparkles`, ...).

- [ ] **Step 1: Davr tanlagich** — mavjud `AusSegment`ни `AusSelect`ga almashtir (yoki yonига qo'sh), `PERIOD_OPTS` = Bugun(`today`)/Shu hafta(`week`)/Shu oy(`month`)/O'tган oy(`lastmonth`)/Yil(`year`)/Hammasi(`all`). Barcha fetch'лар `?period=`ни uzatadi.
- [ ] **Step 2: Leaderboard kengaytirish** — `WorkerRow`ga: `rank` bo'yicha 1=`Crown` (bronzeDark), 2-3=`Medal`, 4+=raqam; `sends` ("Yuborishlar: N"); `Qo'ng'iroqlar: —` (bo'sh joy — SAQLA); bonus>0 bo'lса tilla chip (`bronzeSoft` fon, `bronzeDark` matn) `formatAusPrice(bonusUzs,"UZS")`. Pul: komissия/maosh **so'm va $ alohida** (xom qo'shma).
- [ ] **Step 3: Shaffoflik diagrammalari** — div-asosли ustunlар (mavjud tuman/quvur bar naqshи; chart kutubxонаси YO'Q): ishчилар bo'yicha yuborish/sotuv + `activity` trend (kunма-kun). Bo'sh davр → jim.
- [ ] **Step 4: Ishchи kartasi (drill-down)** — qatorга bosilса modal/panel `worker/[id]` o'qiб: sends, sales, komissия (so'm/$), oxирги amallar vaqт chизиqи.
- [ ] **Step 5: Tirik ko'rinish** — `period === "today"` bo'lса 30–60s polling (`setInterval`, unmount/`alive` bilan tozalanadi); boshqа davrда polling yo'q (BN order-tracker uslubи).
- [ ] **Step 6: Excel tugма** — yuqори o'ngда `Download` tugма → `/api/aus/report/export?period=` ni yangi oynада ochadi (`window.open` yoki `<a download>`).
- [ ] **Step 7: Humo AI tahlil paneli** — `Sparkles` tugма → `POST /api/aus/ai-analyze {period}` → natижа panelда (`summary`, top/low, `tips[]`). 429/503 → do'stona xabar. Yuklanish spinner.

- [ ] **Step 8: Tip + lint**

Run: `cd "/c/Users/abduv/Desktop/ForHumo.uz" && npx tsc --noEmit && npm run lint`
Expected: 0 error.

- [ ] **Step 9: Commit**

```bash
git add -A && git commit -m "AUS 2-loyiha: hisobot UI — davr/bellashuv/shaffoflik/karta/tirik/Excel/AI"
```

---

## Task 10: Admin maosh UI — sozlama muharriri + to'lovlar

**Files:**
- Modify: `src/components/aus/aus-report.tsx` (yoki yangi `src/components/aus/report/pay-admin.tsx`)

**Interfaces:**
- Consumes: pay-config/payouts/mark-paid API'lari (Task 8). Faqat `lb.isAdmin` bo'lса ko'rinadi.

- [ ] **Step 1: Maosh sozlamasi muharriri** (faqat admin) — `pay-config` GET → forma: baza, 3 stavка, bonus 1/2/3, yillик limit, davр turи. PUT bilan saqlaydi. Native select YO'Q (`AusSelect`).
- [ ] **Step 2: To'lovlar jadvali** (faqat admin) — davр tanlab `payouts` GET; har ishчи: baza+komissия+bonus=total (config valyutасида), status. "To'landi" tugма → `mark-paid` POST → ro'yxат yangilanади. PAID yozuv o'zgarmас (snapshot).
- [ ] **Step 3: Tip + lint**

Run: `cd "/c/Users/abduv/Desktop/ForHumo.uz" && npx tsc --noEmit && npm run lint`
Expected: 0 error.

- [ ] **Step 4: Commit**

```bash
git add -A && git commit -m "AUS 2-loyiha: admin maosh UI (sozlama + to'lovlar)"
```

---

## Task 11: Telefon / qo'ng'iroq — kelajak rejasi (hujjat)

**Files:**
- Create: `docs/aus-telefon-qongiroq-rejasi.md`

**Interfaces:** yo'q (docs-only).

- [ ] **Step 1: Hujjatни yozish** — spec §10 asosида, UZ-lotin: (A) platforma ichидаgи `tel:` + qaytганda natижа tugmalar → `AusActivity type=CALL`; (B) ofis IP-PBX/SIP CDR webhook → avtomatik CALL. Qanday telefon/brend, qanday quriladi, nima qiladi. Tavsiya: boshда A, ofisга B. Hisobотда "Qo'ng'iroqlar" ustuni shу payтгача bo'sh joy.

- [ ] **Step 2: Commit** (docs-only — deploy shart emas)

```bash
git add -A && git commit -m "AUS 3-loyiha: telefon qo'ng'iroq kelajak rejasi (hujjat)"
```

---

## Yakuniy tekshiruv (oxirги task'dan keyин)

- [ ] **To'liq test suiteи**

Run: `cd "/c/Users/abduv/Desktop/ForHumo.uz" && npm test`
Expected: barcha testlar PASS (334 mavjud + yangi `aus-activity`/`aus-pay`/`aus-report-export`/`aus-ai-insight` + `aus-send` qo'shimchаси).

- [ ] **Tip + lint**

Run: `cd "/c/Users/abduv/Desktop/ForHumo.uz" && npx tsc --noEmit && npm run lint`
Expected: 0 error.

- [ ] **Deploy** (DB allaqachon Task 1'да push qilingан)

Run: `cd "/c/Users/abduv/Desktop/ForHumo.uz" && git push origin main && npx vercel deploy --prod --yes`
Expected: muvaffaqiyatли prod deploy. So'ng founder E2E sinaydi (ishchи sifatида login → uy yuborish → hisobотда faollik ko'rinishи; admin → maosh sozlama → to'lov belgиси).

---

## Plan-authoring: Self-review

- **Spec coverage:** §5 model → Task 1; §6 libllar → Task 2,4,5,6; §7 hook → Task 3, API'лар → Task 7,8, ai-analyze → Task 6; §8 UI → Task 9,10; §10 telefon → Task 11. Hammasi qoplandi.
- **Step scan:** har code-step imzо + aniq qiymат beradi; sof funksiyalар test-first.
- **Type consistency:** `periodRange`/`rankPeriod`/`computePayout` imzolari Task 4'да aniqlanган, Task 7/8 shularни iste'mol qiladi; `ReportCsvRow` Task 5↔7; `aggregateActivity`/`ActivityRow` Task 2↔7.
- **Review Focus:** 5 holat yuqоридə; 1,2,4 task testларида; 3,5 route mantиqи + schema unique (tsc + founder E2E).
- **Proportion:** reja spec'dan sal uzun, chunки TDD test holatları aynan berilган (quruvчи kodни o'zи yozadi).
