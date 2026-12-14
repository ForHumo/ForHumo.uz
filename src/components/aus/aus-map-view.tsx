"use client";

// AUS Realtor — "Xaritada ko'rish": filtrlangan e'lonlar xaritada pin sifatida.
import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Link } from "@/i18n/routing";
import { List, Loader2, MapPin, ExternalLink, X, Sparkles, Send } from "lucide-react";
import { AUS, AUS_FONT_DISPLAY, AUS_LOGO_SRC } from "@/lib/aus-theme";
import { type AusListingDTO, formatRealtorPrice } from "@/lib/aus-listings";
import { listingGeo, geoWithJitter } from "@/lib/aus-geo";
import AusMap, { type AusMarker } from "@/components/aus/aus-map";

const FETCH_LIMIT = 400;
const FILTER_KEYS = ["deal", "district", "propertyType", "floor", "rooms", "q"] as const;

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

    const [aiQuery, setAiQuery] = useState<Record<string, string>>({});
    const [aiPoi, setAiPoi] = useState<string[]>([]);
    const params = useMemo(() => {
        const sp = new URLSearchParams();
        for (const [k, v] of Object.entries({ ...baseline, ...aiQuery })) if (v) sp.set(k, v);
        return sp;
    }, [baseline, aiQuery]);

    const [items, setItems] = useState<AusListingDTO[]>([]);
    const [loading, setLoading] = useState(true);
    const [active, setActive] = useState<AusListingDTO | null>(null);

    // Humo AI — erkin matn → filtr + POI qatlam
    const [aiText, setAiText] = useState("");
    const [aiBusy, setAiBusy] = useState(false);
    const [aiReply, setAiReply] = useState("");
    const [aiErr, setAiErr] = useState("");
    const aiActive = Object.keys(aiQuery).length > 0 || aiPoi.length > 0;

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
            setAiQuery(q); setAiPoi(poi); setAiReply(d.reply || "");
            if (Object.keys(q).length === 0 && poi.length === 0) setAiErr("Filtr aniqlanmadi — tuman, narx yoki xonani aniqroq yozing.");
        } catch {
            setAiErr("Tarmoq xatosi — qayta urinib ko'ring");
        } finally {
            setAiBusy(false);
        }
    }

    function clearAi() { setAiQuery({}); setAiPoi([]); setAiReply(""); setAiErr(""); setAiText(""); }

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

    // Nuqtasi bor (aniq yoki tuman darajali) e'lonlar — shahar-markaz yolg'izlari tashlanadi (ustma-ust stack bo'lmasin)
    const placed = useMemo(() => {
        const out: { l: AusListingDTO; lat: number; lng: number; exact: boolean }[] = [];
        for (const l of items) {
            const g = listingGeo(l);
            if (!g || g.level === "city") continue;
            const p = geoWithJitter(l.id, g);
            out.push({ l, lat: p.lat, lng: p.lng, exact: g.level === "exact" });
        }
        return out;
    }, [items]);

    const markers: AusMarker[] = useMemo(
        () => placed.map((p) => ({ id: p.l.id, lat: p.lat, lng: p.lng, kind: p.exact ? "house" : "house-dim", title: formatRealtorPrice(p.l.price, p.l.currency), onClick: () => setActive(p.l) })),
        [placed],
    );

    return (
        <div className="mx-auto max-w-[1180px] px-4 py-5 sm:px-6">
            <div className="flex items-end justify-between gap-3">
                <div>
                    <h1 className="flex items-center gap-2 text-[22px] font-semibold tracking-tight" style={{ fontFamily: AUS_FONT_DISPLAY }}>
                        <MapPin size={20} style={{ color: AUS.bronze }} /> Xaritada ko&apos;rish
                    </h1>
                    <p className="mt-0.5 text-[13px]" style={{ color: AUS.muted }}>
                        {loading ? "Yuklanmoqda…" : `${placed.length} ta e'lon xaritada`}{!loading && items.length > placed.length ? ` · ${items.length - placed.length} tasi joylashuvsiz` : ""}
                    </p>
                </div>
                <Link href={{ pathname: "/aus", query: Object.fromEntries(params) }}
                    className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-[13px] font-medium"
                    style={{ background: AUS.surface, border: `1px solid ${AUS.borderStrong}`, color: AUS.ink }}>
                    <List size={15} /> Ro&apos;yxat
                </Link>
            </div>

            {/* Humo AI — erkin matndan filtr */}
            <form onSubmit={askHumoAi} className="mt-4">
                <div className="flex items-center gap-2 rounded-xl px-3 py-2"
                    style={{ background: AUS.surface, border: `1px solid ${aiActive ? AUS.bronze : AUS.borderStrong}` }}>
                    <Sparkles size={17} className="shrink-0" style={{ color: AUS.bronze }} />
                    <input value={aiText} onChange={(e) => setAiText(e.target.value)} disabled={aiBusy}
                        placeholder="Humo AI: masalan — Chilonzordan maktab yonidan 2 xona, 80000$ gacha"
                        className="min-w-0 flex-1 bg-transparent text-[13.5px] outline-none placeholder:opacity-60"
                        style={{ color: AUS.ink }} />
                    {aiActive && (
                        <button type="button" onClick={clearAi} className="shrink-0 rounded-md px-2 py-1 text-[12px]" style={{ color: AUS.muted }}>
                            Tozalash
                        </button>
                    )}
                    <button type="submit" disabled={aiBusy || !aiText.trim()}
                        className="inline-flex shrink-0 items-center gap-1 rounded-lg px-3 py-1.5 text-[13px] font-medium disabled:opacity-50"
                        style={{ background: AUS.bronze, color: AUS.onBronze }}>
                        {aiBusy ? <Loader2 size={14} className="animate-spin" /> : <Send size={14} />} So&apos;rash
                    </button>
                </div>
                {(aiReply || aiErr) && (
                    <p className="mt-1.5 px-1 text-[12.5px]" style={{ color: aiErr ? AUS.danger : AUS.ink2 }}>{aiErr || aiReply}</p>
                )}
            </form>

            <div className="relative mt-3">
                {loading ? (
                    <div className="flex items-center justify-center rounded-xl" style={{ height: 560, background: AUS.surface2, border: `1px solid ${AUS.border}`, color: AUS.muted }}>
                        <Loader2 size={22} className="animate-spin" />
                    </div>
                ) : (
                    <AusMap markers={markers} height={560} poiPreset={aiPoi} />
                )}

                {/* tanlangan e'lon kartasi */}
                {active && (
                    <div className="absolute bottom-4 left-1/2 w-[92%] max-w-[420px] -translate-x-1/2 rounded-xl p-3 shadow-2xl"
                        style={{ background: AUS.paper, border: `1px solid ${AUS.borderStrong}` }}>
                        <button onClick={() => setActive(null)} aria-label="Yopish" className="absolute right-2 top-2 rounded-md p-1 hover:bg-white/[0.06]" style={{ color: AUS.muted }}><X size={15} /></button>
                        <div className="flex gap-3">
                            <div className="relative h-20 w-24 shrink-0 overflow-hidden rounded-lg" style={{ background: AUS.surface2 }}>
                                {active.photos?.[0] ? (
                                    <>
                                        {/* eslint-disable-next-line @next/next/no-img-element */}
                                        <img src={active.photos[0]} alt="" className="h-full w-full object-cover" />
                                        <div aria-hidden className="pointer-events-none absolute inset-0" style={{ backgroundImage: `url(${AUS_LOGO_SRC})`, backgroundRepeat: "repeat", backgroundSize: "56px", opacity: 0.13 }} />
                                    </>
                                ) : <div className="flex h-full w-full items-center justify-center" style={{ color: AUS.muted }}><MapPin size={18} /></div>}
                            </div>
                            <div className="min-w-0 flex-1 pr-4">
                                <div className="text-[16px] font-semibold tabular-nums" style={{ fontFamily: AUS_FONT_DISPLAY }}>{formatRealtorPrice(active.price, active.currency)}</div>
                                <div className="truncate text-[12px]" style={{ color: AUS.ink2 }}>
                                    {[active.rooms ? `${active.rooms} xona` : null, active.areaM2 ? `${active.areaM2} m²` : null, active.floor ? `${active.floor}-qavat` : null].filter(Boolean).join(" · ")}
                                </div>
                                <div className="truncate text-[12px]" style={{ color: AUS.muted }}>{[active.district, active.addressText].filter(Boolean).join(", ")}</div>
                                <Link href={`/aus/uy/${active.id}`} target="_blank" rel="noopener noreferrer"
                                    className="mt-1.5 inline-flex items-center gap-1 text-[13px] font-medium" style={{ color: AUS.bronzeDark }}>
                                    Ochish <ExternalLink size={13} />
                                </Link>
                            </div>
                        </div>
                    </div>
                )}
            </div>

            <p className="mt-3 text-[12px]" style={{ color: AUS.muted }}>
                <span className="inline-block h-2.5 w-2.5 rounded-full align-middle" style={{ background: "#C9A15E" }} /> aniq joylashuv ·{" "}
                <span className="inline-block h-2.5 w-2.5 rounded-full align-middle" style={{ background: "#8A8168" }} /> taxminiy (tuman markazi)
            </p>
        </div>
    );
}
