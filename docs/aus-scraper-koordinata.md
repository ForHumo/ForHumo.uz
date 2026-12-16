# AUS Scraper — joymee'dan aniq koordinata olish

> **Maqsad:** AUS e'lonlari xaritada aniq pin bilan chiqishi uchun scraper har e'longa
> `lat`/`lng` qo'shib yuborsin. Bizning ingest (`src/lib/realtor-bot.ts`,
> `lat: num(get(r,"lat"))` / `lng: num(get(r,"lng"))`) buni allaqachon o'qiydi —
> faqat scraper tomoni koordinatani qo'shishi kerak. **Scraper founder tomonida** yoziladi.
>
> Tekshirildi: 2026-12-16 (joymee jonli API, browser orqali).

## Qisqacha

joymee = Next.js frontend + `api.joymee.uz` REST backend + **Yandex Maps**.
Koordinata standart **WGS84 `lat`/`lng`** — Google Maps bilan bir xil, **konvert shart emas**.

Koordinata manbai 2 ta:

| Endpoint | Nima qaytaradi | Ishlatish |
|---|---|---|
| `GET /api/v1/announcement/map/?latitude=&longitude=&radius=` | `{id, pricing, location:{latitude,longitude}}` ro'yxati | **BULK** — tiling bilan hamma koordinatani olish |
| `GET /api/v1/announcement/<id>/` | to'liq e'lon + `location:{latitude,longitude}` + `district{id,name}` + `region{id,name}` + `address_line` | bitta e'lonni boyitish |

⚠️ Oddiy ro'yxat `GET /api/v1/announcement/?page=N` koordinata **BERMAYDI** (faqat `address_line` + tuman).

⚠️ Barcha e'londa koordinata yo'q — joymee'da post qo'yishda joylashuv **ixtiyoriy**.
Koordinatasiz e'lonlar map-endpoint'da umuman chiqmaydi va bizda tuman-markazda qoladi
(manba cheklovi, bug emas).

## Map-endpoint tafsiloti

```
GET https://api.joymee.uz/api/v1/announcement/map/
    ?latitude=<markaz lat>
    &longitude=<markaz lng>
    &radius=<km>
    [&c_type=sale|rent]
    [&deal_type=<N>]
```

Javob — JSON (indeksli obyekt yoki massiv), har element:
```json
{ "id": 141610,
  "pricing": { "currency": 1, "currency_display": "so'm", "price": 450000, "price_from": null, "price_to": null },
  "location": { "latitude": 41.3675715, "longitude": 69.2903344 } }
```

### Muhim cheklov: bitta so'rov MAKS **1000** element

