# Huquqim tanishtiruv — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Shartlarga rozilikdan keyin bir marta 4 varaqlik, o'tkazib yuborsa bo'ladigan tanishtiruv chiqadi. Profil'dan uni qayta ko'rish mumkin.

**Architecture:**
- `src/onboarding/state.ts` — holat; `src/legal/terms.ts` naqshida.
- `src/components/onboarding/Onboarding.tsx` — varaqlar.
- `RootGate` — avval shartlar, keyin tanishtiruv, keyin `Stack`.
- `src/app/tanishtiruv.tsx` — Profil'dan qayta ko'rish uchun route.

**Tech Stack:** Expo SDK 58 (runtime 1.4.0, OTA), expo-router, expo-secure-store, lucide-react-native, jest + test-renderer.

**Spec:** `C:\Users\abduv\Desktop\ForHumo.uz\docs\superpowers\specs\2026-12-06-huquqim-tanishtiruv-design.md` (matnlar aynan shu yerdan olinadi).

Repo: `C:\Users\abduv\Desktop\Huquqim` (main). Tekshirish: `npx jest`, `npx tsc --noEmit`.

## Global Constraints
- Kalit `SECURE_KEYS.onboarded = "huquq.onboard"`, qiymati `"1"`. O'qishda xato yoki timeout (1500 ms) bo'lsa, tanishtiruv ko'rsatiladi.
- Tartib qat'iy: shartlar → tanishtiruv → `Stack`. Rozilik bo'lmasa, tanishtiruv ham, `Stack` ham mount qilinmaydi.
- "O'tkazib yuborish" har varaqda bor.
- Tezkor chiqish `resetOnboarding()` ni chaqiradi (`resetTerms()` yonida).
- Matnlar spec'dan aynan olinadi va `src/i18n/uz.ts` ga yoziladi. Emoji yo'q, faqat Lucide, native Alert yo'q, yangi bog'liqlik yo'q.
- Commit oxiri: `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Review Focus
1. Tezkor chiqishdan keyin ilova shu jarayonda qayta ochilsa, avval shartlar, keyin tanishtiruv chiqadi.
2. Kichik ekranda (360 dp) varaq matni va tugmalar sig'adi.
3. Varaqni barmoq bilan surish va "Keyingi" tugmasi bir xil nuqta ko'rsatkichini yangilaydi.
4. `/tanishtiruv` route'idan chiqish (Boshlash, O'tkazib yuborish yoki Android "orqaga") Profil'ga qaytaradi va saqlangan holatni buzmaydi.

---

### Task 1: Tanishtiruv holati, varaqlar, ildiz va Profil

**Files:**
- Create:
  - `src/onboarding/state.ts`, `src/onboarding/state.test.ts`
  - `src/components/onboarding/Onboarding.tsx`, `src/components/onboarding/Onboarding.test.tsx`
  - `src/app/tanishtiruv.tsx`
- Modify:
  - `src/store/keys.ts`
  - `src/components/legal/RootGate.tsx` (+ test)
  - `src/app/_layout.tsx` (yuklashni kutish)
  - `src/safety/quickExit.ts` (+ test)
  - `src/app/(tabs)/profile.tsx`
  - `src/i18n/uz.ts`

**Interfaces — Produces:**
- `loadOnboarding()`, `loadOnboardingWithTimeout(ms)`
- `completeOnboarding()` — xotira holatini darhol yangilaydi, keyin saqlaydi.
- `useOnboarded(): boolean`, `resetOnboarding()`, `__setOnboardedForTest(v)`
- `<Onboarding onDone={() => void} />`

**i18n kalitlari:**
- Varaq matnlari:
  - `onb.s1Title`/`onb.s1Body` … `onb.s4Title`/`onb.s4Body` — spec'dagi 4 varaq matni.
- Tugmalar:
  - `onb.skip`: "O‘tkazib yuborish"
  - `onb.next`: "Keyingi"
  - `onb.start`: "Boshlash"
- Profil qatori:
  - `profile.onboarding`: "Ilova bilan tanishish"
  - `profile.onboardingSub`: "4 qisqa qadam"

- [ ] **Step 1: Failing testlar**
  - `state.test.ts`:
    - `"1"` → `true`; `null` → `false`; `reject` → `false`.
    - `completeOnboarding()` `setItemAsync("huquq.onboard","1")` ni chaqiradi.
    - `complete` → `resetOnboarding` → `load(null)` → `false`.
  - `Onboarding.test.tsx`:
    - Boshida `onb.s1Title` ko'rinadi.
    - "Keyingi" 3 marta bosilgach `onb.s4Title` va `onb.start` ko'rinadi.
    - `onb.start` bosilsa `onDone` chaqiriladi.
    - Birinchi varaqda `onb.skip` bosilsa ham `onDone` chaqiriladi.
  - `RootGate`:
    - shartlar `false` → `TermsGate`;
    - shartlar `true` va tanishtiruv `false` → `Onboarding`;
    - ikkalasi `true` → children.
  - `quickExit.test`: `resetOnboarding` chaqiriladi.
- [ ] **Step 2:** `npx jest src/onboarding src/components/onboarding src/components/legal src/safety` → FAIL.
- [ ] **Step 3: Amalga oshirish.**
  - **`RootGate`:** tanishtiruv bosqichida `<Onboarding onDone={() => void completeOnboarding()} />` chiziladi.
  - **`tanishtiruv.tsx`:** `<Onboarding onDone={() => router.back()} />`.
  - **Profil:** yangi `Row` — Lucide `BookOpen`, `router.push("/tanishtiruv")`.
  - **`_layout.tsx`:** `loadOnboardingWithTimeout(1500)` qolgan yuklashlar bilan birga kutiladi.
- [ ] **Step 4:** `npx jest` + `npx tsc --noEmit` → PASS.
- [ ] **Step 5:** Commit `feat(tanishtiruv): ilk ochilishda 4 varaqlik tanishtiruv + Profil'dan qayta ko'rish`.

### Task 2: OTA
- [ ] `npx -y eas-cli@latest update --channel preview --environment preview --platform android --message "Ilova bilan tanishtiruv" --non-interactive`
