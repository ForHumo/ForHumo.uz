"use client";

// AUS Realtor — "Xaritada ko'rish": filtrlangan e'lonlar + mijozlar xaritada pin sifatida.
import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Link } from "@/i18n/routing";
import { List, Loader2, MapPin, ExternalLink, X, Phone, Users } from "lucide-react";
import { AUS, AUS_FONT_DISPLAY, AUS_LOGO_SRC, AUS_AI_LOGO_WHITE, AUS_AI_LOGO_DARK } from "@/lib/aus-theme";
import { type AusListingDTO } from "@/lib/aus-listings";
import { type AusBuyerDTO } from "@/lib/aus-buyers";
import { useAusCurrency } from "@/components/aus/use-aus-currency";
import { DISTRICTS } from "@/lib/realtor-i18n";
import { listingGeo, geoWithJitter, districtCentroid } from "@/lib/aus-geo";
import { AusSegment, AusMultiSelect, type AusOpt } from "@/components/aus/aus-ui";
import AusMap, { type AusMarker } from "@/components/aus/aus-map";

const FETCH_LIMIT = 400;
const FILTER_KEYS = ["deal", "district", "propertyType", "floor", "rooms"] as const;

const DEAL_OPTS: AusOpt[] = [{ value: "", label: "Hammasi" }, { value: "SALE", label: "Sotuv" }, { value: "RENT", label: "Ijara" }];
const DISTRICT_OPTS: AusOpt[] = DISTRICTS.map((d) => ({ value: d, label: d }));
const ROOM_OPTS: AusOpt[] = ["1", "2", "3", "4", "5"].map((r) => ({ value: r, label: `${r} xona` }));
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

type Active = { kind: "house"; l: AusListingDTO } | { kind: "buyer"; b: AusBuyerDTO } | null;

type Fmt = (price: number | null | undefined, cur: string | null | undefined) => string;

function buyerBudget(b: AusBuyerDTO, fmt: Fmt): string {
    const cur = b.currency || "y.e";
    if (b.budgetMax) return fmt(b.budgetMax, cur);
    if (b.budgetMin) return `${fmt(b.budgetMin, cur)}+`;
    return "Byudjet ko'rsatilmagan";
}

