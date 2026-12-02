// Rieltor — Joymee ochiq JSON API'dan sotuv e'lonlarini AVTO-yig'ish.
// Ruxsat olingan (2026-12-01, Joymee rahbari — ochiq manba, ichki matching uchun).
// Strategiya (60s serverless limitiga sig'ish uchun): arzon LIST'dan hamma yangi e'lonni
// partial yig'amiz (narx+tuman ishonchli, tur/xona title'dan); faqat xaridorga NOMZOD
// bo'lganlarini DETAL qilamiz (telefon + aniq maydon). Himoya/CAPTCHA yo'q; ohista.

import { prisma } from "@/lib/prisma";
import type { Prisma, RealtorListing, RealtorBuyer } from "@prisma/client";
import { typeFromTitle, roomsFromTitle, areaFromTitle, lastSegment } from "@/lib/realtor-bot";
import { extractDistrict } from "@/lib/realtor-match";

const API = "https://api.joymee.uz/api/v1";
const UA = "ForHumo-RealtorMatch/1.0 (internal matching; authorized)";

// property_type → bizning matching turi
const PROP_TYPE: Record<number, string> = { 1: "kvartira", 2: "uy", 4: "tijorat", 5: "yer" };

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
    const r = await fetch(`${API}${path}`, { headers: { Accept: "application/json", "User-Agent": UA } });
    if (!r.ok) throw new Error(`joymee_${r.status}`);
    return (await r.json()) as T;
}

function numOrNull(v: unknown): number | null {
    if (v == null) return null;
    const n = typeof v === "number" ? v : parseFloat(String(v));
    return isFinite(n) ? n : null;
}

// LIST item → PARTIAL yozuv (telefon/lat/lng YO'Q — detaldan keladi)
function listItemToPartial(it: JListItem): Prisma.RealtorListingCreateInput {
    const title = it.title || "";
    const cb = it.created_by;
    const sellerName = cb ? ([cb.first_name, cb.last_name].filter(Boolean).join(" ").trim() || cb.full_name || null) : null;
    return {
        sourceId: String(it.id),
        link: `https://joymee.uz/announcement/${it.id}`,
        propertyType: typeFromTitle(title),
        price: numOrNull(it.pricing?.price),
        currency: it.pricing?.currency_display || null,
        rooms: roomsFromTitle(title),
        areaM2: areaFromTitle(title),
        floor: null,
        district: lastSegment(it.address_line || "") || null,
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

// Eng yangi sotuv e'lonlarini LIST'dan (arzon) partial yig'adi. Oldin ko'rilmaganlarni
// upsert qiladi (dedup — gap yo'q), yangi partial yozuvlarni qaytaradi.
export async function scrapeNewPartials(opts: { region?: number; maxScanPages?: number; deep?: boolean } = {}): Promise<RealtorListing[]> {
    const region = opts.region ?? 59;                 // Toshkent shahri
    const maxScanPages = opts.maxScanPages ?? (opts.deep ? 90 : 120);

    // Dedup to'plami: deep (seed) da hammasi; oddiy (kunlik) da faqat so'nggi 20 kun — baza
    // o'sgani sari so'rov tez qoladi (createMany skipDuplicates eski tanishni baribir himoyalaydi).
    const existWhere: Prisma.RealtorListingWhereInput = opts.deep
        ? { sourceId: { not: null } }
        : { sourceId: { not: null }, importedAt: { gt: new Date(Date.now() - 20 * 86400000) } };
    const existingRows = await prisma.realtorListing.findMany({ where: existWhere, select: { sourceId: true } });
    const existing = new Set<string>(existingRows.map((r) => r.sourceId as string));

    const partials: Prisma.RealtorListingCreateInput[] = [];
    const seen = new Set<string>();
    let knownPages = 0;
    for (let page = 1; page <= maxScanPages; page++) {
        let data: JListPage;
        try { data = await jget<JListPage>(`/announcement/?deal_type=3&region=${region}&ordering=newest&page=${page}`); }
        catch { break; }
        const results = data.results || [];
        if (!results.length) break;
        let newOnPage = 0;
        for (const it of results) {
            const sid = String(it.id);
            if (existing.has(sid) || seen.has(sid)) continue;
            seen.add(sid);
            partials.push(listItemToPartial(it));
            newOnPage++;
        }
        // deep (seed): tanish sahifalarni o'tkazib chuqur yig'adi; oddiy: tanishda to'xtaydi
        if (!opts.deep && newOnPage === 0) { if (++knownPages >= 2) break; } else knownPages = 0;
        await sleep(60);
    }

    if (!partials.length) return [];
    await prisma.realtorListing.createMany({ data: partials, skipDuplicates: true });
    const sids = partials.map((p) => p.sourceId as string);
    return prisma.realtorListing.findMany({ where: { sourceId: { in: sids } } });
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
                link: `https://joymee.uz/announcement/${d.slug || listing.sourceId}`,
                propertyType: d.property_type != null ? (PROP_TYPE[d.property_type] || listing.propertyType) : listing.propertyType,
                rooms: det.room_quantity ?? listing.rooms,
                areaM2: numOrNull(det.area_m2) ?? listing.areaM2,
                floor,
                district: d.district?.name || listing.district,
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

// Eskirgan joymee e'lonlarini (listedAt > N kun) bazadan chiqaradi.
export async function pruneOldListings(days = 45): Promise<number> {
    const cutoff = new Date(Date.now() - days * 86400000);
    const res = await prisma.realtorListing.deleteMany({
        where: { sourceId: { not: null }, listedAt: { lt: cutoff } },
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

async function upsertBuyer(d: JDetail | null): Promise<RealtorBuyer | null> {
    if (!d?.id) return null;
    const title = d.title || "";
    const seller = d.seller || {};
    const name = [seller.first_name, seller.last_name].filter(Boolean).join(" ").trim() || seller.full_name || null;
    const data: Prisma.RealtorBuyerCreateInput = {
        sourceId: String(d.id),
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

// Joymee xaridorlarini map grid'dan yig'adi, yangilarini detal bilan upsert qiladi.
export async function scrapeBuyers(opts: { maxNew?: number } = {}): Promise<RealtorBuyer[]> {
    const maxNew = opts.maxNew ?? 50;
    const ids = new Set<number>();
    for (const [la, lo] of TASHKENT_CENTERS) {
        try {
            const m = await jget<JBuyerMarker[]>(`/announcement/map/?deal_type=102&c_type=request&latitude=${la}&longitude=${lo}&radius=20`);
            if (Array.isArray(m)) for (const x of m) if (x?.id) ids.add(x.id);
        } catch { /* bitta markaz o'tkazib yuboriladi */ }
        await sleep(60);
    }
    const existingRows = await prisma.realtorBuyer.findMany({ where: { sourceId: { not: null } }, select: { sourceId: true } });
    const existing = new Set<string>(existingRows.map((r) => r.sourceId as string));
    const newIds = [...ids].filter((id) => !existing.has(String(id))).slice(0, maxNew);

    const out: RealtorBuyer[] = [];
    for (let i = 0; i < newIds.length; i += 5) {
        const batch = newIds.slice(i, i + 5);
        const dets = await Promise.all(batch.map((id) => jget<JDetail>(`/announcement/${id}/`).catch(() => null)));
        for (const d of dets) { const rec = await upsertBuyer(d); if (rec) out.push(rec); }
        await sleep(60);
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
