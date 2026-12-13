# AUS Realtor platformasi — dizayn hujjati (v1)

> Sana: 2026-12-14 · Holat: tasdiq kutilmoqda · Muallif: Claude + founder (brainstorming)
> Keyingi qadam (tasdiqdan so'ng): vizual dizayn (Claude Design Canvas + Figma MCP) → so'ng `superpowers:writing-plans`.

## Niyat (nega)

AUS rieltor botida (`@AUS_GroupBot`) ishchilar uchun chalkashlik ko'payyapti. "AUS Realtor" — ichki, ochiq bo'lmagan veb-platforma: ishchilarga tozaroq, qulayroq ish yuzasi beradi — uylar va mijozlar **kartalar** ko'rinishida, bir joydan ko'rish / tanlash / botga yuborish. Platforma hozirgi bot bilan **bir xil baza va bir xil AI**'ni baham ko'radi, shuning uchun ish hech to'xtamaydi.

**Kim uchun:** AUS ichki ishchilari (hozir 2–3 kishi) — Mijoz menejeri, Bitim rieltori — va Admin (founder).

**Nega hozir:** bot bitta oqimda hamma narsani ko'rsatgani uchun chalkashyapti; web yuzasi ma'lumotni kengroq, aniqroq ko'rsatadi.

## Maqsadlar (goals)

- Bot bergan hamma imkoniyat web'da ham bo'lsin: uylar ro'yxati, mijozlar, mos uy topish (matching), bitim bosqichi (pipeline), rasm + joylashuv (suv belgili).
- **Kartalar** (marketplace uslubi): bir kartada bir nechta rasm; ba'zi uyda 9 ta rasm, ba'zisida faqat 1 ta joylashuv.
- **Kartadan tanlab botga yuborish:** kerakli narsani (rasm / joylashuv / to'liq ma'lumot) belgilab, bitta tugma bilan kerakli odamga (ishchi yoki botni ochgan mijoz) yoki o'ziga AUS bot orqali yuborish.
- **Yopiq:** `forhumo.uz/aus/`, ikki qulf (sayt beradigan login+parol + Humo ID), ochiq havolasiz, qidiruvda chiqmaydi.
- Bot bilan **bitta baza + bitta AI**; ish to'xtamaydi.

## Maqsad emas (non-goals, v1)

- Excel/xlsm ichida ko'rish/tahrir — **keyingi faza** (founder qarori: keyinroq).
- Botni almashtirish — hozircha ikkalasi yonma-yon (kelajak format keyin hal qilinadi).
- Scraper'ni qayta yozish — u sizda ishlab turibdi, tegilmaydi.
- Ommaga ochiq sahifa / SEO — yo'q (platforma yopiq).

## Anti-maqsad (shu bo'lsa — muvaffaqiyatsizlik)

- Alohida baza/ilova qilib, ma'lumot botdan ajralib qolishi.
- Ochiq, o'zi ro'yxatdan o'tiladigan sayt bo'lib qolishi.
- Ruxsatsiz begona kishining kira olishi.

## Cheklovlar (For Humo konventsiyalari — majburiy)

- Hozirgi For Humo Next.js (15) ilovasi **ichida**, `/aus` bo'limi; bir xil Prisma/Neon baza; mavjud rieltor kutubxonalari qayta ishlatiladi: `realtor-match` (matching), `realtor-watermark` (suv belgi), AUS bot send helperlari, `realtor-i18n` (uz/ru/en).
- **WEB UI — EMOJI YO'Q.** Emoji istisnosi faqat bot fayllariga tegishli (`realtor-bot.ts` va h.k.), web platformaga EMAS. Faqat Lucide ikonkalar.
- Styled dropdown (native `<select>` yo'q); joylashuv har doim kartada (MapPicker); module shell pattern (`fixed inset-0`, opaque fon); Tailwind v4 dark-mode token qoidasi.
- Til: uz asosiy; `realtor-i18n` (uz/ru/en) qayta ishlatiladi, shuning uchun uch til deyarli bepul.
- Deploy: `git push origin main` → Vercel; DB o'zgarishi `prisma db push` (interaktiv migratsiya emas).
- **Auth:** asosiy For Humo NextAuth Google oqimiga TEGILMAYDI (CLAUDE.md qoidasi: provider qo'shilmaydi). `/aus` o'z app-darajasidagi qulfiga ega.

## Yondashuvlar (approaches)

**Yagona mantiqiy yo'l (tanlangan):** platformani For Humo ilovasi ichida `/aus` qilib qurish, bot bilan umumiy baza + AI.

Rad etilgan variantlar:
- **Alohida ilova/repo + alohida baza** — bot bilan ma'lumot ajraladi (siz talab qilgan "bitta miya" buziladi), login va AI ikki marta yoziladi, xarajat ikkilanadi.
- **Telegram Mini App ichida** — Telegram ichidagi veb; lekin founder to'liq "saytdek" platforma, 2-qulf (Humo ID), kartalar va kelajakdagi Excel'ni xohladi — bular to'liq web'da qulayroq.

## Qaror qilingan "qanday" (the how)

### 1) Joylashuv va kirish (2 qulf)
- Manzil `forhumo.uz/aus/*`; gate/middleware bilan himoyalangan; `robots` disallow + `noindex`.
- Yangi model **`AusUser`**: `username` (unique), `passwordHash` (bcrypt/argon2), `role` (`manager` | `dealer` | `admin`), `humoId` (bog'langan, tasdiqlangan), `active`, `createdBy`, `createdAt`. Odam **o'zi ro'yxatdan o'tmaydi** — admin yaratadi va parolni beradi.
- **1-qulf:** `/aus/login` — username + parol → `/aus` uchun alohida, imzolangan sessiya cookie (NextAuth'dan mustaqil; HttpOnly + Secure).
- **2-qulf (Humo ID):** o'sha cookie bilan birga foydalanuvchi For Humo'ga ham kirgan bo'lishi (Google → Humo ID) va sessiyadagi `humoId` `AusUser.humoId`ga teng bo'lishi shart. Ikki qulf mustaqil: parolni bilish + o'z Humo ID identifikatsiyasi.
- Rollar: **manager** (mijoz kiritish/ko'rish), **dealer** (bitim/pipeline), **admin** (hammasi + foydalanuvchi qo'shish/parol berish).

### 2) Kartalar
- `/aus` asosiy ekrani: uylar (`RealtorListing`) marketplace uslubidagi kartalar panjarasida. Har kartada: rasm karuseli (`photos[]`), narx + valyuta, tur (SALE/RENT), xonalar, tuman, mo'ljal; `lat/lng` bo'lsa kichik xarita belgisi. Rasmlar **suv belgili** (`watermarkTiled`).
- Filtr/qidiruv: tur, tuman, narx, xona (botdagi/matchdagi mantiq).
- Mijozlar (`RealtorBuyer`) alohida ro'yxat; har mijoz uchun mos uylar (`realtor-match` qayta ishlatiladi) + bitim bosqichi (`RealtorLead.status`: NEW/CONTACTED/VIEWING/DEAL/CLOSED/DEAD).

### 3) Kartadan botga yuborish
- Har kartada maydon tanlash (checkbox): **Rasmlar / Joylashuv / To'liq ma'lumot**.
- "Botda yuborish" tugmasi — qabul qiluvchini tanlash: **o'zim** | **ishchi** (`RealtorAgent`) | **mijoz** (`RealtorBuyer`, faqat `telegramChatId` bor bo'lsa).
- Server amal: AUS bot (`REALTOR_BOT_TOKEN`) orqali tanlangan maydonlarni tanlangan chatga yuboradi — rasmlar suv belgili (album/bitta), joylashuv Telegram `location`, to'liq = karta matni. Mavjud bot send helperlari qayta ishlatiladi.
- **Cheklov:** Telegram faqat botni `/start` qilgan chatga yubora oladi. Botni ochmagan qabul qiluvchi dropdownda bloklangan/ko'rsatilgan bo'ladi; begona mijozga to'g'ridan yuborilmaydi (u avval botni ochadi, yoki ishchiga yuborilib, ishchi uzatadi).

### 4) AI va ma'lumot
- Bir baza, bir AI: matching/geokod funksiyalari bot va web'da bir manbadan. Web yangi AI chaqiruvi qo'shmaydi — borini ishlatadi (xarajat tejaladi).

### 5) Bot to'xtamasligi
- Web qo'shilishi bot kodiga tegmaydi; ikkalasi bir bazaga yozadi/o'qiydi. Deploy davomida bot ishlab turaveradi.

## Builderga qoladigan narsalar

- Aniq ekran dizayni — keyin Canvas + Figma'da ishlab chiqiladi.
- `AusUser` modeli + `prisma db push`.
- `/aus` layout (module shell), `/aus/login`, kartalar ekrani, mijozlar ekrani, "botga yuborish" amali.
- Birinchi admin foydalanuvchini yaratadigan kichik seed/skript.

## Fazalar

- **Faza 1:** auth (2 qulf) + uylar kartalari + mijozlar + matching/pipeline ko'rish + kartadan botga tanlab yuborish. (Bot imkoniyatlari bilan parity.)
- **Faza 2:** Excel/xlsm ichida ko'rish/tahrir + hisobot shunda (founder: keyinroq).
- **Faza 3+:** ovoz (bot v2 bilan) va boshqa kichik qulayliklar.

## Ochiq (founder tasdig'i kerak)

1. **Humo ID 2-qulf mexanizmi** yuqoridagidek — login+parol + For Humo Humo ID mosligi. To'g'rimi?
2. **Faza 1 tahrir bo'linishi:** uylar scraper'dan kelgani uchun KO'RISH + YUBORISH (web'da tahrirlanmaydi — scraper qayta yozadi); mijozlar va pipeline holati TAHRIRLANADI. Shu bo'linish to'g'rimi? (To'liq uy/mijoz tahriri — Faza 2, Excel bilan.)
