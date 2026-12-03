# Huquqim — dizayn hujjati

**Sana:** 2026-12-03 · **Holat:** founder tasdig'ini kutmoqda
**Dizayn kanvasi (13 ekran):** https://claude.ai/artifact/9VQ9mEzXczk8bXXMpTFDZb
**Mahsulot egasi:** For Humo · **AI:** Humo AI · **Imzo:** "Powered by For Humo"

---

## 1. Maqsad va nega

O'zbekistonda fuqarolik jamiyati yaxshi rivojlanmagan: odamlar qonun nima deyishini, o'zi to'g'ri qilyaptimi yoki yo'qmi, qoida buzilsa kimga murojaat qilishni bilmaydi. Huquqim shuni o'zgartirishi kerak.

Asosiy to'siq qo'rquv: odam o'zi noqonuniy holatga tushib qolgan bo'lishi mumkin va buni hech kim, hatto davlat ham bilishini istamaydi. Shuning uchun **maxfiylik bu mahsulotning asosi**, qo'shimcha funksiya emas.

Founder bu ilovadan pul kutmaydi. Muhimi sifat. Shoshilinch ham emas.

**Muvaffaqiyat:** oddiy odam ilovani ochadi, muammosini o'z so'zi bilan yozadi, qaysi qonun nima deyishini va keyingi qadamni tushunadi, kerak bo'lsa tayyor murojaatni to'g'ri joyga yuboradi. Bunda u o'zini xavfsiz his qiladi.

## 2. Maqsadlar, maqsad emaslar, anti-maqsadlar

