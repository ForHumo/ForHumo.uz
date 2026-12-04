# Huquqim 4a: Dalil seyfi + maxfiy audio — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Fuqaro 12 so'zli tiklash kodi bilan akkauntsiz seyf ochadi, maxfiy audio yozadi; yozuv ~3 soniyalik bo'laklar bo'lib qurilmada shifrlanadi va darhol serverga ketadi (telefon tortib olinsa ham saqlanadi), server har bo'lakka imzolangan vaqt kvitansiyasi beradi, yozuvni faqat ilova ichida (skrinshot bloki + suv belgisi) eshitish mumkin.

**Architecture:** Yozish, bo'laklarni shifrlash va serverga yuborish — Android native modul `huquq-evidence` ichidagi foreground service'da (ekran qulflansa yoki JS to'xtasa ham ishlaydi). JS tomoni: tiklash kodi, kalitlar (pure JS, audited `@scure/@noble`), seyf ekranlari. Backend `/api/huquq/evidence/*` zero-knowledge `EvidenceStore` (Prisma qatorlari + Vercel Blob baytlari): faqat shifrlangan bo'laklar, hash'lar va o'lchamlarni ko'radi.

**Tech Stack:** Backend: Next 15, Prisma, `@vercel/blob`, `node:crypto` (Ed25519), vitest. Mobil: Expo SDK 58, Kotlin Expo module (MediaRecorder AAC + `setNextOutputFile`, `javax.crypto` AES-GCM, `HttpURLConnection`, MediaExtractor/MediaMuxer), `@scure/bip39`, `@noble/hashes`, `@noble/ciphers`, `expo-secure-store` (`requireAuthentication`), `expo-audio`, `expo-build-properties`, jest-expo.

**Spec:** `docs/superpowers/specs/2026-12-03-huquqim-design.md` (§5 "Muhrlangan dalil", §5a dalil qatorlari, §6 maxfiylik qatlamlari, §7 xavflar, §8 quruvchi qarorlari). 4a/4b bo'linishini founder 2026-12-04 tasdiqlagan: 4a = seyf + audio, 4b = video + "Yashirish" (qora ekran) + video ko'rish.

## Global Constraints
- Faqat lotin o'zbekcha UI, emoji yo'q (Lucide), native Alert yo'q (`uiAlert`). Kamera/yozish ekrani qorong'i `#0B0C0E`, hash va kodlar JetBrains Mono.
- Dalil galereyaga va ochiq fayl tizimiga tushmaydi; v1'da eksport/ulashish YO'Q (§5a).
- Bizda kalit nusxasi yo'q: server faqat `vaultId`, `SHA-256(vaultAuth)`, o'ralgan (wrapped) ma'lumot kalitlari va shifrlangan meta'ni saqlaydi.
- Route'larda `console.*` va ortiqcha log yo'q; javoblar `Cache-Control: no-store`.
- Tiklash faqat 12 so'z orqali; serverda akkaunt yo'q; egasi istalgan payt o'chiradi (serverdagi bo'laklar ham).
- Tezkor chiqish seyf kalitini telefondan o'chiradi; shifrlangan dalillar serverda qoladi.
- Android-only (v1); minSdk 26.
- Kamera yoki mikrofon birinchi ochilganda qisqa qonuniy eslatma (§7).

