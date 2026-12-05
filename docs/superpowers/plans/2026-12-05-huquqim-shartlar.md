# Huquqim foydalanish shartlari — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ilk ochilishda "Roziman" belgisi qo'yilmaguncha ilova ochilmaydi. Darvozada favqulodda raqamlar ochiq qoladi. Profil'da to'liq shartlarni ko'rish mumkin.

**Architecture:**
- `src/legal/terms.ts` — rozilik holati, `script.ts` naqshida: `useSyncExternalStore` + SecureStore.
- `src/components/legal/TermsGate.tsx` — darvoza; ichki holatlari `terms | full | sos`.
- `_layout.tsx` — rozilik yo'q bo'lsa `Stack` o'rniga `TermsGate` chiziladi.
- `src/app/shartlar.tsx` — Profil'dan ochiladigan, faqat o'qish uchun route.

**Tech Stack:** Expo SDK 58, expo-router, expo-secure-store, lucide-react-native, jest + test-renderer.

**Spec:** `C:\Users\abduv\Desktop\ForHumo.uz\docs\superpowers\specs\2026-12-05-huquqim-shartlar-design.md` (matnlar aynan shu yerdan olinadi).

Repo: `C:\Users\abduv\Desktop\Huquqim` (main). Tekshirish buyruqlari: `npx jest`, `npx tsc --noEmit`.

