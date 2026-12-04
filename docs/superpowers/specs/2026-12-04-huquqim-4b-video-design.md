# Huquqim 4b — maxfiy video, "Yashirish" va saqlash muddati (dizayn)

Sana: 2026-12-04. Asosiy spec: `2026-12-03-huquqim-design.md` (§ "Muhrlangan dalil"). 4a (seyf + maxfiy audio) tayyor va qurilmada ishladi; 4b shu quvurga video qo'shadi.

## Maqsad va nima uchun

Fuqaro huquqi buzilayotgan paytni (masalan, tazyiq, pora talabi, zo'ravonlik) yashirincha videoga oladi. Video yozilayotgan paytdayoq bo'laklab shifrlanib serverga muhrlanadi — telefon tortib olinsa yoki sindirilsa ham dalil saqlanib qoladi. Ko'rish faqat egasiga, faqat ilova ichida.

Muvaffaqiyat: (1) kuchsiz mobil internetda ham yozuv "orqada qolmaydi" — tortib olingan paytgacha bo'lgan deyarli hamma narsa serverda; (2) internet yaxshi bo'lsa tasvir aniq; (3) yozish qora ekran ostida va ekran o'chiq bo'lsa ham davom etadi; (4) foydalanuvchi har yozuv qachon o'chishini biladi.

## Founder qarorlari (2026-12-04)

1. **Sifat avtomatik moslashadi, user tanlamaydi.** Navbat o'ssa sifat pasayadi (eng past ~480p), internet yaxshi bo'lsa ko'tariladi (1080p gacha).
2. **Yondashuv A — "qisqa almashtirish":** sifat almashganda yozuvchi qisqa qayta ishga tushadi (~0,5 s uzilish), almashtirishlar orasida kamida ~30 s. Uzilish muhr kartasida ochiq ko'rsatiladi. (B — o'z MediaCodec enkoderi bilan uzluksiz bitrate — rad etildi: o'lcham doimiy, native kod ~2x, arzon Android'larda buzilish xavfi yuqori.)
3. **Saqlash muddati:** har yozuv (video VA audio, mavjud 4a audiolar ham) 90 kun. Egasi "Uzaytirish" bilan +90 kun qo'sha oladi (istalgancha). Tugashidan 7 kun oldin ilova ichida ogohlantirish + telefonda lokal bildirishnoma. Seyfda har yozuvda "N kun qoldi" va yuqorida eng yaqin muddat. Ilk yozishdan oldin "muddati tugagach butunlay o'chiriladi" ogohlantirishi. Muddat tugaganda server o'chiradi.
4. **Pro obuna** (ko'proq xotira + uzoqroq muddat) — 4b'da QILINMAYDI, oxirgi ro'yxatda (MChJ'ga bog'liq).
5. **Yozuv to'liq ko'rinmas emas** (tekshiruvdan keyin, founder tasdiqladi): Android kamera yashil nuqtasi va foreground bildirishnomasi o'chirilmaydi. Bildirishnoma matni neytral "Huquqim ishlamoqda" (4a kabi), boshqa ilova qiyofasiga KIRMAYDI (Play siyosati).
6. **To'xtatish barmoq izisiz, o'chirish har safar yangidan barmoq izi bilan.** Telefonni olgan odam yozuvni to'xtata oladi, lekin oldingi dalillarni o'chira olmaydi. Seyf kaliti biometrik himoyasiz saqlangan qurilmada (noBio) o'chirish oldidan qurilma ekran qulfi / tasdiq so'raladi — quruvchi mavjud imkoniyat bilan eng kuchlisini tanlaydi.
7. **Uzaytirish chegarasi:** har bosish +90 kun, `expiresAt` hech qachon `now + 180 kun`dan oshmaydi (cheksiz saqlash mumkin, lekin davriy bosish bilan).
8. **Seyf hajmi 1 GB qoladi.** Yozishdan oldin va yozish paytida "Seyfda ~N daqiqa joy qoldi"; bo'sh joy 10% dan kam bo'lsa sifat majburan eng past darajaga tushadi; to'lsa yozuv to'xtaydi ("Seyf to'ldi"). Ko'proq joy — Pro (keyin).

## Maqsad emas (non-goals)

- iOS (v1 faqat Android).
- Rasm (foto) dalil, videoni eksport/ulashish, advokatga ochish (keyingi bosqich).
- Videodan ovozsiz rejim (video doim ovozli).
- Muqova kadri (thumbnail) — serverda shifrlanmagan kadr bo'lmasligi uchun ro'yxatda faqat ikonka + davomiylik.
- Pro/to'lov.

## Anti-maqsadlar (texnik ishlasa ham muvaffaqiyatsizlik)

- Video yoki ochiq kadr galereyaga, keshga yoki ochiq faylga tushishi.
- Yozuvning "jim" to'xtashi (ekranda "yozilmoqda", aslida yo'q).
- Kuchsiz internetda navbatning cheksiz o'sishi va bunga moslashmaslik.
- "Yashirish" rejimidan cho'ntakda tasodifan chiqib ketish yoki yozuvni to'xtatib qo'yish.
- Muddat haqida ogohlantirmasdan dalilni o'chirish.

