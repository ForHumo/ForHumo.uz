// Rieltor — Joymee ochiq JSON API'dan sotuv e'lonlarini AVTO-yig'ish.
// Ruxsat olingan (2026-12-01, Joymee rahbari — ochiq manba, ichki matching uchun).
// API: https://api.joymee.uz/api/v1/announcement/  (deal_type=3 sotish, region=59 Toshkent)
// Himoya/CAPTCHA yo'q; ohista (rate-limit), telefon faqat detalda — ichki qoladi.

import { prisma } from "@/lib/prisma";
import type { Prisma, RealtorListing } from "@prisma/client";

const API = "https://api.joymee.uz/api/v1";
const UA = "ForHumo-RealtorMatch/1.0 (internal matching; authorized)";

// property_type → bizning matching turi (realtor-match typeFromTitle bilan bir xil kalitlar)
const PROP_TYPE: Record<number, string> = { 1: "kvartira", 2: "uy", 4: "tijorat", 5: "yer" };

interface JListItem { id: number }
interface JListPage { results?: JListItem[]; total_pages?: number }
interface JDetail {
    id: number;
    slug?: string;
    property_type?: number;
    description?: string | null;
    address_line?: string | null;
    phone_number?: string | null;
    ads_at?: string | null;
    location?: { latitude?: number | null; longitude?: number | null } | null;
    district?: { name?: string | null } | null;
    pricing?: { price?: string | null; currency_display?: string | null } | null;
    detail?: { area_m2?: string | null; room_quantity?: number | null; floor_number?: number | null; floors_count?: number | null } | null;
    seller?: { first_name?: string | null; last_name?: string | null; full_name?: string | null } | null;
    created_by?: { full_name?: string | null } | null;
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

// Joymee detal → RealtorListing yozuvi
function toListing(d: JDetail): Prisma.RealtorListingCreateInput | null {
    if (!d?.id) return null;
    const det = d.detail || {};
    const loc = d.location || {};
    const seller = d.seller || {};
    const sellerName =
        [seller.first_name, seller.last_name].filter(Boolean).join(" ").trim() ||
        seller.full_name || d.created_by?.full_name || null;
    const photos = Array.isArray(d.media)
        ? d.media.map((m) => m?.file?.url).filter((u): u is string => typeof u === "string")
        : [];
    const floor = det.floor_number != null && det.floors_count != null
        ? `${det.floor_number}/${det.floors_count}` : null;
    return {
        sourceId: String(d.id),
        link: `https://joymee.uz/announcement/${d.slug || d.id}`,
        propertyType: d.property_type != null ? (PROP_TYPE[d.property_type] || null) : null,
        price: numOrNull(d.pricing?.price),
        currency: d.pricing?.currency_display || null,
        rooms: det.room_quantity ?? null,
        areaM2: numOrNull(det.area_m2),
        floor,
        district: d.district?.name || null,
        addressText: d.address_line || null,
        lat: numOrNull(loc.latitude),
        lng: numOrNull(loc.longitude),
        condition: null,
        description: d.description || null,
        sellerName,
        phone: d.phone_number || null,
        postedBy: null,
        listedAt: d.ads_at ? new Date(d.ads_at) : null,
        photos,
    };
}

export interface ScrapeOpts { region?: number; maxNew?: number; maxPages?: number; deep?: boolean }
export interface ScrapeResult { scanned: number; added: number; records: RealtorListing[] }

// Eng yangi sotuv e'lonlarini yig'adi. Oldin ko'rilmaganlarini (sourceId yo'q) detal bilan
// yuklab upsert qiladi. deep=false (kunlik): ketma-ket 2 sahifa butunlay tanish bo'lsa to'xtaydi
// (yangilar tugadi). deep=true (seed): maxPages gacha tanishlarni o'tkazib yangilarni yig'adi.
export async function scrapeNewListings(opts: ScrapeOpts = {}): Promise<ScrapeResult> {
    const region = opts.region ?? 59;          // Toshkent shahri
    const maxNew = opts.maxNew ?? 300;
    const maxPages = opts.maxPages ?? (opts.deep ? 150 : 40);

    const existingRows = await prisma.realtorListing.findMany({
        where: { sourceId: { not: null } }, select: { sourceId: true },
    });
    const existing = new Set<string>(existingRows.map((r) => r.sourceId as string));

    const newIds: number[] = [];
    let knownPages = 0;
    for (let page = 1; page <= maxPages && newIds.length < maxNew; page++) {
        let data: JListPage;
        try { data = await jget<JListPage>(`/announcement/?deal_type=3&region=${region}&ordering=newest&page=${page}`); }
        catch { break; }
        const results = data.results || [];
        if (!results.length) break;
        let newOnPage = 0;
        for (const it of results) {
            const sid = String(it.id);
            if (!existing.has(sid) && !newIds.includes(it.id)) { newIds.push(it.id); newOnPage++; }
        }
        if (!opts.deep && newOnPage === 0) { if (++knownPages >= 2) break; } else knownPages = 0;
        await sleep(120);
    }

    const toAdd = newIds.slice(0, maxNew);
    const records: RealtorListing[] = [];
    for (let i = 0; i < toAdd.length; i += 4) {
        const batch = toAdd.slice(i, i + 4);
        const details = await Promise.all(batch.map((id) => jget<JDetail>(`/announcement/${id}/`).catch(() => null)));
        for (const d of details) {
            if (!d) continue;
            const data = toListing(d);
            if (!data) continue;
            try {
                const rec = await prisma.realtorListing.upsert({
                    where: { sourceId: data.sourceId as string },
                    create: data,
                    update: data,
                });
                records.push(rec);
            } catch { /* bitta e'lon o'tkazib yuboriladi */ }
        }
        await sleep(120);
    }

    return { scanned: existing.size + records.length, added: records.length, records };
}

// Eskirgan joymee e'lonlarini (listedAt > N kun) bazadan chiqaradi — baza toza/yangi qoladi.
export async function pruneOldListings(days = 45): Promise<number> {
    const cutoff = new Date(Date.now() - days * 86400000);
    const res = await prisma.realtorListing.deleteMany({
        where: { sourceId: { not: null }, listedAt: { lt: cutoff } },
    });
    return res.count;
}
