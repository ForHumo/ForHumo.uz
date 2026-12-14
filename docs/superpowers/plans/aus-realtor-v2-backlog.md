# AUS Realtor — 2-versiya backlog

> Founder (2026-12-14) tomonidan aytilgan, 2-versiyaga qoldirilgan ishlar.
> 1-versiya (premium dizayn + quyidagi 7 tuzatish) tugagach qilinadi.
> Bu fayl faqat eslatma — tasdiqlanган reja emas.

## 2-versiya talablari

1. **AI qidiruv (ovozli ham).** Qidiruvga erkin matn: "falon tumandan, falondaka etajli, falon summa atrofida uy kerak" deb yozilsa (yoki aytilsa), AI barcha e'lonlardan shunga mos uylarni chiqaradi. Ovoz orqali ham ishlasin (mikrofon → matn → filtr). Hozirgi `aus-listings.ts buildListingWhere` + `src/lib/ai.ts` ustiga quriladi; NL→filtr naqshi Market `api/ai/search` da bor.

2. **"AUS Realtor" wordmark — bronza gradient.** Yon paneldagi "AUS Realtor" yozuvi logo rangidaka bir necha xil bronza/oltin gradient bilan, yaltirab turadigan (metallik) bo'lsin.

3. **Profil (pastda, "abduvoris") — Humo ID rasm + sozlamalar.** Hozir faqat ism+rol matn. Humo ID profil rasmini ko'rsatish (For Humo sessiyasidan), yaxshi ko'rinadigan o'lchamda. Yonida **Sozlamalar** tugmasi: til/rejim (tema) o'zgartirish + qo'shimcha sozlamalar.

4. **Chiqish tugmasi hover.** Sichqoncha olib borilganda rang **qizil** bo'lsin + ikonka **animatsiya** (masalan eshik/strelka siljishi).

5. **Premium animatsiyalar (ko'p joyda).** 2-versiyada ko'p joyga premium animatsiyalar qo'shiladi — alohida reja tuziladi. Hozir EMAS, esdan chiqmasin.

6. **Yon panel yig'ish/ochish (collapse).** Yon panelni yig'ib/ochib bo'lsin. Yig'ilganda faqat yozuvlar yashirinadi; ikonka va logolar qolaveradi (icon-only rail).

## Keyin: Google Maps integratsiyasi
- Founder Google Cloud'da sozlaydi (2 kalit: brauzer + server, budjet+quota cap).
- Tavsiya: xarita ko'rsatish Leaflet/OSM (bepul), Google faqat geocoding (+ autocomplete).
- Env: `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY`, `GOOGLE_MAPS_API_KEY`.
- Bitta integratsiya barcha For Humo loyihalariga (AUS, BN, boshqalar) ishlatiladi.
