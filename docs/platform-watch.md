# Platforma yangiliklari — kuzatuv ro'yxati

> Maqsad: Instagram / YouTube / Telegram yangi imkoniyatlarini o'tkazib yubormaslik.
> Rangli tugmalarni (Telegram 9.4) o'tkazib yuborgandan keyin ochildi.
> Oxirgi to'liq tekshiruv: **2026-12-13**.

## Rasmiy changelog manbalari (har doim shu yerdan tekshir)
- **Telegram Bot API:** https://core.telegram.org/bots/api-changelog
- **Telegram to'lov (Stars):** https://core.telegram.org/bots/payments-stars · https://core.telegram.org/bots/payments
- **Telegram Mini Apps:** https://core.telegram.org/bots/webapps
- **YouTube Data API:** https://developers.google.com/youtube/data/revision_history
- **YouTube Analytics API:** https://developers.google.com/youtube/analytics/revision_history
- **Instagram Platform:** https://developers.facebook.com/documentation/instagram-platform/changelog/
- **Instagram Messaging:** https://developers.facebook.com/documentation/business-messaging/instagram-messaging/changelog

---

## Holat: 2026-12-13

### Telegram Bot API (biz eng ko'p ishlatamiz) — eng yangi: 10.5 (2026-11-22)
Biz uchun muhim 2026 yangiliklari:
- **9.4 (02-09):** tugma `style` (ko'k/yashil/qizil rang) ✅ QO'LLANDI (rieltor bot) · tugmada custom emoji (`icon_custom_emoji_id`, egasi Premium kerak).
- **9.5 (03-01):** `date_time` matn entity · `sendMessageDraft` hamma botга · a'zo teglari.
- **9.6 (04-03):** managed botlar (token boshqarish API) · so'rovnoma yaxshilandi.
- **10.0 (05-08):** guest mode (bot a'zo bo'lmagan chatда javob berishi) · reaksiya boshqaruvi · media-li so'rovnoma.
- **10.1 (06-11):** **Rich Messages** — sarlavha/jadval/ro'yxat/katlanadigan iqtibos/formula + AI javobini oqim bilan yuborish (`sendRichMessage`). ← hisobotlar/AI uchun juda foydali.
- **10.2 (07-14):** **Ephemeral xabarlar** (guruhда faqat bitta kishi ko'radigan javob) · Communities · **⚠️ Mini App xavfsizligi: boshqa domendan Mini App metodlari TAQIQLANDI, 2026-07-20 dan avtomatik** (BotFather'да opt-out). ← bizning Mini App'lar buzilmaganини tekshirish kerak.
- **10.3 (08-24):** **o'chirilgan (disabled) tugmalar** · rich-message tugmalari · `can_send_welcome_messages` admin huquqi.
- **10.4 (11-09):** **HTML widgetlar** (`sendWidget`, faqat shaxsiy chat, forward bo'lmaydi) · ephemeral callback javoblari · TON hamyon kartalari.
- **10.5 (11-22):** `setMySettings` (bot sozlamalarini kod bilan: privacy/guruhga qo'shish/inline/callback rejimi) · `getMe`→`BotFullInfo` · bot egasi 10 kishini taklif qilishi.

**To'lov qoidasi (YANGI EMAS, lekin bilish SHART):** Telegram bot/Mini App ichida **raqamli (digital) tovar va xizmatlar faqat Telegram Stars (XTR)** bilan sotiladi (Apple/Google qoidasi). **Jismoniy tovarlar** — Click/Payme kabi oddiy provayderlar bilan bo'ladi. → BN jismoniy tovar = OK; Telegram ichidagi raqamli xizmat (obuna/video) = Stars kerak bo'lishi mumkin.

### YouTube Data API — biz uchun 2026 muhim
- **Shorts uchun maxsus muqova (thumbnail) — 2026-11-03:** `thumbnails.set` endi Shorts'ga custom muqova qo'yadi (`shortsAspectRatio`). ← BN reel (vertikal = Shorts) muqovasini API bilan qo'ysa bo'ladi.
- **Tekshirilmagan loyihadan yuklash endi private-only emas (~2026-11):** avtomatik yuklash osonlashdi.
- **Kvota granular bo'ldi:** `videos.insert`/`search.list` alohida kvota; ~kuniga 100 yuklash. ← avtomatlashtirishда rejalash.
- Maxsus Shorts endpoint YO'Q (vertikal ≤3 daqiqa avtomatik Short) · `videos.batchGetStats`.

### Instagram Platform API — biz uchun 2026 muhim
- **Instagram Login bilan yangi API — 2026-04-27:** **Facebook sahifasi SHART EMAS**, `graph.instagram.com`. ← BN reel'ni IG'ga avtomatik joylash ancha osonlashdi.
- **Reels joylash:** `media_type=REELS` · **Trial Reels** (obuna bo'lmaganlarga sinov reel) · caption add-on (so'rovnoma/izoh — FB Login) · Audio API.
- **AI-kontent va "Paid partnership" belgisi** joylash paytida (muvofiqlik).
- **Versiya:** v26.0 (2026-07-29); v21.0 ~2027-01-21 da olib tashlanadi → migratsiyani rejalash.

---

## For Humo — qo'llash jurnali (adoption log)
- ✅ **2026-12-13** — Telegram tugma ranglari (9.4 `style`): rieltor botда. Keyingi: BN kanal boti + Zayler botга ham.
- ⬜ Mini App xavfsizligi (10.2, 2026-07-20): 10 botning Mini App'lari cross-origin metod ishlatmasligini tekshirish.
- ⬜ Rich Messages (10.1): rieltor/BN hisobotlarини jadval/sarlavha bilan chiroyliroq.
- ⬜ Disabled tugmalar (10.3): "yuborilgan"/"sotilgan" holatini o'chirilgan tugma bilan.
- ⬜ YouTube Shorts thumbnail API + IG Login API: BN reel avto-joylash (hozir qo'lda + link).

## Tekshirish tartibi
- Oyiga 1 marta yuqoridagi changelog'larni ko'rib, yangi bandlarni shu faylga qo'shamiz (avtomatlashtirish rejada).