## Cheklovlar

- Expo SDK 58, native modul `modules/huquq-evidence` (Kotlin), minSdk 26. Yangi APK shart (versiya 1.3.0); OTA bilan bo'lmaydi.
- Server bo'lak chegarasi `MAX_CHUNK_BYTES = 1 MB` — har sifat darajasida bo'lak shu chegaradan kichik bo'lishi kerak (bo'lak uzunligi daraja bitrate'iga qarab ~2–3 s).
- Seyf hajmi `VAULT_MAX_BYTES` (1 GB). To'lsa server `QUOTA` (507) qaytaradi.
- Funksiyalar `sin1` (Neon yonida): bo'lak qabul ~0,5–0,9 s (2026-12-04 o'lchov). Bu ketma-ket bitta navbat uchun ~1–2 bo'lak/s — 1080p uchun yetadi.
- Mavjud qoidalar: emoji yo'q (Lucide), native Alert yo'q (`uiAlert`), toza lotin o'zbekcha, route'larda `console.*` yo'q, joylashuv faqat avtomatik/xarita, ochiq dataKey va joylashuv serverga ketmaydi.

## Dizayn

### 1. Yozish (native, `RecorderService` kengaytmasi)

- **Kamera quvuri:** Camera2 + `MediaRecorder` (video H.264 + AAC ovoz, MPEG-4), `MediaCodec.createPersistentInputSurface()` — preview va yozuvchi bitta kamera sessiyasida. Bo'laklash 4a kabi `setMaxFileSize` + `setNextOutputFile`; har yopilgan bo'lak AES-GCM bilan shifrlanadi (aad `evidenceId:seq`), ochiq fayl darhol o'chadi, navbatga tushadi. Kalit faqat xotirada.
- **Sifat darajalari** (taklif, quruvchi qurilmada sozlaydi): L = 480p ~0,8 Mbit/s, M = 720p ~1,6 Mbit/s, H = 1080p ~3 Mbit/s. Boshlang'ich daraja M. Qurilma qo'llamagan darajalar tashlab yuboriladi.
- **Joy bosimi:** seyf bo'sh joyi (server `bytes` / chegara, ro'yxat javobida qaytadi) 10% dan kam bo'lsa daraja majburan L (qaror 8); taxminiy "~N daqiqa" joriy daraja bitrate'idan hisoblanadi.
- **Moslashish qoidasi:** navbatdagi yuborilmagan bo'laklar soni (backlog) kuzatiladi. Pasaytirish: backlog bir necha bo'lakdan oshib o'sishda davom etsa (taxminan > 4 bo'lak yoki 10 s davomida o'sish). Ko'tarish: backlog ≤ 1 bo'lib 30 s tursa. Har almashtirish orasida ≥ 30 s. Internet yo'q (yuborish to'xtagan) bo'lsa — eng past daraja.
- **Almashtirish:** joriy bo'lak yopiladi, `MediaRecorder` yangi daraja parametrlari bilan qayta tayyorlanadi, yangi bo'lakdan davom etadi (~0,5 s uzilish). Seq raqamlash uzluksiz davom etadi (zanjir bitta).
- **Daraja yozuvi:** har bo'lakning darajasi va almashish vaqti dalil bilan birga saqlanadi — muhr kartasi "14:03:21 — sifat almashdi" ko'rsatishi va ko'ruvchi bo'laklarni guruhlashi uchun. Bu ma'lumot ham shifrlangan bo'lishi kerak (server darajani ko'rmasin) — qanday tashish (bo'lak ichida, shifrlangan bo'lak sarlavhasi yoki alohida shifrlangan "indeks") quruvchiga qoldirilgan; server zero-knowledge qolishi shart.
  - **Ma'lum oqish (founder qabul qildi, 2026-12-04):** daraja ma'lumoti alohida saqlanmaydi, lekin bo'lak hajmi darajaga bog'liq (L ~270 KB, M ~520 KB, H ~900 KB; qayta ishga tushishda qisqa bo'lak). Server har bo'lakning `size` va `receivedAt`ini kvitansiya uchun saqlagani sababli darajani va almashish nuqtalarini taxmin qila oladi. Bu faqat tarmoq sifati haqida ma'lumot (yozuv mazmuni, kalit, joylashuv emas), sezgirligi past. Padding (bir xil hajm) rad etildi: kuchsiz internetda yuklashni 3 baravargacha oshiradi — avtomatik sifat maqsadiga zid.
- **Kamera almashtirish (old/orqa):** default orqa kamera. Yozishdan oldin va yozish paytida almashtirish tugmasi; yozish paytida almashtirish ham xuddi sifat almashtirish kabi qisqa uzilish bilan.
- **Ekran o'chiq / ilova fonda:** foreground service turi `camera|microphone|dataSync` (Android 14: `FOREGROUND_SERVICE_CAMERA`). Yozish ilova OLDINGI planda boshlanadi (Android talabi). Preview yuzasi yo'qolganda (fon, ekran o'chdi) kamera sessiyasi faqat yozuvchi yuzasi bilan qayta sozlanadi — yozuv davom etadi; qaytilganda preview qayta ulanadi.
- **Xatolar:** kamera band/uzilgan, enkoder xatosi, xotira to'lishi → yozuv TO'XTAYDI va holat ochiq ko'rsatiladi (4a `recBroken` naqshi). Hech qachon yolg'on "yozilmoqda".
- **Seyf to'ldi:** server `QUOTA` qaytarsa yozuv to'xtaydi, "Seyf to'ldi" xabari (eski yozuvlarni o'chirish yoki muddat tugashini kutish). Yuborilmagan bo'laklar telefonda qoladi va joy bo'shasa yuboriladi.

### 2. Ekran va "Yashirish"

- Bosh sahifadagi "Yashirin kamera" plitkasi → `/seyf/video`. Seyf yo'q bo'lsa 4a dagi kabi seyf yaratishga (`next=video`). Ilk marta: qonuniy eslatma (mavjud `LegalNote`) + muddat ogohlantirishi (bitta ekranda, bir marta).
- Ruxsatlar: kamera + mikrofon (+ bildirishnoma, ixtiyoriy). Rad etilsa tushunarli holat va sozlamalarga o'tish.
- Yozish ekrani (qorong'i): to'liq ekran preview, taymer, katta yozish/to'xtatish tugmasi, kamera almashtirish, "Yashirish" tugmasi, "Serverga muhrlandi: u / r" (4a dagidek), oflayn banner. FLAG_SECURE yoqilgan.
- **"Yashirish":** ekran to'liq qora (preview yashirin, yorqinlik minimal, status bar/navigatsiya yashirin). Oddiy teginishlar hech narsa qilmaydi (cho'ntak). Qaytish: **ikki barmoqni 2 s bosib turish** (taklif; quruvchi tasodifiy bosishga chidamli boshqa ishorani tanlashi mumkin). Qora ekrandan to'g'ridan yozuvni to'xtatib bo'lmaydi — avval qaytiladi. Telefonning quvvat tugmasi bilan ekranni o'chirish ham ishlaydi (yozuv davom etadi).

### 3. Videoni ko'rish

- `/seyf/[id]` video uchun: yuklab olish → har bo'lak sha256 kvitansiya bilan solishtiriladi (mos kelmasa `TamperedError`) → native deshifr. Bir xil darajadagi ketma-ket bo'laklar bitta faylga birlashtiriladi (4a `Concat` MediaMuxer); daraja almashgan joyda yangi qism. Qismlar ketma-ket avtomatik o'ynaydi (`expo-video`), foydalanuvchiga bitta video kabi ko'rinadi; qism chegarasi vaqt chizig'ida belgilanadi.
- FLAG_SECURE + harakatlanuvchi suv belgisi (mavjud `Watermark`), muhr kartasi (zanjir holati, vaqtlar, joylashuv, SHA-256, sifat almashish nuqtalari).
- **O'chirish** har safar yangi biometrik tasdiq talab qiladi (keshdagi ochiq seyf yetmaydi) — audio uchun ham (qaror 6).
- Deshifrlangan fayllar faqat `cache/huquq-listen` (mavjud yagona kesh) — ekrandan chiqishda va tezkor chiqishda o'chadi.

### 4. Saqlash muddati (server + ilova)

- **Server:** `HuquqEvidence.expiresAt` (yangi ustun). Yaratishda `createdAt + 90 kun`. Mavjud yozuvlar uchun migratsiyada `createdAt + 90 kun`. Ro'yxat javobida `expiresAt` qaytadi.
- **Uzaytirish:** yangi endpoint (seyf auth bilan) → `expiresAt = min(max(expiresAt, now) + 90 kun, now + 180 kun)` (qaror 7). Chegaraga yetganda tugma o'chiq va "180 kundan ortiq oldindan uzaytirib bo'lmaydi" izohi.
- **O'chirish:** kunlik cron (Hobby — faqat kunlik jadval) muddati o'tgan dalillarni topadi → bloblar, qatorlar o'chadi, seyf hajmi kamayadi (mavjud `deleteEvidence` mantig'i). Yozilayotgan dalil (oxirgi bo'lak yaqinda kelgan) o'chirilmaydi.
- **Ilova:** har yozuvda "N kun qoldi" (7 kundan kam bo'lsa ogohlantirish rangi), seyf tepasida eng yaqin muddat, yozuv sahifasida "Uzaytirish" tugmasi. 7 kun oldin lokal bildirishnoma (`expo-notifications`, telefonda rejalashtiriladi, serverga hech narsa ketmaydi; matn neytral — dalil mazmuni yo'q). Uzaytirilganda/o'chirilganda bildirishnoma qayta rejalashtiriladi; tezkor chiqishda hammasi bekor qilinadi.
- Ilk yozishdan oldin (audio va video) bir martalik ogohlantirish: "Yozuvlar 90 kun saqlanadi, keyin serverdan butunlay o'chiriladi. Kerakli yozuv muddatini uzaytirishingiz mumkin."

## Ko'rib chiqilgan yondashuvlar

| Yondashuv | Afzallik | Kamchilik | Qaror |
|---|---|---|---|
| A. MediaRecorder + daraja almashganda qayta ishga tushirish | 4a naqshi, kamroq kod, keng qurilma moslik, o'lcham ham o'zgaradi (480p–1080p) | ~0,5 s ochiq uzilish (≤ 30 s da 1 marta) | **Tanlandi** |
| B. O'z MediaCodec enkoderi, uzluksiz bitrate | Uzilishsiz | O'lcham doimiy (720p), kuchsizda "kvadratchali", native kod ~2x, qurilma xatolari | Rad etildi |
| Doimiy bitta sifat (480p yoki 720p) | Eng sodda | Yo internetga, yo aniqlikka qurbon | Founder rad etdi ("ikkisi ham muhim") |

## Quruvchiga qoldirilgan

- Aniq daraja parametrlari (o'lcham/bitrate/fps), bo'lak uzunligi, moslashish chegaralari — qurilmada o'lchab sozlash.
- Daraja va almashish vaqtlarini shifrlangan holda tashish usuli.
- "Yashirish"dan qaytish ishorasining aniq shakli (tasodifga chidamli bo'lishi sharti bilan).
- Ko'ruvchida qismlarni uzluksiz o'ynatish tafsiloti.
- Cron yo'li va "yozilayotgan dalil" mezoni.
- Play siyosati uchun ruxsat matnlari (kamera FGS tavsifi).
