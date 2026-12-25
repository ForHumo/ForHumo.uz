# Zayler do'koni: bot + Mini App (2026-12-25)

**Maqsad:** @zaylerbot'da begona odam mahsulotni ko'rib, buyurtma berib, kartaga to'lab, chek yuboradi. Jaloliddin (TG 1817061199) chekni botda tasdiqlaydi. Uzum'dan olish yo'li ham ko'rinadi.

**Tasdiqlangan dizayn:** `C:\For Humo\Uzum Market\04-shablon\mini-app-dizayn\index.html` (yorug' studiya, shisha tugma, Z qirralari, Geologica).

## Yondashuvlar
- **Tanlandi:** mavjud Uzum boti va shu Next.js loyihasi ichida, `/zayler` alohida root layout (Header/Footer/AuthBarrier'siz, yengil). `zayler.vercel.app` host'i shu yo'lga rewrite.
- Alohida Vercel loyihasi: ikki deploy, ikki baza ulanishi. Rad etildi.
- `[locale]/zayler`: super-app qobig'i va og'ir bundle keladi. Rad etildi. v1 faqat o'zbekcha.

## Oqim
`AWAIT_RECEIPT` → (chek) → `CHECKING` → `PAID` → `SHIPPED` → `DONE`; `CHECKING` → `REJECTED` → (yangi chek) → `CHECKING`; `AWAIT_RECEIPT|REJECTED` → `CANCELED`.

- Mini App API faqat serverda tekshirilgan `initData` bilan ishlaydi; narx va jami serverda hisoblanadi.
- Chek Mini App'dan yoki bot chatiga rasm/PDF qilib yuboriladi. Ommaviy Blob'ga saqlanmaydi, faqat Telegram `file_id`.
- Jaloliddin'ga yetmasa egaga boradi; ikkalasiga ham yetmasa buyurtma holati o'zgarmaydi va mijozga xato ko'rsatiladi.
- Bir xil chek boshqa buyurtmada ishlatilgan bo'lsa tasdiqlovchiga ogohlantirish chiqadi.
- Rad etish sababi tugma bilan tanlanadi, mijozga yetadi.

## Boshqaruv (botda)
Jamoa: `/dokon`, `/narx`, `/qoldiq`, `/havola`, `/yashir`, `/korsat`. Faqat ega: `/karta` (pul tushadigan karta), `/uzumdokon`. Tasdiqlangan Uzum partiyasidan keyin "Do'konga qo'yish" tugmasi. Narxi 0 tovar mijozga ko'rinmaydi.

## Hozir emas
Avto-to'lov (karta xabarini o'qish / Click), ru/en, Uzum qoldig'i bilan sinxron.
