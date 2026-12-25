"use client";

// AUS Realtor — "Xaritada ko'rish": filtrlangan koordinatali e'lonlar + mijozlar xaritada pin.
// E'lonlar yengil `/api/aus/listings/map` endpointidan keladi (barcha koordinatali e'lon),
// AusMap ularni grid-klaster bilan ko'rsatadi (zoom'da bo'linadi) — minglab pin qotmasin.
import { useEffect, useMemo, useState } from "react";
import { useAusT, type AusTr } from "@/components/aus/use-aus-t";
import { Link } from "@/i18n/routing";
import { List, Loader2, MapPin, ExternalLink, X, Users } from "lucide-react";
import { AUS, AUS_FONT_DISPLAY } from "@/lib/aus-theme";
import { type AusMapPoint } from "@/lib/aus-listings";
import { areaText } from "@/lib/aus-area";
import AusAiSearch, { type AusAiFilters } from "@/components/aus/aus-ai-search";
import AusListedDate from "@/components/aus/aus-listed-date";
import PhoneCopy from "@/components/aus/phone-copy";
import { type AusBuyerDTO } from "@/lib/aus-buyers";
import { useAusCurrency } from "@/components/aus/use-aus-currency";
import { geoWithJitter, districtCentroid } from "@/lib/aus-geo";
import { AusSegment, AusMultiSelect, AusPriceRange, type AusOpt } from "@/components/aus/aus-ui";
import { AusLocationFilter } from "@/components/aus/aus-location-filter";
import { ausJson } from "@/components/aus/aus-fetch";
import { AusLoadError } from "@/components/aus/aus-states";
import { unpackPoint, type PackedPoint } from "@/lib/aus-map-points";
import AusMap, { type AusMarker } from "@/components/aus/aus-map";

const FILTER_KEYS = ["deal", "district", "propertyType", "floor", "rooms", "minPrice", "maxPrice", "q"] as const;

const DEAL_OPTS: AusOpt[] = [{ value: "", label: "Hammasi" }, { value: "SALE", label: "Sotuv" }, { value: "RENT", label: "Ijara" }];
const ROOM_OPTS: AusOpt[] = ["1", "2", "3", "4", "5", "6"].map((r) => ({ value: r, label: r === "6" ? "6+ xona" : `${r} xona` }));
const TYPE_OPTS: AusOpt[] = [
    { value: "kvartira", label: "Kvartira" },
    { value: "uy", label: "Uy / Hovli" },
    { value: "tijorat", label: "Tijorat" },
    { value: "yer", label: "Yer uchastka" },
];
const PLACE_OPTS: AusOpt[] = [
    { value: "uylar", label: "Barcha uylar" },
    { value: "mijozlar", label: "Mijozlar" },
    { value: "hammasi", label: "Hammasi" },
];

type Active = { kind: "house"; l: AusMapPoint } | { kind: "buyer"; b: AusBuyerDTO } | null;

type Fmt = (price: number | null | undefined, cur: string | null | undefined) => string;

function buyerBudget(b: AusBuyerDTO, fmt: Fmt, tr: AusTr): string {
    const cur = b.currency || "y.e";
    if (b.budgetMax) return fmt(b.budgetMax, cur);
    if (b.budgetMin) return `${fmt(b.budgetMin, cur)}+`;
    return tr("Byudjet ko'rsatilmagan");
}

