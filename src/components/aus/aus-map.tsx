"use client";

/* eslint-disable @typescript-eslint/no-explicit-any */
// AUS Realtor — Google Maps JS o'rami. Xarita/Sputnik rejimi, joriy joylashuv, turli pinlar.
// Kalit: NEXT_PUBLIC_GOOGLE_MAPS_API_KEY (brauzer). Geocoding chaqirilmaydi.
import { useEffect, useRef, useState } from "react";
import { Map as MapIcon, Satellite, LocateFixed, Loader2, Plus, Minus, Maximize2, Minimize2 } from "lucide-react";
import { AUS } from "@/lib/aus-theme";

declare global {
    interface Window { google?: any; __ausGmapsCb?: () => void }
}

export type AusMarkerKind = "house" | "house-dim" | "buyer" | "me";
export type AusMarker = { id: string; lat: number; lng: number; kind: AusMarkerKind; title?: string; onClick?: () => void };

const MARKER_COLOR: Record<AusMarkerKind, string> = {
    house: "#C9A15E",      // brass
    "house-dim": "#8A8168", // taxminiy uy (xira brass)
    buyer: "#5B8DEF",      // ko'k — mijoz
    me: "#34B37E",         // yashil — joriy joylashuv
};

// Xaritani toza qilish — do'kon/park/metro/transport yozuvlari pinlarga halaqit bermasin.
const POI_HIDE: any[] = [
    { featureType: "poi", stylers: [{ visibility: "off" }] },
    { featureType: "transit", stylers: [{ visibility: "off" }] },
    { featureType: "road", elementType: "labels.icon", stylers: [{ visibility: "off" }] },
];

let gmapsPromise: Promise<any> | null = null;
function loadGoogleMaps(): Promise<any> {
    if (typeof window === "undefined") return Promise.reject(new Error("ssr"));
    if (window.google?.maps) return Promise.resolve(window.google.maps);
    if (gmapsPromise) return gmapsPromise;
    const key = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY;
    gmapsPromise = new Promise((resolve, reject) => {
        if (!key) { reject(new Error("no_key")); return; }
        window.__ausGmapsCb = () => resolve(window.google.maps);
        const s = document.createElement("script");
        s.src = `https://maps.googleapis.com/maps/api/js?key=${key}&callback=__ausGmapsCb&language=uz&region=UZ`;
        s.async = true; s.defer = true;
        s.onerror = () => reject(new Error("load_error"));
        document.head.appendChild(s);
    });
    return gmapsPromise;
}

function dot(maps: any, color: string, scale = 7) {
    return { path: maps.SymbolPath.CIRCLE, scale, fillColor: color, fillOpacity: 1, strokeColor: "#ffffff", strokeWeight: 2 };
}