export default function AusMapView({ initial }: { initial: Record<string, string | string[] | undefined> }) {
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
    const [minPrice, setMinPrice] = useState("");
    const [maxPrice, setMaxPrice] = useState("");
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
        return sp;
    }, [deal, district, propertyType, rooms, floor, minPrice, maxPrice]);

    const [items, setItems] = useState<AusListingDTO[]>([]);
    const [buyers, setBuyers] = useState<AusBuyerDTO[] | null>(null);
    const [loading, setLoading] = useState(true);
    const [active, setActive] = useState<Active>(null);

    // Uylarni yuklash (filtr o'zgarsa)
    useEffect(() => {
        let alive = true;
        setLoading(true);
        (async () => {
            try {
                const sp = new URLSearchParams(params);
                sp.set("skip", "0");
                sp.set("limit", String(FETCH_LIMIT));
                const r = await fetch(`/api/aus/listings?${sp.toString()}`);
                const d = (await r.json()) as { items: AusListingDTO[] };
                if (alive) setItems(d.items ?? []);
            } catch {
                if (alive) setItems([]);
            } finally {
                if (alive) setLoading(false);
            }
        })();
        return () => { alive = false; };
    }, [params]);

    // Mijozlarni yuklash (faqat kerak bo'lganda, bir marta)
    useEffect(() => {
        if (placeMode === "uylar" || buyers !== null) return;
        (async () => {
            try {
                const r = await fetch("/api/aus/buyers");
                const d = (await r.json()) as { items: AusBuyerDTO[] };
                setBuyers(d.items ?? []);
            } catch {
                setBuyers([]);
            }
        })();
    }, [placeMode, buyers]);

    // Uy pinlari — nuqtasi bor (aniq yoki tuman) e'lonlar
    const placedHouses = useMemo(() => {
        if (placeMode === "mijozlar") return [];
        const out: { l: AusListingDTO; lat: number; lng: number; exact: boolean }[] = [];
        for (const l of items) {
            const g = listingGeo(l);
            if (!g || g.level === "city") continue;
            const p = geoWithJitter(l.id, g);
            out.push({ l, lat: p.lat, lng: p.lng, exact: g.level === "exact" });
        }
        return out;
    }, [items, placeMode]);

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
        for (const p of placedHouses) {
            const a: Active = { kind: "house", l: p.l };
            out.push({ id: "h-" + p.l.id, lat: p.lat, lng: p.lng, kind: p.exact ? "house" : "house-dim", title: fmt(p.l.price, p.l.currency), onClick: () => setActive(a), onHover: () => setActive(a) });
        }
        for (const p of placedBuyers) {
            const a: Active = { kind: "buyer", b: p.b };
            out.push({ id: "b-" + p.b.id, lat: p.lat, lng: p.lng, kind: "buyer", title: `${p.b.name || "Mijoz"} · ${buyerBudget(p.b, fmt)}`, onClick: () => setActive(a), onHover: () => setActive(a) });
        }
        return out;
    }, [placedHouses, placedBuyers, fmt]);

    // ── Humo AI ──
    const [aiText, setAiText] = useState("");
    const [aiBusy, setAiBusy] = useState(false);
    const [aiReply, setAiReply] = useState("");
    const [aiErr, setAiErr] = useState("");

    async function askHumoAi(e?: FormEvent) {
        e?.preventDefault();
        const text = aiText.trim();
        if (!text || aiBusy) return;
        setAiBusy(true); setAiErr(""); setAiReply("");
        try {
            const r = await fetch("/api/aus/ai-search", {
                method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text }),
            });
            const d = await r.json();
            if (!r.ok) { setAiErr(d?.error || "Xatolik yuz berdi"); return; }
            const q = (d.query || {}) as Record<string, string>;
            const poi = Array.isArray(d.poi) ? (d.poi as string[]) : [];
            setDeal(q.deal === "SALE" || q.deal === "RENT" ? q.deal : "");
            setDistrict(q.district ? q.district.split(",") : []);
            setPropertyType(q.propertyType ? q.propertyType.split(",") : []);
            setRooms(q.rooms ? q.rooms.split(",") : []);
            setFloor(q.floor || "");
            setMinPrice(q.minPrice || "");
            setMaxPrice(q.maxPrice || "");
            setAiPoi(poi);
            setAiReply(d.reply || "");
            if (Object.keys(q).length === 0 && poi.length === 0) setAiErr("Filtr aniqlanmadi — tuman, narx yoki xonani aniqroq yozing.");
        } catch {
            setAiErr("Tarmoq xatosi — qayta urinib ko'ring");
        } finally {
            setAiBusy(false);
        }
    }

    function clearAll() {
        setDeal(""); setDistrict([]); setPropertyType([]); setRooms([]); setFloor(""); setMinPrice(""); setMaxPrice("");
        setAiPoi([]); setAiReply(""); setAiErr(""); setAiText("");
    }

    const anyFilter = !!(deal || district.length || propertyType.length || rooms.length || floor || minPrice || maxPrice || aiPoi.length);

    const inputStyle = { background: AUS.surface, border: `1px solid ${AUS.border}`, color: AUS.ink } as const;

    // ── Asboblar paneli (filtrlar + joy rejimi + Humo AI) ──
    const toolbar = (
        <div className="flex flex-col gap-2">
            <div className="flex flex-wrap items-center gap-2">
                <AusSegment value={deal} onChange={setDeal} options={DEAL_OPTS} />
                <AusMultiSelect values={district} onChange={setDistrict} options={DISTRICT_OPTS} placeholder="Barcha tumanlar" minWidth={160} />
                <AusMultiSelect values={propertyType} onChange={setPropertyType} options={TYPE_OPTS} placeholder="Uy turi" minWidth={130} />
                <AusMultiSelect values={rooms} onChange={setRooms} options={ROOM_OPTS} placeholder="Xonalar" minWidth={115} />
                <input value={floor} onChange={(e) => setFloor(e.target.value.replace(/[^0-9]/g, ""))} inputMode="numeric"
                    placeholder="Qavat" className="w-[88px] rounded-lg px-3 py-2 text-[13px] outline-none" style={inputStyle} />
                <AusSegment value={placeMode} onChange={(v) => setPlaceMode(v as typeof placeMode)} options={PLACE_OPTS} />
            </div>
            <form onSubmit={askHumoAi}>
                <div className="flex items-center gap-2 rounded-xl px-3 py-2"
                    style={{ background: AUS.surface, border: `1px solid ${aiReply || aiErr ? AUS.bronze : AUS.borderStrong}` }}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={AUS_AI_LOGO_WHITE} alt="Humo AI" width={20} height={20} className="shrink-0" style={{ objectFit: "contain" }} />
                    <input value={aiText} onChange={(e) => setAiText(e.target.value)} disabled={aiBusy}
                        placeholder="Humo AI: masalan — Chilonzordan maktab yonidan 2 xona, 80000$ gacha"
                        className="min-w-0 flex-1 bg-transparent text-[13.5px] outline-none placeholder:opacity-60" style={{ color: AUS.ink }} />
                    {anyFilter && (
                        <button type="button" onClick={clearAll} className="shrink-0 rounded-md px-2 py-1 text-[12px]" style={{ color: AUS.muted }}>Tozalash</button>
                    )}
                    <button type="submit" disabled={aiBusy || !aiText.trim()}
                        className="inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-[13px] font-semibold disabled:opacity-50"
                        style={{ background: AUS.bronze, color: AUS.onBronze }}>
                        {aiBusy ? <Loader2 size={15} className="animate-spin" /> : (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={AUS_AI_LOGO_DARK} alt="" width={16} height={16} style={{ objectFit: "contain" }} />
                        )} So&apos;rash
                    </button>
                </div>
                {(aiReply || aiErr) && (
                    <p className="mt-1.5 px-1 text-[12.5px]" style={{ color: aiErr ? AUS.danger : AUS.ink2 }}>{aiErr || aiReply}</p>
                )}
            </form>
        </div>
    );

    // ── Tanlangan/hover karta ──
    const card = active && (
        <div className="relative rounded-xl p-3 shadow-2xl" style={{ background: AUS.paper, border: `1px solid ${AUS.borderStrong}` }}>
            <button onClick={() => setActive(null)} aria-label="Yopish" className="absolute right-2 top-2 rounded-md p-1 hover:bg-white/[0.06]" style={{ color: AUS.muted }}><X size={15} /></button>
            {active.kind === "house" ? (
                <div className="flex gap-3">
                    <div className="relative h-20 w-24 shrink-0 overflow-hidden rounded-lg" style={{ background: AUS.surface2 }}>
                        {active.l.photos?.[0] ? (
                            <>
                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                <img src={active.l.photos[0]} alt="" className="h-full w-full object-cover" />
                                <div aria-hidden className="pointer-events-none absolute inset-0" style={{ backgroundImage: `url(${AUS_LOGO_SRC})`, backgroundRepeat: "repeat", backgroundSize: "56px", opacity: 0.13 }} />
                            </>
                        ) : <div className="flex h-full w-full items-center justify-center" style={{ color: AUS.muted }}><MapPin size={18} /></div>}
                    </div>
                    <div className="min-w-0 flex-1 pr-4">
                        <div className="text-[16px] font-semibold tabular-nums" style={{ fontFamily: AUS_FONT_DISPLAY }}>{fmt(active.l.price, active.l.currency)}</div>
                        <div className="truncate text-[12px]" style={{ color: AUS.ink2 }}>
                            {[active.l.rooms ? `${active.l.rooms} xona` : null, active.l.areaM2 ? `${active.l.areaM2} m²` : null, active.l.floor ? `${active.l.floor}-qavat` : null].filter(Boolean).join(" · ")}
                        </div>
                        <div className="truncate text-[12px]" style={{ color: AUS.muted }}>{[active.l.district, active.l.addressText].filter(Boolean).join(", ")}</div>
                        <Link href={`/aus/uy/${active.l.id}`} target="_blank" rel="noopener noreferrer"
                            className="mt-1.5 inline-flex items-center gap-1 text-[13px] font-medium" style={{ color: AUS.bronzeDark }}>
                            Ochish <ExternalLink size={13} />
                        </Link>
                    </div>
                </div>
            ) : (
                <div className="pr-4">
                    <div className="flex items-center gap-2">
                        <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg" style={{ background: AUS.surface2, color: "#5B8DEF" }}><Users size={16} /></span>
                        <div className="min-w-0">
                            <div className="truncate text-[15px] font-semibold" style={{ fontFamily: AUS_FONT_DISPLAY }}>{active.b.name || "Mijoz"}</div>
                            <div className="text-[12px]" style={{ color: AUS.muted }}>{active.b.dealType === "RENT" ? "Ijaraga qidiryapti" : "Sotib olmoqchi"}</div>
                        </div>
                    </div>
                    <div className="mt-2 text-[13px] font-medium tabular-nums" style={{ color: AUS.ink }}>{buyerBudget(active.b, fmt)}</div>
                    <div className="mt-0.5 text-[12px]" style={{ color: AUS.ink2 }}>
                        {[active.b.propertyType, active.b.rooms ? `${active.b.rooms} xona` : null, active.b.district].filter(Boolean).join(" · ")}
                    </div>
                    {active.b.phone && (
                        <div className="mt-1 flex items-center gap-1 text-[12px]" style={{ color: AUS.muted }}><Phone size={12} /> {active.b.phone}</div>
                    )}
                </div>
            )}
        </div>
    );

    const countLabel = loading
        ? "Yuklanmoqda…"
        : placeMode === "mijozlar"
            ? `${placedBuyers.length} ta mijoz xaritada`
            : placeMode === "hammasi"
                ? `${placedHouses.length} uy · ${placedBuyers.length} mijoz`
                : `${placedHouses.length} ta e'lon xaritada${items.length > placedHouses.length ? ` · ${items.length - placedHouses.length} tasi joylashuvsiz` : ""}`;

    return (
        <div className="mx-auto max-w-[1180px] px-4 py-5 sm:px-6">
            <div className="flex items-end justify-between gap-3">
                <div>
                    <h1 className="flex items-center gap-2 text-[22px] font-semibold tracking-tight" style={{ fontFamily: AUS_FONT_DISPLAY }}>
                        <MapPin size={20} style={{ color: AUS.bronze }} /> Xaritada ko&apos;rish
                    </h1>
                    <p className="mt-0.5 text-[13px]" style={{ color: AUS.muted }}>{countLabel}</p>
                </div>
                <Link href={{ pathname: "/aus", query: Object.fromEntries(params) }}
                    className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-[13px] font-medium"
                    style={{ background: AUS.surface, border: `1px solid ${AUS.borderStrong}`, color: AUS.ink }}>
                    <List size={15} /> Ro&apos;yxat
                </Link>
            </div>

            {/* Oddiy rejimda asboblar xarita ustida emas, tepada */}
            {!isFs && <div className="mt-4">{toolbar}</div>}

            <div className="relative mt-3">
                {loading && items.length === 0 ? (
                    <div className="flex items-center justify-center rounded-xl" style={{ height: 560, background: AUS.surface2, border: `1px solid ${AUS.border}`, color: AUS.muted }}>
                        <Loader2 size={22} className="animate-spin" />
                    </div>
                ) : (
                    <AusMap markers={markers} height={560} poiPreset={aiPoi} overlayTop={isFs ? toolbar : undefined} overlayCard={card} onFullscreenChange={setIsFs} />
                )}
            </div>

            <p className="mt-3 text-[12px]" style={{ color: AUS.muted }}>
                <span className="inline-block h-2.5 w-2.5 rounded-full align-middle" style={{ background: "#C9A15E" }} /> aniq joylashuv ·{" "}
                <span className="inline-block h-2.5 w-2.5 rounded-full align-middle" style={{ background: "#8A8168" }} /> taxminiy (tuman markazi) ·{" "}
                <span className="inline-block h-2.5 w-2.5 rounded-full align-middle" style={{ background: "#5B8DEF" }} /> mijoz
            </p>
        </div>
    );
}