export default function AusMapView({ initial }: { initial: Record<string, string | string[] | undefined> }) {
    const tr = useAusT();
    const baseline = useMemo(() => {
        const o: Record<string, string> = {};
        for (const k of FILTER_KEYS) {
            const v = initial[k];
            const val = Array.isArray(v) ? v[0] : v;
            if (val) o[k] = val;
        }
        return o;
    }, [initial]);

    // Filtr holati (Humo AI shu maydonlarni to'ldiradi)
    const [deal, setDeal] = useState(baseline.deal || "");
    const [district, setDistrict] = useState<string[]>(baseline.district ? baseline.district.split(",") : []);
    const [propertyType, setPropertyType] = useState<string[]>(baseline.propertyType ? baseline.propertyType.split(",") : []);
    const [rooms, setRooms] = useState<string[]>(baseline.rooms ? baseline.rooms.split(",") : []);
    const [floor, setFloor] = useState(baseline.floor || "");
    const [minPrice, setMinPrice] = useState(baseline.minPrice || "");
    const [maxPrice, setMaxPrice] = useState(baseline.maxPrice || "");
    const [q, setQ] = useState(baseline.q || ""); // ro'yxatdagi matnli qidiruv xaritada ham saqlanadi
    const [placeMode, setPlaceMode] = useState<"uylar" | "mijozlar" | "hammasi">("uylar");
    const [aiPoi, setAiPoi] = useState<string[]>([]);
    const [isFs, setIsFs] = useState(false);
    const { fmt } = useAusCurrency();

    const params = useMemo(() => {
        const sp = new URLSearchParams();
        if (deal) sp.set("deal", deal);
        if (district.length) sp.set("district", district.join(","));
        if (propertyType.length) sp.set("propertyType", propertyType.join(","));
        if (rooms.length) sp.set("rooms", rooms.join(","));
        if (floor.trim()) sp.set("floor", floor.trim());
        if (minPrice) sp.set("minPrice", minPrice);
        if (maxPrice) sp.set("maxPrice", maxPrice);
        if (q) sp.set("q", q);
        return sp;
    }, [deal, district, propertyType, rooms, floor, minPrice, maxPrice, q]);

    const [items, setItems] = useState<AusMapPoint[]>([]);
    const [total, setTotal] = useState(0);
    const [buyers, setBuyers] = useState<AusBuyerDTO[] | null>(null);
    const [loading, setLoading] = useState(true);
    const [failed, setFailed] = useState(false);
    const [active, setActive] = useState<Active>(null);

    // Koordinatali e'lonlarni yuklash (filtr o'zgarsa) — yengil map endpointi
    useEffect(() => {
        const ctrl = new AbortController(); // narx yozilayotganda har raqamga 32 ming nuqta yuklanmasin
        setLoading(true);
        setFailed(false);
        setActive(null); // filtr/AI o'zgarsa — ochiq (endi mos kelmaydigan) kartani yopamiz
        const t = setTimeout(async () => {
            try {
                const d = await ausJson<{ total: number; points: PackedPoint[] }>(`/api/aus/listings/map?${params.toString()}`, { signal: ctrl.signal });
                if (ctrl.signal.aborted) return;
                setItems(d.points.map(unpackPoint));
                setTotal(d.total);
            } catch {
                if (!ctrl.signal.aborted) { setItems([]); setTotal(0); setFailed(true); }
            } finally {
                if (!ctrl.signal.aborted) setLoading(false);
            }
        }, 280);
        return () => { clearTimeout(t); ctrl.abort(); };
    }, [params]);

    // Mijozlarni yuklash (faqat kerak bo'lganda, bir marta)
    useEffect(() => {
        if (placeMode === "uylar" || buyers !== null) return;
        (async () => {
            try {
                const d = await ausJson<{ items: AusBuyerDTO[] }>("/api/aus/buyers");
                setBuyers(d.items ?? []);
            } catch {
                setBuyers([]);
                setFailed(true);
            }
        })();
    }, [placeMode, buyers]);

    // Uy pinlari — koordinatasi bor e'lonlar (hammasi aniq)
    const placedHouses = useMemo(() => (placeMode === "mijozlar" ? [] : items), [items, placeMode]);

    // Mijoz pinlari — tuman markazida
    const placedBuyers = useMemo(() => {
        if (placeMode === "uylar") return [];
        const out: { b: AusBuyerDTO; lat: number; lng: number }[] = [];
        for (const b of buyers ?? []) {
            if (deal && b.dealType !== deal) continue;
            const c = districtCentroid(b.district);
            if (!c) continue;
            const p = geoWithJitter(b.id, c);
            out.push({ b, lat: p.lat, lng: p.lng });
        }
        return out;
    }, [buyers, placeMode, deal]);

    const markers: AusMarker[] = useMemo(() => {
        const out: AusMarker[] = [];
        for (const l of placedHouses) {
            const a: Active = { kind: "house", l };
            out.push({ id: "h-" + l.id, lat: l.lat, lng: l.lng, kind: "house", title: fmt(l.price, l.currency), onClick: () => setActive(a), onHover: () => setActive(a) });
        }
        for (const p of placedBuyers) {
            const a: Active = { kind: "buyer", b: p.b };
            out.push({ id: "b-" + p.b.id, lat: p.lat, lng: p.lng, kind: "buyer", title: `${p.b.name || tr("Mijoz")} · ${buyerBudget(p.b, fmt, tr)}`, onClick: () => setActive(a), onHover: () => setActive(a) });
        }
        return out;
    }, [placedHouses, placedBuyers, fmt, tr]);

    // ── Humo AI ──
    function applyAi({ query: f, poi }: AusAiFilters) {
        setQ("");
        setDeal(f.deal ?? "");
        setDistrict(f.district ? f.district.split(",") : []);
        setPropertyType(f.propertyType ? f.propertyType.split(",") : []);
        setRooms(f.rooms ? f.rooms.split(",") : []);
        setFloor(f.floor ?? "");
        setMinPrice(f.minPrice ?? "");
        setMaxPrice(f.maxPrice ?? "");
        setAiPoi(poi);
    }

    const anyFilter = !!(deal || district.length || propertyType.length || rooms.length || floor || minPrice || maxPrice || q || aiPoi.length);

    const inputStyle = { background: AUS.surface, border: `1px solid ${AUS.border}`, color: AUS.ink } as const;

    // ── Asboblar paneli: filtrlar + joy rejimi + ixcham Humo AI (hammasi bir qatorda, Xarita/Sputnik yonida) ──
    const toolbar = (
        <div className="flex flex-col gap-1.5">
            <div className="flex flex-wrap items-center gap-2">
                <AusSegment value={deal} onChange={setDeal} options={DEAL_OPTS} />
                <AusLocationFilter value={district} onChange={setDistrict} regionMinWidth={140} districtMinWidth={150} />
                <AusMultiSelect values={propertyType} onChange={setPropertyType} options={TYPE_OPTS} placeholder={tr("Uy turi")} minWidth={118} />
                <AusMultiSelect values={rooms} onChange={setRooms} options={ROOM_OPTS} placeholder={tr("Xonalar")} minWidth={108} />
                <AusPriceRange min={minPrice} max={maxPrice} onMin={setMinPrice} onMax={setMaxPrice} />
                <input value={floor} onChange={(e) => setFloor(e.target.value.replace(/[^0-9]/g, ""))} inputMode="numeric"
                    placeholder={tr("Qavat")} className="w-[84px] rounded-lg px-3 py-2 text-[13px] outline-none" style={inputStyle} />
                <AusSegment value={placeMode} onChange={(v) => setPlaceMode(v as typeof placeMode)} options={PLACE_OPTS} />
                {/* Humo AI — filtrlar yonidagi bo'sh joyda */}
                <AusAiSearch className="min-w-[280px] flex-1" onResult={applyAi} canClear={anyFilter} onClear={() => applyAi({ query: {}, poi: [] })} />
            </div>
        </div>
    );

    // ── Tanlangan/hover karta ──
    const card = active && (
        <div className="relative rounded-xl p-3 shadow-2xl" style={{ background: AUS.paper, border: `1px solid ${AUS.borderStrong}` }}>
            <button onClick={() => setActive(null)} aria-label={tr("Yopish")} className="absolute right-2 top-2 rounded-md p-1 hover:bg-[var(--aus-hover)]" style={{ color: AUS.muted }}><X size={15} /></button>
            {active.kind === "house" ? (
                <div className="pr-4">
                    <div className="text-[18px] font-semibold tabular-nums" style={{ fontFamily: AUS_FONT_DISPLAY }}>{fmt(active.l.price, active.l.currency)}</div>
                    <div className="mt-0.5 text-[12.5px]" style={{ color: AUS.ink2 }}>
                        {[active.l.rooms ? tr("{0} xona", active.l.rooms) : null, areaText(active.l, tr("sotix")), active.l.floor ? tr("{0}-qavat", active.l.floor) : null].filter(Boolean).join(" · ") || active.l.propertyType || "—"}
                    </div>
                    {active.l.district && <div className="truncate text-[12px]" style={{ color: AUS.muted }}>{active.l.district}</div>}
                    <div className="mt-1"><AusListedDate date={active.l.listedAt} /></div>
                    <Link href={`/aus/uy/${active.l.id}`} target="_blank" rel="noopener noreferrer"
                        className="mt-1.5 inline-flex items-center gap-1 text-[13px] font-medium" style={{ color: AUS.bronzeDark }}>
                        {tr("Ochish")} <ExternalLink size={13} />
                    </Link>
                </div>
            ) : (
                <div className="pr-4">
                    <div className="flex items-center gap-2">
                        <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg" style={{ background: AUS.surface2, color: "#5B8DEF" }}><Users size={16} /></span>
                        <div className="min-w-0">
                            <div className="truncate text-[15px] font-semibold" style={{ fontFamily: AUS_FONT_DISPLAY }}>{active.b.name || tr("Mijoz")}</div>
                            <div className="text-[12px]" style={{ color: AUS.muted }}>{active.b.dealType === "RENT" ? tr("Ijaraga qidiryapti") : tr("Sotib olmoqchi")}</div>
                        </div>
                    </div>
                    <div className="mt-2 text-[13px] font-medium tabular-nums" style={{ color: AUS.ink }}>{buyerBudget(active.b, fmt, tr)}</div>
                    <div className="mt-0.5 text-[12px]" style={{ color: AUS.ink2 }}>
                        {[active.b.propertyType ? tr(active.b.propertyType) : null, active.b.rooms ? tr("{0} xona", active.b.rooms) : null, active.b.district].filter(Boolean).join(" · ")}
                    </div>
                    {active.b.phone && (
                        <div className="mt-1"><PhoneCopy phone={active.b.phone} muted /></div>
                    )}
                </div>
            )}
        </div>
    );

    const countLabel = loading
        ? tr("Yuklanmoqda…")
        : placeMode === "mijozlar"
            ? tr("{0} ta mijoz xaritada", placedBuyers.length)
            : placeMode === "hammasi"
                ? tr("{0} uy · {1} mijoz", total.toLocaleString("ru-RU"), placedBuyers.length)
                : tr("{0} ta e'lon xaritada", total.toLocaleString("ru-RU"));

    return (
        <div className="mx-auto max-w-[1180px] px-4 py-5 sm:px-6">
            <div className="flex items-end justify-between gap-3">
                <div>
                    <h1 className="flex items-center gap-2 text-[22px] font-semibold tracking-tight" style={{ fontFamily: AUS_FONT_DISPLAY }}>
                        <MapPin size={20} style={{ color: AUS.bronze }} /> {tr("Xaritada ko'rish")}
                    </h1>
                    <p className="mt-0.5 text-[13px]" style={{ color: AUS.muted }}>{countLabel}</p>
                </div>
                <Link href={{ pathname: "/aus", query: Object.fromEntries(params) }}
                    className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-[13px] font-medium"
                    style={{ background: AUS.surface, border: `1px solid ${AUS.borderStrong}`, color: AUS.ink }}>
                    <List size={15} /> {tr("Ro'yxat")}
                </Link>
            </div>

            {/* Oddiy rejimda asboblar xarita ustida emas, tepada */}
            {!isFs && <div className="mt-4">{toolbar}</div>}

            <div className="relative mt-3">
                {failed && <AusLoadError />}
                {loading && items.length === 0 ? (
                    <div className="flex items-center justify-center rounded-xl" style={{ height: 560, background: AUS.surface2, border: `1px solid ${AUS.border}`, color: AUS.muted }}>
                        <Loader2 size={22} className="animate-spin" />
                    </div>
                ) : (
                    <AusMap markers={markers} cluster height={560} poiPreset={aiPoi} overlayTop={isFs ? toolbar : undefined} overlayCard={card} onFullscreenChange={setIsFs} />
                )}
            </div>

            <p className="mt-3 text-[12px]" style={{ color: AUS.muted }}>
                <span className="inline-block h-2.5 w-2.5 rounded-full align-middle" style={{ background: "#C9A15E" }} /> {tr("e'lon ·")}{" "}
                <span className="inline-block h-2.5 w-2.5 rounded-full align-middle" style={{ background: "#5B8DEF" }} /> {tr("mijoz · raqamli doira — klaster (bosib yaqinlashtiring)")}
            </p>
        </div>
    );
}
