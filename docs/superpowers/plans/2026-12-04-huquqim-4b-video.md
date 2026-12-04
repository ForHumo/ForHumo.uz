# Huquqim 4b — maxfiy video, "Yashirish", saqlash muddati — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 4a seyf quvuriga avtomatik sifatli maxfiy video, qora ekranli "Yashirish", video ko'ruvchi va har yozuvga 90 kunlik (uzaytiriladigan) saqlash muddatini qo'shish.

**Architecture:** Backend (ForHumo.uz) — `HuquqEvidence.expiresAt`, uzaytirish endpointi, kunlik tozalash cron'i, ro'yxatda seyf hajmi. Mobil (Huquqim) — native `RecorderService` Camera2 + MediaRecorder (persistent input surface) bilan video yozadi, sifat darajasini navbat (backlog) bo'yicha o'zi almashtiradi; JS ekranlar yozish/Yashirish/ko'rish/muddat UI'ni beradi. Sifat ma'lumoti alohida tashilmaydi: har bo'lak mustaqil MP4, ko'ruvchi deshifrdan keyin o'lchamini fayldan o'qib qismlarga guruhlaydi (server zero-knowledge qoladi).

**Tech Stack:** Next.js 15 + Prisma 5.19 + vitest (backend); Expo SDK 58, expo-router, jest, Kotlin Expo module, Camera2, MediaRecorder, MediaMuxer, expo-video, expo-notifications, expo-local-authentication (mobil).

**Spec:** `docs/superpowers/specs/2026-12-04-huquqim-4b-video-design.md` (qarorlar 1–8). Asosiy spec: `docs/superpowers/specs/2026-12-03-huquqim-design.md`. 4a reja/ledger: `docs/superpowers/plans/2026-12-04-huquqim-4a-seyf-audio.md`, `.superpowers/sdd/2026-12-04-huquqim-4a-seyf-audio/progress.md`.

## Global Constraints

