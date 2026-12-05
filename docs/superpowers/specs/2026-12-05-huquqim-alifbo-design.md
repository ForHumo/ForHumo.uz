# Huquqim — yangi o'zbek lotin alifbosi (qisqa dizayn)

Holat: founder tasdiqladi (2026-12-05). Hajm: kichik-o'rta (bitta o'girish moduli + ko'rsatish nuqtalari + Profil sozlamasi; JS-only, OTA).

## Sabab
O'RQ-1184-son qonun (imzo 21.10.2026, kuchga kirish 22.04.2027; lex.uz/uz/docs/8548754 tekshirildi) yangi alifbo: 28 harf + tutuq belgisi `ʼ`. Yangi harflar: Ğ ğ, Ö ö, Ş ş, Ç ç (o‘→ö, g‘→ğ, sh→ş, ch→ç). "ng" alohida harf emas, yozilishi o'zgarmaydi. Founder ilovani yangi alifboda ko'rsatmoqchi, lekin o'rganmaganlar uchun eski alifbo tanlovi qoladi.

## Qarorlar (founder)
- Variant B: Sozlamalarda "Alifbo: Yangi / Eski"; standart = Yangi.
- Yondashuv: matn eski alifboda saqlanadi, KO'RSATISHDA o'giriladi (yagona funksiya).

## Maqsadlar
- `toNewLatin(text)`: o‘ (barcha shakllari: `‘ ' ʻ \` ’`) → ö, g‘ → ğ (bosh harf: Ö, Ğ), sh/Sh/SH → ş/Ş/Ş, ch/Ch/CH → ç/Ç/Ç; harflar orasidagi qolgan apostrof (tutuq) → `ʼ`. URL va email o'zgarmaydi.
- Interfeys: `tr()` shablonni o'giradi, `{var}` qiymatlariga tegmaydi.
- AI va qonun matnlari: Humo AI javoblari, qonun iqtiboslari, murojaat/hujjat matni (ekranda va yuborilgan/eksport faylda) tanlangan alifboda.
- Profil → "Alifbo" qatori, maxsus (native emas) tanlov; tanlov saqlanadi; butun ilova darhol yangilanadi.

## Maqsad emas
- Server/AI promptlarini o'zgartirish (AI xarajati o'zgarmaydi).
- Foydalanuvchi kiritgan matnni o'girish (chatdagi o'z xabari, o'zi yozgan qoralama maydoni tahrirlash paytida).
- Yangi alifbodan eskiga teskari o'girish (manba doim eski).
- ru/en tillari.

## Anti-maqsadlar
- Seyf tiklash 12 so'zi (inglizcha BIP39: "chair", "fresh") buzilsa — muvaffaqiyatsizlik. URL, raqam, kod, "Huquqim"/"Humo AI" nomlari buzilsa — muvaffaqiyatsizlik.
- Aralash ko'rinish (bir ekranda ham eski, ham yangi) — muvaffaqiyatsizlik.
- Kirill, emoji, native Alert/select.

## Yondashuvlar
1. **Ko'rsatishda o'girish (tanlandi).** Bitta funksiya, uchala manba (UI, AI, iqtibos) bir xil; almashtirish bir zumda; server o'zgarmaydi.
2. uz.ts ni yangi alifboda qayta yozish — AI/iqtiboslar eski qoladi → aralash.
3. AI'ga tanlangan alifboda yozdirish — ikki xil chiqish, AI adashadi, kesh/xarajat.

## Quruvchiga qoldirilgan
- Tanlovni saqlash joyi (mavjud kalit/saqlash naqshi bo'yicha; tezkor chiqish uni o'chirsa standart Yangi'ga qaytadi — maqbul).
- Ilovani qayta chizish mexanizmi (subscribe + root `key` yoki context).
- `tr()` dan tashqarida hardcode qilingan UI matnlarini topib, `tr()` yoki `display()` orqali o'tkazish.
