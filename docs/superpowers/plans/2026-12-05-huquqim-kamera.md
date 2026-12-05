# Huquqim o'z kamera ekrani — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Tezkor xabardagi "Kamera" tizim kamerasi o'rniga Huquqim dizaynidagi o'z ekranni (rasm/video, 60 s aylana, preview "Qayta olish / Tayyor", ovozli video) ochadi.

**Architecture:** Yangi `src/app/kamera.tsx` route (expo-camera `CameraView`). `media.ts` dagi `capturePhoto/recordVideo` endi `cameraBridge.openCamera(mode)` orqali ekranni ochib, natijani `PickResult` promise sifatida kutadi — `tezkor.tsx` o'zgarmaydi. Sof mantiq (taymer formati, aylana ulushi, bridge) alohida faylda va unit-testda.

**Tech Stack:** Expo SDK 58, expo-router, expo-camera (yangi), expo-video (bor), react-native-svg (bor), lucide-react-native, jest + test-renderer.

**Spec:** `C:\Users\abduv\Desktop\ForHumo.uz\docs\superpowers\specs\2026-12-05-huquqim-kamera-design.md`

Repo: `C:\Users\abduv\Desktop\Huquqim` (main, remote yo'q). Test: `npx jest`. TS: `npx tsc --noEmit`.

## Global Constraints
- UI matni faqat `src/i18n/uz.ts` orqali, toza lotin o'zbekcha; emoji yo'q, faqat Lucide; dialog faqat `uiAlert`.
- Fayl galereyaga/umumiy papkaga tushmaydi: "Tayyor" → `keep()` → `Paths.document/tezkor`.
- Rasm: `quality: 0.85`, `exif: false`. Video: `maxDuration: 60`, ovozli; mikrofon rad etilsa `mute` bilan ovozsiz + yozuv.
- Yangi native bog'liqlik → `app.json` `version` `1.3.0` → `1.4.0` (runtimeVersion appVersion: yangi JS eski 1.3.0 APK'larga OTA bo'lmaydi).
- Routelar log yozmaydi. Commit oxiri: `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Review Focus
1. Ekran "Tayyor"siz yopilsa (X, Android orqaga, tezkor chiqish) — `openCamera` promise `canceled` bilan yechiladi, osilib qolmaydi; vaqtinchalik fayl o'chadi.
2. Ikki marta tez bosish (`openCamera` ochiq turganda yana chaqirilsa) — oldingisi `canceled` bo'ladi, ikkita ekran ochilmaydi.
3. Yozish paytida ilova fonga o'tsa / ekran yopilsa — yozish to'xtaydi, fayl tashlanmaydi (preview'ga o'tadi) yoki yopilsa o'chiriladi.
4. Kamera ruxsati rad etilgan — `{ok:false, reason:"denied"}` qaytadi, ekran qora qolmaydi.
5. 60 s chegarasi — aylana 1.0 da to'xtaydi, taymer "1:00" dan oshmaydi.

---

### Task 1: Sof mantiq + bridge

**Files:**
- Create: `src/quick/camera.ts`
- Test: `src/quick/camera.test.ts`

**Interfaces:**
- Produces:
  - `export const MAX_VIDEO_MS = 60_000;`
  - `export type CameraMode = "photo" | "video";`
  - `formatElapsed(ms: number): string` — `"m:ss"`, manfiy→`"0:00"`, `MAX_VIDEO_MS`dan oshsa `"1:00"`.
  - `ringProgress(ms: number): number` — `ms / MAX_VIDEO_MS`, [0,1] oralig'iga qisilgan.
  - `openCamera(mode: CameraMode, nav: (path: string) => void): Promise<PickResult>` — `nav("/kamera?mode=" + mode)` chaqiradi; oldingi kutilayotgan bo'lsa uni `{ok:false, reason:"canceled"}` bilan yechadi.
  - `finishCamera(r: PickResult): void` — kutilayotganni yechadi (yo'q bo'lsa jim).
  - `PickResult` `media.ts`dan import (sikl bo'lmasligi uchun `media.ts`dagi type'ni shu faylga ko'chirib, `media.ts` qayta eksport qiladi).

- [ ] **Step 1: Failing testlar**

```ts
test("formatElapsed", () => {
  expect(formatElapsed(0)).toBe("0:00");
  expect(formatElapsed(37_400)).toBe("0:37");
  expect(formatElapsed(-5)).toBe("0:00");
  expect(formatElapsed(75_000)).toBe("1:00");
});
test("ringProgress qisiladi", () => {
  expect(ringProgress(30_000)).toBe(0.5);
  expect(ringProgress(-1)).toBe(0);
  expect(ringProgress(90_000)).toBe(1);
});
test("openCamera → finishCamera natijani qaytaradi", async () => {
  const nav = jest.fn();
  const p = openCamera("video", nav);
  expect(nav).toHaveBeenCalledWith("/kamera?mode=video");
  finishCamera({ ok: true, attachment: { uri: "doc/tezkor/a.mp4", kind: "video" } });
  await expect(p).resolves.toEqual({ ok: true, attachment: { uri: "doc/tezkor/a.mp4", kind: "video" } });
});
test("ikkinchi openCamera oldingisini canceled qiladi", async () => {
  const a = openCamera("photo", () => {});
  const b = openCamera("photo", () => {});
  await expect(a).resolves.toEqual({ ok: false, reason: "canceled" });
  finishCamera({ ok: false, reason: "canceled" });
  await expect(b).resolves.toEqual({ ok: false, reason: "canceled" });
});
test("kutilayotgan yo'q bo'lsa finishCamera jim", () => {
  expect(() => finishCamera({ ok: false, reason: "canceled" })).not.toThrow();
});
```

- [ ] **Step 2:** `npx jest src/quick/camera.test.ts` → FAIL (modul yo'q).
- [ ] **Step 3:** `src/quick/camera.ts` ni yoz (modul darajasidagi bitta `pending` resolver).
- [ ] **Step 4:** `npx jest src/quick/camera.test.ts` → PASS.
- [ ] **Step 5:** Commit `feat(kamera): taymer/aylana mantiqi va ekran ko'prigi`.

### Task 2: media.ts ni o'z kameraga ulash

**Files:**
- Modify: `src/quick/media.ts` (`capturePhoto`, `recordVideo`, `clearQuickMedia`, yangi `acceptCaptured`, `discardCaptured`)
- Test: `src/quick/media.test.ts`

**Interfaces:**
- Consumes: `openCamera`, `CameraMode`, `PickResult` (Task 1).
- Produces:
  - `capturePhoto(nav?: (p: string) => void): Promise<PickResult>` / `recordVideo(nav?)` — `nav` default `router.push` (`expo-router`). Ruxsat tekshiruvi ekranga ko'chadi (ekran rad etilsa `finishCamera({ok:false, reason:"denied"})`).
  - `acceptCaptured(uri: string, kind: Attachment["kind"]): Promise<Attachment>` — mavjud `keep()` ni eksport qiluvchi o'rovchi.
  - `discardCaptured(uri: string): void` — `dropFile`.
  - `LIB_CACHES` ga `"Camera"` qo'shiladi (expo-camera `cache/Camera` ga yozadi).
- `expo-image-picker` faqat galereya uchun qoladi.

- [ ] **Step 1: Testlarni yangila**
  - eski "kamera: asl kesh fayli..." testi `acceptCaptured("cache/Camera/a.jpg","image")` bilan: `events` = `["copied:cache/Camera/a.jpg->doc","deleted:cache/Camera/a.jpg"]`.
  - `capturePhoto(nav)` → `nav` `"/kamera?mode=photo"` bilan chaqirildi; `finishCamera(x)` dan keyin `x` qaytadi. `recordVideo(nav)` → `"/kamera?mode=video"`.
  - `clearQuickMedia()` → `deleted` ichida `"Camera"`.
  - `discardCaptured("cache/Camera/b.mp4")` → `events` = `["deleted:cache/Camera/b.mp4"]`.
  - `jest.mock("expo-router", () => ({ router: { push: jest.fn() } }))`.
- [ ] **Step 2:** `npx jest src/quick/media.test.ts` → FAIL.
- [ ] **Step 3:** O'zgarishlarni amalga oshir.
- [ ] **Step 4:** `npx jest src/quick` → PASS. `tezkor.tsx` dagi chaqiruvlar argumentsiz ishlaydi (tsc).
- [ ] **Step 5:** Commit `feat(kamera): tezkor media o'z kamera ekraniga ulandi`.

### Task 3: Kamera ekrani + konfiguratsiya

**Files:**
- Create: `src/app/kamera.tsx`, `src/components/camera/RecordRing.tsx`
- Modify: `package.json` (`npx expo install expo-camera`), `app.json` (plugin + version), `src/i18n/uz.ts`, `src/config/appConfig.test.ts`
- Test: `src/components/camera/RecordRing.test.tsx`, `src/config/appConfig.test.ts`

**Interfaces:**
- Consumes: `formatElapsed`, `ringProgress`, `MAX_VIDEO_MS`, `finishCamera`, `CameraMode` (Task 1); `acceptCaptured`, `discardCaptured` (Task 2).
- `RecordRing({ progress: number, size: number })` — react-native-svg Circle, `strokeDashoffset = C * (1 - progress)`, rang `T` tokenlaridan (qizil/accent).
- app.json plugin: `["expo-camera", { "cameraPermission": "Huquqim tezkor xabar uchun rasm va video olishga kameradan foydalanadi.", "microphonePermission": "Huquqim video ovozini yozish uchun mikrofondan foydalanadi.", "recordAudioAndroid": true }]`; `version: "1.4.0"`.
- i18n kalitlari (aniq matn):
  - `"cam.retake": "Qayta olish"`, `"cam.done": "Tayyor"`, `"cam.noMic": "Mikrofonga ruxsat yo‘q — video ovozsiz yoziladi"`, `"cam.close": "Yopish"`, `"cam.flip": "Kamerani almashtirish"`, `"cam.flash": "Chiroq"`, `"cam.error": "Kamera ishlamadi. Qaytadan urinib ko‘ring."`.

Ekran xatti-harakati (`kamera.tsx`, `useLocalSearchParams<{mode}>`):
- Mount: `useCameraPermissions` — rad etilsa `finishCamera({ok:false, reason:"denied"})` + `router.back()`.
- Rasm: `takePictureAsync({ quality: 0.85, exif: false })` → preview (Image).
- Video: `CameraView mode="video"`; birinchi yozishdan oldin `requestMicrophonePermissionsAsync()`; rad → `mute` + `cam.noMic` yozuvi. `recordAsync({ maxDuration: 60 })`; tugma qayta bosilsa `stopRecording()`. Taymer 250 ms interval bilan `formatElapsed`/`ringProgress`.
- Flash: rasmda `flash="on|off"`, videoda `enableTorch`. Flip: `facing` back↔front (yozish paytida o'chirilgan).
- Preview: video — `expo-video` `useVideoPlayer` + `VideoView`. "Qayta olish" → `discardCaptured(uri)` → kamera. "Tayyor" → `acceptCaptured` → `finishCamera({ok:true, attachment})` → `router.back()`.
- Unmount / X / Android orqaga (`Tayyor`siz): yozilayotgan bo'lsa `stopRecording()`, olingan fayl `discardCaptured`, `finishCamera({ok:false, reason:"canceled"})`.
- AppState `background` yozish paytida → `stopRecording()` (fayl preview'ga o'tadi).
- Xato (takePicture/recordAsync throw) → `uiAlert(tr("cam.error"))`, kamera holatiga qaytish.

- [ ] **Step 1: Failing testlar**
  - `appConfig.test.ts`: plugins ichida `expo-camera` va `recordAudioAndroid: true`; `version === "1.4.0"`.
  - `RecordRing.test.tsx`: `progress={0.5} size={80}` → Circle `strokeDashoffset` ≈ `C/2` (C = 2π·r); `progress={0}` → `C`.
- [ ] **Step 2:** `npx jest src/config src/components/camera` → FAIL.
- [ ] **Step 3:** `npx expo install expo-camera`; app.json, i18n, `RecordRing`, `kamera.tsx` ni yoz.
- [ ] **Step 4:** `npx jest` (to'liq) → PASS; `npx tsc --noEmit` → 0 xato.
- [ ] **Step 5:** Commit `feat(kamera): Huquqim dizaynidagi kamera ekrani (rasm/video, 60 s aylana, preview)`.

### Task 4: APK va qurilmada tekshiruv

- [ ] **Step 1:** `npx -y eas-cli@latest build --profile preview --platform android --non-interactive --no-wait` (bepul navbat) va build tugashini fon tsiklida kut.
- [ ] **Step 2:** Founderga APK havolasi + qisqa tekshiruv yo'li: rasm (flash, flip, qayta olish, tayyor), video (aylana, 60 s avto-to'xtash, ovoz bor, mikrofon rad → ovozsiz yozuv), X/orqaga bekor, tezkor chiqishdan keyin fayl yo'q, galereyada fayl ko'rinmaydi.
- [ ] **Step 3:** Natija bo'yicha tuzatishlar; memory `forhumo-huquq-app.md` yangilanadi.
