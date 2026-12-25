// Rieltor — Joymee ochiq JSON API'dan sotuv e'lonlarini AVTO-yig'ish.
// Ruxsat olingan (2026-12-01, Joymee rahbari — ochiq manba, ichki matching uchun).
// Strategiya (60s serverless limitiga sig'ish uchun): arzon LIST'dan hamma yangi e'lonni
// partial yig'amiz (narx+tuman ishonchli, tur/xona title'dan); faqat xaridorga NOMZOD
// bo'lganlarini DETAL qilamiz (telefon + aniq maydon). Himoya/CAPTCHA yo'q; ohista.

import { prisma } from "@/lib/prisma";
import type { Prisma, RealtorListing, RealtorBuyer } from "@prisma/client";
import { typeFromTitle, roomsFromTitle, areaFromTitle } from "@/lib/realtor-bot";
import { extractDistrict } from "@/lib/realtor-match";
import { matchBuyers } from "@/lib/realtor-match-data";
import { canonDistrict, districtFromAddress } from "@/lib/aus-district";
import { listingUrl } from "@/lib/joymee-scrape";
import { joymeeId, protectedListingIds } from "@/lib/realtor-import";

const API = "https://api.joymee.uz/api/v1";
const UA = "ForHumo-RealtorMatch/1.0 (internal matching; authorized)";

// property_type → bizning matching turi
const PROP_TYPE: Record<number, string> = { 1: "kvartira", 2: "uy", 4: "tijorat", 5: "yer" };

// Joymee deal_type: E'LON — 3=sotuv, 2=oylik ijara. XARIDOR so'rovi — 102=sotuv, 101=ijara.
// region — 59=Toshkent shahri, 69=Toshkent viloyati.
const REGIONS = [59, 69];
const LISTING_STREAMS: [string, number][] = [["SALE", 3], ["RENT", 2]];
const BUYER_STREAMS: [string, number][] = [["SALE", 102], ["RENT", 101]];

interface JCreatedBy { first_name?: string | null; last_name?: string | null; full_name?: string | null }
interface JListItem {
    id: number;
    title?: string | null;
    address_line?: string | null;
    ads_at?: string | null;
    image?: string | null;
    created_by?: JCreatedBy | null;
    pricing?: { price?: string | null; currency_display?: string | null } | null;
}
interface JListPage { results?: JListItem[] }
interface JDetail {
    id: number;
    slug?: string;
    title?: string | null;
    property_type?: number;
    description?: string | null;
    address_line?: string | null;
    phone_number?: string | null;
    ads_at?: string | null;
    location?: { latitude?: number | null; longitude?: number | null } | null;
    district?: { name?: string | null } | null;
    pricing?: { price?: string | null; price_from?: string | number | null; price_to?: string | number | null; currency_display?: string | null } | null;
    detail?: { area_m2?: string | null; room_quantity?: number | null; floor_number?: number | null; floors_count?: number | null } | null;
    seller?: { first_name?: string | null; last_name?: string | null; full_name?: string | null } | null;
    media?: { file?: { url?: string | null } | null }[] | null;
}

function sleep(ms: number): Promise<void> { return new Promise((r) => setTimeout(r, ms)); }

async function jget<T>(path: string): Promise<T> {
    const r = await fetch(`${API}${path}`, { headers: { Accept: "application/json", "User-Agent": UA }, signal: AbortSignal.timeout(10_000) });
    if (!r.ok) throw new Error(`joymee_${r.status}`);
    return (await r.json()) as T;
}

function numOrNull(v: unknown): number | null {
    if (v == null) return null;
    const n = typeof v === "number" ? v : parseFloat(String(v));
    return isFinite(n) ? n : null;
}

// LIST item → PARTIAL yozuv (telefon/lat/lng YO'Q — detaldan keladi)
function listItemToPartial(it: JListItem, dealType: string): Prisma.RealtorListingCreateManyInput {
    const title = it.title || "";
    const cb = it.created_by;
    const sellerName = cb ? ([cb.first_name, cb.last_name].filter(Boolean).join(" ").trim() || cb.full_name || null) : null;
    return {
        sourceId: String(it.id),
        dealType,
        link: listingUrl(it.id), // import bilan AYNAN bir xil: chiqitdon/saqlangan shu havola bilan bog'langan
        propertyType: typeFromTitle(title),
        price: numOrNull(it.pricing?.price),
        currency: it.pricing?.currency_display || null,
        rooms: roomsFromTitle(title),
        areaM2: areaFromTitle(title),
        floor: null,
        district: districtFromAddress(it.address_line),
        addressText: it.address_line || null,
        lat: null, lng: null,
        condition: null,
        description: title || null,
        sellerName,
        phone: null,
        postedBy: null,
        listedAt: it.ads_at ? new Date(it.ads_at) : null,
        photos: it.image ? [it.image] : [],
    };
}