**Maqsadlar (v1):**
1. Humo AI huquqiy maslahatchi (o'zbekcha). Konstitutsiya va asosiy kodekslarga tayanadi, har javobda modda ko'rsatadi.
2. Murojaat (talabnoma, ariza, shikoyat) tayyorlash, uni ikki marta tekshirish va yuborishga yo'naltirish.
3. Tezkor xabar: rasm, video yoki matn va joylashuv. AI tegishli organni o'zi aniqlaydi.
4. Yashirin kamera va maxfiy audio: "muhrlangan dalil".
5. Dalillar seyfi va tiklash kodi.
6. Tezkor chiqish tugmasi.
7. Profil (anonim holat; MyID holati keyin ulanadi).

**Maqsad emas (v1):**
- Advokatlar bozori. Dizayni tayyor (8-ekran), lekin kodi keyingi bosqichda.
- MyID integratsiyasi va Humo ID yaratish. Keyingi bosqich: shartnoma kerak, katta ehtimol bilan MChJ ham.
- E-IMZO (ERI) imzosi. Keyingi bosqich.
- Rus, ingliz, xorazm, qoraqalpoq tillari. Matnlar boshidanoq i18n kalitlari orqali yoziladi, tarjima keyin.
- Ilova ichida to'lov.

**Anti-maqsadlar** (texnik jihatdan ishlasa ham muvaffaqiyatsizlik hisoblanadi):
- Serverda foydalanuvchini aniqlaydigan biror iz qolishi: AI suhbat logi, IP va so'rov bog'lanishi, ism.
- Dalilni biz (For Humo), server egasi yoki davlat ocha olishi.
- Yashirin kamerani shantaj yoki ayg'oqchilik vositasiga aylantirish mumkinligi.
- AI'ning o'ylab topilgan modda, organ yoki bot manzilini haqiqatdek ko'rsatishi.
- Ilovaning davlat saytidek quruq va qo'rqinchli ko'rinishi.

## 3. Cheklovlar

- **Qonun:** "Murojaatlar to'g'risida"gi qonunga ko'ra anonim murojaat ko'rib chiqilmaydi, shuning uchun rasmiy yuborishda ism kerak. Shaxsiy ma'lumotlarni O'zbekistonda saqlash talabi bor (7-bo'limga qarang).
- **Byudjet:** ~1 mln so'm/oy. AI chaqiruvlari minimal bo'lsin, lekin sifat hisobidan emas.
- **Platforma:** native mobil ilova shart. Himoyalangan chip, skrinshot bloki va fon rejimida yozishni brauzer qila olmaydi.
- **MChJ:** ochilgan, lekin hali ulanmagan. Pullik integratsiyalar (MyID, E-IMZO) shunga bog'liq.
- **Til:** founderga va UI'da faqat lotin o'zbekcha.
- **iOS:** ilova o'zini dasturiy yopa olmaydi (Apple qoidasi).

## 4. Qurish yo'llari (ko'rib chiqilgan)

| Yo'l | Mazmuni | Afzalligi | Kamchiligi |
|---|---|---|---|
| **A. Yangi Expo ilova + ForHumo.uz backend** ✅ tanlandi | Alohida repo, eSport ilovasidagi tayyor yechimlar ko'chiriladi. Backend ForHumo.uz'da `/api/huquq/*` | Qo'shimcha server va xarajat yo'q, tez boshlanadi, Gemini va pgvector tayyor | Shifrlangan dalillar xorijiy bulutda turadi (lokalizatsiya savoli) |
| B. Ilova + O'zbekistondagi alohida server | Dalillar va AI proksi UZ serverda | Lokalizatsiya to'liq bajariladi | Oylik xarajat va server ma'muriyatchiligi |
| C. eSport ilovasiga modul | — | — | Brend aralashadi, anonimlik va'dasi kuchsizlanadi. Rad etildi |

**Founder A'ni tanladi.** Shart: dalil saqlash `EvidenceStore` interfeysi orqali yoziladi, ommaga chiqishdan oldin UZ serverga (B) ko'chirish faqat adapter almashtirish bilan bo'lsin.

## 5. Founder qarorlari (o'zgarmaydi)

**Identitet va brend**
- Nomi **Huquqim**. Logo keyin chiziladi, hozir dizayndagi test logo (tarozi belgisi) turadi.
- AI nomi **Humo AI**.
- **"Powered by For Humo"**: asl For Humo logosi (`C:\For Humo\Logo\For Humo\For-Humo-Logo-1563x1563.png`) va logo ranglaridagi gradient matn (#0A5CFF → #0AA8F5 → #12C8F0). Bosh sahifa, Profil va onboarding'da turadi.
- To'liq For Humo mahsuloti (For Humo tarkibida), alohida kompaniya emas.

**Anonimlik va ro'yxatdan o'tish**
- Fuqaro **loginsiz** ishlatadi: maslahat, kamera, seyf va tezkor xabar akkaunt talab qilmaydi.
- Shaxs kerak bo'lgan ishlar (portal orqali yuborish, advokat) uchun **MyID** orqali ro'yxatdan o'tiladi va shu asosda Humo ID yaratiladi (keyingi bosqich). MyID'dan olingan ma'lumot faqat qurilmada shifrlangan holda saqlanadi.

**Muhrlangan dalil (kamera va audio)**
- Galereyaga va ochiq fayl tizimiga tushmaydi, yuklab olib bo'lmaydi.
- Yozish paytida 2–3 soniyalik bo'laklar darhol shifrlanadi va serverga yuboriladi. Telefon tortib olinsa ham dalil saqlanib qoladi.
- Kalit himoyalangan chipda (Secure Enclave / Android Keystore) turadi va biometrik bilan ochiladi. Zaxira: **12 so'zli tiklash kodi** (founder tasdiqlagan). Bizda kalit nusxasi yo'q.
- Ko'rish faqat ilova ichida: skrinshot va ekran yozuvi bloklanadi, ekranda harakatlanuvchi suv belgisi turadi (qurilma ID'si va vaqt).
- Tashqariga faqat tasdiqlangan qabul qiluvchiga chiqadi (advokat yoki organ, keyingi bosqich): kalit aynan o'sha qabul qiluvchi uchun alohida shifrlanadi. Kim qachon ochgani faqat egasiga ko'rinadi.
- Har bir dalilda vaqt, joylashuv va hash muhri bor (tahrirlanmaganini isbotlash uchun).
- "Yashirish" rejimi: ekran to'liq qora bo'ladi, yozish davom etadi.
- Maxfiy audio ham xuddi shu quvurdan o'tadi.

**Tezkor chiqish**
- Bosh sahifada qizil "Chiqish" tugmasi.
- **1 marta bosilsa:** ogohlantirish chiqadi ("Chiqqaningizda suhbatlar, qoralamalar va seyf kaliti shu telefondan o'chiriladi…"), belgi qo'yish va **Bekor qilish / Davom etish** tugmalari. Belgisiz "Davom etish" ishlamaydi. Sabab: adashib bosgan bo'lishi mumkin.
- **3 va undan ko'p tez bosilsa** (~450 ms oraliqda): ogohlantirishsiz darhol chiqiladi. Sabab: shoshilinch vaziyatda odam asabiylashib tugmani ko'p bosadi.
- Chiqishda telefondagi suhbatlar, qoralamalar, profil keshi va seyf kaliti o'chiriladi. Shifrlangan dalillar serverda qoladi va tiklash kodi bilan qaytariladi.
- Android'da ilova to'liq yopiladi va so'nggi ilovalar ro'yxatidan ham olib tashlanadi. iOS'da ma'lumot o'chiriladi va ilova neytral boshlang'ich holatga qaytadi.

**Humo AI va murojaat**
- AI suhbati faqat qurilmada shifrlangan holda saqlanadi. Serverda log yo'q.
- Har javobda: qisqa xulosa, modda havolalari, "qadamlar tartib bilan" kartasi, kerak bo'lsa "murojaat tayyorlash" tugmasi.
- Murojaat matni har safar vaziyatga qarab yoziladi, bir xil shablon emas.
- **Ikki marta tekshiruv:** (1) AI yozadi va o'zi tekshiradi; (2) foydalanuvchi o'zgartirsa, AI qayta tekshiradi va xavfli joylarni sababi bilan ko'rsatadi. Foydalanuvchi baribir o'z variantida tursa, "ogohlantirishni o'qidim, mazmuni uchun o'zim javobgarman" belgisini qo'yadi. Belgisiz davom etib bo'lmaydi.
- Sana iloji boricha qurilmadan olinadi.

**Yuborish**
- Kanallar: Virtual qabulxona (pm.gov.uz, tavsiya), my.gov.uz, organning rasmiy Telegram boti, elektron pochta, PDF/Word yoki nusxa.
- Portal va pochta: **ilova o'rnatilgan bo'lsa ilova, bo'lmasa sayt** ochiladi. Shunchaki ilovani ochib qo'yishning o'zi yetmaydi: kerakli bo'lim ochiladi (iloji bo'lgan joyda), har maydon matni nusxa tugmasi bilan beriladi va qadamlar ko'rsatiladi. Pochtada xat oluvchi, mavzu va matn bilan oldindan to'ldiriladi (`mailto:`).
- Telegram: qadam-baqadam yo'riqnoma ("mana bu tugmani bosing, buni yuboring"), har qadamda nusxa tugmasi.
- Bot manzillari, organ email'lari va portal bo'limlari **qo'lda tekshirilgan katalogdan** olinadi. AI ularni hech qachon o'zi to'qimaydi.

**Imzo**
- Portal orqali yuborishda imzo kerak emas (OneID / MyID kirish shaxsni tasdiqlaydi).
- Qog'ozda topshirishda PDF'da imzo va sana joyi bo'sh qoldiriladi, qo'lda imzolanadi.
- E-IMZO keyingi bosqich (UI'da "keyingi bosqich" deb ko'rsatiladi).
- Ekranga chizilgan imzo qo'shilmaydi, chunki qonuniy kuchi yo'q.

**Tezkor xabar**
- Rasm, video, audio yoki matn. Joylashuv avtomatik va xaritada ko'rsatiladi (matn bilan manzil kiritish taqiqlangan, faqat xarita).
- AI media'ni tahlil qilib vaziyatni va organni taklif qiladi ("Rasmda ishlamayotgan svetofor…"). Foydalanuvchi o'zgartira oladi.
- Hayotga xavf bo'lganda (yong'in 101, huquqbuzarlik 102) avval qo'ng'iroq tugmasi chiqadi, xabar uning ortidan ketadi.

**Dizayn**
- Kanvasdagi 13 ekran asos (yuqoridagi havola). Iliq, qog'ozga o'xshash och fon (#F4F2EC), to'q ko'mir matn (#15171C), asosiy rang to'q yashil (#0F6B57), shoshilinch holatlar uchun to'q sariq (#C2410C). Kamera ekrani qorong'i (#0B0C0E).
- Shriftlar: sarlavhalar Fraunces, matn Inter, kod va hash JetBrains Mono.
- Barcha dialog, picker va ruxsat oynalari o'z dizaynimizda bo'ladi, native Alert ishlatilmaydi (eSport ilovasidagi `dialog.tsx` naqshi).

## 5a. Quruvchi tekshiruvidan keyingi aniqliklar

**Founder javoblari (2026-12-03):**
- **v1 faqat Android.** iOS keyin, qisqartirilgan kamera bilan: iOS fonda kamera yozishga ruxsat bermaydi, shuning uchun u yerda "Yashirish" rejimi bo'lmaydi. Native dalil yozuvchi modul v1'da faqat Android uchun yoziladi (foreground service + kamera/mikrofon).
- **Platforma loglari:** test va yopiq sinov davrida Vercel'ning IP/so'rov loglari va Gemini'ning suiiste'molni tekshirish uchun vaqtincha saqlashi qabul qilinadi. **Ommaga chiqishdan oldin** AI proksi (`/ask`, `/analyze`) va `EvidenceStore` O'zbekistondagi serverga ko'chiriladi. Bu chiqish sharti, ixtiyoriy emas.

**Quruvchi chaqiruvlari** (Claude qaror qildi, founder ko'rib chiqadi):
- **Dalil v1'da qurilma/serverdan tashqariga chiqmaydi:** eksport ham, ulashish ham yo'q. Qabul qiluvchiga ochish keyingi bosqichda. Shantaj va ayg'oqchilikka qarshi asosiy mexanizm shu, unga qonuniy eslatma qo'shiladi.
- **Tezkor xabar mediasi alohida, muhrlanmagan quvur.** Organga yuborish uchun mo'ljallangan. AI tahliliga ketishidan oldin EXIF/GPS va qurilma metama'lumotlari o'chiriladi. Joylashuv alohida maydon sifatida faqat foydalanuvchi ko'rib turgan holda yuboriladi.
- **Dalilni tiklash** faqat 12 so'z orqali. Undan seyf identifikatori va kalit o'rash kaliti hosil qilinadi, serverda akkaunt yo'q. Egasi istalgan payt o'chira oladi (serverdagi bo'laklar ham o'chiriladi). Bitta seyf uchun hajm chegarasi taxminan 60 daqiqa video (aniq bayt chegarasini quruvchi belgilaydi). Abuse'ga qarshi limit seyf tokeni bo'yicha qo'yiladi.
- **Tahrirlanmaganini isbotlash:** har bir bo'lak qabul qilinganda server uning hash'iga server vaqtini qo'shib, o'z kaliti bilan imzolangan kvitansiya qaytaradi. Kvitansiyalar zanjiri dalil bilan birga shifrlangan holda saqlanadi. RFC 3161 kabi tashqi vaqt tamg'asi xizmati keyingi bosqichda.
- **AI javob keshi v1'da yo'q.** Serverda savol matni hech qanday ko'rinishda saqlanmaydi. Xarajat model tanlash va qisqa kontekst hisobiga tejaladi.

## 6. Arxitektura (A yo'li)

```
Huquqim (Expo, yangi repo)                 ForHumo.uz (Next.js, Vercel)
├─ Lokal: SQLite + SQLCipher               ├─ /api/huquq/ask       — AI proksi (log yozmaydi)
│   (suhbat, qoralama, murojaatlar)        ├─ /api/huquq/analyze   — tezkor xabar media tahlili
├─ Kalitlar: Keystore/Secure Enclave       ├─ /api/huquq/evidence/* — shifrlangan bo'laklar (EvidenceStore)
├─ Dalil yozuvchi (native modul)           ├─ /api/huquq/catalog   — tekshirilgan organ/bot/email katalogi
└─ PII-tozalagich (qurilmada)              └─ Qonunlar bazasi: lex.uz → bo'laklash → pgvector (Gemini embedding)
```

**Maxfiylik qatlamlari:**
1. **PII-tozalagich qurilmada:** AI'ga ketishidan oldin ism, telefon, pasport, JShShIR, manzil va karta raqamlari `[ISM]`, `[TELEFON]` kabi belgilarga almashtiriladi. Javob kelgach, qurilmada joyiga qaytariladi.
2. **AI proksi:** so'rovni Gemini'ga uzatadi. IP, so'rov matni va javob hech qayerga yozilmaydi. Suiiste'molga qarshi limit uchun faqat qurilmaning anonim, aylanib turadigan tokeni ishlatiladi (`aiUsage` naqshi, lekin foydalanuvchiga bog'lanmagan holda).
3. **Gemini pullik API:** ma'lumot o'qitishga ishlatilmaydi.
4. **Dalil:** zero-knowledge. Server faqat shifrlangan bo'laklar va hash'larni ko'radi.

**Qonunlar bazasi:** v1'da Konstitutsiya (2023 tahriri), Jinoyat, Ma'muriy javobgarlik, Fuqarolik, Mehnat (2022), Oila kodekslari va "Murojaatlar to'g'risida"gi qonun. Manba lex.uz. Har bo'lakda hujjat, modda raqami, tahrir sanasi va havola saqlanadi. AI faqat bazadan topilgan moddani ko'rsatadi. Topilmasa, "aniq moddani topa olmadim" deydi va to'qimaydi.

**AI model:** mavjud `ai-models.ts` orqali Gemini. Arzon model asosiy, murakkab tahlilda kuchliroq model. Takroriy umumiy savollar uchun anonim server kesh (founderning AI xarajatini kamaytirish qoidasi).

## 7. Ochiq xavflar

- **Lokalizatsiya:** shifrlangan dalil ham "shaxsiy ma'lumot" hisoblanishi mumkin. Ommaga chiqishdan oldin UZ serverga ko'chirish yoki yurist xulosasi kerak.
- **Yashirin yozuv qonuniyligi:** jamoat joyida jinoyatni yozib olish odatda dalil sifatida qabul qilinadi, lekin shaxsiy hayotga aralashish taqiqlangan. Kamera birinchi ochilganda Humo AI qisqa qonuniy eslatma beradi. Yurist tekshirishi kerak.
- **App Store va Play siyosati:** yashirin yozish ilovalari tekshiruvda savol uyg'otadi. Fon rejimida yozish uchun ochiq tavsif va ruxsat matnlari kerak.
- **AI xatosi:** maslahat yuridik yordam o'rnini bosmaydi. Har javob ostida qisqa eslatma turadi.

## 8. Quruvchiga qoldirilgan qarorlar

- Repo nomi va struktura, Expo modullarini tanlash (fon video yozish, skrinshot bloki, SQLCipher), shifrlash sxemasi tafsilotlari (AES-GCM bo'laklar, kalitni o'rash, BIP39 uslubidagi tiklash).
- Bo'lak hajmi, qayta yuborish va oflayn navbat.
- Qonun matnlarini bo'laklash va qidiruv sozlamalari.
- Suv belgisi va skrinshot blokining aniq usuli.
- Katalogni boshqarish (admin panel yoki seed fayl).
- Test strategiyasi.

## 9. Founder tomonidan qilinadigan ishlar (kod emas)

- Logo (keyin).
- MyID / UZINFOCOM va E-IMZO shartnomalari (keyingi bosqich, MChJ).
- Organ, bot va email katalogini rasmiy manbalardan tasdiqlash (Claude qoralama tayyorlaydi, founder yoki ishonchli odam tasdiqlaydi).
- Yuristdan 7-bo'limdagi xavflar bo'yicha xulosa olish (ommaga chiqishdan oldin).

## 10. Founder qo'shimchalari (2026-12-03, kechqurun)

- **Humo AI faqat Huquqim mavzusida.** Huquqqa oid bo'lmagan savol (masalan, "osh qanday tayyorlanadi") javobsiz qoladi va "Humo AI'da davom etish" tugmasi chiqadi. Kunlik limit tugaganda va uzun suhbatda (10 savol) ham shu yo'naltirish. Ochish tartibi: Humo AI ilovasi (Android paket `uz.forhumo.ai.twa`, founder aniq havolani beradi) → bo'lmasa `forhumo.uz/uz/ai/chat`. *(1-bosqichda qilindi.)*
- **Humo AI logosi:** oq va qora. Och fonda qora, qora fonda oq. *(Qilindi: `assets/brand/humo-ai-dark.png` / `humo-ai-light.png`.)*
- **"Powered by For Humo" bosilsa** For Humo ilovasi (`uz.forhumo.app`) → bo'lmasa `forhumo.uz`. *(Qilindi.)*
- **Ovoz:** (a) gapirib matnga aylantirib yuborish, (b) AI bilan ovozli suhbat — bu Humo AI ichidagi "Humo Live" funksiyasi. Keyingi bosqich; Humo Live'ning mavjud kodi qayta ishlatiladi. Ovoz ham maxfiylik qoidasiga bo'ysunadi (serverda saqlanmaydi).
- **Hamma joyda o'z dizayni:** kalendar, xarita, sana tanlash, dialoglar — tizim/native ko'rinishi emas, Huquqim tokenlari bilan o'z komponentlari.
- **Xarita:** boshida bepul OpenStreetMap (react-native-maps + OSM tile yoki MapLibre), keyin Google Maps'ga o'tiladi. Xarita qatlami almashtiriladigan bo'lsin.
- **iOS keyinroq:** tezkor chiqish iOS'da ilovani majburan yopa olmaydi (Apple taqiqlaydi), shuning uchun u yerda bank ilovalaridagi kabi "hisobdan chiqish" uslubi: ma'lumot o'chadi va ilova bo'sh/neytral ekranga qaytadi.
- **Yashirin kamera (4-bosqich):** ekran qoraytirilgan (yoki neytral) holda yozish. Android'da foreground service bilan ekran o'chiq yozish mumkin; iOS'da ilova ochiq turishi shart, shuning uchun qora ekran rejimi. Aniq yechim 4-bosqich dizaynida.
