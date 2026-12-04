# Huquqim 3-bosqich: Tezkor xabar — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans. Steps use checkbox (`- [ ]`) syntax.

**Goal:** Fuqaro rasm/video (+ ixtiyoriy matn) oladi, joylashuv xaritada ko'rinadi, Humo AI vaziyatni va tegishli organni aniqlaydi, hayotga xavfda avval qo'ng'iroq tugmasi chiqadi, xabar 2-bosqichdagi murojaat oqimi (qog'oz → tahrir → yuborish) orqali ketadi.

**Architecture:** Backend `POST /api/huquq/analyze` (Gemini vision, inline JPEG, log yo'q). Mobil `/tezkor` ekrani (dizayn `Tezkor.dc.html`). AI'ga faqat qayta kodlangan JPEG ketadi (EXIF/GPS yo'q), koordinatalar serverga/AI'ga HECH QACHON ketmaydi — ular matnga qurilmada qo'shiladi. Natija oddiy `Draft` (+`attachments`, `location`) bo'lib saqlanadi va mavjud `/draft/[id]` → `/draft/send` oqimidan o'tadi.

**Tech Stack:** Next 15 + vitest (backend); Expo SDK 58, expo-image-picker, expo-image-manipulator, expo-video-thumbnails, expo-location, jest-expo (mobil). Xarita: o'z komponenti, OSM raster tile'lar (`Image`), provayder almashtiriladigan.

**Spec:** `docs/superpowers/specs/2026-12-03-huquqim-design.md` (§2.3, §5 "Tezkor xabar", §5a media quvuri, §10 xarita/o'z komponentlari). Dizayn: kanvas `project/Tezkor.dc.html`.

## Global Constraints
- Faqat lotin o'zbekcha UI, emoji yo'q (Lucide), native Alert yo'q (`uiAlert`).
- Manzil matn bilan kiritilmaydi — faqat xarita (founder qoidasi).
- Organ kontakti (email/bot) AI'dan olinmaydi — faqat tekshirilgan katalog. Yuborish kanali v1: pm.gov.uz (tavsiya), my.gov.uz, fayl/nusxa (Telegram/pochta katalog tasdiqlanguncha o'chiq).
- Route'larda console/DB log yo'q (faqat rate bucket). Javob `no-store`.
- Favqulodda raqamlar: 101 (yong'in), 102 (huquqbuzarlik) — dizayndagidek.
- Quick exit tezkor media fayllarini ham o'chiradi.

## Review Focus
1. AI'ga ketayotgan rasmda EXIF/GPS qolishi (original fayl yuborilsa) — faqat manipulator chiqishi ketishi kerak.
2. Koordinata yoki joylashuv matni analyze so'roviga tushib qolishi.
3. Joylashuv ruxsati rad etilganda ekran qotib qolmasligi (xarita o'rniga "joylashuv yo'q" + qayta urinish).
4. AI xato/oflayn: kategoriya chiplari va lokal shablon bilan baribir yuborib bo'lishi.
5. Tezkor chiqish va murojaatni o'chirish media fayllarini o'chirishi.

---

### Task 1: Backend `/api/huquq/analyze`
**Files:** Create `src/lib/huquq-analyze.ts` (+test), `src/app/api/huquq/analyze/route.ts`; Modify `src/lib/ai.ts` (`aiVisionInline(prompt, images: {mime_type,data}[], opts): Promise<string>`), `src/lib/huquq-rate.ts` (`"analyze"`: 20/kun), `src/lib/huquq-validate.ts` (`parseAnalyzeBody`).
- `QUICK_CATEGORY_IDS = ["yol","yongin","eko","kom","jin","boshqa"]`.
- `parseAnalyzeBody`: `{image?: base64 JPEG ≤ 1_500_000 belgi, text?: ≤2000}`, kamida bittasi; boshqa narsa → `{ok:false}`.
- `buildAnalysis(raw) → {categoryId, seen, title, body} | null` (noma'lum kategoriya → "boshqa"; body bo'sh → null; matnlar kesiladi, `normalizePlaceholders`).
- Prompt: faqat ko'rinayotganini yoz, taxmin qilma; shaxs yuzini/ismini/avtoraqamini tavsiflama; manzil/koordinata yozma (ilova o'zi qo'shadi); qisqa rasmiy xabar matni, `[F.I.Sh.]` kabi joy egalarisiz.
- Tests: validate (bo'sh, katta rasm, faqat matn OK), buildAnalysis (noma'lum kategoriya, buzuq JSON → null), prompt koordinata taqiqi.

### Task 2: Mobil sof yordamchilar
**Files:** `src/quick/categories.ts` (+test), `src/map/tiles.ts` (+test), `src/quick/location.ts` (`locationText`, `osmLink`) (+test), `src/api/analyze.ts` (scrub matn, POST).
- Kategoriya: `{id,label,organ,note,urgent,phone?}` — dizayndagi 5 ta + "Boshqa" (Virtual qabulxona). `fallbackBody(cat, userText)` AI ishlamaganda.
- Tiles: `lonLatToTile(lat,lng,z)` (WebMercator, kasr), `tileUrl(provider,x,y,z)`; OSM provider `https://tile.openstreetmap.org/{z}/{x}/{y}.png`.
- `locationText(loc)` → `Joylashuv: 41.31108, 69.27974 (±8 m)\nXaritada: https://www.openstreetmap.org/?mlat=..&mlon=..#map=18/../..` (5 kasr).

### Task 3: Media va joylashuv modullari + drafts kengaytmasi
**Files:** `src/quick/media.ts` (`capturePhoto`, `pickPhoto`, `recordVideo`, `analysisJpeg(uri)`, `clearQuickMedia()`), `src/quick/location.ts` (`getCurrentLocation()`), `src/store/db.ts` (ALTER: `attachments TEXT NOT NULL DEFAULT '[]'`, `location TEXT`), `src/store/drafts.ts` (`attachments: Attachment[]`, `location: GeoPoint|null`, `deleteDraft` media'ni o'chiradi), `src/safety/quickExit.ts` (`clearQuickMedia`).
- Media `Paths.document/tezkor/` ga ko'chiriladi (galereyaga emas). Video uchun AI'ga `expo-video-thumbnails` kadri.
- `analysisJpeg`: 1024px, JPEG 0.7, base64 — EXIF yo'q.

### Task 4: `/tezkor` ekrani + `OsmMap`
**Files:** `src/map/OsmMap.tsx`, `src/app/tezkor.tsx`, `src/i18n/uz.ts`, `src/app/(tabs)/index.tsx` (plitka → `/tezkor`).
- Dizayn bo'yicha: media grid (rasm/video qo'shish, o'chirish), xarita kartasi (markazda pin, surib aniqlashtirish, ±m, "© OpenStreetMap"), ixtiyoriy izoh, AI kartasi ("HUMO AI RASMDAN ANIQLADI" / "SIZ TANLADINGIZ"), chiplar, urgent → `tel:` tugmasi, "Xabarni yuborish".
- Birinchi media qo'shilganda avto-tahlil (bir marta); "Qayta aniqlash" qo'lda.
- Yuborish: `createDraft({..., body: aiBody + "\n\n" + locationText, organIds:["pm"], attachments, location})` → `router.replace(/draft/[id])`.

### Task 5: Yuborish oqimiga media
**Files:** `src/app/draft/[id].tsx` (ilova qilingan media qatori), `src/app/draft/send.tsx` ("Rasm/videoni ulashish" — har faylni `shareAsync`), portal qadamlarida "rasmni biriktiring" eslatmasi.

### Task 6: Native konfiguratsiya, yakuniy tekshiruv, APK
- `app.json`: expo-image-picker (`microphonePermission:false`), expo-location (faqat foreground), ruxsat matnlari o'zbekcha.
- Final whole-branch review (opus), bitta fix pass, `eas build` preview.
- MyGov: `openApplication` tuzatishi (OTA chiqdi) shu APK'da qayta tekshiriladi.
