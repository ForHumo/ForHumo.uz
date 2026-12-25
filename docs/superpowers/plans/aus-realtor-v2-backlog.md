# AUS Realtor — 2-versiya backlog

> Founder (2026-12-14) tomonidan aytilgan, 2-versiyaga qoldirilgan ishlar.
> 1-versiya (premium dizayn + quyidagi 7 tuzatish) tugagach qilinadi.
> Bu fayl faqat eslatma — tasdiqlanган reja emas.

> ✅ **HAMMASI BAJARILDI (2026-12-25):** quyidagi v2 talablari + e'lon sanasi + sotix.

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
- ✅ BAJARILDI (2026-12-14): Google Maps JS ishga tushdi — e'lon kartasida xarita + mijoz pinlari, "Xaritada ko'rish" (barcha e'lonlar pin), galereya swipe/zoom. Tuman markazlari fallback (xarajatsiz). `aus-geo.ts`, `aus-map.tsx`, `aus-map-view.tsx`.

---

## 2026-12-14 (Maps feedback'dan — keyingi versiya)

### 6. Chiqitdon (Trash) — umumiy, 90 kun
- Ishchi biror e'lonni **chiqitdonga tashlashi** mumkin (uy sotilgan / endi kerak emas) — ro'yxatda chalg'itmasin.
- **Umumiy chiqitdon:** bitta ishchi tashlasa, boshqa ishchilar ham ko'radi (e'lon hammaning ro'yxatidan yo'qoladi).
- **Sabab majburiy:** nega tashlayotgani yoziladi (keyin qayta ishlaganda qiynalmaslik uchun).
- E'lon chiqitdonda **90 kun** turadi, so'ng **o'zi o'chadi** (cron — lekin Hobby'da kunlik cron; shunга mos).
- Chiqitdondan **qaytarish vakolati faqat founder'da** (admin). Oddiy ishchi qaytara olmaydi.
- Model: `RealtorListing`ga `trashedAt`/`trashedById`/`trashReason` qo'shish yoki alohida `RealtorTrash` jadvali. Ro'yxat GET'lari `trashedAt: null` bilan filtrlanadi (xuddi BN `hidden` naqshi).

### 7. Saqlab qo'yish (Saqlanganlar)
- Ishchi e'lonni **o'ziga saqlab qo'yadi** ("bugun ko'rib qo'ydim, ertaga sotaman — qidirib yurmay").
- **Shaxsiy** (har ishchi o'ziniki). Model: `RealtorSaved(userId, listingId, @@unique)`.
- Agar saqlangan uy bazadan/ro'yxatdan ketsa — Saqlanganlarda **"Uy endi ro'yxatda yo'q"** deb ko'rsatiladi + **chiqitdon ikonkasi** (uni bosib chiqitdonga tashlash mumkin).

### 8. Hisobot — jamoaviy / leaderboard + Excel (ALOHIDA REJA KERAK)
> Founder: "to'liq sinchkovlik bilan o'ylab reja tuzamiz, keyin alohida ishlaymiz." Tepadagi tuzatishlardan keyin.
- **Excel eksport** funksiyasi (Uylar / Hisobot / Realtor'lar).
- **Hisobot hammaga bir xil ko'rinadi** (hozir ham shunday).
- **Kim qancha ishladi:** kim nechta e'lon yopdi, qancha mijoz bilan gaplashdi.
- **Ishchi kartalari** (Realtor'lar bo'limida): A ishchini bossa → "Shuncha odam bilan gaplashdi", "Shuncha mijozni sotuvchi bilan kelishtirib pul oldi" ($ va so'm **alohida**), va h.k.
- **Bellashuv (gamification):** ma'lum davrda 1-2-3 o'rinlarга **bonus (pul)** — ishchilar shu uchun kurashadi. Jamoaviy kuchaytiradi.
- Bu bo'lim to'liq alohida brainstorming + reja talab qiladi (model: ishchi harakatlari logi, pul yig'indilari, davr/leaderboard hisobi).