// Eng yangi e'lonlarni LIST'dan (arzon) partial yig'adi — sotuv+ijara, shahar+viloyat oqimlari bo'yicha.
// Tanish e'lon = sourceId yoki HAVOLASIDAGI raqam bo'yicha (CSV importida sourceId yo'q). Tanishining LIST narxi
// >3% tushgan bo'lsa prevPrice saqlab yangilaydi. Har oqim alohida saqlanadi: vaqt tugasa ham topilgani yo'qolmaydi.
export async function scrapeNewPartials(
    opts: { region?: number; maxScanPages?: number; deep?: boolean; streams?: [string, number][]; deadline?: number } = {},
): Promise<{ listings: RealtorListing[]; dropped: RealtorListing[] }> {
    const regions = opts.region ? [opts.region] : REGIONS;
    const streams = opts.streams ?? LISTING_STREAMS;
    const maxScanPages = opts.maxScanPages ?? (opts.deep ? 40 : 120);
    const timeUp = () => opts.deadline != null && Date.now() > opts.deadline;

    const existing = new Map<string, { id: string; price: number | null; currency: string | null }>();
    for (const r of await prisma.realtorListing.findMany({ select: { sourceId: true, link: true, id: true, price: true, currency: true } })) {
        const sid = r.sourceId ?? joymeeId(r.link);
        if (sid) existing.set(sid, r);
    }

    const newIds: string[] = [];
    const dropIds: string[] = [];
    const seen = new Set<string>();

    for (const [dealType, dt] of streams) {
        for (const region of regions) {
            const partials: Prisma.RealtorListingCreateManyInput[] = [];
            const drops: { id: string; newPrice: number; oldPrice: number }[] = [];
            let knownPages = 0;
            for (let page = 1; page <= maxScanPages && !timeUp(); page++) {
                let data: JListPage;
                try { data = await jget<JListPage>(`/announcement/?deal_type=${dt}&region=${region}&ordering=newest&page=${page}`); }
                catch { break; }
                const results = data.results || [];
                if (!results.length) break;
                let newOnPage = 0;
                for (const it of results) {
                    const sid = String(it.id);
                    if (seen.has(sid)) continue;
                    seen.add(sid);
                    const ex = existing.get(sid);
                    if (ex) {
                        // Narx-tushdi tekshiruvi (LIST narxi saqlangandan >3% past, valyuta o'sha)
                        const np = numOrNull(it.pricing?.price);
                        if (np != null && ex.price != null && it.pricing?.currency_display === ex.currency && np < ex.price * 0.97) {
                            drops.push({ id: ex.id, newPrice: np, oldPrice: ex.price });
                        }
                        continue;
                    }
                    partials.push(listItemToPartial(it, dealType));
                    newOnPage++;
                }
                // deep (seed): tanish sahifalarni o'tkazib chuqur yig'adi; oddiy: tanishda to'xtaydi
                if (!opts.deep && newOnPage === 0) { if (++knownPages >= 2) break; } else knownPages = 0;
                await sleep(60);
            }

            for (const d of drops) {
                await prisma.realtorListing.update({
                    where: { id: d.id },
                    data: { prevPrice: d.oldPrice, price: d.newPrice, priceChangedAt: new Date() },
                }).then(() => dropIds.push(d.id)).catch(() => { /* bitta yangilash xatosi butun jarayonni to'xtatmasin */ });
            }
            if (partials.length) {
                await prisma.realtorListing.createMany({ data: partials, skipDuplicates: true });
                newIds.push(...partials.map((p) => p.sourceId as string));
            }
        }
    }

    const listings = newIds.length ? await prisma.realtorListing.findMany({ where: { sourceId: { in: newIds } } }) : [];
    const dropped = dropIds.length ? await prisma.realtorListing.findMany({ where: { id: { in: dropIds } } }) : [];
    return { listings, dropped };
}

