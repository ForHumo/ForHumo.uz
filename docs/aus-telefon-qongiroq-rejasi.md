# AUS Realtor: telefon qo'ng'iroqlarini hisobotga ulash rejasi

**Holat:** reja, hali qurilmagan (3-loyiha). **Sana:** 2026-12-25

Maqsad: "kim nechta odamga qo'ng'iroq qildi" degan savolga platforma o'zi javob bersin. Hozir hisobotda "Qo'ng'iroqlar" ustuni bo'sh turibdi (`—`). Baza tomoni tayyor: `AusActivity` jurnalida `CALL` turi bor, lekin hali hech narsa uni yozmaydi.

## Nega o'zi avtomatik emas

Platforma faqat o'z ichidagi amalni ko'radi. Ishchi telefonidan oddiy qo'ng'iroq qilsa, sayt buni bilmaydi: brauzer qo'ng'iroqlar tarixini o'qiy olmaydi. Shuning uchun ikki yo'l bor.

## A variant: platformadagi "Qo'ng'iroq" tugmasi

**Qanday ishlaydi**
1. Ishchi mijoz yoki e'lon kartasida "Qo'ng'iroq" tugmasini bosadi.
2. Telefonning o'z ilovasi ochiladi (`tel:` havola).
3. Platformaga qaytganda savol chiqadi: "Gaplashdim", "Ko'tarmadi", "Keyinroq" va ixtiyoriy izoh.
4. Javob jurnalga `CALL` bo'lib yoziladi va hisobotda ko'rinadi.

**Nima kerak:** hech qanday qurilma yoki oylik to'lov kerak emas. Bugungi telefonlarda ishlaydi.

**Kamchiligi:** natijani ishchi o'zi belgilaydi. Tugmani bosgani aniq, gaplashgani esa uning so'zi. Platformadan tashqarida qilingan qo'ng'iroq hisobga kirmaydi.

## B variant: ofis telefoni (IP-telefoniya)

**Qanday ishlaydi**
1. Ofisda qo'ng'iroqlar IP-ATS orqali o'tadi (masalan Asterisk yoki FreePBX, yoki operatorning tayyor bulutli ATS xizmati).
2. Har ishchining o'z ichki raqami bo'ladi va u `AusUser`ga bog'lanadi.
3. Qo'ng'iroq tugagach ATS platformaga xabar yuboradi (webhook): kim, qachon, necha soniya, javob bo'ldimi.
4. Platforma buni avtomatik `CALL` qilib yozadi. Ishchi hech narsa bosmaydi.

**Nima kerak**
- SIP raqam (operatordan) va bir vaqtda gaplasha oladigan liniyalar soni.
- Har ishchiga SIP telefon apparati yoki kompyuter/telefondagi softphone ilova.
- ATS turadigan server yoki bulutli ATS obunasi.
- Webhook yoki API imkoniyati. Operator tanlashda birinchi so'raladigan narsa shu.

**Kamchiligi:** o'rnatish, sozlash va oylik xarajat bor. Aniq narxni operatorlardan so'rash kerak, bu hujjatda taxminiy raqam yozilmagan.

## Taqqoslash

| | A: tugma | B: ofis telefoni |
|---|---|---|
| Qurilma | kerak emas | SIP telefon yoki softphone |
| Oylik xarajat | yo'q | bor |
| Avtomatlik | yarim (ishchi natijani belgilaydi) | to'liq |
| Davomiylik | bilinmaydi | aniq |
| Ofisdan tashqarida | ishlaydi | softphone bo'lsa ishlaydi |

## Tavsiya

Avval A. Arzon, tez quriladi va ishchilar qo'ng'iroqni platformadan qilishga o'rganadi. Ofis va doimiy jamoa bo'lganda B ga o'tiladi. Ikkalasi ham bitta jurnalga yozadi, shuning uchun hisobot qayta qurilmaydi.

## Qurishdan oldin hal qilinadigan savollar

- Qo'ng'iroq reytingga yoki bonusga ta'sir qiladimi, yoki faqat ko'rsatiladimi? Ta'sir qilsa, tugmani bekorga bosish vasvasasi paydo bo'ladi.
- B variantda suhbat yozib olinadimi? Yozib olinsa, mijozni ogohlantirish va saqlash tartibini yurist bilan kelishish kerak.
- Mijoz raqami tashqi ATS xizmatiga chiqishiga rozimizmi? Hozirgi qoida bo'yicha telefon raqamlari tashqariga yuborilmaydi.
