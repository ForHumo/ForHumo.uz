"use client";

/* eslint-disable @typescript-eslint/no-explicit-any */
// AUS Realtor — Google Maps JS o'rami. Xarita/Sputnik, joriy joylashuv, pinlar, POI filtri, fullscreen.
// Kalit: NEXT_PUBLIC_GOOGLE_MAPS_API_KEY (brauzer). Geocoding chaqirilmaydi.
import { useEffect, useRef, useState, type ReactNode } from "react";
import { useAusT } from "@/components/aus/use-aus-t";
import { Map as MapIcon, Satellite, LocateFixed, Loader2, Plus, Minus, Maximize2, Minimize2, Layers, Check } from "lucide-react";
import { AUS } from "@/lib/aus-theme";
import { clusterPoints } from "@/lib/aus-cluster";

declare global {
    interface Window { google?: any; __ausGmapsCb?: () => void }
}

export type AusMarkerKind = "house" | "house-dim" | "buyer" | "me";
export type AusMarker = { id: string; lat: number; lng: number; kind: AusMarkerKind; title?: string; onClick?: () => void; onHover?: () => void };

const MARKER_COLOR: Record<AusMarkerKind, string> = {
    house: "#C9A15E",
    "house-dim": "#8A8168",
    buyer: "#5B8DEF",
    me: "#34B37E",
};

// POI filtri — standart holatda hamma POI (do'kon/metro/park) o'chiq; katak bilan kerakligini yoqasiz.
const POI_FEATURES: { key: string; label: string; feature: string }[] = [
    { key: "school", label: "Maktab / bog'cha / universitet", feature: "poi.school" },
    { key: "transit", label: "Transport bekatlari", feature: "transit" },
    { key: "medical", label: "Shifoxona / poliklinika", feature: "poi.medical" },
    { key: "park", label: "Bog' / park", feature: "poi.park" },
    { key: "worship", label: "Diniy obyekt", feature: "poi.place_of_worship" },
];

function buildStyles(enabled: Set<string>): any[] {
    const noIcons = { featureType: "road", elementType: "labels.icon", stylers: [{ visibility: "off" }] };
    if (enabled.has("all")) return [noIcons]; // hamma POI ko'rinadi (Google standart)
    const s: any[] = [
        { featureType: "poi", stylers: [{ visibility: "off" }] },
        { featureType: "transit", stylers: [{ visibility: "off" }] },
        noIcons,
    ];
    for (const f of POI_FEATURES) if (enabled.has(f.key)) s.push({ featureType: f.feature, stylers: [{ visibility: "on" }] });
    return s;
}

let gmapsPromise: Promise<any> | null = null;
function loadGoogleMaps(): Promise<any> {
    if (typeof window === "undefined") return Promise.reject(new Error("ssr"));
    if (window.google?.maps) return Promise.resolve(window.google.maps);
    if (gmapsPromise) return gmapsPromise;
    const key = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY;
    gmapsPromise = new Promise((resolve, reject) => {
        if (!key) { reject(new Error("no_key")); return; }
        window.__ausGmapsCb = () => resolve(window.google.maps);
        const el = document.createElement("script");
        el.src = `https://maps.googleapis.com/maps/api/js?key=${key}&callback=__ausGmapsCb&language=uz&region=UZ`;
        el.async = true; el.defer = true;
        el.onerror = () => reject(new Error("load_error"));
        document.head.appendChild(el);
    });
    return gmapsPromise;
}

function dot(maps: any, color: string, scale = 7) {
    return { path: maps.SymbolPath.CIRCLE, scale, fillColor: color, fillOpacity: 1, strokeColor: "#ffffff", strokeWeight: 2 };
}

