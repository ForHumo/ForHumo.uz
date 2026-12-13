# AUS Rieltor bot — 2-versiya (v2) rejasi

> Jonli backlog. Founder kichik qulayliklarni aytib boradi → shu yerga yoziladi.
> Hozir HECH NARSA qurilmaydi — v1 barqaror, bular v2 uchun to'planyapti.
> Oxirgi yangilanish: 2026-12-13.

## v1 holati (hozir JONLI)
- Mijoz menejeri → bitim rieltori oqimi (`/yangi_mijoz` + rangli inline tugmalar).
- Bitim rieltoriga mijoz kartasi + "🔍 Mos uylarni ko'rish".
- Uy kartasida "🖼 Rasmlar" (AUS diagonal suv belgisi) + "📍 Lokatsiya" (so'rov bo'yicha).
- 3 til, mijoz self-serve obuna, pipeline tugmalari, AI intake/murojaat.

---

## v2 — tasdiqlangan bandlar

### 1. Ovozli xabar (voice intake) — founder, 2026-12-13
Menejer bitim rieltoriga ma'lumot berganda (intake bosqichi) **matn yozish o'rniga ovozli xabar** yuborsa bo'ladi.
- **Sodda variant:** ovoz → transkripsiya (matn) → eslatma/erkin maydon sifatida ishlatiladi.
- **Kuchli variant:** ovoz → transkripsiya → AI maydonlarni ajratadi (tur/tuman/byudjet/xona/ism/telefon) → yetmaganini so'raydi.
- **Qayta ishlatish (arzon):** Zayler Uzum botida `src/lib/uzum-bot/voice.ts` (`transcribeVoice`, Gemini, 1 chaqiruv) + `normalizeUzLatin` allaqachon bor — shu naqshni rieltor botга ko'chiramiz (yangi AI yo'li qurilmaydi, xarajat minimal).
- **Qaror kerak (v2'da):** sodda yoki kuchli variant? (Men kuchlisini tavsiya qilaman — menejer gapiradi, bot to'ldiradi.)

---

## v2 — nomzod qulayliklar (founder qarori kutilmoqda)

> Bular mening taklifim — rieltor oqimiga mos kichik qulayliklar. Founder "ha/yo'q" belgilaydi yoki o'zinikini qo'shadi.

- **Mijozni tahrirlash:** yaratilgandan keyin bitta maydonni (masalan telefon) hammasini qayta kiritmay to'g'rilash.
- **So'nggi mijozlar:** menejer o'zi kiritgan oxirgi mijozlarni ko'rish/qayta yuborish ro'yxati.
- **Takroriy mijoz ogohlantirishi:** bir xil telefon kiritilsa "bu mijoz allaqachon bor" deb bildirish.
- **Yangi mos uy signali:** mavjud mijozga mos yangi e'lon chiqsa — bitim rieltoriga avtomatik xabar.
- **Mijoz qidirish:** telefon/ism bo'yicha mijozni topish.
- **Tanlangan uyni menejerga qaytarish:** bitim rieltori bitta uyni tanlab, menejerga (yoki mijozga) yuborishi.
- **Lokatsiya/rasm keyin biriktirish:** menejer mijoz kiritgandan keyin ham joylashuv/rasm qo'shishi (o'sha mijozga ulanadi).
- **Menejer statistikasi:** har menejer nechta mijoz kiritgani (kunlik/haftalik).

---

## Eslatmalar
- v2 boshlashdan oldin: ro'yxat to'lgach, tartiblash + har bandga qisqa spec + DB sxema o'zgarishlari (agar kerak bo'lsa) birga rejalashtiriladi.
- Ovoz + bir nechta nomzod bandlar `RealtorBuyer`/`RealtorIntake`'ga kichik qo'shimcha talab qilishi mumkin (bitta db push to'plami bilan).
