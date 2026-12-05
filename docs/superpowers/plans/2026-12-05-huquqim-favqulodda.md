# Huquqim favqulodda raqamlar — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Bosh sahifa va tezkor xabardan ochiladigan "Favqulodda raqamlar" ekrani: 103, 102, 101, 104, 1050 — bir bosishda terish oynasi.

**Architecture:** `src/quick/emergency.ts` yagona ro'yxat; `src/app/favqulodda.tsx` ekran; `categories.ts` 101/102 ni shu ro'yxatdan oladi; bosh sahifa va tezkor.tsx ga kirish.

**Tech Stack:** Expo SDK 58 (runtime 1.4.0, OTA), expo-router, lucide-react-native, jest + test-renderer.

**Spec:** `C:\Users\abduv\Desktop\ForHumo.uz\docs\superpowers\specs\2026-12-05-huquqim-favqulodda-design.md`

Repo `C:\Users\abduv\Desktop\Huquqim` (main). `npx jest`, `npx tsc --noEmit`.

## Global Constraints
- Raqamlar va tartib aynan: 103 tez tibbiy yordam, 102 ichki ishlar organlari, 101 yong‘in xavfsizligi, 104 gaz avariya xizmati, 1050 qutqaruv xizmati. 112 yo'q.
- Qo'ng'iroq: `Linking.openURL("tel:<raqam>")` (terish oynasi), CALL_PHONE ruxsati qo'shilmaydi; xato → `uiAlert`.
- Matnlar `src/i18n/uz.ts`, lotin (o‘ belgisi `‘`), emoji yo'q, Lucide, native Alert yo'q. Server o'zgarmaydi.
- Commit oxiri: `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Review Focus
1. `tel:` ochilmasa (planshet, SIM yo'q) — `uiAlert` bilan tushunarli xabar, yiqilish yo'q.
2. Tezkor toifalardagi 101/102 tugmalari avvalgidek ishlaydi (raqam emergency.ts dan).
3. Yangi alifbo rejimida ekran matni o'giriladi, raqamlar o'zgarmaydi.
4. Kichik ekranda (360 dp) 5 qator va tugmalar sig'adi, scroll ishlaydi.

---

### Task 1: Ro'yxat, ekran va kirish nuqtalari

**Files:**
- Create: `src/quick/emergency.ts`, `src/quick/emergency.test.ts`, `src/app/favqulodda.tsx`, `src/app/favqulodda.test.tsx`
- Modify: `src/quick/categories.ts` (phone → emergency.ts), `src/app/(tabs)/index.tsx` (kirish), `src/app/tezkor.tsx` (havola), `src/i18n/uz.ts`

**Interfaces — Produces:**
- `export type EmergencyId = "ambulance" | "police" | "fire" | "gas" | "rescue";`
- `export const EMERGENCY_NUMBERS: { id: EmergencyId; phone: string; nameKey: UzKey; noteKey: UzKey }[]` (tartib: ambulance 103, police 102, fire 101, gas 104, rescue 1050)
- `emergencyPhone(id: EmergencyId): string`
- `callNumber(phone: string, open?: (url: string) => Promise<unknown>): Promise<boolean>` — `tel:` ochadi, xato bo'lsa `false`.

i18n (aniq matn):
- `"sos.title": "Favqulodda raqamlar"`, `"sos.sub": "Bosing — telefon terish oynasi ochiladi."`, `"sos.call": "Qo‘ng‘iroq"`, `"sos.callFailed": "Qo‘ng‘iroq qilib bo‘lmadi. Raqamni o‘zingiz tering: {phone}"`
- `"sos.ambulance": "Tez tibbiy yordam"`, `"sos.ambulanceNote": "Hayot yoki sog‘liqqa xavf"`
- `"sos.police": "Ichki ishlar organlari"`, `"sos.policeNote": "Jinoyat, zo‘ravonlik, tahdid"`
- `"sos.fire": "Yong‘in xavfsizligi"`, `"sos.fireNote": "Yong‘in, tutun"`
- `"sos.gas": "Gaz avariya xizmati"`, `"sos.gasNote": "Gaz hidi, gaz quvuri shikasti"`
- `"sos.rescue": "Qutqaruv xizmati"`, `"sos.rescueNote": "Favqulodda vaziyat, qutqarish"`
- `"home.sos": "Favqulodda raqamlar"`, `"home.sosSub": "103 · 102 · 101 · 104 · 1050"`

- [ ] **Step 1: Failing testlar**
  - `EMERGENCY_NUMBERS.map(n => n.phone)` toEqual `["103","102","101","104","1050"]`; 112 yo'q.
  - `categoryById("yongin").phone === emergencyPhone("fire")` (`"101"`), `categoryById("jin").phone === "102"`.
  - `callNumber("103", open)` → `open` `"tel:103"` bilan chaqiriladi, `true`; `open` reject qilsa → `false`.
  - Ekran: 5 ta qator render bo'ladi, har birida raqam matni; 103 tugmasi bosilsa `Linking.openURL` `"tel:103"` (mock); reject bo'lsa `uiAlert` `sos.callFailed` matni bilan chaqiriladi.
- [ ] **Step 2:** `npx jest src/quick src/app/favqulodda` → FAIL.
- [ ] **Step 3:** Amalga oshir. Bosh sahifada "Favqulodda raqamlar" kartasi (`home.sos`/`home.sosSub`, `alert` uslub, Lucide `Siren` yoki `PhoneCall`) → `router.push("/favqulodda")`. Tezkor ekranida toifalar ostida kichik havola (`sos.title`) → shu ekran.
- [ ] **Step 4:** `npx jest` + `npx tsc --noEmit` → PASS.
- [ ] **Step 5:** Commit `feat(sos): favqulodda raqamlar ekrani (103/102/101/104/1050)`.

### Task 2: OTA
- [ ] `eas update --channel preview --environment preview --platform android --message "Favqulodda raqamlar ekrani" --non-interactive`.
