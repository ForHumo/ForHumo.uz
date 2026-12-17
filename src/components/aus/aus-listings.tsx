"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "@/i18n/routing";
import { Search, Loader2, Building2, Map as MapIcon } from "lucide-react";
import { type AusListingDTO } from "@/lib/aus-listings";
import { AUS, AUS_FONT_DISPLAY } from "@/lib/aus-theme";
import { AusMultiSelect, AusSegment, AusPriceRange, type AusOpt } from "@/components/aus/aus-ui";
import { AusLocationFilter } from "@/components/aus/aus-location-filter";
import AusListingCard from "@/components/aus/aus-listing-card";

const PAGE = 24;
const DEAL_OPTS: AusOpt[] = [{ value: "", label: "Hammasi" }, { value: "SALE", label: "Sotuv" }, { value: "RENT", label: "Ijara" }];
const ROOM_OPTS: AusOpt[] = ["1", "2", "3", "4", "5"].map((r) => ({ value: r, label: `${r} xona` }));
const TYPE_OPTS: AusOpt[] = [
    { value: "kvartira", label: "Kvartira" },
    { value: "uy", label: "Uy / Hovli" },
    { value: "tijorat", label: "Tijorat" },
    { value: "yer", label: "Yer uchastka" },
];

export default function AusListings() {
    const [deal, setDeal] = useState("");
    const [district, setDistrict] = useState<string[]>([]);
    const [propertyType, setPropertyType] = useState<string[]>([]);
    const [floor, setFloor] = useState("");
    const [rooms, setRooms] = useState<string[]>([]);
    const [minPrice, setMinPrice] = useState("");
    const [maxPrice, setMaxPrice] = useState("");
    const [q, setQ] = useState("");

    const [items, setItems] = useState<AusListingDTO[]>([]);
    const [total, setTotal] = useState(0);
    const [hasMore, setHasMore] = useState(false);
    const [loading, setLoading] = useState(true);
    const [loadingMore, setLoadingMore] = useState(false);
    const reqId = useRef(0);

    const mapQuery = useMemo(() => {
        const q2: Record<string, string> = {};
        if (deal) q2.deal = deal;
        if (district.length) q2.district = district.join(",");
        if (propertyType.length) q2.propertyType = propertyType.join(",");
        if (floor.trim()) q2.floor = floor.trim();
        if (rooms.length) q2.rooms = rooms.join(",");
        if (minPrice) q2.minPrice = minPrice;
        if (maxPrice) q2.maxPrice = maxPrice;
        if (q.trim()) q2.q = q.trim();
        return q2;
    }, [deal, district, propertyType, floor, rooms, minPrice, maxPrice, q]);

    const fetchPage = useCallback(async (skip: number) => {
        const params = new URLSearchParams();
        if (deal) params.set("deal", deal);
        if (district.length) params.set("district", district.join(","));
        if (propertyType.length) params.set("propertyType", propertyType.join(","));
        if (floor.trim()) params.set("floor", floor.trim());
        if (rooms.length) params.set("rooms", rooms.join(","));
        if (minPrice) params.set("minPrice", minPrice);
        if (maxPrice) params.set("maxPrice", maxPrice);
        if (q.trim()) params.set("q", q.trim());
        params.set("skip", String(skip));
        params.set("limit", String(PAGE));
        const r = await fetch(`/api/aus/listings?${params.toString()}`);
        if (!r.ok) throw new Error("fetch");
        return (await r.json()) as { items: AusListingDTO[]; total: number; hasMore: boolean };
    }, [deal, district, propertyType, floor, rooms, minPrice, maxPrice, q]);

    // Filtrlar o'zgarsa (q debounce bilan) — qaytadan yuklash
    useEffect(() => {
        const myId = ++reqId.current;
        setLoading(true);
        const t = setTimeout(async () => {
            try {
                const data = await fetchPage(0);
                if (reqId.current !== myId) return;
                setItems(data.items);
                setTotal(data.total);
                setHasMore(data.hasMore);
            } catch {
                if (reqId.current === myId) { setItems([]); setTotal(0); setHasMore(false); }
            } finally {
                if (reqId.current === myId) setLoading(false);
            }
        }, 280);
        return () => clearTimeout(t);
    }, [fetchPage]);

    async function loadMore() {
        setLoadingMore(true);
        try {
            const data = await fetchPage(items.length);
            setItems((prev) => [...prev, ...data.items]);
            setHasMore(data.hasMore);
        } catch {
            /* jim */
        } finally {
            setLoadingMore(false);
        }
    }

    return (
        <div className="mx-auto max-w-[1180px] px-4 py-5 sm:px-6">
            {/* sarlavha */}
            <div className="flex items-end justify-between gap-3">
                <div>
                    <h1 className="flex items-center gap-2 text-[22px] font-semibold tracking-tight" style={{ fontFamily: AUS_FONT_DISPLAY }}>
                        <Building2 size={20} style={{ color: AUS.bronze }} /> Uylar
                    </h1>
                    <p className="mt-0.5 text-[13px]" style={{ color: AUS.muted }}>
                        {loading ? "Yuklanmoqda…" : `${total} ta e'lon`}
                    </p>
                </div>
                <div className="relative hidden sm:block">
                    <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2" style={{ color: AUS.muted }} />
                    <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Qidirish: tuman, mo'ljal, sotuvchi…"
                        className="w-[280px] rounded-lg py-2 pl-9 pr-3 text-[13px] outline-none"
                        style={{ background: AUS.surface, border: `1px solid ${AUS.border}`, color: AUS.ink }} />
                </div>
            </div>

            {/* mobil qidiruv */}
            <div className="relative mt-3 sm:hidden">
                <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2" style={{ color: AUS.muted }} />
                <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Qidirish…"
                    className="w-full rounded-lg py-2 pl-9 pr-3 text-[13px] outline-none"
                    style={{ background: AUS.surface, border: `1px solid ${AUS.border}`, color: AUS.ink }} />
            </div>

            {/* xaritada ko'rish */}
            <div className="mt-3">
                <Link href={{ pathname: "/aus/xarita", query: mapQuery }}
                    className="inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-[13px] font-medium transition hover:brightness-110"
                    style={{ background: AUS.bronzeSoft, border: `1px solid ${AUS.borderStrong}`, color: AUS.bronzeDark }}>
                    <MapIcon size={15} /> Xaritada ko&apos;rish
                </Link>
            </div>

            {/* filtrlar */}
            <div className="mt-3 flex flex-wrap items-center gap-2">
                <AusSegment value={deal} onChange={setDeal} options={DEAL_OPTS} />
                <AusLocationFilter value={district} onChange={setDistrict} />
                <AusMultiSelect values={propertyType} onChange={setPropertyType} options={TYPE_OPTS} placeholder="Uy turi" minWidth={140} />
                <AusMultiSelect values={rooms} onChange={setRooms} options={ROOM_OPTS} placeholder="Xonalar" minWidth={120} />
                <AusPriceRange min={minPrice} max={maxPrice} onMin={setMinPrice} onMax={setMaxPrice} />
                <div className="relative">
                    <input value={floor} onChange={(e) => setFloor(e.target.value)} inputMode="numeric" placeholder="Qavat (mas: 3)"
                        className="rounded-lg px-3 py-2 text-[13px] outline-none" style={{ background: AUS.surface, border: `1px solid ${AUS.border}`, color: AUS.ink, width: 140 }} />
                </div>
            </div>

            {/* grid */}
            {loading ? (
                <div className="flex items-center justify-center py-24" style={{ color: AUS.muted }}>
                    <Loader2 size={22} className="animate-spin" />
                </div>
            ) : items.length === 0 ? (
                <div className="flex flex-col items-center justify-center gap-2 py-24 text-center" style={{ color: AUS.muted }}>
                    <Building2 size={28} />
                    <p className="text-[14px]">Hech narsa topilmadi. Filtrlarni o&apos;zgartirib ko&apos;ring.</p>
                </div>
            ) : (
                <>
                    <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                        {items.map((l) => <AusListingCard key={l.id} l={l} />)}
                    </div>
                    {hasMore && (
                        <div className="mt-6 flex justify-center">
                            <button onClick={loadMore} disabled={loadingMore}
                                className="inline-flex items-center gap-2 rounded-lg px-5 py-2.5 text-[14px] font-medium transition disabled:opacity-60"
                                style={{ background: AUS.surface, border: `1px solid ${AUS.borderStrong}`, color: AUS.ink }}>
                                {loadingMore && <Loader2 size={16} className="animate-spin" />}
                                Yana yuklash
                            </button>
                        </div>
                    )}
                </>
            )}
        </div>
    );
}