export default function AusMap({
    markers, center, zoom = 12, height = 360, className,
}: {
    markers: AusMarker[];
    center?: { lat: number; lng: number };
    zoom?: number;
    height?: number;
    className?: string;
}) {
    const divRef = useRef<HTMLDivElement | null>(null);
    const mapRef = useRef<any>(null);
    const markerObjs = useRef<any[]>([]);
    const meMarker = useRef<any>(null);
    const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
    const [sat, setSat] = useState(false);
    const [locating, setLocating] = useState(false);
    const [fullscreen, setFullscreen] = useState(false);

    // Xaritani bir marta yaratish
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
                backgroundColor: AUS.surface2,
                styles: POI_HIDE,
            });
            setStatus("ready");
        }).catch(() => { if (alive) setStatus("error"); });
        return () => { alive = false; };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    // Pinlarni sinxronlash
    useEffect(() => {
        if (status !== "ready" || !mapRef.current || !window.google) return;
        const maps = window.google.maps;
        markerObjs.current.forEach((m) => m.setMap(null));
        markerObjs.current = [];
        const bounds = new maps.LatLngBounds();
        let n = 0;
        for (const mk of markers) {
            const marker = new maps.Marker({
                position: { lat: mk.lat, lng: mk.lng },
                map: mapRef.current,
                title: mk.title || "",
                icon: dot(maps, MARKER_COLOR[mk.kind], mk.kind === "house" ? 8 : 7),
                zIndex: mk.kind === "house" ? 100 : mk.kind === "buyer" ? 50 : 10,
            });
            if (mk.onClick) marker.addListener("click", mk.onClick);
            markerObjs.current.push(marker);
            bounds.extend({ lat: mk.lat, lng: mk.lng });
            n++;
        }
        if (!center && n > 1) mapRef.current.fitBounds(bounds, 60);
        else if (center) { mapRef.current.setCenter(center); mapRef.current.setZoom(zoom); }
        else if (n === 1) { mapRef.current.setCenter({ lat: markers[0].lat, lng: markers[0].lng }); mapRef.current.setZoom(15); }
    }, [markers, status, center, zoom]);

    // Fullscreen almashganda — konteyner o'lchami o'zgaradi, Google'ga resize signal + markazni saqlash
    useEffect(() => {
        if (status !== "ready" || !mapRef.current || !window.google) return;
        const c = mapRef.current.getCenter();
        const id = setTimeout(() => {
            window.google.maps.event.trigger(mapRef.current, "resize");
            if (c) mapRef.current.setCenter(c);
        }, 60);
        return () => clearTimeout(id);
    }, [fullscreen, status]);

    // Fullscreen'da ESC bilan chiqish
    useEffect(() => {
        if (!fullscreen) return;
        const h = (e: KeyboardEvent) => { if (e.key === "Escape") setFullscreen(false); };
        window.addEventListener("keydown", h);
        return () => window.removeEventListener("keydown", h);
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

    function locateMe() {
        if (!navigator.geolocation || !mapRef.current || !window.google) return;
        setLocating(true);
        navigator.geolocation.getCurrentPosition(
            (pos) => {
                const maps = window.google.maps;
                const p = { lat: pos.coords.latitude, lng: pos.coords.longitude };
                if (meMarker.current) meMarker.current.setMap(null);
                meMarker.current = new maps.Marker({ position: p, map: mapRef.current, icon: dot(maps, MARKER_COLOR.me, 7), title: "Joriy joylashuv", zIndex: 200 });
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
                Xaritani yuklab bo&apos;lmadi (kalit sozlanmagan bo&apos;lishi mumkin).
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
            <div ref={divRef} className={fullscreen ? "h-full w-full" : "h-full w-full"} />
            {status === "loading" && (
                <div className="absolute inset-0 flex items-center justify-center" style={{ color: AUS.muted }}><Loader2 size={20} className="animate-spin" /></div>
            )}
            {/* Xarita / Sputnik */}
            <div className="absolute left-3 top-3 flex overflow-hidden rounded-lg text-[12px] font-medium shadow-lg" style={{ border: `1px solid ${AUS.border}` }}>
                <button onClick={() => sat && toggleSat()} className="inline-flex items-center gap-1 px-2.5 py-1.5"
                    style={{ background: sat ? AUS.surface : AUS.bronze, color: sat ? AUS.ink2 : AUS.onBronze }}>
                    <MapIcon size={13} /> Xarita
                </button>
                <button onClick={() => !sat && toggleSat()} className="inline-flex items-center gap-1 px-2.5 py-1.5"
                    style={{ background: sat ? AUS.bronze : AUS.surface, color: sat ? AUS.onBronze : AUS.ink2 }}>
                    <Satellite size={13} /> Sputnik
                </button>
            </div>
            {/* Kattalashtirish / Fullscreen (o'ng-yuqori) */}
            <div className="absolute right-3 top-3 flex flex-col gap-1.5">
                <button onClick={() => setFullscreen((v) => !v)} aria-label={fullscreen ? "Kichraytirish" : "Kattalashtirish"} title={fullscreen ? "Kichraytirish" : "Kattalashtirish"} className={ctrlBtn} style={ctrlStyle}>
                    {fullscreen ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
                </button>
            </div>
            {/* Zoom (o'ng-past, joriy joylashuv tepasida) */}
            <div className="absolute bottom-3 right-3 flex flex-col gap-1.5">
                <button onClick={() => zoomBy(1)} aria-label="Yaqinlashtirish" className={ctrlBtn} style={ctrlStyle}><Plus size={16} /></button>
                <button onClick={() => zoomBy(-1)} aria-label="Uzoqlashtirish" className={ctrlBtn} style={ctrlStyle}><Minus size={16} /></button>
                <button onClick={locateMe} aria-label="Joriy joylashuv" title="Joriy joylashuv" className={ctrlBtn} style={{ ...ctrlStyle, color: AUS.bronzeDark }}>
                    {locating ? <Loader2 size={16} className="animate-spin" /> : <LocateFixed size={16} />}
                </button>
            </div>
        </div>
    );
}