## Kalit sxemasi (barcha tasklar uchun yagona)
- `mnemonic` = BIP39 inglizcha ro'yxat, 12 so'z (128 bit + checksum).
- `seed = HKDF-SHA256(ikm = mnemonicToEntropy(m), salt = "huquqim-vault-v1", info = "seed", 32)`.
- `vaultId = hex(HKDF(seed, salt = "", info = "vault-id", 16))` (32 hex belgi).
- `vaultAuth = base64url(HKDF(seed, "", "vault-auth", 32))` — serverga sarlavhada ketadi; server `sha256(vaultAuth)` saqlaydi.
- `wrapKey = HKDF(seed, "", "wrap", 32)` — qurilmadan chiqmaydi.
- Har dalil uchun tasodifiy 32 baytli `dataKey`. `wrappedKey = AES-256-GCM(wrapKey, nonce12, dataKey, aad = evidenceId)`; `meta` (boshlanish vaqti, joylashuv, davomiylik) xuddi shunday `dataKey` bilan, `aad = evidenceId + ":meta"`. Format: `base64(nonce ‖ ciphertext ‖ tag)`.
- Bo'lak fayli formati (native): `nonce(12) ‖ ciphertext ‖ tag(16)`, AES-256-GCM, `aad = "${evidenceId}:${seq}"` (UTF-8), `seq` 0 dan.
- Qurilmada saqlanadi: SecureStore `huquq.vaultseed` = base64(seed), `requireAuthentication: true`; biometrik yoki ekran qulfi yo'q bo'lsa `requireAuthentication: false` + ogohlantirish kartasi.

