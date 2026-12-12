# Zayler Uzum bot — fayldan tovar yaratish uchun yopiq Telegram bot (dizayn)

Sana: 2026-12-12. Holat: founder tasdig'ini kutmoqda.

## 1. Nima va nega

For Humo jamoasi Uzum Market'da "Zayler" do'koni nomidan avtoqism sotadi (Sergeli mashina bozoridagi do'kon, faqat original tovar). Uzum kabinetida "Fayldan yuklash" bor: Uzum bergan `.xlsm` shablon to'ldirilsa, ko'p tovar bir yo'la yaratiladi. Shablonni qo'lda to'ldirish qiyin va xatoga moyil (majburiy maydonlar, ruscha+o'zbekcha matn, ro'yxatdan aniq qiymatlar, rasm HAVOLALARI).

Maqsad: founder botga tayyor rasmlar va bir-ikki og'iz ma'lumot beradi, bot yetishmaganini so'raydi, "tugadi" deyilganda Uzum talabiga 100% mos to'ldirilgan `.xlsm` faylni qaytaradi. Founder uni kabinetga tashlaydi.

Rasmlarni (1080x1440 kartochka dizayni) Claude kompyuterda alohida tayyorlaydi (`C:\For Humo\Uzum Market\03-tayyor\`). Bot rasm DIZAYN qilmaydi, faqat qabul qiladi, tekshiradi va havola oladi.

## 2. Maqsadlar / maqsad emaslar / anti-maqsadlar

Maqsadlar:
- Bitta suhbatda 1..N tovar kiritish, "tugadi" bilan tayyor fayl olish.
- Fayl shablon tuzilmasini o'zgartirmaydi; Uzum xatosiz qabul qiladi.
- Bot yetishmagan majburiy maydonni o'zi so'raydi; bir marta aytilgan artikul ma'lumotlarini eslab qoladi.

Maqsad emas (v1):
- Uzum API orqali avtomatik yuklash (founder faylni o'zi kabinetga tashlaydi).
- Rasm dizayni, fon olib tashlash (Claude lokal qiladi).
- BN kanaliga post qilish (alohida @BozorNarxida_AdminBot bor).
- Narx/qoldiqni keyin yangilash (Uzum'ning "Narxlarni yangilash" alohida oqimi).

Anti-maqsadlar (texnik ishlasa ham muvaffaqiyatsizlik):
- Uzum faylni rad etsa yoki shablon buzilsa (makros, ro'yxatlar yo'qolsa).
- Bot moslikni (qaysi mashinaga to'g'ri kelishi) o'zidan to'qisa. AI faqat founder yozgan faktlardan foydalanadi.
- Telegram siqqan past sifatli rasm faylga tushsa.
- AI xarajati ko'payib ketsa (har tovarga ko'pi bilan 1 chaqiruv).
- Begona odam botdan foydalana olsa.

## 3. Cheklovlar (shablondan, 2026-12-12 versiya tahlili)

To'liq tahlil: `C:\For Humo\Uzum Market\04-shablon\UZUM-FAYLDAN-YUKLASH.md`.
- Varaqlar: `Лист1` (jadval; 1-3 satr shapka, tovarlar 4-satrdan, maks 1000 satr), `Лист2` (kategoriyalar: A=id, B=title, C=full_path, D-G=filtrlar), `Лист3` (A=o'lchamlar, B=ranglar, C=brendlar, D=mamlakatlar), `_cache` (veryHidden), ko'rsatma varaqlari. VBA bor (faqat lokal, internetga chiqmaydi).
- Ustunlar: A nom RU*, B sotuvchi ID, C nom UZ*, D SKU guruhlash*, E kategoriya nomi* (avto), F kategoriya id* (avto), G brend*, H model, I mamlakat*, J/K tavsif RU/UZ*, L/M qisqa tavsif RU/UZ*, N-S ixtiyoriy, T rasm havolalari*, U shtrixkod, V MXIK (IKPU)*, W rang, X o'lcham, Y narx*, Z chegirmagacha narx*, AA og'irlik g*, AB/AC/AD balandlik/kenglik/uzunlik mm*, AE+ kategoriya filtrlari.
- Rasm: https havola, JPG/PNG/WebP, <=5 MB, 1080x1440 (3:4), neytral fon, suv belgisiz; birinchi rasm asosiy.
- Raqamlar birliksiz, faqat qiymat (formula yo'q). Brend/mamlakat ro'yxatdan harfma-harf.
- E va F ni Excel'da makros yozadi: `ApplyCategoryToRows` — E = `Лист2` B (category_title), F = category_id, A bo'sh bo'lmagan har satrga. Server makros ishga tushira olmaydi, shuning uchun bot E/F ni makros yozadigan qiymatning AYNAN o'zini yozadi. Kategoriyada filtr bo'lsa (`LoadFiltersForCategory`), 2/3-satr AE+ ga filtr nomi va "выбор одного"/"выбор нескольких" yoziladi — bot buni ham takrorlaydi.
- Shablon vaqti-vaqti bilan yangilanadi; har yuklashda yangi versiya tavsiya etiladi.
- Ko'rsatmada "1 fayl = 1 kategoriya" deyilgan (makros izohida "multikategoriya rejimi" bor, lekin xavfsiz yo'l — har kategoriyaga alohida fayl).

## 4. Yondashuvlar

- A. **Yangi alohida bot, For Humo serverida** (Next.js route + Prisma + Vercel Blob + Gemini). TANLANDI (founder, 2026-12-12). Sabab: Uzum ishi BN kanal botidan ajralgan, keyin jamoa a'zosiga berish oson, mavjud infratuzilma (Blob, Gemini, BN admin bot namunasi) qayta ishlatiladi.
- B. Mavjud @BozorNarxida_AdminBot'ga qo'shish — yangi token kerak emas, lekin ikki xil ish bitta botda aralashadi. Rad etildi.
- C. Kompyuterda ishlaydigan lokal bot — kompyuter o'chsa bot to'xtaydi (BN agentda ham shu sabab bilan rad etilgan). Rad etildi.

## 5. Dizayn

### 5.1 Bot va ruxsat
- BotFather'da yangi bot (nomini founder tanlaydi, masalan @Zayler_UzumBot). Env: `UZUM_BOT_TOKEN`; webhook secret tokendan hosil qilinadi (BN admin bot kabi).
- Webhook: `POST https://www.forhumo.uz/api/telegram/uzum-bot/webhook` (www SHART). Setup skript: `scripts/uzum-bot-setup.mjs` (setWebhook + setMyCommands).
- Faqat ruxsat etilgan Telegram ID'lar: kodda ega `8090445018` + ixtiyoriy `UZUM_BOT_ALLOWED_IDS` env. Boshqalarga javob yo'q (yoki bitta "ruxsat yo'q").
- Logika: `src/lib/uzum-bot/*` (route ingichka, BN admin bot kabi `after()` bilan).

### 5.2 Suhbat oqimi
```
/start            → qisqa yo'riqnoma
/yangi            → yangi partiya (sessiya) ochiladi
[rasm FAYL(lar)]  → joriy tovarga biriktiriladi (album ham)
[matn]            → joriy tovar ma'lumoti ("84847749, old kolodka GM, Tahoe 2015-2020, 650000/800000")
/keyingi          → joriy tovar yopiladi, keyingisi boshlanadi
/tugadi           → hamma tovarlar tekshiriladi → yetishmaganlar so'raladi → ko'rib chiqish → fayl
/shablon          → keyingi yuborilgan .xlsm yangi shablon sifatida saqlanadi
/bekor            → joriy partiyani bekor qilish
```
- Yangi tovar: partiyada birinchi rasm/matn kelganda yoki `/keyingi`dan keyin ochiladi. Matnda yangi artikul kelsa, bot "bu yangi tovarmi?" deb tugma bilan so'raydi.
- Rasm "Rasm" (siqilgan photo) qilib yuborilsa: qabul qilinmaydi, "Fayl qilib yuboring" deyiladi.
- Rasm tekshiruvi (qabul paytida): format JPG/PNG/WebP, <=5 MB, nisbat 3:4 (±1%), kamida 1080x1440. Mos kelmasa — sababi bilan rad. Tartib = yuborilgan tartib; birinchisi asosiy.
- Mos kelgan rasm Vercel Blob'ga (public) yuklanadi → https URL saqlanadi.

### 5.3 Ma'lumot yig'ish va AI
- Matnlar tovar `notes`iga yig'iladi. Arzon deterministik ajratish (narx, mm/gramm, artikul) har xabarda.
- `/keyingi` yoki `/tugadi`da tovar boshiga **1 ta Gemini Flash chaqiruvi**: kirish = notes + ma'lum xotira; chiqish = JSON: kategoriya id, brend, mamlakat, model, nom RU/UZ, tavsif RU/UZ, qisqa tavsif RU/UZ, narxlar, gabarit, og'irlik, MXIK (faqat matnda bo'lsa). Tizim ko'rsatmasi: moslik va faktlarni faqat notes'dan olish, to'qimaslik.
- AI natijasi deterministik tekshiriladi: kategoriya `Лист2`da bormi, brend/mamlakat `Лист3`dagi qiymatga aniq mosmi (yaqin moslik bo'lsa — eng yaqinini taklif qilib tasdiqlatish), raqamlar butun va musbat.
- Yetishmagan majburiy maydonlar bittadan so'raladi (tugma bilan, masalan mamlakat: "АҚШ / Мексика / Корея / boshqa").
- Xotira (`UzumSkuMemo`, artikul bo'yicha): MXIK, kategoriya, brend, mamlakat, gabarit, og'irlik. Keyingi safar shu artikul kelsa so'ralmaydi.
- MXIK: v1da faqat founder kiritadi va xotirada qoladi. Format shablon matniga ko'ra tekshiriladi; aniq uzunlik birinchi real yuklashda tasdiqlanadi.

### 5.4 Ko'rib chiqish
`/tugadi`dan keyin har tovar uchun qisqa karta: asosiy rasm + nom UZ + kategoriya + narx + moslik qatori + "Tasdiqlash / Tahrirlash" tugmalari. "Tahrirlash" → founder tuzatishni matnda yozadi (bot maydonni yangilaydi, qayta AI chaqirmasdan, faqat kerak bo'lsa 1 chaqiruv). Hammasi tasdiqlangach fayl yasaladi.

### 5.5 Fayl yasash (eng muhim qism)
- Manba: eng oxirgi saqlangan shablon (Blob'da; boshlang'ichi 2026-12-12 versiya repo ichida `assets/uzum/template.xlsm` yoki Blob).
- Usul: `.xlsm` = zip. `jszip` bilan ochiladi, faqat `Лист1` varag'ining XML'ida 4-satrdan boshlab katakchalar yoziladi (matn — `inlineStr`, raqam — raqam). Boshqa barcha fayllar (vbaProject.bin, ro'yxatlar, styles, sharedStrings, workbook, boshqa varaqlar) BAYT-BAYT o'zgarishsiz qoladi. exceljs/openpyxl ishlatilmaydi (ular ma'lumot tekshiruv kengaytmalarini va makros tuzilmasini buzadi — sinovda ko'rildi).
- C1 (kategoriya tanlovi) va D1 ga tanlangan kategoriya Excel'da qanday ko'rinsa shunday yoziladi (`"<full_path> | <id>"`, D1 = id), toki founder faylni Excel'da ochsa ham makros holatni buzmasin.
- E/F va filtr ustunlari makros mantig'iga aynan mos (3-bo'lim).
- Rasm ustuni T: bir nechta havola. Ajratuvchi (vergul yoki yangi qator) shablonda aniq yozilmagan — implementatsiyada Uzum yordam sahifasi/namunasidan aniqlanadi; aniqlanmasa birinchi sinovda tekshiriladi.
- D (SKU guruhlash): har tovarga artikul asosida (`GM84847749`); B (sotuvchi ID) = shu qiymat. Variantlar (rang/o'lcham) v1da yo'q — har tovar bitta SKU.
- Kategoriyalar bo'yicha guruhlanadi → har kategoriyaga alohida fayl. Fayl nomi: `zayler-uzum-<kategoriya-id>-<YYYYMMDD-HHmm>.xlsm`.
- Yuborishdan oldingi tekshiruvchi (validator): barcha majburiy maydonlar, raqam formatlari, https, ro'yxat qiymatlari, Y <= Z, 1000 satrdan oshmaslik, rasm havolalari ochilishi (HEAD 200). Bitta xato bo'lsa fayl berilmaydi, xato ro'yxati yuboriladi.

### 5.6 Ma'lumotlar bazasi (Prisma)
- `UzumBatch` — id, chatId, status (OPEN | REVIEW | DONE | CANCELLED), templateUrl, createdAt.
- `UzumItem` — id, batchId, order, notes, imageUrls (string[]), fields (Json — tayyor maydonlar), status (DRAFT | NEED_INFO | READY | APPROVED), pendingField (qaysi savol kutilmoqda).
- `UzumSkuMemo` — sku (unique), mxik, categoryId, brand, country, weightG, heightMm, widthMm, lengthMm, updatedAt.
- `UzumTemplate` — id, blobUrl, uploadedAt, version izohi (eng oxirgisi ishlatiladi).
Founder `prisma db push` qiladi (BN agentdagi kabi).

### 5.7 Sinov
- Unit (vitest): xlsm to'ldiruvchi — natija zip ochiladi, `vbaProject.bin` va boshqa fayllar asl nusxa bilan bayt-bayt bir xil, `Лист1` 4-satrda kutilgan qiymatlar, 1-3 satr o'zgarmagan, data validation'lar saqlangan. Validator — har bir qoida uchun salbiy holat. Rasm tekshiruvi — 3:4 emas / 5 MB dan katta / siqilgan photo.
- Python openpyxl bilan mustaqil o'qib tekshirish (lokal skript).
- Haqiqiy sinov: 84847749 kolodka bilan birinchi fayl Uzum kabinetiga yuklanadi; xatosiz o'tsa — v1 tayyor.

### 5.8 Founder vazifalari
1. BotFather'da bot ochish, nom/rasm berish.
2. `UZUM_BOT_TOKEN` ni Vercel (real prod) env'ga qo'yish.
3. `prisma db push` (yangi jadvallar).
4. Setup skriptini ishga tushirish.
5. Birinchi tovar uchun MXIK kodini berish (kabinetdagi mavjud 84847749 kartochkasidan).
6. **Sinov tovari = 84847749 (founder qarori, 2026-12-12):** mavjud kartochka (ID 3794053, SKU GM84847749) avval MXIK, narx, gabarit ma'lumotlari ko'chirib olinadi, keyin founder uni kabinetda arxivlaydi; so'ng fayl orqali qayta yaratiladi. Uzum arxivdagi SKU bilan to'qnashuv bersa — bot sotuvchi ID'ga qo'shimcha (`GM84847749-2`) qo'yish imkonini beradi.

## 5.9 Builder tekshiruvidan keyin qarorlar (2026-12-12)
- **Majburiy filtrli kategoriyalar (Claude qarori):** 2026-12-12 shablonida filtrli kategoriyalar juda kam (butun shablonda ~12 filtr qatori, avtoqismlarda yo'q). v1 faqat filtrsiz kategoriyalarni qo'llaydi; filtrli kategoriya tanlansa bot aniq xabar bilan rad etadi. Kelajakda kerak bo'lsa: Лист2 D-G dan variantlar tugma bilan so'raladi.
- **Sotuvchi ID / SKU guruhlash (Claude qarori):** `<BREND_KODI><ARTIKUL>` — brend kodi brenddan: General Motors (GM)→`GM`, ACDelco→`ACD`, Chevrolet→`CHV`, GMC→`GMC`, Cadillac→`CAD`, boshqalar→brend nomidan 3 harf. Xotira (`UzumSkuMemo`) kaliti shu qiymat — bir artikul ikki brendda bo'lsa ham to'qnashmaydi.
- **Deploy (allaqachon ma'lum):** real prod = GitHub `main`ga push → avtomatik deploy (www.forhumo.uz). Lokal `vercel` CLI eski nusxaga ulangan, ishlatilmaydi. Env'ni founder Vercel dashboard'da qo'yadi. Blob token prod'da allaqachon bor (avatar/media upload ishlaydi).
- **Rasm havolasi Uzum'da ochilishi (Claude qarori):** havola `https://www.forhumo.uz/uzum-img/<id>.jpg` ko'rinishida beriladi (Next route Blob'dagi faylni to'g'ri Content-Type bilan uzatadi) — Uzum Blob domenini yoki uzun tasodifiy nomlarni rad etsa ham ishlaydi, kerak bo'lsa saqlovchi joyni almashtirish havolalarni buzmaydi.
- **Erta sinov (Claude qarori):** butun botni qurishdan OLDIN bitta qatorli qo'lda to'ldirilgan fayl (yangi to'ldiruvchi kod + forhumo.uz rasm havolasi) Uzum'ga yuklab ko'riladi. Shu bilan rasm havolasi, ajratuvchi, MXIK uzunligi va E/F qiymatlari bir yo'la tasdiqlanadi.

## 6. Builder ixtiyoridagi narsalar
- Fayl/modul bo'linishi `src/lib/uzum-bot/` ichida.
- Gemini prompt matni va JSON sxemasi.
- Tugma matnlari va xabarlar (lotin o'zbekcha, emoji yo'q — boshqa botlar uslubi).
- Blob yo'l nomlari (`uzum/<batchId>/<n>.jpg`).
- Shablondan ro'yxatlarni (kategoriya/brend/mamlakat) o'qish — har yangi shablon yuklanganda bir marta parse qilib keshlash.