// Bitta e'lonni DETAL bilan to'ldiradi (telefon + aniq tur/xona/maydon/qavat/koordinata).
export async function enrichListing(listing: RealtorListing): Promise<RealtorListing | null> {
    if (!listing.sourceId) return null;
    let d: JDetail;
    try { d = await jget<JDetail>(`/announcement/${listing.sourceId}/`); } catch { return null; }
    if (!d?.id) return null;
    const det = d.detail || {};
    const loc = d.location || {};
    const seller = d.seller || {};
    const sellerName =
        [seller.first_name, seller.last_name].filter(Boolean).join(" ").trim() || seller.full_name || listing.sellerName;
    const photos = Array.isArray(d.media)
        ? d.media.map((m) => m?.file?.url).filter((u): u is string => typeof u === "string")
        : listing.photos;
    const floor = det.floor_number != null && det.floors_count != null ? `${det.floor_number}/${det.floors_count}` : listing.floor;
    try {
        return await prisma.realtorListing.update({
            where: { id: listing.id },
            data: {
                propertyType: d.property_type != null ? (PROP_TYPE[d.property_type] || listing.propertyType) : listing.propertyType,
                rooms: det.room_quantity ?? listing.rooms,
                areaM2: numOrNull(det.area_m2) ?? listing.areaM2,
                floor,
                district: canonDistrict(d.district?.name) || listing.district,
                addressText: d.address_line || listing.addressText,
                lat: numOrNull(loc.latitude),
                lng: numOrNull(loc.longitude),
                description: d.description || listing.description,
                sellerName,
                phone: d.phone_number || null,
                photos: photos.length ? photos : listing.photos,
            },
        });
    } catch { return null; }
}

// Nomzodlarni (telefon yo'q) detal bilan to'ldiradi — kichik konkurentlik, cap.
export async function enrichMany(candidates: RealtorListing[], cap = 60): Promise<RealtorListing[]> {
    const list = candidates.slice(0, cap);
    const out: RealtorListing[] = [];
    for (let i = 0; i < list.length; i += 5) {
        const batch = list.slice(i, i + 5);
        const rs = await Promise.all(batch.map((c) => enrichListing(c)));
        for (const r of rs) if (r) out.push(r);
        await sleep(80);
    }
    return out;
}

// Yangi xaridorlarga BUTUN bazadan mos e'lonlar; telefoni yo'q (LIST'dan kelgan)lari detal bilan to'ldiriladi.
export async function listingsForNewBuyers(buyers: RealtorBuyer[], cap: number): Promise<RealtorListing[]> {
    if (!buyers.length) return [];
    const { matches } = await matchBuyers(buyers, cap);
    const all = [...new Map(matches.map((m) => [m.listing.id, m.listing])).values()];
    const partial = all.filter((l) => l.sourceId && !l.phone);
    const full = new Map((await enrichMany(partial, cap)).map((l) => [l.id, l]));
    return all.map((l) => full.get(l.id) ?? l);
}

// Eskirgan joymee e'lonlarini (listedAt > N kun) bazadan chiqaradi; bitimi borlari qoladi.
export async function pruneOldListings(days = 45): Promise<number> {
    const cutoff = new Date(Date.now() - days * 86400000);
    const res = await prisma.realtorListing.deleteMany({
        where: { sourceId: { not: null }, listedAt: { lt: cutoff }, id: { notIn: await protectedListingIds(prisma) } },
    });
    return res.count;
}

// ── Joymee XARIDOR so'rovlari (deal_type=102&c_type=request) ──
// Xaridorlar faqat MAP endpoint orqali keladi (list bo'sh). Map ~14/so'rov cap qiladi, shuning
// uchun Toshkentni bir necha markazdan skanlaymiz. Byudjet/tur ishonchli; tuman SARLAVHADAN
// (strukturaviy tuman = xaridor joylashuvi, istagi emas); xona sarlavhadan; telefon detaldan.
interface JBuyerMarker { id: number }
const TASHKENT_CENTERS: [number, number][] = [
    [41.31, 69.28], [41.35, 69.30], [41.28, 69.20], [41.33, 69.24], [41.30, 69.34],
    [41.26, 69.28], [41.34, 69.21], [41.38, 69.33], [41.29, 69.27], [41.32, 69.31],
    [41.25, 69.23], [41.36, 69.26],
];
// Toshkent viloyati — asosiy shaharlar (xaridor map markazlari)
const VILOYAT_CENTERS: [number, number][] = [
    [41.47, 69.58], // Chirchiq
    [41.02, 70.14], // Angren
    [40.84, 69.60], // Olmaliq
    [40.22, 69.27], // Bekobod
    [41.11, 69.05], // Yangiyo'l
    [41.04, 69.36], // Nurafshon
    [41.39, 69.52], // Qibray
    [41.23, 69.13], // Zangiota
];