- `page`/`page_size` map-endpointda **ISHLAMAYDI** (e'tiborsiz — hamma sahifa bir xil 1000 ni qaytaradi).
- `radius` kattalashsa ham 1000'da to'xtaydi.
- Shuning uchun **yagona yo'l — geo bo'yicha tiling** (kichik radiusli kataklarga bo'lish).

O'lchangan zichlik (Toshkent markazi `41.311, 69.280`):

| radius | qaytgan son |
|---|---|
| 1 km | 504 (cap'dan past ✓) |
| 2 km | 1000 (cap) |
| 5 km | 1000 (cap) |
| Samarqand 10 km | 258 (cap'dan past ✓) |

→ Zich markazda **~1 km radius** 1000'dan kam beradi; chekka/viloyatda kattaroq radius ham yetarli.

## Algoritm (adaptiv tiling + recursion)

Eng ishonchli usul — **adaptiv**: katak 1000 qaytarsa, uni mayda bo'lakларga bo'l (quadtree).

```
koordinatalar = {}          // id -> {lat, lng}   (dubl bo'lmasin)

fetchTile(lat, lng, radius):
    data = GET /announcement/map/?latitude=lat&longitude=lng&radius=radius
    if len(data) >= 1000:
        # katak to'la — 4 ga bo'lib chuqurroq ketamiz
        yarim = radius / 2
        for (dlat, dlng) in 4 ta chorak markazi (yarim siljish bilan):
            fetchTile(lat+dlat, lng+dlng, yarim)
    else:
        for item in data:
            koordinatalar[item.id] = item.location   # dubl avtomatik yo'qoladi
```

- Boshlanishi: butun O'zbekistonni qamrovchi katta katak YOKI to'g'ridan shahar/viloyat markazlari ro'yxati bilan.
- `radius` km bo'lgani uchun lat/lng siljishini km→daraja bilan hisobla:
  `1° lat ≈ 111 km`; `1° lng ≈ 111 × cos(lat) km` (Toshkentda ≈ 83 km).
- Dubl `id` bo'yicha o'z-o'zidan tashlanadi (overlap zararsiz).
- `c_type=sale` va `c_type=rent` alohida yurit (yoki c_type'siz — ikkalasi birga keladi).

### Toshkent uchun oddiy variant (recursion'siz)

Toshkent ~30×30 km. 1 km qadamli to'r (grid) bilan har nuqtada `radius≈0.8 km`:
~30×30 = 900 so'rov, har biri ≤1000. Dublni `id` bo'yicha tashla. Markaz:
`41.311, 69.280`, chegara taxminan lat 41.18–41.40, lng 69.12–69.45.

Viloyat markazlari (misol): Samarqand `39.654, 66.959`, bular uchun radius 10–15 km yetadi.

## Scraper'ga ulash (integratsiya)

1. Har e'lonni odatdagidek scrape qil (sarlavha, narx, tuman, ...).
2. Yuqoridagi tiling bilan `id → {latitude, longitude}` lug'atini yig'.
3. Har e'lon qatoriga qo'sh:
   - `lat` ← `location.latitude`
   - `lng` ← `location.longitude`
   (map-endpointda bo'lmagan `id` = koordinatasiz; `lat`/`lng` bo'sh qoldir — bizda tuman-markazda chiqadi.)
4. Qatorni odatdagidek bizning ingest'ga yubor. Tamom — ilova o'zgarmasdan pin "aniq" bo'ladi.

> Agar scraper allaqachon e'lon detail sahifasini (`/announcements/<id>`) oladigan bo'lsa,
> koordinatani per-e'lon API'dan ham olsa bo'ladi: `GET /api/v1/announcement/<id>/` →
> `location.latitude` / `location.longitude`. Lekin BULK map-endpoint tez va kam so'rovli.

## Odob (rate limit)

- So'rovlar orasida kichik pauza qo'y (masalan 200–500 ms), bir vaqtda 2–3 dan ko'p parallel yubormа.
- Natijani keshlab, kunlik/haftalik re-scrape qil (koordinata kam o'zgaradi).

## Tayyor skript (alohida, mustaqil — hozirgi scraper'ga tegmaydi)

Yuqoridagi reja asosida ishlaydigan scraper yozib qo'yilgan. U joymee API'dan tortib,
AUS importi kutgan **native formatli CSV** chiqaradi (koordinata bilan). Hozirgi
Browse AI scraper'ga ham, ingest kodiga ham tegmaydi.

- Sof mantiq (mapping + CSV): `src/lib/joymee-scrape.ts` (+ `src/lib/joymee-scrape.test.ts`, 15 test).
- Runner (CLI): `scripts/joymee-scrape.mts`.

Ishga tushirish:
```bash
npx tsx scripts/joymee-scrape.mts --deal sale --max 50      # tez sinov: 50 ta
npx tsx scripts/joymee-scrape.mts --deal sale               # barcha sotuv e'lonlari
npx tsx scripts/joymee-scrape.mts --deal rent --geo-only    # faqat koordinatasi borlari
```
Bayroqlar: `--deal sale|rent|daily`, `--max N`, `--out path.csv`, `--concurrency N`,
`--delay MS`, `--region ID`, `--geo-only`. Chiqish: `scripts/joymee-out/joymee-<deal>.csv`
(gitignore'da). So'ng shu CSV'ni AUS import orqali yuklang — `lat`/`lng` avtomatik o'qiladi,
pin "aniq" bo'lib chiqadi.

> Ishlash: (1) `/announcement/?deal_type=&ordering=newest&page=N` bilan id'larni yig'adi;
> (2) har id uchun `/announcement/<id>/` — to'liq detalь + koordinata; (3) native CSV yozadi.
> Detalь koordinatani o'zi beradi, shu sababli map-tiling shart emas (tiling faqat
> koordinata-only bulk kerak bo'lsa alternativа).
