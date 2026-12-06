# Huquqim — ilova bilan tanishtiruv (onboarding) (qisqa dizayn)

Holat: founder "o'zing boshla" dedi (2026-12-06). Barcha qarorlar Claude'niki. Hajmi kichik, faqat JS, OTA bilan chiqadi.

## Sabab
Ilovani birinchi ochgan odam qayerda nima borligini va ilovadan qanday foydalanishni bilishi kerak (end-list #5). Foydalanuvchi xavf ostida bo'lishi mumkin, shuning uchun tanishtiruv qisqa va o'tkazib yuborsa bo'ladigan bo'ladi. U shoshilinch yordamni ushlab turmasligi kerak.

## Qarorlar (Claude)
- **Qachon chiqadi.** Shartlarga rozilikdan keyin bir marta.
  - Holat `SECURE_KEYS.onboarded` (`"huquq.onboard"`) kalitida `"1"` qiymati bilan saqlanadi.
  - O'qishda xato yoki 1500 ms timeout bo'lsa, tanishtiruv ko'rsatiladi. Bu zararsiz, chunki uni o'tkazib yuborish mumkin.
  - Tezkor chiqish kalitni ham, xotiradagi holatni ham (`resetOnboarding`) tozalaydi. Ilova "yangi o'rnatilgandek" bo'ladi va shartlar darvozasi bilan bir xil ishlaydi.
- **Qayerda turadi.** Ildizda: `RootGate` avval shartlarni, keyin tanishtiruvni ko'rsatadi, faqat ulardan keyin `Stack` mount qilinadi. Shartlar darvozasi bilan bir xil naqsh.
- **Format.** 4 ta to'liq ekranli varaq, gorizontal surib o'tiladi (paging).
  - Pastda nuqtali ko'rsatkich.
  - "Keyingi" tugmasi, oxirgi varaqda "Boshlash".
  - Tepada o'ngda doim "O'tkazib yuborish" tugmasi.
  - Har varaqda katta Lucide ikonka (asosiy rang doirasi ichida), sarlavha va 2 qatorlik matn.
- **Varaqlar:**
  1. `Sparkles` — "Huquqingizni biling" — "Savolingizni yozing, Humo AI qonun moddalariga tayanib javob beradi. Kerak bo‘lsa, murojaat matnini ham tayyorlab beradi."
  2. `Siren` — "Tezkor xabar va favqulodda raqamlar" — "Rasm, video va joylashuv bilan tezkor xabar yuboring. 103, 102, 101 raqamlariga bir bosishda qo‘ng‘iroq qiling."
  3. `ShieldCheck` — "Seyf — dalillaringiz xavfsiz" — "Maxfiy audio va video shifrlangan holda saqlanadi, ularni faqat siz ochasiz. 12 so‘zli tiklash kodini qog‘ozga yozib, xavfsiz joyda saqlang."
  4. `LogOut` — "Tezkor chiqish" — "Yuqoridagi chiqish tugmasini bosing: ilova telefondagi barcha Huquqim ma'lumotlarini o‘chiradi va darhol yopiladi." Bu varaqda pastda "Powered by For Humo" (mavjud `PoweredBy`) turadi.
- **Qayta ko'rish.** Profil'da "Ilova bilan tanishish" qatori (Lucide `BookOpen`) `/tanishtiruv` route'ini ochadi. Route xuddi shu komponentni ko'rsatadi. "Boshlash" yoki "O'tkazib yuborish" bosilsa, orqaga qaytadi.
- **Matnlar** `uz.ts` da bo'ladi (alifbo tanlovi avtomatik ishlaydi). Emoji yo'q, faqat Lucide.

## Maqsad emas
- Ilova ustiga chiziladigan interaktiv ko'rsatmalar (coach marks).
- Animatsiyali illyustratsiyalar.
- ru/en tarjimalari.
- Server tomonidagi o'zgarish.

## Anti-maqsadlar
- Tanishtiruvni o'tkazib yuborib bo'lmasa, bu muvaffaqiyatsizlik.
- Tanishtiruv shartlardan oldin chiqsa yoki darvozani aylanib o'tishga yo'l ochsa — bu ham muvaffaqiyatsizlik.

## Yondashuvlar
1. **Ildizda, shartlardan keyin (tanlandi).** Bitta joy, darvoza naqshi bilan bir xil, deep link ham aylanib o'tolmaydi.
2. Bosh sahifadan `/tanishtiruv` ga redirect. Ekranlar orasida miltillash bo'ladi va boshqa route'lar orqali o'tkazib yuborish mumkin.
3. Bosh sahifadagi modal. Bildirishnoma yoki deep link bilan ochilganda chiqmaydi.

## Quruvchiga qoldirilgan
- Varaqlarni surish uchun `ScrollView pagingEnabled` yoki `FlatList` ishlatiladi. Yangi bog'liqlik qo'shilmaydi.
- Ko'rinish mavjud tokenlar (`T`, `font`, `radius`) bilan quriladi.
