# Huquqim — foydalanish shartlari va "Roziman" darvozasi (qisqa dizayn)

Holat: founder yo'nalishni tasdiqladi (2026-12-05), SOS ochiq varianti tanlandi. Hajmi kichik: ildiz darvozasi, shartlar matni va Profil'dagi havola. Faqat JS o'zgaradi, lekin logo bilan bitta APK'da chiqadi.

## Sabab
Ilova faqat o'z huquqini himoya qilish uchun. Noto'g'ri maqsadda foydalanilsa (tuhmat, yolg'on xabar, boshqaga zarar), javobgarlik foydalanuvchida bo'lishi kerak. Buning uchun foydalanuvchi ilovani ishlatishdan oldin shartlarga aniq rozilik bildirishi lozim.

## Qarorlar
- **Founder.** Ilk ochilishda "Roziman" belgisi qo'yilmaguncha ilova ishlamaydi.
- **Founder.** Rozilik berilmagan holatda ham "Favqulodda raqamlar" ochiq (103/102/101/104/1050). Hayot xavfi birinchi o'rinda.
- **Claude.** Darvoza ildiz `_layout.tsx` ichida turadi. Rozilik bo'lmasa `Stack` umuman mount qilinmaydi va o'rniga darvoza komponenti chiziladi. Shunda deep link, bildirishnoma yoki ro'yxatga kiritilmay qolgan route orqali ham ichkariga kirib bo'lmaydi. `Stack.Protected` tanlanmadi, chunki u faqat sanab o'tilgan ekranlarni yopadi va bitta unutilgan route teshik bo'ladi.
- **Claude.** Rozilik `SECURE_KEYS.terms` (`"huquq.terms"`) kalitida `TERMS_VERSION` (`"1"`) qiymati bilan saqlanadi.
  - Matn o'zgarsa versiya oshiriladi va rozilik qayta so'raladi.
  - Kalit `SECURE_KEYS` ichida bo'lgani uchun tezkor chiqish uni ham o'chiradi va ilova "yangi o'rnatilgandek" qayta shartlarni ko'rsatadi.
  - O'qishda xato yoki 1500 ms timeout bo'lsa, ilova "rozilik yo'q" holatiga o'tadi (fail-closed).
- **Claude.** Matnlar `uz.ts` da bo'ladi, shuning uchun alifbo tanlovi avtomatik ishlaydi. Matn qoralamasini Claude yozdi. Ommaga chiqishdan oldin yurist ko'rib chiqishi tavsiya etiladi.