async function upsertBuyer(d: JDetail | null, dealType: string): Promise<RealtorBuyer | null> {
    if (!d?.id) return null;
    const title = d.title || "";
    const seller = d.seller || {};
    const name = [seller.first_name, seller.last_name].filter(Boolean).join(" ").trim() || seller.full_name || null;
    const data: Prisma.RealtorBuyerCreateInput = {
        sourceId: String(d.id),
        dealType,
        link: `https://joymee.uz/announcement/${d.slug || d.id}`,
        propertyType: d.property_type != null ? (PROP_TYPE[d.property_type] || null) : null,
        budgetMin: numOrNull(d.pricing?.price_from),
        budgetMax: numOrNull(d.pricing?.price_to),
        currency: d.pricing?.currency_display || null,
        rooms: roomsFromTitle(title),
        areaMin: areaFromTitle(title),             // istalgan maydon (m²) — sarlavhadan (ko'pincha yo'q)
        district: extractDistrict(title),          // istalgan tuman — sarlavhadan
        addressText: d.address_line || null,
        phone: d.phone_number || null,
        name,
        note: title || null,
        requestedAt: d.ads_at ? new Date(d.ads_at) : null,
    };
    try {
        return await prisma.realtorBuyer.upsert({ where: { sourceId: data.sourceId as string }, create: data, update: data });
    } catch { return null; }
}

// Joymee xaridorlarini map grid'dan yig'adi (sotuv+ijara oqimlari, shahar+viloyat markazlari),
// yangilarini detal bilan upsert qiladi. maxNew — har oqim uchun yangi detal chegarasi.
export async function scrapeBuyers(opts: { maxNew?: number; deadline?: number } = {}): Promise<RealtorBuyer[]> {
    const maxNew = opts.maxNew ?? 50;
    const centers = [...TASHKENT_CENTERS, ...VILOYAT_CENTERS];
    const existingRows = await prisma.realtorBuyer.findMany({ where: { sourceId: { not: null } }, select: { sourceId: true } });
    const existing = new Set<string>(existingRows.map((r) => r.sourceId as string));

    const out: RealtorBuyer[] = [];
    for (const [dealType, dt] of BUYER_STREAMS) {
        const ids = new Set<number>();
        for (const [la, lo] of centers) {
            if (opts.deadline != null && Date.now() > opts.deadline) break;
            try {
                const m = await jget<JBuyerMarker[]>(`/announcement/map/?deal_type=${dt}&c_type=request&latitude=${la}&longitude=${lo}&radius=20`);
                if (Array.isArray(m)) for (const x of m) if (x?.id) ids.add(x.id);
            } catch { /* bitta markaz o'tkazib yuboriladi */ }
            await sleep(50);
        }
        const newIds = [...ids].filter((id) => !existing.has(String(id))).slice(0, maxNew);
        for (let i = 0; i < newIds.length; i += 5) {
            const batch = newIds.slice(i, i + 5);
            const dets = await Promise.all(batch.map((id) => jget<JDetail>(`/announcement/${id}/`).catch(() => null)));
            for (const d of dets) {
                const rec = await upsertBuyer(d, dealType);
                if (rec) { out.push(rec); if (d?.id) existing.add(String(d.id)); }
            }
            await sleep(60);
        }
    }
    return out;
}

// Eskirgan joymee xaridor so'rovlarini chiqaradi (CSV mijozlar — sourceId null — tegilmaydi).
export async function pruneOldBuyers(days = 60): Promise<number> {
    const cutoff = new Date(Date.now() - days * 86400000);
    const res = await prisma.realtorBuyer.deleteMany({
        where: { sourceId: { not: null }, requestedAt: { lt: cutoff } },
    });
    return res.count;
}
