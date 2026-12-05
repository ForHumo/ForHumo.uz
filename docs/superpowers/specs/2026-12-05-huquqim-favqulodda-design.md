# Huquqim — favqulodda raqamlar ro'yxati (qisqa dizayn)

Holat: founder tasdiqladi (2026-12-05). Hajm: kichik (bitta ekran + ma'lumot moduli + 2 kirish nuqtasi; JS-only, OTA).

## Sabab
Hozir raqamlar faqat tezkor xabar toifalarida (Yong‘in 101, Huquqbuzarlik 102). Shoshilinch paytda odam toifa tanlamasdan bir bosishda kerakli xizmatga qo'ng'iroq qila olishi kerak; 103 tez yordam umuman yo'q.

## Qarorlar
- Founder: variant A — alohida "Favqulodda raqamlar" ekrani (bosh sahifa + tezkor xabardan kirish); toifalardagi 101/102 qoladi.
- Raqamlar faqat rasmiy manba bo'yicha (oldmy.gov.uz/oz/life-situations/14, gov.uz/oz/fvv): 103 tez tibbiy yordam, 102 ichki ishlar organlari, 101 yong‘in xavfsizligi, 104 gaz avariya xizmati, 1050 qutqaruv xizmati. Tartib shu.
- 112 rasmiy sahifalarda tasdiqlanmagan → hozir qo'shilmaydi (Claude qarori; tasdiqlansa bitta qator).

## Maqsadlar
- `src/quick/emergency.ts`: `EMERGENCY_NUMBERS` (id, phone, nameKey, noteKey, icon) — yagona manba; `QUICK_CATEGORIES` dagi `phone` qiymatlari shu yerdan olinadi (takror yo'q).
- `src/app/favqulodda.tsx`: sarlavha, 5 qator (Lucide ikonka, nom, bir qatorli izoh, katta "Qo‘ng‘iroq" tugmasi). Tugma `Linking.openURL("tel:<raqam>")` — terish oynasi ochiladi, qo'ng'iroqni odam o'zi bosadi (ruxsat kerak emas, oflayn ishlaydi). Xato bo'lsa `uiAlert`.
- Kirish: bosh sahifada ko'zga tashlanadigan tugma/karta; tezkor xabar ekranida kichik havola.
- Matnlar `src/i18n/uz.ts` (alifbo tanlovi avtomatik ishlaydi).

## Maqsad emas
- Server, tezkor toifalar ro'yxati (QUICK_CATEGORY_IDS) o'zgarmaydi.
- Avtomatik qo'ng'iroq (CALL_PHONE ruxsati) yo'q.
- Viloyat/shahar raqamlari, ishonch telefonlari (rasmiy tasdiqsiz).

## Anti-maqsadlar
- Noto'g'ri yoki tasdiqlanmagan raqam — muvaffaqiyatsizlik.
- Tasodifiy qo'ng'iroq; emoji; native Alert; kirill.

## Yondashuvlar
1. **Alohida ekran (tanlandi).** Bir bosish, server o'zgarmaydi.
2. Tezkor xabarga yangi toifalar — server o'zgaradi; tez yordam "xabar" emas, qo'ng'iroq.

## Quruvchiga qoldirilgan
- Bosh sahifadagi tugma ko'rinishi (mavjud `QuickTile`/karta uslubida, `alert` rangida).
- Ikonkalar: HeartPulse (103), Shield (102), Flame (101), gaz uchun mos Lucide ikonka, LifeBuoy (1050).