## Global Constraints
- Kalit `SECURE_KEYS.terms = "huquq.terms"`, `TERMS_VERSION = "1"`. Rozilik faqat qiymat `=== TERMS_VERSION` bo'lganda bor deb hisoblanadi.
- O'qishda xato yoki timeout (1500 ms) bo'lsa, rozilik yo'q deb hisoblanadi (fail-closed).
- Rozilik bo'lmasa root `Stack` mount qilinmaydi.
- Darvozada favqulodda raqamlar ochiq bo'lishi shart.
- Matnlar spec'dan aynan olinadi va `src/i18n/uz.ts` ga yoziladi: lotin, `‘` belgisi bilan.
- Emoji yo'q, faqat Lucide. Native Alert yoki native checkbox yo'q, dialog kerak bo'lsa `uiAlert`.
- Server o'zgarmaydi.
- Commit oxiri: `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Review Focus
1. Tezkor chiqishdan keyin ilova qayta ochilganda shartlar yana chiqadi, chunki `huquq.terms` `SECURE_KEYS` ichida va o'chiriladi.
2. Darvozadagi SOS va to'liq matn ko'rinishida Android "orqaga" tugmasi ilovani yopmaydi, darvozaga qaytaradi.
3. Ilova deep link yoki yozuv bildirishnomasi orqali ochilsa, rozilik yo'q bo'lsa ham faqat darvoza ko'rinadi.
4. Yangi alifbo rejimida darvoza matni o'giriladi, raqamlar o'zgarmaydi.
5. Kichik ekranda (360 dp) matn scroll bo'ladi va "Davom etish" tugmasi doim ko'rinadi (pastga qadalgan).

---

### Task 1: Rozilik holati, darvoza va ildizga ulash

**Files:**
- Create:
  - `src/legal/terms.ts`, `src/legal/terms.test.ts`
  - `src/components/legal/TermsGate.tsx`, `src/components/legal/TermsGate.test.tsx`
  - `src/components/legal/TermsText.tsx` (to'liq matn bo'limlari, Task 2 ham ishlatadi)
  - `src/components/EmergencyList.tsx`
- Modify:
  - `src/store/keys.ts` (`terms: "huquq.terms"`)
  - `src/app/_layout.tsx`
  - `src/app/favqulodda.tsx` (ro'yxatni `EmergencyList` ga ko'chirish; mavjud `favqulodda.test.tsx` o'tishda davom etadi)
  - `src/i18n/uz.ts`

**Interfaces — Produces:**
- `export const TERMS_VERSION = "1";`
- `isTermsAccepted(v: string | null): boolean`
- `loadTerms(): Promise<void>`, `loadTermsWithTimeout(ms: number): Promise<void>`
- `acceptTerms(): Promise<void>` — xotira holatini darhol `true` qiladi, keyin saqlaydi. Saqlash xatosi holatni orqaga qaytarmaydi.
- `useTermsAccepted(): boolean`
- `__setTermsForTest(v: boolean)`
- `<TermsGate />` — prop'siz.
- `<TermsText />` — to'liq shartlar bo'limlari.
- `<EmergencyList />` — favqulodda raqamlar qatorlari va qo'ng'iroq mantig'i.

**i18n kalitlari.** Matnlar spec'dagi "Matn" bo'limidan aynan olinadi:
- Sarlavha va qisqa bandlar:
  - `terms.title`: "Foydalanish shartlari"
  - `terms.lead`: "Davom etishdan oldin quyidagi shartlarni o‘qing."
  - `terms.p1` … `terms.p5`: 5 ta qisqa band.
- Boshqaruv elementlari:
  - `terms.full`: "To‘liq shartlar"
  - `terms.agree`: "Shartlarni o‘qidim va roziman"
  - `terms.continue`: "Davom etish"
  - `terms.sos`: "Favqulodda raqamlar"
- To'liq matn:
  - `terms.fullTitle`: "Foydalanish shartlari"
  - `terms.fullMeta`: "1-tahrir · 2026-yil 5-dekabr"
  - `terms.s1Title`/`terms.s1Body` … `terms.s8Title`/`terms.s8Body`: 8 bo'lim.

- [ ] **Step 1: Failing testlar**
  - `terms.test.ts`:
    - `isTermsAccepted("1") === true`; `null`, `"0"`, `""` uchun `false`.
    - `loadTerms` SecureStore `"1"` qaytarsa holat `true`.
    - `getItemAsync` reject qilsa holat `false`.
    - `acceptTerms()` `setItemAsync("huquq.terms","1")` ni chaqiradi va holat `true` bo'ladi.
    - `SECURE_KEYS.terms === "huquq.terms"`.
  - `TermsGate.test.tsx`:
    - Boshida `terms.agree` matni bor, "Davom etish" disabled. Bosilsa `acceptTerms` chaqirilmaydi.
    - Belgi qatori bosilgach "Davom etish" bosilsa `acceptTerms` chaqiriladi.
    - `terms.sos` bosilsa `sos-row-103` testID ko'rinadi. Orqaga bosilsa yana `terms.agree` ko'rinadi.
    - `terms.full` bosilsa `terms.s1Title` matni ko'rinadi.
  - Ildiz darvozasi: `__setTermsForTest(false)` bilan `TermsGate` render bo'ladi. `true` bo'lsa darvoza yo'q. Agar butun `_layout` ni render qilish og'ir bo'lsa, ildizdagi tanlov mantig'ini kichik `RootGate({ children })` komponentiga ajratib, shuni test qil.
- [ ] **Step 2:** `npx jest src/legal src/components/legal` → FAIL.
- [ ] **Step 3: Amalga oshirish.**
  - **`_layout.tsx`:**
    - `loadTermsWithTimeout(1500)` shriftlar va alifbo bilan birga kutiladi.
    - Rozilik yo'q bo'lsa `DialogProvider` ichida `<TermsGate />` chiziladi, `Stack` mount qilinmaydi.
    - Rozilikdan keyin `Stack` chiziladi.
  - **`TermsGate`:**
    - Belgi qatori: `accessibilityRole="checkbox"` va `accessibilityState={{ checked }}`.
    - "Davom etish" tugmasi pastga qadalgan, matn `ScrollView` ichida.
    - `full` va `sos` ko'rinishlarida `BackHandler` darvozaga qaytaradi.
    - `router` ishlatilmaydi.
  - **`favqulodda.tsx`:** `<EmergencyList />` ni ishlatadi.
- [ ] **Step 4:** `npx jest` + `npx tsc --noEmit` → PASS.
- [ ] **Step 5:** Commit `feat(shartlar): ilk ochilishda "Roziman" darvozasi (SOS ochiq)`.

### Task 2: Profil → "Foydalanish shartlari"

**Files:**
- Create: `src/app/shartlar.tsx`, `src/app/shartlar.test.tsx`.
- Modify: `src/app/(tabs)/profile.tsx`, `src/i18n/uz.ts` (`profile.terms`: "Foydalanish shartlari", `profile.termsSub`: "1-tahrir").

**Interfaces — Consumes:** `<TermsText />` (Task 1).

- [ ] **Step 1: Failing test:**
  - `shartlar.tsx` `terms.s1Title` va `terms.s8Title` matnlarini render qiladi.
  - Profil'da `profile.terms` qatori bor.
- [ ] **Step 2:** FAIL.
- [ ] **Step 3: Amalga oshirish.**
  - `shartlar.tsx` ekrani: `ScreenHeader` + `ScrollView` ichida `<TermsText />`.
  - Profil'ga yangi `Row`: Lucide `FileText`, bosilsa `router.push("/shartlar")`.
- [ ] **Step 4:** `npx jest` + `npx tsc --noEmit` → PASS.
- [ ] **Step 5:** Commit `feat(shartlar): Profil'dan to'liq shartlarni ko'rish`.

### Task 3: APK (logo + shartlar)
- [ ] `npx -y eas-cli@latest build --profile preview --platform android --non-interactive --no-wait`; holat `build:view <id> --json` bilan kuzatiladi.
- [ ] Founder tekshiradigan yo'l:
  1. Yangi ikonka va splash.
  2. Ilk ochilishda shartlar chiqadi, belgisiz "Davom etish" ishlamaydi.
  3. SOS → 103 terish oynasi ochiladi, orqaga darvozaga qaytaradi.
  4. "Roziman" → bosh sahifa ochiladi, logo ko'rinadi.
  5. Tezkor chiqishdan keyin ilova ochilsa, shartlar qayta chiqadi.
  6. Profil → Foydalanish shartlari.
