# Huquqim yangi lotin alifbosi — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ilova matni (UI, Humo AI javoblari, qonun iqtiboslari, murojaat hujjati) tanlangan alifboda ko'rsatiladi; Profil'da "Alifbo: Yangi / Eski", standart Yangi.

**Architecture:** Matn eski alifboda saqlanadi. `src/i18n/script.ts` — sof `toNewLatin()` + tanlov holati (`getScript/setScript/useScript/loadScript`) + `display(text)`. `tr()` shablonni `display()` dan o'tkazadi; AI/iqtibos/hujjat ko'rsatish nuqtalari `display()` chaqiradi. Tanlov o'zgarsa ilova qayta chiziladi.

**Tech Stack:** Expo SDK 58 (runtime 1.4.0, JS-only → OTA), React Native, expo-secure-store, jest + test-renderer.

**Spec:** `C:\Users\abduv\Desktop\ForHumo.uz\docs\superpowers\specs\2026-12-05-huquqim-alifbo-design.md`

Repo: `C:\Users\abduv\Desktop\Huquqim` (main). Test `npx jest`, TS `npx tsc --noEmit`.

## Global Constraints
- Harflar (O'RQ-1184): o‘→ö, O‘→Ö, g‘→ğ, G‘→Ğ, sh→ş, Sh/SH→Ş, ch→ç, Ch/CH→Ç; harflar orasidagi tutuq apostrof → `ʼ` (U+02BC). "ng" o'zgarmaydi.
- o‘/g‘ apostrof shakllari: `‘` (U+2018), `'`, `ʻ` (U+02BB), `` ` ``, `’` (U+2019).
- O'zgarmaydi: URL (`https?://\S+`), email, `{var}` qiymatlari, foydalanuvchi o'zi kiritgan matn, seyf 12 so'zi, raqamlar.
- Standart tanlov: `"new"`. UI matni faqat `src/i18n/uz.ts`; toza lotin; emoji yo'q; Lucide; dialog `uiAlert`; native select yo'q.
- Server/AI promptlariga tegilmaydi. Yangi native bog'liqlik qo'shilmaydi.
- Commit oxiri: `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Review Focus
1. Murojaat hujjatidagi to'ldiriladigan maydon belgilari (DocPaper `Inline` `fields`) o'girishdan keyin ham topilishi va bosilishi kerak.
2. Inglizcha so'zlar/nomlar UI matnida (masalan "Telegram", "PIN", "OTA" kabi) buzilmasligi — uz.ts dagi barcha qiymatlar o'girilgandan keyin lotin bo'lmagan buzilish yo'q.
3. Tanlov almashtirilganda allaqachon ochiq ekranlar (Profil, chat) ham darhol yangilanadi.
4. Tezkor chiqishdan keyin tanlov standart "new" ga qaytadi, ilova yiqilmaydi.
5. Bosh harfli so'z boshi: "Shartnoma"→"Şartnoma", "O‘zbekiston"→"Özbekiston", butunlay katta "CHORA"→"ÇORA".

---

### Task 1: O'girish moduli va `tr()`

**Files:**
- Create: `src/i18n/script.ts`, `src/i18n/script.test.ts`
- Modify: `src/i18n/index.ts`, `src/store/keys.ts` (`script: "huquq.script"`)

**Interfaces — Produces:**
- `export type Script = "new" | "old";`
- `toNewLatin(s: string): string` — sof.
- `display(s: string): string` — joriy tanlov `"new"` bo'lsa `toNewLatin(s)`, aks holda `s`.
- `getScript(): Script`, `setScript(s: Script): Promise<void>` (saqlaydi + tinglovchilarni chaqiradi), `loadScript(): Promise<void>` (ilova ochilishida o'qiydi; yo'q/xato → `"new"`), `useScript(): Script` (`useSyncExternalStore`).
- `tr(key, vars)`: shablonni `display()` dan o'tkazib, KEYIN `{var}` larni qo'yadi.

- [ ] **Step 1: Failing testlar** (`script.test.ts`)
```ts
expect(toNewLatin("O‘zbekiston bo'yicha g‘oya")).toBe("Özbekiston böyicha ğoya");
expect(toNewLatin("oʻgʻil o`g’il")).toBe("öğil öğil");
expect(toNewLatin("Shartnoma, choy, SH. CHORA")).toBe("Şartnoma, çoy, Ş. ÇORA");
expect(toNewLatin("ma'no she'r")).toBe("maʼno şeʼr");
expect(toNewLatin("tong ming")).toBe("tong ming");
expect(toNewLatin("https://lex.uz/docs/chsh?a=sh qarang")).toBe("https://lex.uz/docs/chsh?a=sh qarang");
expect(toNewLatin("'qo‘shtirnoq'")).toBe("'qöştirnoq'"); // so'z chetidagi apostrof tutuq emas
// tr: var qiymati o'girilmaydi
setScriptForTest("new"); expect(tr(/* shablonida "sh" bor kalit */, { d: "shch" })).toContain("shch");
// display old rejimda o'zgartirmaydi
setScriptForTest("old"); expect(display("choy")).toBe("choy");
```
(`setScriptForTest` — test uchun saqlashsiz holat o'rnatuvchi eksport yoki `setScript` ni SecureStore mock bilan ishlatish.)
- [ ] **Step 2:** `npx jest src/i18n` → FAIL.
- [ ] **Step 3:** Amalga oshir. `loadScript()` ni `src/app/_layout.tsx` da shriftlar bilan birga kut (ilova ochilishida bir marta).
- [ ] **Step 4:** `npx jest` + `npx tsc --noEmit` → PASS.
- [ ] **Step 5:** Commit `feat(alifbo): yangi lotin alifbosiga o'girish moduli va tr()`.

### Task 2: AI, iqtibos va hujjat matnlari

**Files (Modify):** `src/components/chat/AnswerCard.tsx`, `src/app/chat/[id].tsx` (faqat `role === "model"` matni), `src/send/document.ts` (`documentParts` natijasi), `src/components/draft/DocPaper.tsx`, `src/app/draft/*.tsx` (AI matnini ko'rsatgan joylar), `src/quick/*` va boshqa `tr()`siz hardcode UI matnlari.
**Test:** `src/send/document.test.ts` (mavjud bo'lsa kengaytir, bo'lmasa yarat), `src/components/chat/AnswerCard.test.tsx`.

**Interfaces — Consumes:** `display`, `useScript` (Task 1).

Qoidalar:
- AnswerCard: `summary`, `steps[].title/text`, iqtibos `docTitle`, `quote` → `display()`. Komponent `useScript()` bilan obuna bo'ladi.
- Chat: model xabari `display(item.text)`; foydalanuvchi xabari o'zgarmaydi.
- Hujjat: `documentParts()` qaytargan `addressee/heading/paragraphs` `display()` dan o'tadi → ekran (DocPaper) va eksport (send.tsx/telegram.tsx `plainText`) bir xil. DocPaper `Inline` maydon belgilari o'girishdan keyin ham ishlashi shart (belgilarni ajratib, faqat oddiy matn segmentlarini o'gir yoki belgilarni ham bir xil o'gir).
- Tahrirlash maydoni (`draft/edit.tsx` TextInput) — foydalanuvchi matni, o'girilmaydi.
- `grep` bilan `src/**/*.tsx` dagi `tr()`siz o'zbekcha UI satrlarini top; uz.ts ga ko'chir yoki `display()` bilan o'ra. Seyf 12 so'zini ko'rsatuvchi joy (`seyf/yangi.tsx`, `WordInput`) ga TEGMA.

- [ ] **Step 1: Failing testlar**
  - `documentParts(...)` "new" rejimda `heading`/`paragraphs` da `ş`/`ö` bor, "old" rejimda asl.
  - AnswerCard "new" rejimda `summary: "Shartnoma bo‘yicha"` → "Şartnoma böyicha" render bo'ladi; iqtibos `quote` ham.
  - Seyf so'zlari: `seyf/yangi.tsx` ko'rsatadigan so'z (masalan "chair") "new" rejimda ham "chair" (mavjud test naqshida yoki `newMnemonic` mock bilan).
- [ ] **Step 2:** FAIL.
- [ ] **Step 3:** Amalga oshir.
- [ ] **Step 4:** `npx jest` + `npx tsc --noEmit` → PASS.
- [ ] **Step 5:** Commit `feat(alifbo): AI javoblari, iqtiboslar va hujjat tanlangan alifboda`.

### Task 3: Profil → "Alifbo" sozlamasi

**Files:** Modify `src/app/(tabs)/profile.tsx`, `src/i18n/uz.ts`, `src/app/_layout.tsx` (qayta chizish); Create `src/components/ScriptPicker.tsx` (+ test).

**Interfaces — Consumes:** `useScript`, `setScript`, `Script` (Task 1).

- i18n: `"profile.script": "Alifbo"`, `"profile.scriptNew": "Yangi lotin"`, `"profile.scriptOld": "Eski lotin"`, `"profile.scriptHint": "Yangi alifbo 2027-yil 22-apreldan rasmiy. Eski alifboda ham o‘qish mumkin."`
- Profil'da "Alifbo" qatori (mavjud `Row`, ikonka Lucide `Type` yoki `CaseSensitive`), qiymati joriy tanlov nomi; bosilganda `ScriptPicker` — maxsus pastki varaq (bottom sheet) / modal, ikki variant, tanlangani belgili (Lucide `Check`). Native `<select>`/Picker ishlatma.
- Tanlov → `setScript()` → butun ilova darhol yangi alifboda (root'da `useScript()` va `Stack` ga `key={script}` yoki ekvivalent; ochiq ekranlar ham yangilanadi).
- [ ] **Step 1: Failing test:** `ScriptPicker` ikki variantni ko'rsatadi; "Eski lotin" bosilsa `setScript("old")` chaqiriladi (mock); joriy variant `Check` bilan.
- [ ] **Step 2:** FAIL. **Step 3:** Amalga oshir. **Step 4:** `npx jest` + `npx tsc --noEmit` PASS.
- [ ] **Step 5:** Commit `feat(alifbo): Profil'da Alifbo tanlovi (Yangi / Eski)`.

### Task 4: OTA
- [ ] `eas update --channel preview --environment preview --platform android --message "Yangi lotin alifbosi + Alifbo tanlovi" --non-interactive` (runtime 1.4.0 — faqat 1.4.0 APK'ga tushadi; founder 1.4.0 ni o'rnatganda ko'radi).
- [ ] Founder tekshiruv yo'li: bosh sahifa/chat/hujjat yangi alifboda; Profil → Alifbo → Eski → hammasi eski; seyf so'zlari buzilmagan; hujjat maydonlari bosiladi.