## Rulings (quruvchi qarorlari, founder ko'rib chiqadi)
- Kvitansiyalar server qatorida ochiq saqlanadi (spec: "dalil bilan birga shifrlangan"). Sabab: ular faqat hash/vaqt/imzo — server buni baribir biladi; yangi telefonda tiklash uchun kerak. Xato bo'lsa narxi: yo'q (maxfiylik o'zgarmaydi).
- Kvitansiya kaliti alohida env emas: `HUQUQ_RECEIPT_SECRET ?? NEXTAUTH_SECRET` dan HKDF. Sabab: Vercel env'ni bu muhitdan qo'yib bo'lmaydi. Narxi: secret almashsa yangi `keyId` — ilova eski kalitlarni `keyId` bo'yicha saqlab qoladi.
- Bo'lak chegarasi vaqt emas, hajm bo'yicha (~3 s = 24 KB, AAC 64 kbps): MediaRecorder uzluksiz keyingi faylga faqat hajm bo'yicha o'tadi (API 26+). Shu sabab minSdk 26.
- Tiklash so'zlari standart BIP39 inglizcha ro'yxati (checksum bor, xato so'zni ushlaydi); o'zbekcha ro'yxat keyin.
- "Humo AI qonuniy eslatmasi" AI chaqiruvisiz statik matn (xarajat nol, har safar bir xil to'g'ri matn).
- Tezkor chiqishda yozilib bo'lgan shifrlangan bo'laklar 2 daqiqagacha serverga yuboriladi, keyin o'chadi (telefon tortib olinsa ham dalil saqlansin).

## Review Focus
1. Ekran qulflangan yoki ilova fonda 10+ daqiqa: yozish ham, yuborish ham to'xtamaydi; qayta ochilganda status to'g'ri.
2. Internet yozish o'rtasida uziladi va qaytadi (yoki ilova o'ldirilib qayta ochiladi): navbatdagi bo'laklar tartib bilan, takrorsiz yuboriladi; kvitansiya zanjiri uzilmaydi.
3. Yozish paytida tezkor chiqish: joriy bo'lak yopiladi, shifrlangan navbat 2 daqiqagacha serverga yuborilib bo'ladi, keyin lokal fayllar va kalit o'chadi.
4. Tiklashda bitta so'z xato: checksum rad etadi; checksum'dan o'tgan lekin boshqa kod bo'lsa yangi bo'sh seyf YARATILMAYDI — "Bunday seyf topilmadi".
5. Biometrik bekor qilinadi yoki telefonda umuman yo'q: ilova qotmaydi, tushunarli xabar va qayta urinish.

---

### Task 1: Backend dalil yadrosi (pure) — kvitansiya, zanjir, cheklovlar
**Files:** Create `src/lib/huquq-evidence.ts`, `src/lib/huquq-evidence.test.ts`.

**Interfaces:**
- Produces:
  - `receiptKeyPair(secret: string): { privateKey: KeyObject; publicKeyB64: string; keyId: string }` — Ed25519 seed = `HKDF-SHA256(secret, "huquqim-receipt-v1", "ed25519", 32)`, `keyId` = publicKey SHA-256 dan birinchi 8 hex.
  - `type Receipt = { evidenceId: string; seq: number; sha256: string; size: number; receivedAt: string; prev: string | null; keyId: string; sig: string }`.
  - `receiptPayload(r: Omit<Receipt,"sig">): string` — kanonik `v1|evidenceId|seq|sha256|size|receivedAt|prev|keyId`.
  - `signReceipt(r: Omit<Receipt,"sig">, key): Receipt`, `verifyReceipt(r: Receipt, publicKeyB64: string): boolean`, `receiptHash(r: Receipt): string` (sha256 hex of payload+sig).
  - `VAULT_ID_RE = /^[0-9a-f]{32}$/`, `MAX_CHUNK_BYTES = 1_048_576` (4b video uchun ham), `VAULT_MAX_BYTES = Number(process.env.HUQUQ_VAULT_MAX_BYTES) || 1_073_741_824`, `CHUNKS_PER_DAY = 3000`.
  - `hashAuth(vaultAuth: string): string` (sha256 hex).

- [ ] **Step 1:** Testlar: bir xil secret → bir xil `publicKeyB64`; imzolangan kvitansiya `verifyReceipt` true; `seq`/`sha256`/`prev` birortasi o'zgarsa false; boshqa kalit bilan false; `receiptHash` deterministik; `VAULT_ID_RE` 31/33 belgi va katta harfni rad etadi.
- [ ] **Step 2:** `npx vitest run src/lib/huquq-evidence.test.ts` → FAIL (modul yo'q).
- [ ] **Step 3:** Implement. Ed25519 xom seed'dan: `createPrivateKey({ key: Buffer.concat([PKCS8_ED25519_PREFIX, seed]), format: "der", type: "pkcs8" })`, prefix `302e020100300506032b657004220420`.
- [ ] **Step 4:** Test → PASS.
- [ ] **Step 5:** Commit `feat(huquq): dalil kvitansiyasi (Ed25519, zanjir) yadrosi`.

### Task 2: EvidenceStore + /api/huquq/evidence/*
**Files:** Create `src/lib/huquq-evidence-store.ts` (interfeys + `memoryStore()` test uchun + `prismaBlobStore()` prod), `src/lib/huquq-evidence-service.ts` (+test — barcha biznes qoidalar shu yerda, store'ga qarshi), route'lar: `src/app/api/huquq/evidence/vault/route.ts` (POST), `src/app/api/huquq/evidence/route.ts` (GET ro'yxat, POST yaratish), `src/app/api/huquq/evidence/[id]/route.ts` (DELETE), `src/app/api/huquq/evidence/[id]/chunk/[seq]/route.ts` (PUT, GET), `src/app/api/huquq/evidence/key/route.ts` (GET public key), `src/app/api/huquq/evidence/vault/route.ts` DELETE (butun seyf). Modify `prisma/schema.prisma`, `src/lib/huquq-rate.ts` (`"vault"`: 5/kun).

**Interfaces:**
- Consumes: Task 1.
- Prisma: `HuquqVault { id String @id; authHash String; bytes BigInt @default(0); createdAt DateTime @default(now()) }`, `HuquqEvidence { id String @id @default(cuid()); vaultId String; kind String; wrappedKey String; meta String; createdAt DateTime @default(now()); @@index([vaultId]) }`, `HuquqEvidenceChunk { evidenceId String; seq Int; blobUrl String; size Int; sha256 String; receivedAt DateTime; prev String?; sig String; keyId String; @@id([evidenceId, seq]) }`, `HuquqVaultDay { key String @id; day String; count Int }` (vault bo'yicha kunlik bo'lak limiti, HMAC kalit).
- Sarlavhalar: `X-Huquq-Device` (vault yaratishda rate), `X-Vault-Id`, `X-Vault-Auth`.
- Service (Produces, mobil Task 4 shu javoblarni kutadi):
  - `openVault(store, {vaultId, auth, mode: "create"|"verify"})` → `{ok:true, created:boolean}` | `{ok:false, code:"NOT_FOUND"|"BAD_AUTH"|"BAD_INPUT"}`. `verify` rejimida yo'q seyf → NOT_FOUND (yaratmaydi).
  - `createEvidence(store, vault, {kind:"audio"|"video", wrappedKey, meta})` → `{id}`; wrappedKey/meta base64, har biri ≤ 4096 belgi.
  - `putChunk(store, vault, id, seq, bytes)` → `{ok:true, receipt}` | codes: `NOT_FOUND`, `TOO_LARGE` (> MAX_CHUNK_BYTES), `QUOTA` (vault bytes + size > VAULT_MAX_BYTES), `OUT_OF_ORDER` (seq > 0 va seq-1 yo'q), `CONFLICT` (shu seq boshqa sha256 bilan bor), `RATE`. Shu seq shu sha256 bilan bor → o'sha kvitansiya qaytadi (idempotent). `prev` = seq-1 kvitansiyasining `receiptHash`, seq 0 da null. `receivedAt` = server vaqti ISO.
  - `listEvidence(store, vault)` → `[{id, kind, wrappedKey, meta, createdAt, chunks: Receipt[]}]` (createdAt desc).
  - `getChunk(store, vault, id, seq)` → bytes | NOT_FOUND. `deleteEvidence`, `deleteVault` → blob'lar ham o'chadi, `bytes` kamayadi.
  - HTTP: 400 BAD_INPUT, 401 BAD_AUTH, 404 NOT_FOUND, 409 OUT_OF_ORDER/CONFLICT, 413 TOO_LARGE, 429 RATE, 507 QUOTA; JSON `{code}`.
- Blob: `put("huquq-ev/" + evidenceId + "/" + seq, bytes, { access: "public", addRandomSuffix: true, contentType: "application/octet-stream" })`; GET route blob'ni proxy qiladi (URL mijozga berilmaydi).

- [ ] **Step 1:** Service testlari `memoryStore()` bilan: create→verify OK; verify yo'q seyf → NOT_FOUND va seyf yaratilmagan; noto'g'ri auth → BAD_AUTH; seq 0,1,2 ketma-ket → zanjir `prev` mos va har biri `verifyReceipt` true; seq 2 dan boshlash → OUT_OF_ORDER; seq 1 qayta shu bayt → bir xil kvitansiya; seq 1 boshqa bayt → CONFLICT; kvota oshsa → QUOTA; boshqa seyfning dalili → NOT_FOUND; deleteVault → hamma bo'lak va bytes 0.
- [ ] **Step 2:** `npx vitest run src/lib/huquq-evidence-service.test.ts` → FAIL.
- [ ] **Step 3:** Implement service + memoryStore; prismaBlobStore; route'lar (analyze route naqshi; `PUT` tanasi `await req.arrayBuffer()`; `maxDuration = 30`).
- [ ] **Step 4:** Test → PASS; `npx tsc --noEmit` toza.
- [ ] **Step 5:** `DATABASE_URL=... npx prisma db push`; commit + push (Vercel avto-deploy). Prod smoke: `curl` bilan vault create → evidence → chunk 0,1 → GET list; kvitansiyalarni key endpoint public key bilan tekshirish (node one-liner).

### Task 3: Mobil seyf kriptografiyasi (pure JS)
**Files:** Create `src/vault/crypto.ts` (+test). Add deps `@scure/bip39`, `@noble/hashes`, `@noble/ciphers`.

**Interfaces:**
- Produces: `newMnemonic(): string`, `isValidMnemonic(m: string): boolean`, `normalizeMnemonic(input: string): string` (kichik harf, ortiqcha bo'shliq), `deriveVault(m: string): { seed: Uint8Array; vaultId: string; vaultAuth: string; wrapKey: Uint8Array }`, `vaultFromSeed(seed: Uint8Array)` (xuddi shu, seed'dan), `newDataKey(): Uint8Array`, `seal(key, plain: Uint8Array, aad: string): string`, `open(key, sealed: string, aad: string): Uint8Array` (tag xato → throw), `wrapDataKey(wrapKey, dataKey, evidenceId)`, `unwrapDataKey(wrapKey, wrapped, evidenceId)`, `WORDLIST` (bip39 english, so'z kiritish avtoto'ldirishi uchun).
- Tasodif: `expo-crypto getRandomBytes` (noble'ga `randomBytes` sifatida).

- [ ] **Step 1:** Testlar: `newMnemonic()` 12 so'z va `isValidMnemonic` true; bitta so'z almashsa false; `normalizeMnemonic("  Abandon  ABANDON ...")` to'g'rilaydi; BIP39 test vektori `abandon ×11 + about` → `deriveVault` doim bir xil `vaultId` (snapshot qiymatini birinchi yashil run'da yozib qo'y va qotir) va 32 hex; `seal/open` aylanmasi; boshqa `aad` yoki buzilgan bayt → throw; `wrapDataKey`/`unwrapDataKey` aylanmasi.
- [ ] **Step 2:** `npx jest src/vault/crypto.test.ts` → FAIL.
- [ ] **Step 3:** Implement (Kalit sxemasi bo'limidagi aniq salt/info qiymatlari).
- [ ] **Step 4:** PASS. **Step 5:** Commit `feat(seyf): tiklash kodi va kalit sxemasi`.

### Task 4: Seyf holati va API mijozi
**Files:** Create `src/vault/store.ts`, `src/vault/api.ts` (+tests). Modify `src/store/keys.ts` (`vaultSeed: "huquq.vaultseed"`), `src/safety/quickExit.ts`.

**Interfaces:**
- Consumes: Task 3; backend Task 2 kodlari.
- Produces:
  - `saveSeed(seed): Promise<{ biometric: boolean }>` — avval `requireAuthentication: true`, xato bo'lsa (biometrik yo'q) `false` bilan saqlaydi va `biometric:false` qaytaradi.
  - `loadVault(): Promise<{ ok: true; vault: Vault } | { ok: false; reason: "none" | "canceled" }>`; `type Vault = ReturnType<typeof vaultFromSeed>`. Seyf ochilgandan keyin sessiya davomida xotirada keshlanadi; tezkor chiqish va ilova fonga 5 daqiqa ketganda kesh tozalanadi.
  - `hasVault(): Promise<boolean>` (biometriksiz: alohida `huquq.vaultflag` SecureStore belgisi).
  - `forgetVault(): Promise<void>` (seed + flag o'chadi).
  - `vaultApi(vault)` → `{ open(mode), createEvidence(kind, wrappedKey, meta), list(), chunkUrl(id, seq), headers(), remove(id), removeVault() }` — xatolar `VaultError(code)`; `API_BASE` va `postHuquq` naqshi, `trackRequest` bilan.
  - `verifyChain(receipts: Receipt[], publicKeys: Record<string,string>): { ok: boolean; brokenAt: number | null }` — seq ketma-ketligi, `prev` = oldingi `receiptHash`, har imzo. Public key `GET /api/huquq/evidence/key` dan olinib keshlanadi (`keyId → key`).
- Ed25519 tekshiruvi: `@noble/curves/ed25519`.

- [ ] **Step 1:** Testlar: `saveSeed` SecureStore'ga `requireAuthentication:true` bilan yozadi, u xato bersa ikkinchi urinish `false` bilan va natija `biometric:false`; `loadVault` bekor qilinsa `reason:"canceled"`; tezkor chiqish `SECURE_KEYS` orqali seed'ni o'chiradi (mavjud test naqshi); `verifyChain` — server Task 1 formatidagi 3 ta imzolangan kvitansiya (test ichida noble bilan imzolanadi) ok; o'rtadagisi o'chirilsa yoki `sha256` o'zgarsa `brokenAt` to'g'ri; `vaultApi.open("verify")` 404 → `VaultError("NOT_FOUND")`.
- [ ] **Step 2:** FAIL. **Step 3:** Implement. **Step 4:** PASS. **Step 5:** Commit.

### Task 5: Native `huquq-evidence` moduli (yozish → shifrlash → yuborish)
**Files:** Create `modules/huquq-evidence/{expo-module.config.json,index.ts,android/build.gradle,android/src/main/AndroidManifest.xml,android/src/main/java/uz/forhumo/huquqevidence/{HuquqEvidenceModule.kt,RecorderService.kt,ChunkCipher.kt,UploadQueue.kt,Concat.kt}}`, `src/vault/recorder.ts` (+test, JS o'rami). Modify `app.json` (expo-image-picker `microphonePermission` → o'zbekcha matn; `expo-build-properties` `android.minSdkVersion: 26`; `expo-audio` plugin), `package.json` (`expo-audio`, `expo-build-properties`), version `1.2.0`.

**Interfaces:**
- JS (`index.ts`, `requireOptionalNativeModule("HuquqEvidence")`):
  - `start(opts: { evidenceId: string; dataKeyB64: string; apiBase: string; vaultId: string; vaultAuth: string; notifTitle: string; notifText: string }): Promise<void>` — mic foreground service (`foregroundServiceType="microphone"`), AAC-LC 64 kbps mono 44.1 kHz, `setMaxFileSize(24_000)` + `setNextOutputFile` → ~3 s bo'laklar. Har yopilgan bo'lak: AES-GCM (format yuqorida) → `filesDir/huquq-ev/<evidenceId>/<seq>.enc`, ochiq fayl darhol o'chadi → navbatga.
  - `stop(): Promise<{ chunks: number }>`.
  - `status(): { recording: boolean; evidenceId: string | null; recorded: number; uploaded: number; pending: number; elapsedMs: number; lastError: string | null }`.
  - Navbat: bitta ketma-ket uploader (evidence/seq tartibida), `PUT {apiBase}/api/huquq/evidence/{id}/chunk/{seq}` + `X-Vault-*`; javoblar: 2xx → `.enc` o'chadi, keyingisiga o'tadi; 409 OUT_OF_ORDER yoki tarmoq/5xx xatosi → shu bo'lak qayta, backoff 2→4→…→60 s; 409 CONFLICT, 401, 404, 413, 507 → shu dalil navbati to'xtaydi va `lastError` = kod (fayllar saqlanib qoladi). Navbat holati diskda (`queue.json`) — ilova qayta ochilganda `resumeUploads(creds)` davom ettiradi. Kalit faqat service xotirasida; navbatdagi `.enc` fayllar kalitsiz yuboriladi.
  - `resumeUploads(opts: { apiBase; vaultId; vaultAuth }): void`, `pendingCount(): number`.
  - `drainThenClear(maxMs: number): void` — tezkor chiqish: yozishni to'xtatadi, navbatni `maxMs` (120000) gacha yuboradi, keyin `huquq-ev` papkasini o'chirib service'ni tugatadi.
  - `decryptConcat(opts: { dataKeyB64; evidenceId; inPaths: string[]; firstSeq: number; outPath: string }): Promise<void>` — har faylni aad bilan ochadi (tag xato → reject "TAMPERED"), MediaExtractor/MediaMuxer bilan bitta `.m4a` ga yig'adi.
  - `setSecure(on: boolean): void` — `FLAG_SECURE`.
- `src/vault/recorder.ts`: modul yo'q bo'lsa (Expo Go) `available=false`, ekran "bu telefonda mavjud emas" deydi.

- [ ] **Step 1:** JS o'ram testi: modul yo'qligida `available=false` va `start` "UNAVAILABLE" bilan reject; `status` polling ishlovchisi (`useRecorderStatus`, 500 ms) unmount'da to'xtaydi.
- [ ] **Step 2:** FAIL. **Step 3:** Kotlin implement + manifest (`RECORD_AUDIO`, `FOREGROUND_SERVICE`, `FOREGROUND_SERVICE_MICROPHONE`, `POST_NOTIFICATIONS`, `<service android:foregroundServiceType="microphone" android:exported="false">`); bildirishnoma kanali past ahamiyatli, matn neytral ("Huquqim ishlamoqda").
- [ ] **Step 4:** Jest PASS; `npx tsc --noEmit`; native kod faqat EAS build'da kompilyatsiya bo'ladi — build xatosi shu taskda tuzatiladi.
- [ ] **Step 5:** Commit `feat(seyf): native audio yozuvchi — shifrlangan bo'laklar, fon yuborish`.

### Task 6: Seyf ekranlari
**Files:** Create `src/app/seyf/index.tsx` (ro'yxat), `src/app/seyf/yangi.tsx` (kod yaratish → ko'rsatish → 3 so'z tasdig'i), `src/app/seyf/tiklash.tsx` (12 so'z kiritish, avtoto'ldirish), `src/app/seyf/audio.tsx` (yozuvchi), `src/app/seyf/[id].tsx` (eshitish), `src/components/vault/{WordInput.tsx,Watermark.tsx,LegalNote.tsx}`, `src/vault/evidence.ts` (+test: dalil yaratish/yuklab olish oqimi). Modify `src/app/(tabs)/index.tsx` (Audio plitka → seyf yo'q bo'lsa `/seyf/yangi`, bor bo'lsa `/seyf/audio`; Kamera plitka hozircha `/soon`), `src/i18n/uz.ts`, `src/safety/quickExit.ts` (`drainThenClear(120000)`, `forgetVault`, eshitish keshi).

**Interfaces:**
- `startAudioEvidence(vault): Promise<{ evidenceId }>` — dataKey → wrap → meta (`{ startedAt: deviceISO, location: GeoPoint|null }`, joylashuv ruxsati bo'lsa) → `createEvidence` → `recorder.start`.
- `prepareListen(vault, item): Promise<{ path: string; chain: { ok: boolean; brokenAt: number | null } }>` — bo'laklarni `cacheDir/huquq-listen/` ga yuklab oladi (`File.downloadFileAsync` + sarlavhalar), `verifyChain` + har bo'lak sha256 = kvitansiya sha256, `decryptConcat`; ekrandan chiqishda papka o'chadi.
- UI: yozuvchi ekrani — katta yozish tugmasi, taymer, "Serverga yuborildi: N / M" (JetBrains Mono), oflayn bo'lsa "Internet yo'q — bo'laklar navbatda, yo'qolmaydi"; birinchi ochilishda `LegalNote` (Humo AI belgili statik matn, bir marta, `huquq.legalseen`). Eshitish ekrani — `setSecure(true)`, harakatlanuvchi `Watermark` ("Huquqim · <qurilma-qisqa-ID> · <hozirgi vaqt>", 6 s da joy almashadi), muhr kartasi: yozilgan vaqt (meta), server vaqtlari (birinchi/oxirgi kvitansiya), joylashuv, zanjir holati (yashil "Tahrirlanmagan" / qizil "N-bo'lakdan keyin uzilgan"). O'chirish → `uiAlert` tasdiq → server + lokal.
- Tiklash ekrani `open("verify")` ishlatadi; NOT_FOUND → "Bunday seyf topilmadi. So'zlarni tekshiring."

- [ ] **Step 1:** `evidence.test.ts`: `startAudioEvidence` serverga faqat wrappedKey/meta ketadi (ochiq dataKey yoki joylashuv so'rov tanasida YO'Q — tana tekshiriladi); `prepareListen` zanjir uzilsa `chain.ok=false` qaytaradi va baribir faylni tayyorlaydi; sha256 mos kelmasa shu bo'lak "TAMPERED".
- [ ] **Step 2:** FAIL. **Step 3:** Implement ekranlar + i18n. **Step 4:** Jest PASS, tsc toza. **Step 5:** Commit.

### Task 7: Yakuniy tekshiruv, APK
- [ ] Final whole-branch review (eng kuchli model) — Review Focus ro'yxati bilan; bitta fix pass.
- [ ] `eas build --profile preview --platform android` (versiya 1.2.0 — eski APK'ga OTA tushmaydi).
- [ ] Qurilma sinovi ro'yxati founderga: seyf yaratish/3 so'z, barmoq izi, yozish → ekran qulfi 2 daq → yuborildi soni o'sadi, internetni o'chirib-yoqish, eshitish (skrinshot qora chiqadi, suv belgisi), boshqa telefonda/ilovani qayta o'rnatib tiklash, tezkor chiqish yozish paytida.