## Ekran
- **Darvoza (birinchi ko'rinish).**
  - Huquqim logosi, sarlavha "Foydalanish shartlari".
  - 5 ta qisqa band.
  - "To'liq shartlar" havolasi.
  - Belgi qatori "Shartlarni o'qidim va roziman": custom checkbox, Lucide `Check`, butun qator bosiladi.
  - "Davom etish" tugmasi belgi qo'yilmaguncha o'chiq (disabled).
  - Pastda alert rangidagi "Favqulodda raqamlar" havolasi.
- **Darvoza ichidagi ko'rinishlar.** Ular route emas, ichki holat: `"terms" | "full" | "sos"`.
  - `full` — to'liq shartlar.
  - `sos` — favqulodda raqamlar ro'yxati.
  - Ikkalasida orqaga tugmasi bor. Android tizim "orqaga" tugmasi ham darvozaga qaytaradi.
- **Profil.** "Foydalanish shartlari" qatori (Lucide `FileText`) `/shartlar` route'ini ochadi. Bu faqat o'qish uchun, to'liq matn ko'rsatiladi.

## Matn (eski lotin manba, `‘` belgisi bilan)
Qisqa bandlar:
1. Huquqim faqat o‘z huquqlaringizni bilish va himoya qilish uchun mo‘ljallangan.
2. Ilovadan tuhmat, yolg‘on xabar berish, boshqalarga zarar yetkazish yoki boshqa noqonuniy maqsadlarda foydalanish taqiqlanadi.
3. Ilovadan noto‘g‘ri maqsadda foydalanish oqibatlari uchun javobgarlik to‘liq foydalanuvchining o‘zida bo‘ladi.
4. Humo AI javoblari ma'lumot uchun beriladi va advokat yoki yuridik maslahat o‘rnini bosmaydi.
5. Yozuv va dalillarni faqat qonun doirasida to‘plang, boshqa shaxslarning shaxsiy hayotiga aralashmang.

To'liq shartlar (versiya 1, 2026-yil 5-dekabr). Har bo'lim sarlavha va matndan iborat:
1. **Maqsad.** Huquqim — fuqarolarga o‘z huquqlarini bilish, murojaat tayyorlash va xavfli vaziyatda dalil saqlashda yordam beruvchi ilova. Ilova For Humo tomonidan ishlab chiqilgan.
2. **Ruxsat etilmagan foydalanish.** Ilovadan quyidagi maqsadlarda foydalanish taqiqlanadi: tuhmat qilish va yolg‘on ma'lumot tarqatish; davlat organlariga yoki xizmatlarga bila turib yolg‘on xabar berish; boshqa shaxslarni ularning roziligisiz kuzatish, ta'qib qilish yoki qo‘rqitish; qonun bilan taqiqlangan har qanday harakat.
3. **Javobgarlik.** Foydalanuvchi ilovadan foydalanish va yuborgan murojaat, xabar va materiallarining to‘g‘riligi uchun shaxsan javob beradi. Ilovadan noto‘g‘ri maqsadda foydalanish oqibatlari uchun For Humo javobgar emas. Yolg‘on xabar berish va tuhmat qonunchilikka muvofiq javobgarlikka sabab bo‘lishi mumkin.
4. **Humo AI.** Humo AI javoblari umumiy huquqiy ma'lumot sifatida beriladi. Ular xato bo‘lishi mumkin va advokat, notarius yoki davlat organining rasmiy tushuntirishi o‘rnini bosmaydi. Muhim qaror qabul qilishdan oldin mutaxassis bilan maslahatlashing.
5. **Yozuv va dalillar.** Ovoz, rasm va video yozuvlarni faqat o‘z huquqingizni himoya qilish uchun va qonun doirasida yozing. Boshqa shaxslarning shaxsiy hayotiga aralashish taqiqlanadi.
6. **Maxfiylik.** Ilovadan foydalanish uchun ro‘yxatdan o‘tish talab qilinmaydi. Telefondagi ma'lumotlar shifrlangan holda saqlanadi. Seyf dalillari shifrlangan holda saqlanadi va faqat sizning kalitingiz bilan ochiladi. Tezkor chiqish telefondagi Huquqim ma'lumotlarini o‘chiradi.
7. **Favqulodda holat.** Ilova favqulodda xizmatlar o‘rnini bosmaydi. Hayot yoki sog‘liqqa xavf bo‘lsa, darhol 103, 102 yoki 101 ga qo‘ng‘iroq qiling.
8. **Shartlarning o‘zgarishi.** Shartlar yangilanishi mumkin. Yangi tahrir kuchga kirganda ilova sizdan qayta rozilik so‘raydi.

## Maqsad emas
- Server tomonida rozilikni saqlash. Ilova anonim, hisob yo'q.
- ru/en tarjimalari.
- Shartlarni rad etish tugmasi. Rozi bo'lmagan odam shunchaki ilovani yopadi.

## Anti-maqsadlar
- Rozilik bo'lmasa ichkariga biror yo'l bilan kirib bo'lsa, bu muvaffaqiyatsizlik.
- SOS darvoza ortida qolib ketsa, bu ham muvaffaqiyatsizlik.
- Emoji, native Alert yoki native checkbox ishlatilsa — qoidaga zid.

## Yondashuvlar
1. **Ildizda shartli render (tanlandi).** Teshik qolmaydi, route ro'yxatiga bog'liq emas.
2. `Stack.Protected` — har yangi route'ni qo'lda qo'shish kerak, unutilsa teshik bo'ladi.
3. Har ekranda `Redirect` — takrorlanadi va xatoga moyil.

## Quruvchiga qoldirilgan
- Darvoza va `favqulodda.tsx` umumiy `EmergencyList` komponentini ishlatadi. Darvozada `router` yo'q, shuning uchun orqaga tugmasi prop orqali beriladi.
- Darvoza ko'rinishi mavjud tokenlar (`T`, `font`, `radius`) bilan quriladi.
