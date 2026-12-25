"use client";

// AUS Realtor — global $ ↔ so'm almashtirgich. Tanlov localStorage'da saqlanadi,
// kurs /api/fx/rate (CBU, 30 daq cache) dan bir marta olinadi; istalgan joyda bosilsa
// hamma narx bir vaqtda yangilanadi.
import { useCallback, useEffect, useSyncExternalStore } from "react";
import { useAusT } from "@/components/aus/use-aus-t";
import { AUS } from "@/lib/aus-theme";
import { formatRealtorPrice } from "@/lib/aus-listings";
import { type AusCur, listingCurToCode, convertAusPrice, formatAusPrice } from "@/lib/aus-currency";

const KEY = "aus-cur";
let cur: AusCur = "USD";
let rate = 0; // 1 USD = necha so'm
let rateStarted = false;
const subs = new Set<() => void>();

if (typeof window !== "undefined") {
    const saved = window.localStorage.getItem(KEY);
    if (saved === "USD" || saved === "UZS") cur = saved;
}

function emit() { subs.forEach((f) => f()); }
function subscribe(cb: () => void) { subs.add(cb); return () => { subs.delete(cb); }; }

function ensureRate() {
    if (rateStarted || typeof window === "undefined") return;
    rateStarted = true;
    fetch("/api/fx/rate")
        .then((r) => r.json())
        .then((d) => { if (d && typeof d.rate === "number" && d.rate > 0) { rate = d.rate; emit(); } })
        .catch(() => { rateStarted = false; });
}

export function toggleAusCur() {
    cur = cur === "USD" ? "UZS" : "USD";
    try { window.localStorage.setItem(KEY, cur); } catch { /* ignore */ }
    emit();
}

export function useAusCurrency() {
    const tr = useAusT();
    const c = useSyncExternalStore(subscribe, () => cur, () => "USD" as AusCur);
    const r = useSyncExternalStore(subscribe, () => rate, () => 0);
    useEffect(() => { ensureRate(); }, []);
    const fmt = useCallback((price: number | null | undefined, listingCur: string | null | undefined) => {
        if (price == null) return tr("Narx kelishiladi");
        const from = listingCurToCode(listingCur);
        const text = from === c || r > 0
            ? formatAusPrice(convertAusPrice(price, listingCur, c, r), c)
            : formatRealtorPrice(price, listingCur); // kurs hali kelmadi — asl valyutada ko'rsat
        return text.replace("so'm", tr("so'm"));
    }, [c, r, tr]);
    const fmtBudget = useCallback((min: number | null | undefined, max: number | null | undefined, listingCur: string | null | undefined) => {
        if (min != null && max != null) return `${fmt(min, listingCur)} – ${fmt(max, listingCur)}`;
        if (max != null) return tr("{0} gacha", fmt(max, listingCur));
        if (min != null) return tr("{0} dan", fmt(min, listingCur));
        return tr("Byudjet ko'rsatilmagan");
    }, [fmt, tr]);
    return { cur: c, rate: r, toggle: toggleAusCur, fmt, fmtBudget };
}

// Ikki segmentli pill: $ | so'm. Bosilganda global valyutani almashtiradi.
export function AusCurrencyToggle({ className }: { className?: string }) {
    const tr = useAusT();
    const { cur: c, toggle } = useAusCurrency();
    const seg = (active: boolean) =>
        ({ padding: "3px 10px", background: active ? AUS.bronze : "transparent", color: active ? AUS.onBronze : AUS.ink2 } as const);
    return (
        <div className={`inline-flex overflow-hidden rounded-lg text-[12px] font-semibold ${className || ""}`}
            style={{ border: `1px solid ${AUS.border}` }} role="group" aria-label={tr("Valyuta")}>
            <button type="button" onClick={() => { if (c !== "USD") toggle(); }} style={seg(c === "USD")} aria-pressed={c === "USD"}>$</button>
            <button type="button" onClick={() => { if (c !== "UZS") toggle(); }} style={seg(c === "UZS")} aria-pressed={c === "UZS"}>{tr("so'm")}</button>
        </div>
    );
}
