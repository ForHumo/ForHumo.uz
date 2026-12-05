# Huquqim — tezkor xabar uchun o'z kamera ekrani (qisqa dizayn)

Holat: founder tasdiqladi (2026-12-05). Hajm: kichik o'zgarish (bitta yangi ekran + media.ts ulanishi + yangi APK).

## Maqsad va sabab
Tezkor xabarda "Kamera" tizim kamerasini (expo-image-picker `launchCameraAsync`) ochadi: Huquqim dizaynidan chiqib ketadi, video 60 s cheklovi va sifat tizimga bog'liq. O'rniga Huquqim dizaynidagi o'z ekranimiz: rasm/video, preview "Qayta olish / Tayyor", yozish taymeri + 1 daqiqalik aylana, video OVOZLI. Founder bu dizaynni 3-bosqich sinovida tasdiqlagan.

## Maqsadlar
- `capturePhoto()` va `recordVideo()` tizim kamerasi o'rniga o'z ekranni ochadi; natija avvalgidek `PickResult` (tezkor.tsx `added()` o'zgarmaydi).
- Ekran: to'liq ekranli preview; pastda katta tugma; tepada chiroq (flash/torch) va old/orqa kamera almashtirish; yopish (X).
- Rejim chaqiruvga qarab: rasm yoki video (ekran ichida rejim almashtirish yo'q).
- Video: tugma atrofida 60 s aylana to'ladi + taymer (m:ss); 60 s da o'zi to'xtaydi; ovozli.
- Mikrofon ruxsati faqat birinchi videoda so'raladi; rad etilsa video ovozsiz yoziladi va kichik yozuv ko'rsatiladi (Claude taklifi, founder tasdiqladi).
- Preview: rasm — Image; video — expo-video pleyer. "Qayta olish" faylni darhol o'chiradi; "Tayyor" — `keep()` bilan `Paths.document/tezkor`ga (galereyaga tushmaydi).
- Rasm EXIF'siz (`exif: false`), sifat 0.85 (avvalgidek).
- Tezkor chiqish (`clearQuickMedia`) kamera kesh papkasini ham o'chiradi.

## Maqsad emas
- Galereyadan tanlash — o'zgarmaydi (`pickFromLibrary`).
- Maxfiy video (HuquqCameraView / Camera2 moduli) — tegilmaydi.
- Zoom, fokus-tap, filtrlar, ekran ichida rasm↔video almashtirish.

## Anti-maqsadlar
- Fayl telefon galereyasiga yoki umumiy papkaga tushsa — muvaffaqiyatsizlik.
- Native Alert, emoji, kirill matn.
- Ruxsat rad etilganda ekran qotib qolishi yoki bo'sh qora ekran.

## Cheklovlar
- Expo SDK 58, `expo-camera` (yangi bog'liqlik) → yangi APK; app.json plugin: kamera + mikrofon (`recordAudioAndroid: true`). runtimeVersion appVersion siyosati: APK bilan versiya ko'tariladi, yangi JS'ni eski APK'larga OTA qilmaslik.
- Matnlar `src/i18n/uz.ts` orqali, lotin o'zbekcha; dialoglar `uiAlert`; ikonkalar Lucide.

## Yondashuvlar
1. **expo-camera `CameraView` (tanlandi).** Tayyor rasm/video/ovoz/flash/facing; kam kod; Expo bilan mos. Kamchilik: yangi native bog'liqlik → yangi APK.
2. **O'z Camera2 modulimizni (HuquqCameraView/VideoCapture) qayta ishlatish.** Bog'liqliksiz, lekin modul shifrlangan bo'lakli dalil yozishga qurilgan; oddiy rasm + bitta mp4 rejimini qo'shish murakkab va dalil kodiga xavf.
3. **expo-image-picker'da qolish.** Dizayn talabini bajarmaydi.
Founder 1-ni tasdiqladi (Claude qarori, sabab: soddalik va dalil kodini xavfsiz qoldirish).

## Quruvchiga qoldirilgan
- Ekranni Expo Router route (masalan `src/app/kamera.tsx`, modal) yoki tezkor.tsx ichidagi to'liq ekranli komponent qilish; natijani `PickResult` sifatida qaytarish mexanizmi (promise-registry yoki shunga o'xshash).
- Aylana chizish usuli (react-native-svg yoki Animated), ranglar mavjud tema tokenlaridan.