- Repolar: backend `C:\Users\abduv\Desktop\ForHumo.uz` (main'ga commit+push = prod deploy, ruxsat bor); mobil `C:\Users\abduv\Desktop\Huquqim` (main, remote yo'q).
- UI matnlari toza lotin o'zbekcha (`src/i18n/uz.ts`, `seyf.*` kalitlari), emoji yo'q (Lucide), native `Alert` yo'q (`uiAlert`).
- Route'larda `console.*` yo'q; javoblar `NO_STORE`.
- Ochiq dataKey, joylashuv, deshifrlangan kadr/video serverga yoki galereyaga hech qachon ketmaydi; deshifrlangan fayllar faqat `cache/huquq-listen`.
- Hermes'da `globalThis.crypto` yo'q — tasodif faqat `expo-crypto`.
- `MAX_CHUNK_BYTES = 1_048_576` — har video bo'lagi undan kichik (`setMaxFileSize` daraja bo'yicha ≤ 900_000).
- Muddat: yaratishda `createdAt + 90 kun`; uzaytirish `expiresAt = min(max(expiresAt, now) + 90 kun, now + 180 kun)`; ogohlantirish 7 kun oldin.
- Seyf hajmi `VAULT_MAX_BYTES` (1 GB) o'zgarmaydi; bo'sh joy < 10% → majburan eng past daraja.
- Sifat darajalari (boshlang'ich qiymatlar, qurilmada sozlanadi): L 640x480 0.8 Mbit/s, M 1280x720 1.6 Mbit/s, H 1920x1080 3.0 Mbit/s, 30 fps, AAC 64 kbit/s; boshlash M; almashtirishlar orasida ≥ 30 s.
- Bildirishnoma matni neytral: yozish paytida "Huquqim ishlamoqda"; muddat eslatmasi "Huquqim: seyfdagi yozuv muddati tugashiga 7 kun qoldi" (yozuv mazmuni yo'q).
- To'xtatish biometriksiz; o'chirish har safar yangi tasdiq (`expo-local-authentication`, qurilma PIN zaxirasi bilan).
- Mobil versiya `1.3.0` (runtimeVersion appVersion → yangi APK).
- Vercel Hobby: cron faqat kunlik jadval.

## Review Focus

1. Yozish paytida internet butunlay uzilsa — daraja L ga tushadi, yozuv davom etadi, bo'laklar telefonda yig'iladi va internet qaytganda yuboriladi (Task 4 `TierPolicy` qoidasi: `uploadsStalled → L`; qurilmada Task 8 #3).
2. Yozuv ketayotgan dalilning muddati shu kunda tugasa — cron uni o'chirmasligi kerak (Task 1 `purgeExpired` testi: oxirgi bo'lak 10 daqiqa ichida → saqlanadi).
3. Seyf yozish paytida to'lsa (507) — yozuv yolg'on "yozilmoqda"da qolmaydi, "Seyf to'ldi" ko'rinadi (Task 4 `QUOTA` → stop; Task 7 `seyf.vaultFull` holati; qurilmada tekshiriladi).
4. Ko'ruvchida turli o'lchamdagi bo'laklar (sifat yoki kamera almashgan) — bitta faylga majburan qo'shilmaydi, qismlar ketma-ket o'ynaydi (Task 5 guruhlash, Task 6 `switchPoints` testi).
5. Tezkor chiqish — rejalashtirilgan muddat bildirishnomalari ham bekor qilinadi (Task 3 `quickExit` testi).

---

### Task 1: Backend — saqlash muddati, uzaytirish, tozalash cron'i, seyf hajmi

**Files (ForHumo.uz):**
- Modify: `prisma/schema.prisma` (`HuquqEvidence` += `expiresAt DateTime`, `@@index([expiresAt])`)
- Modify: `src/lib/huquq-evidence.ts` (konstantalar)
- Modify: `src/lib/huquq-evidence-store.ts` (interfeys + memory + prisma)
- Modify: `src/lib/huquq-evidence-service.ts`
- Create: `src/app/api/huquq/evidence/[id]/extend/route.ts`
- Create: `src/app/api/cron/huquq-evidence-expire/route.ts`
- Modify: `src/app/api/huquq/evidence/route.ts` (GET javobi), `vercel.json` (cron)
- Test: `src/lib/huquq-evidence-service.test.ts`

**Interfaces:**
- Produces: `RETENTION_DAYS = 90`, `RETENTION_MAX_AHEAD_DAYS = 180`, `ACTIVE_WINDOW_MS = 10 * 60_000` (huquq-evidence.ts).
- Produces: `EvidenceRow.expiresAt: Date`; store `setExpiry(id: string, at: Date): Promise<void>`, `listExpired(before: Date, limit: number): Promise<EvidenceRow[]>`, `lastChunkAt(evidenceId: string): Promise<Date | null>`.
- Produces: `createEvidence(store, vault, p, now = new Date())` — `expiresAt = now + 90d`.
- Produces: `extendEvidence(store, vault, id, now = new Date()): Promise<{ ok: true; expiresAt: string } | Fail>`.
- Produces: `purgeExpired(store, now = new Date(), limit = 200): Promise<{ deleted: number; skippedActive: number }>` — har biri uchun mavjud `deleteEvidence` mantig'i (bloblar, qatorlar, seyf hajmi).
- Produces: `listEvidence` element += `expiresAt: string`; GET `/api/huquq/evidence` → `{ items, vault: { bytes: number; maxBytes: number } }`.
- Produces: `POST /api/huquq/evidence/[id]/extend` (seyf auth) → `{ expiresAt }`; `GET /api/cron/huquq-evidence-expire` (Vercel cron yoki `Bearer CRON_SECRET`, mavjud cron naqshi) → `{ deleted, skippedActive }`, jadval `"45 2 * * *"`.

- [ ] **Step 1: Failing testlar** (`describe("saqlash muddati")`):
  - `createEvidence` → `(await store.getEvidence(id)).expiresAt` = `now + 90 kun` (ms aniq).
  - `extendEvidence`: yaratish `t0`, `now = t0 + 10d` → 1-bosish `t0 + 180d`; 2-bosish (shu `now`) → `t0 + 190d` (= `now + 180d`, chegara); 3-bosish → hamon `t0 + 190d`.
  - Muddati o'tgan dalilni uzaytirish (`now = expiresAt + 1d`) → `now + 90d`.
  - Boshqa seyf dalilini uzaytirish → `NOT_FOUND`.
  - `purgeExpired`: muddati o'tgan + oxirgi bo'lak 1 soat oldin → o'chadi, bloblari o'chadi, `vault.bytes` kamayadi; muddati o'tgan + oxirgi bo'lak 5 daqiqa oldin → qoladi (`skippedActive: 1`); muddati o'tmagan → qoladi.
- [ ] **Step 2:** `npx vitest run src/lib/huquq-evidence-service.test.ts` → FAIL (funksiyalar yo'q).
- [ ] **Step 3:** Implementatsiya (yuqoridagi interfeyslar). Prisma `listExpired`: `where: { expiresAt: { lt: before } }, take: limit`; `lastChunkAt`: `huquqEvidenceChunk.findFirst({ where:{evidenceId}, orderBy:{seq:"desc"}, select:{receivedAt:true} })`.
- [ ] **Step 4:** Testlar PASS + butun huquq testlari (`npx vitest run src/lib/huquq`) PASS; `npx tsc --noEmit` huquq fayllarida xatosiz.
- [ ] **Step 5: DB:** `.env.local` DATABASE_URL bilan migratsiya: avval ustunni `DEFAULT now()` bilan qo'shib mavjud qatorlarni `UPDATE "HuquqEvidence" SET "expiresAt" = "createdAt" + interval '90 days'` bilan to'ldirish, so'ng sxemada default'siz `expiresAt DateTime` → `npx prisma db push` (ma'lumot yo'qolmasligi kerak; `--accept-data-loss` ISHLATMA). Prod'da `SELECT count(*) ... WHERE "expiresAt" IS NULL` = 0 tekshir.
- [ ] **Step 6:** Commit + push; deploy'dan keyin prod smoke: yangi test seyf → dalil → GET (`expiresAt`, `vault.maxBytes`) → extend → seyfni o'chirish.

### Task 2: Mobil — muddat va joy UI, uzaytirish, o'chirishda qayta tasdiq

**Files (Huquqim):**
- Create: `src/vault/retention.ts`
- Modify: `src/vault/api.ts` (`list`, `extend`), `src/vault/store.ts` (`confirmOwner`), `src/app/seyf/index.tsx`, `src/app/seyf/[id].tsx`, `src/components/vault/LegalNote.tsx`, `src/i18n/uz.ts`
- Test: `src/vault/retention.test.ts`, `src/vault/store.test.ts`

**Interfaces:**
- Consumes: Task 1 GET/extend javoblari.
- Produces: `EvidenceItem.expiresAt: string`; `vaultApi(v).list(): Promise<{ items: EvidenceItem[]; vault: { bytes: number; maxBytes: number } }>` (barcha chaqiruvchilar yangilanadi); `vaultApi(v).extend(id): Promise<{ expiresAt: string }>`.
- Produces (`retention.ts`): `daysLeft(expiresAt: string, now: Date): number` (ceil, min 0); `nearestExpiry(items: EvidenceItem[]): EvidenceItem | null`; `canExtend(expiresAt: string, now: Date): boolean` (`expiresAt < now + 180d - 1 kun`); `minutesLeft(bytes: number, maxBytes: number, bitsPerSec: number): number` (floor); `lowSpace(bytes: number, maxBytes: number): boolean` (bo'sh < 10%); `RETENTION_SOON_DAYS = 7`.
- Produces (`store.ts`): `confirmOwner(prompt: string): Promise<boolean>` — `LocalAuthentication.authenticateAsync({ promptMessage, disableDeviceFallback: false })`; qurilmada hech qanday qulf yo'q bo'lsa `uiAlert` tasdiq dialogi natijasi.

- [ ] **Step 1: Failing testlar:** `daysLeft("2026-12-11T10:00Z", 2026-12-04T09:00Z) === 8`, o'tgan sana → 0; `canExtend` now+90d → true, now+180d → false; `minutesLeft(0, 1 GB, 1_600_000) === 89`; `lowSpace(0.91 GB, 1 GB) === true`, `0.5 GB → false`; `nearestExpiry` eng kichik `expiresAt`; `confirmOwner` — mock `authenticateAsync` `{success:false}` → `false`.
- [ ] **Step 2:** `npx jest src/vault/retention.test.ts src/vault/store.test.ts` → FAIL.
- [ ] **Step 3:** Implementatsiya; `npx expo install expo-local-authentication`. Ro'yxat: har qatorda "N kun qoldi" (≤ 7 → ogohlantirish rangi), tepada eng yaqin muddat kartasi va "Seyfda ~N daqiqa video joyi qoldi" (M bitrate bilan). `[id]`: "Uzaytirish" tugmasi (`canExtend` false → o'chiq + izoh `seyf.extendCap`), o'chirish oldidan `confirmOwner` (false → hech narsa). `LegalNote`ga muddat qatori (spec matni: "Yozuvlar 90 kun saqlanadi, keyin serverdan butunlay o'chiriladi. Kerakli yozuv muddatini uzaytirishingiz mumkin."). Yangi `seyf.*` kalitlari.
- [ ] **Step 4:** Testlar PASS; butun `npx jest` PASS; `npx tsc --noEmit` toza.
- [ ] **Step 5:** Commit.

### Task 3: Mobil — muddat eslatmasi (lokal bildirishnoma)

**Files:** Create `src/vault/reminders.ts`; Modify `src/app/seyf/index.tsx` (ro'yxat yuklangach chaqirish), `src/safety/quickExit.ts`; Test `src/vault/reminders.test.ts`, `src/safety/quickExit.test.ts`.

**Interfaces:**
- Consumes: `EvidenceItem.expiresAt`, `RETENTION_SOON_DAYS`.
- Produces: `syncExpiryReminders(items: EvidenceItem[], now: Date): Promise<void>` — `huquq-exp-` identifikatorli barcha rejalashtirilganlarni bekor qiladi, so'ng `expiresAt - 7d > now` bo'lgan har yozuvga bitta (`identifier: "huquq-exp-" + id`, trigger DATE); `cancelExpiryReminders(): Promise<void>`. Bildirishnoma ruxsati yo'q bo'lsa jim qaytadi.

- [ ] **Step 1: Failing testlar** (`expo-notifications` mock): 2 yozuv (biri 20 kun, biri 3 kun qolgan) → faqat bittasi rejalashtiriladi, sana = `expiresAt - 7d`, matnda yozuv ID/mazmun yo'q (matn Global Constraints'dagi aynan qator); qayta chaqiruv avvalgilarini bekor qiladi; `beginExit` `cancelExpiryReminders`ni chaqiradi.
- [ ] **Step 2:** `npx jest src/vault/reminders.test.ts src/safety/quickExit.test.ts` → FAIL.
- [ ] **Step 3:** `npx expo install expo-notifications`; implementatsiya; `quickExit` zanjiriga `cancelExpiryReminders()` (xato yutiladi, chiqishni to'xtatmaydi).
- [ ] **Step 4:** PASS + butun `npx jest`.
- [ ] **Step 5:** Commit.

### Task 4: Native — video yozuvchi, avtomatik daraja, kamera almashtirish, seyf to'lishi

**Files:**
- Create: `modules/huquq-evidence/android/src/main/java/uz/forhumo/huquqevidence/TierPolicy.kt`
- Create: `.../VideoCapture.kt` (Camera2 sessiya + MediaRecorder + persistent surface + preview surface ulash/uzish)
- Modify: `.../RecorderService.kt` (video rejim, daraja nazorati, kamera almashtirish, QUOTA), `.../UploadQueue.kt` (507 → `quotaFull`, `backlogSince` kuzatuvi), `.../HuquqEvidenceModule.kt`, `modules/huquq-evidence/index.ts`, `modules/huquq-evidence/android/src/main/AndroidManifest.xml`, `src/vault/recorder.ts`
- Test: `src/vault/recorder.test.ts` (JS o'ram)

**Interfaces:**
- Produces (Kotlin): `enum class Tier { L, M, H }`; `object TierPolicy { fun next(cur: Tier, backlog: Int, backlogGrowingMs: Long, idleMs: Long, sinceSwitchMs: Long, uploadsStalled: Boolean, lowSpace: Boolean, supported: Set<Tier>): Tier }` — qoidalar (aynan shu tartibda): `lowSpace || uploadsStalled` → `L`; `sinceSwitchMs < 30_000` → `cur`; `backlog > 4 || backlogGrowingMs >= 10_000` → bir pog'ona past; `backlog <= 1 && idleMs >= 30_000` → bir pog'ona yuqori; aks holda `cur`. Natija `supported` ichida bo'lishi shart (bo'lmasa eng yaqin qo'llanadigani).
- Produces (JS `HuquqEvidenceModule`): `startVideo(o: { evidenceId; dataKeyB64; apiBase; vaultId; vaultAuth; notifTitle; notifText; facing: "back" | "front"; lowSpace: boolean }): Promise<void>`; `switchCamera(): void`; `RecorderStatus` += `kind: "audio" | "video" | null`, `tier: "L" | "M" | "H" | null`, `facing: "back" | "front" | null`, `quotaFull: boolean`; `requestCameraPermissions(): Promise<{ granted: boolean }>` (CAMERA + RECORD_AUDIO).
- Produces (`recorder.ts`): `recorder.startVideo(o: { evidenceId; dataKeyB64; vaultId; vaultAuth; facing; lowSpace })`, `recorder.switchCamera()`, `recorder.requestCameraPermissions()`.
- Xatolar: kamera band/uzildi → `lastError = "CAMERA"`, enkoder → `"REC_<n>"`, 507 → `quotaFull = true` + yozuv to'xtaydi (`lastError = "QUOTA"`). Har holda `recording = false`.

- [ ] **Step 1: Failing JS testlar** (`recorder.test.ts`, native mock): `startVideo` native'ga `notifText: "Huquqim ishlamoqda"`, `apiBase`, `facing`, `lowSpace` bilan boradi; modul yo'q → `UNAVAILABLE`; `requestCameraPermissions` modul yo'q → `false`.
- [ ] **Step 2:** `npx jest src/vault/recorder.test.ts` → FAIL.
- [ ] **Step 3:** Kotlin:
  - Manifest: `CAMERA`, `FOREGROUND_SERVICE_CAMERA`; service `foregroundServiceType="camera|microphone|dataSync"`. Video yozish `startForeground` turi `CAMERA | MICROPHONE` (API 30+).
  - `VideoCapture`: Camera2 `CameraDevice` + `MediaRecorder` (`VideoSource.SURFACE`, `AudioSource.MIC`, MPEG_4, H264, AAC, `setInputSurface(persistent)`), preview yuzasi ixtiyoriy (`attachPreview(Surface?)` sessiyani qayta sozlaydi, yozuv to'xtamaydi). Bo'laklash 4a kabi `setMaxFileSize(min(900_000, tierBytesPer2_5s))` + `setNextOutputFile`, har yopilgan bo'lak mavjud `sealAsync`.
  - Daraja nazorati: har 1 s `TierPolicy.next(...)`; o'zgarsa joriy bo'lak yopiladi, MediaRecorder yangi parametr bilan qayta tayyorlanadi, `seq` uzluksiz davom etadi. `switchCamera()` ham shu qayta ishga tushirish yo'li.
  - `uploadsStalled` = navbatda bo'lak bor va 15 s davomida birorta ham muvaffaqiyatli PUT yo'q.
  - Kotlin local test infratuzilmasi yo'q (4a ruling): `TierPolicy` sof funksiya, qurilmada Task 8 ro'yxati bilan tekshiriladi — ledger'ga `Ruling:` yoz.
- [ ] **Step 4:** JS testlar PASS; `npx jest` PASS; `npx tsc --noEmit` toza. Native kompilyatsiya Task 8'dagi EAS build'da.
- [ ] **Step 5:** Commit.

### Task 5: Native — preview ko'rinishi, qora ekran, video qismlarini deshifrlash

**Files:**
- Create: `.../HuquqCameraView.kt` (Expo native View: `TextureView`, yuzani `RecorderService`ga `attachPreview` qiladi; yo'qolganda `attachPreview(null)`)
- Create: `.../VideoParts.kt`
- Modify: `.../HuquqEvidenceModule.kt` (View ro'yxatdan o'tkazish, `setDim`, `decryptVideoParts`), `modules/huquq-evidence/index.ts`, `src/vault/recorder.ts`
- Create: `src/components/vault/CameraPreview.tsx` (`requireNativeViewManager("HuquqEvidence")` o'rami; modul yo'q → qora `View`)
- Test: `src/vault/recorder.test.ts`

**Interfaces:**
- Produces: `setDim(on: boolean): void` — `on`: oyna yorqinligi 0.01, tizim panellari yashirin (immersive), `FLAG_KEEP_SCREEN_ON` o'chiq; `off`: asl holat.
- Produces: `decryptVideoParts(o: { dataKeyB64: string; evidenceId: string; inPaths: string[]; firstSeq: number; outDir: string }): Promise<{ parts: { path: string; startSeq: number; endSeq: number; width: number; height: number }[] }>` — har bo'lak deshifrlanadi (aad `evidenceId:seq`, mos kelmasa `TAMPERED`), `MediaExtractor` bilan video format (mime, kenglik, balandlik) o'qiladi; ketma-ket bir xil formatlilar mavjud `Concat.mux` bilan bitta `part-<startSeq>.mp4`ga; ochiq oraliq fayllar darhol o'chadi.
- Produces (`recorder.ts`): `recorder.setDim(on)`, `recorder.decryptVideoParts(o)`.

- [ ] **Step 1: Failing JS test:** `decryptVideoParts` modul yo'q → `UNAVAILABLE`; `setDim` modul yo'q → xatosiz no-op.
- [ ] **Step 2:** `npx jest src/vault/recorder.test.ts` → FAIL.
- [ ] **Step 3:** Implementatsiya (yuqoridagi interfeys).
- [ ] **Step 4:** PASS + `npx jest` + `npx tsc --noEmit`.
- [ ] **Step 5:** Commit.

### Task 6: Mobil — video oqimi va ko'rish mantig'i

**Files:** Modify `src/vault/evidence.ts`; Test `src/vault/evidence.test.ts`.

**Interfaces:**
- Consumes: Task 4 `recorder.startVideo`, Task 5 `recorder.decryptVideoParts`.
- Produces: `EvidenceDeps` += `startVideo: (o: { evidenceId; dataKeyB64; vaultId; vaultAuth; facing: "back" | "front"; lowSpace: boolean }) => Promise<void>`, `decryptParts: (o) => Promise<{ parts: VideoPart[] }>`.
- Produces: `type VideoPart = { path: string; startSeq: number; endSeq: number; width: number; height: number }`; `startVideoEvidence(vault, o: { facing; lowSpace }, deps?): Promise<{ evidenceId: string }>` (4a `startAudioEvidence` bilan bir xil kalit/meta qoidasi, `kind: "video"`); `prepareWatch(vault, item, deps?): Promise<{ parts: VideoPart[]; chain: { ok: boolean; brokenAt: number | null } }>` (`prepareListen` kabi yuklash + sha256 tekshiruvi + `TamperedError`); `switchPoints(parts: VideoPart[], receipts: Receipt[]): { at: string; seq: number }[]` — har qism boshidagi (birinchisidan tashqari) bo'lak kvitansiyasining `receivedAt`i.

- [ ] **Step 1: Failing testlar:** `startVideoEvidence` → POST body `kind: "video"`, ochiq dataKey/joylashuv body'da yo'q, `startVideo` `facing`/`lowSpace` bilan chaqiriladi; server rad etsa yozuv boshlanmaydi; `prepareWatch` buzilgan bayt → `TamperedError(seq)`, `decryptParts` chaqirilmaydi; `switchPoints([p0(0-3), p1(4-9)], rs)` → `[{ seq: 4, at: rs[4].receivedAt }]`, bitta qism → `[]`.
- [ ] **Step 2:** `npx jest src/vault/evidence.test.ts` → FAIL.
- [ ] **Step 3:** Implementatsiya; umumiy qismni (`createSealedEvidence(kind)`, `downloadVerified(item)`) audio bilan bo'lishib, takror yozma.
- [ ] **Step 4:** PASS + `npx jest`.
- [ ] **Step 5:** Commit.

### Task 7: Mobil — yozish ekrani, "Yashirish", ko'ruvchi

**Files:**
- Create: `src/app/seyf/video.tsx`, `src/components/vault/HideOverlay.tsx`, `src/components/vault/VideoPlayer.tsx`
- Modify: `src/app/(tabs)/index.tsx` (Yashirin kamera plitkasi → `/seyf/video`), `src/app/seyf/yangi.tsx` (`next=video`), `src/app/seyf/[id].tsx` (video turi), `src/i18n/uz.ts`
- Test: `src/components/vault/HideOverlay.test.tsx`

**Interfaces:**
- Consumes: Task 2 `lowSpace`/`minutesLeft`/list `vault`, Task 4–6 funksiyalari, mavjud `LegalNote`, `Watermark`, `useRecorderStatus`, `uiAlert`.
- Produces: `<HideOverlay visible onExit />` — to'liq qora, oddiy teginishlarni yutadi; `onExit` faqat ≥ 2 barmoq 2000 ms uzluksiz bosib turilganda (bitta barmoq yoki 2 s dan oldin qo'yib yuborish → yo'q). Ko'rinayotganda `recorder.setDim(true)`, yopilganda `false`.
- Produces: `<VideoPlayer parts={VideoPart[]} />` — `expo-video`, qismlar ketma-ket avtomatik; vaqt chizig'ida qism chegaralari.

- [ ] **Step 1: Failing testlar** (`HideOverlay.test.tsx`, jest fake timers): 2 barmoq 2000 ms → `onExit` 1 marta; 2 barmoq 1500 ms + qo'yib yuborish → chaqirilmaydi; 1 barmoq 3000 ms → chaqirilmaydi; mount → `setDim(true)`, unmount → `setDim(false)`.
- [ ] **Step 2:** `npx jest src/components/vault/HideOverlay.test.tsx` → FAIL.
- [ ] **Step 3:** Implementatsiya. `npx expo install expo-video`.
  - `video.tsx`: seyf yo'q → `/seyf/yangi?next=video`; ilk marta `LegalNote` (muddat qatori bilan); `requestCameraPermissions` rad → sozlamalarga o'tish holati; to'liq ekran `CameraPreview`, taymer, yozish/to'xtatish, kamera almashtirish, "Yashirish", "Serverga muhrlandi: u / r", oflayn banner, "~N daqiqa joy qoldi"; `setSecure(true)`; `status.quotaFull` → `seyf.vaultFull`, boshqa `lastError` → `seyf.recBroken`; yozish ko'rinishi va To'xtatish seyf qulflangan bo'lsa ham ko'rinadi (4a qoidasi). Qora ekrandan to'xtatish tugmasi yo'q.
  - `[id].tsx` video: `prepareWatch` → `VideoPlayer`, `Watermark`, muhr kartasiga `switchPoints` ("HH:MM:SS — sifat yoki kamera almashdi").
- [ ] **Step 4:** PASS + `npx jest` + `npx tsc --noEmit`.
- [ ] **Step 5:** Commit.

### Task 8: APK 1.3.0 va qurilmada tekshiruv

**Files:** Modify `app.json` (version `1.3.0`, `expo-video`/`expo-notifications` plaginlari, kamera ruxsat matni: "Huquqim maxfiy video dalil yozish uchun kameradan foydalanadi. Yozuv shifrlanadi va faqat sizga ochiladi.").

- [ ] **Step 1:** `npx jest` + `npx tsc --noEmit` toza.
- [ ] **Step 2:** `npx -y eas-cli@latest build --profile preview --platform android --non-interactive --no-wait` → build FINISHED (Kotlin kompilyatsiyasi shu yerda tekshiriladi; xato bo'lsa tuzatib qayta).
- [ ] **Step 3:** Commit; founderga APK havolasi va qurilma tekshiruv ro'yxati:
  1. Video yozish → bo'laklar yuborilmoqda; ko'rish → tasvir+ovoz, suv belgisi, skrinshot bloklangan.
  2. Wi-Fi'da ~1 daq → daraja ko'tariladi (H); mobil internet cheklanganda → pasayadi; muhr kartasida almashish nuqtalari.
  3. Internet o'chiq yozish → davom etadi, internet qaytgach yetib boradi.
  4. "Yashirish" → qora ekran, cho'ntakda teginish chiqarmaydi, 2 barmoq 2 s → qaytadi; quvvat tugmasi bilan ekran o'chiq → yozuv davom etadi.
  5. Kamera almashtirish yozish paytida.
  6. "N kun qoldi", "Uzaytirish", o'chirishda barmoq izi; tezkor chiqish yozish paytida.