export default function AusMap({
    markers, center, zoom = 12, height = 360, className, poiPreset, overlayTop, overlayCard, onFullscreenChange, cluster = false,
}: {
    markers: AusMarker[];
    center?: { lat: number; lng: number };
    zoom?: number;
    height?: number;
    className?: string;
    poiPreset?: string[]; // tashqaridan (Humo AI) POI qatlamini yoqish
    overlayTop?: ReactNode;  // xarita ustida (filtrlar/Humo AI) — fullscreen'da ham ko'rinadi
    overlayCard?: ReactNode; // tanlangan/hover karta — fullscreen'da ham ko'rinadi
    onFullscreenChange?: (fs: boolean) => void;
    cluster?: boolean; // ko'p ming pinni grid-klaster bilan ko'rsatish (zoom'da bo'linadi)
}) {
    const tr = useAusT();
    const divRef = useRef<HTMLDivElement | null>(null);
    const mapRef = useRef<any>(null);
    const markerObjs = useRef<any[]>([]);
    const allMarkers = useRef<AusMarker[]>([]);
    const meMarker = useRef<any>(null);
    const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
    const [sat, setSat] = useState(false);
    const [locating, setLocating] = useState(false);
    const [fullscreen, setFullscreen] = useState(false);
    const [poiOpen, setPoiOpen] = useState(false);
    const [poi, setPoi] = useState<Set<string>>(new Set());

    useEffect(() => {
        let alive = true;
        loadGoogleMaps().then((maps) => {
            if (!alive || !divRef.current) return;
            mapRef.current = new maps.Map(divRef.current, {
                center: center ?? { lat: 41.3111, lng: 69.2797 },
                zoom,
                mapTypeId: "roadmap",
                disableDefaultUI: true,
                zoomControl: false,
                gestureHandling: "greedy",
                clickableIcons: false,
                backgroundColor: "#1E2B24",
                styles: buildStyles(new Set()),
            });
            setStatus("ready");
        }).catch(() => { if (alive) setStatus("error"); });
        return () => { alive = false; };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    // Pinlarni sinxronlash (ixtiyoriy klasterlash — ko'p ming nuqtani ko'tarish uchun)
    useEffect(() => {
        if (status !== "ready" || !mapRef.current || !window.google) return;
        const maps = window.google.maps;
        const map = mapRef.current;

        const clear = () => { markerObjs.current.forEach((m) => m.setMap(null)); markerObjs.current = []; };

        const addPoint = (mk: AusMarker) => {
            const marker = new maps.Marker({
                position: { lat: mk.lat, lng: mk.lng }, map, title: mk.title || "",
                icon: dot(maps, MARKER_COLOR[mk.kind], mk.kind === "house" ? 8 : 7),
                zIndex: mk.kind === "house" ? 100 : mk.kind === "buyer" ? 50 : 10,
            });
            if (mk.onClick) marker.addListener("click", mk.onClick);
            if (mk.onHover) marker.addListener("mouseover", mk.onHover);
            markerObjs.current.push(marker);
        };

        const addCluster = (lat: number, lng: number, count: number) => {
            const scale = Math.min(24, 11 + Math.log2(count) * 2.2);
            const marker = new maps.Marker({
                position: { lat, lng }, map,
                icon: { path: maps.SymbolPath.CIRCLE, scale, fillColor: MARKER_COLOR.house, fillOpacity: 0.9, strokeColor: "#ffffff", strokeWeight: 2 },
                label: { text: String(count), color: "#1b140a", fontSize: count >= 1000 ? "9px" : "11px", fontWeight: "700" },
                zIndex: 70,
            });
            marker.addListener("click", () => {
                map.setZoom(Math.min((map.getZoom() || 12) + 2, 20));
                map.panTo({ lat, lng });
            });
            markerObjs.current.push(marker);
        };

        const renderClustered = () => {
            clear();
            const z = map.getZoom() || zoom;
            for (const c of clusterPoints(allMarkers.current, z)) {
                if (c.type === "point") addPoint(c.item);
                else addCluster(c.lat, c.lng, c.count);
            }
        };

        // Dastlabki markaz — barcha markerlarga moslash
        const bounds = new maps.LatLngBounds();
        let n = 0;
        for (const mk of markers) { bounds.extend({ lat: mk.lat, lng: mk.lng }); n++; }
        if (!center && n > 1) map.fitBounds(bounds, 60);
        else if (center) { map.setCenter(center); map.setZoom(zoom); }
        else if (n === 1) { map.setCenter({ lat: markers[0].lat, lng: markers[0].lng }); map.setZoom(15); }

        allMarkers.current = markers;

        if (!cluster) { clear(); for (const mk of markers) addPoint(mk); return; }

        renderClustered();
        const listener = map.addListener("idle", renderClustered);
        return () => { listener.remove(); };
    }, [markers, status, center, zoom, cluster]);

    // POI filtri o'zgarsa — stillarni qayta qo'llash
    useEffect(() => {
        if (status === "ready" && mapRef.current) mapRef.current.setOptions({ styles: buildStyles(poi) });
    }, [poi, status]);

    // Tashqi preset (Humo AI) — POI qatlamini yoqadi
    const presetKey = (poiPreset || []).join(",");
    useEffect(() => {
        if (presetKey) setPoi(new Set(presetKey.split(",")));
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [presetKey]);

    // Fullscreen almashganda — resize + markazni saqlash
    useEffect(() => {
        if (status !== "ready" || !mapRef.current || !window.google) return;
        const c = mapRef.current.getCenter();
        const id = setTimeout(() => {
            window.google.maps.event.trigger(mapRef.current, "resize");
            if (c) mapRef.current.setCenter(c);
        }, 60);
        return () => clearTimeout(id);
    }, [fullscreen, status]);

    useEffect(() => {
        onFullscreenChange?.(fullscreen);
        if (!fullscreen) return;
        const h = (e: KeyboardEvent) => { if (e.key === "Escape") setFullscreen(false); };
        window.addEventListener("keydown", h);
        return () => window.removeEventListener("keydown", h);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [fullscreen]);

    function toggleSat() {
        const next = !sat;
        setSat(next);
        mapRef.current?.setMapTypeId(next ? "hybrid" : "roadmap");
    }
    function zoomBy(d: number) {
        if (!mapRef.current) return;
        mapRef.current.setZoom((mapRef.current.getZoom() || zoom) + d);
    }
    function togglePoi(key: string) {
        setPoi((prev) => {
            const nx = new Set(prev);
            if (key === "all") { if (nx.has("all")) nx.delete("all"); else { nx.clear(); nx.add("all"); } return nx; }
            nx.delete("all");
            if (nx.has(key)) nx.delete(key); else nx.add(key);
            return nx;
        });
    }

    function locateMe() {
        if (!navigator.geolocation || !mapRef.current || !window.google) return;
        setLocating(true);
        navigator.geolocation.getCurrentPosition(
            (pos) => {
                const maps = window.google.maps;
                const p = { lat: pos.coords.latitude, lng: pos.coords.longitude };
                if (meMarker.current) meMarker.current.setMap(null);
                meMarker.current = new maps.Marker({ position: p, map: mapRef.current, icon: dot(maps, MARKER_COLOR.me, 7), title: tr("Joriy joylashuv"), zIndex: 200 });
                mapRef.current.panTo(p);
                mapRef.current.setZoom(14);
                setLocating(false);
            },
            () => setLocating(false),
            { enableHighAccuracy: true, timeout: 8000 },
        );
    }

    if (status === "error") {
        return (
            <div className="flex items-center justify-center rounded-xl text-[13px]" style={{ height, background: AUS.surface2, border: `1px solid ${AUS.border}`, color: AUS.muted }}>
                {tr("Xaritani yuklab bo'lmadi (kalit sozlanmagan bo'lishi mumkin).")}
            </div>
        );
    }

    const ctrlBtn = "inline-flex h-9 w-9 items-center justify-center rounded-lg shadow-lg";
    const ctrlStyle = { background: AUS.surface, border: `1px solid ${AUS.border}`, color: AUS.bronzeDark } as const;

    return (
        <div
            className={fullscreen ? "fixed inset-0 z-[140]" : `relative overflow-hidden rounded-xl ${className || ""}`}
            style={fullscreen ? { background: AUS.surface2 } : { height, border: `1px solid ${AUS.border}`, background: AUS.surface2 }}
        >
            <div ref={divRef} className="h-full w-full" />
            {status === "loading" && (
                <div className="absolute inset-0 flex items-center justify-center" style={{ color: AUS.muted }}><Loader2 size={20} className="animate-spin" /></div>
            )}
            {/* Yuqori qatlam: xarita-turi + filtrlar (yonida) + POI/fullscreen (o'ng) */}
            <div className="pointer-events-none absolute inset-x-2 top-2 z-20">
                <div className="flex items-start justify-between gap-2">
                    {/* Xarita / Sputnik */}
                    <div className="pointer-events-auto flex shrink-0 overflow-hidden rounded-lg text-[12px] font-medium shadow-lg" style={{ border: `1px solid ${AUS.border}` }}>
                        <button onClick={() => sat && toggleSat()} className="inline-flex items-center gap-1 px-2.5 py-1.5"
                            style={{ background: sat ? AUS.surface : AUS.bronze, color: sat ? AUS.ink2 : AUS.onBronze }}>
                            <MapIcon size={13} /> {tr("Xarita")}
                        </button>
                        <button onClick={() => !sat && toggleSat()} className="inline-flex items-center gap-1 px-2.5 py-1.5"
                            style={{ background: sat ? AUS.bronze : AUS.surface, color: sat ? AUS.onBronze : AUS.ink2 }}>
                            <Satellite size={13} /> {tr("Sputnik")}
                        </button>
                    </div>
                    {/* Filtrlar + Humo AI — Xarita/Sputnik yonida (fullscreen'da) */}
                    {overlayTop && <div className="pointer-events-auto min-w-0 flex-1">{overlayTop}</div>}
                    {/* POI filtri + fullscreen (o'ng; dropdown ABSOLUTE — filtrlarni pastga surmaydi) */}
                    <div className="pointer-events-auto relative flex shrink-0 gap-1.5">
                        <button onClick={() => setPoiOpen((v) => !v)} aria-label={tr("Xaritada ko'rsatish")} title={tr("Xaritada nimani ko'rsatish")}
                            className={ctrlBtn} style={{ ...ctrlStyle, background: poi.size ? AUS.bronze : AUS.surface, color: poi.size ? AUS.onBronze : AUS.bronzeDark }}>
                            <Layers size={16} />
                        </button>
                        <button onClick={() => setFullscreen((v) => !v)} aria-label={fullscreen ? tr("Kichraytirish") : tr("Kattalashtirish")} title={fullscreen ? tr("Kichraytirish") : tr("Kattalashtirish")} className={ctrlBtn} style={ctrlStyle}>
                            {fullscreen ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
                        </button>
                        {poiOpen && (
                            <div className="absolute right-0 top-full z-10 mt-1.5 w-[230px] rounded-xl p-1.5 shadow-2xl" style={{ background: AUS.elevated, border: `1px solid ${AUS.borderStrong}` }}>
                                <div className="px-2 py-1 text-[11px] font-semibold" style={{ color: AUS.muted }}>{tr("Xaritada ko'rsatish")}</div>
                                {[{ key: "all", label: tr("Hammasini ko'rsatish") }, ...POI_FEATURES].map((f) => {
                                    const on = poi.has(f.key);
                                    return (
                                        <button key={f.key} onClick={() => togglePoi(f.key)}
                                            className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-[12.5px] transition hover:bg-[var(--aus-hover)]"
                                            style={{ color: on ? AUS.ink : AUS.ink2 }}>
                                            <span className="flex h-[16px] w-[16px] shrink-0 items-center justify-center rounded"
                                                style={{ background: on ? AUS.bronze : "transparent", border: on ? "none" : `1px solid ${AUS.borderStrong}` }}>
                                                {on && <Check size={11} color={AUS.onBronze} />}
                                            </span>
                                            {tr(f.label)}
                                        </button>
                                    );
                                })}
                            </div>
                        )}
                    </div>
                </div>
            </div>

            {/* Tanlangan/hover karta (fullscreen'da ham) */}
            {overlayCard && (
                <div className="pointer-events-auto absolute bottom-3 left-1/2 z-20 w-[92%] max-w-[440px] -translate-x-1/2">{overlayCard}</div>
            )}

            {/* Zoom + joriy joylashuv (o'ng-past) */}
            <div className="absolute bottom-3 right-3 flex flex-col gap-1.5">
                <button onClick={() => zoomBy(1)} aria-label={tr("Yaqinlashtirish")} className={ctrlBtn} style={ctrlStyle}><Plus size={16} /></button>
                <button onClick={() => zoomBy(-1)} aria-label={tr("Uzoqlashtirish")} className={ctrlBtn} style={ctrlStyle}><Minus size={16} /></button>
                <button onClick={locateMe} aria-label={tr("Joriy joylashuv")} title={tr("Joriy joylashuv")} className={ctrlBtn} style={ctrlStyle}>
                    {locating ? <Loader2 size={16} className="animate-spin" /> : <LocateFixed size={16} />}
                </button>
            </div>
        </div>
    );
}
