"use client";
// Yetkazish joyi: xarita suriladi, belgi markazda turadi (Leaflet + OpenStreetMap).
import { useEffect, useRef, useState } from "react";
import type { Map as LMap } from "leaflet";
import { Icon } from "./icons";

export type Place = { lat: number; lng: number; address: string };

async function addressOf(lat: number, lng: number): Promise<string> {
    try {
        const r = await fetch(`https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lng}&format=json&accept-language=uz`, { signal: AbortSignal.timeout(4000) });
        const a = (await r.json()).address ?? {};
        return [a.city ?? a.town ?? a.village ?? a.county, a.suburb ?? a.quarter ?? a.neighbourhood, a.road, a.house_number].filter(Boolean).join(", ");
    } catch {
        return "";
    }
}

export function MapPicker({ value, onPick, onError }: { value: Place | null; onPick: (p: Place) => void; onError: (t: string) => void }) {
    const box = useRef<HTMLDivElement>(null), map = useRef<LMap | null>(null), start = useRef(value);
    const [busy, setBusy] = useState(false), [moving, setMoving] = useState(false);
    useEffect(() => {
        let dead = false;
        void import("leaflet").then((L) => {
            if (dead || !box.current) return;
            const s = start.current;
            const m = L.map(box.current, { zoomControl: false }).setView(s ? [s.lat, s.lng] : [41.2995, 69.2401], s ? 17 : 12);
            L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19, attribution: "© OpenStreetMap" }).addTo(m);
            m.on("movestart", () => setMoving(true)).on("moveend", () => setMoving(false));
            map.current = m;
        });
        return () => { dead = true; map.current?.remove(); map.current = null; };
    }, []);
    const locate = () => {
        if (!navigator.geolocation) return onError("Joylashuv ochilmadi, xaritani qo'lda suring");
        navigator.geolocation.getCurrentPosition((p) => map.current?.setView([p.coords.latitude, p.coords.longitude], 17), () => onError("Joylashuv ochilmadi, xaritani qo'lda suring"), { enableHighAccuracy: true, timeout: 8000 });
    };
    const pick = async () => {
        const c = map.current?.getCenter();
        if (!c || busy) return;
        setBusy(true);
        const address = await addressOf(c.lat, c.lng);
        setBusy(false);
        onPick({ lat: c.lat, lng: c.lng, address });
    };
    return (
        <>
            <div className={`map${moving ? " mv" : ""}`}>
                <div className="lf" ref={box} />
                <Icon n="pin" className="pin" />
                <button className="rnd g me" onClick={locate} aria-label="Mening joyim"><Icon n="aim" /></button>
            </div>
            <button className={`btn p g wide${busy ? " go" : ""}`} onClick={pick}>Shu joyga yetkazilsin</button>
        </>
    );
}
