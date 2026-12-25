"use client";

// AUS Realtor — manzil filtri: viloyat (Control A) + tuman (Control B, guruhlangan).
// Ikkala dropdown bitta `value` (tanlangan tuman nomlari) ustida ishlaydi:
//  - Viloyat tanlansa — uning BARCHA tumanlari belgilanadi/olib tashlanadi.
//  - "Barcha tumanlar" — viloyat sarlavhasi (tanlab bo'lmaydi) + tumanlar (tanlanadi), alifbo tartibida.
// Native <select> ISHLATILMAYDI (styled dropdown — loyiha qoidasi).
import { useState, useRef, useEffect, useMemo } from "react";
import { useAusT } from "@/components/aus/use-aus-t";
import { ChevronDown, Check, Search, Minus } from "lucide-react";
import { AUS } from "@/lib/aus-theme";
import { UZ_REGIONS, UZ_REGION_NAMES, districtsOfRegion } from "@/lib/uz-regions";

export function AusLocationFilter({
    value,
    onChange,
    regionMinWidth = 150,
    districtMinWidth = 160,
}: {
    value: string[]; // tanlangan tuman nomlari
    onChange: (v: string[]) => void;
    regionMinWidth?: number;
    districtMinWidth?: number;
}) {
    const tr = useAusT();
    const [openA, setOpenA] = useState(false);
    const [openB, setOpenB] = useState(false);
    const [query, setQuery] = useState("");
    const wrapRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        function h(e: MouseEvent) {
            if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
                setOpenA(false);
                setOpenB(false);
            }
        }
        document.addEventListener("mousedown", h);
        return () => document.removeEventListener("mousedown", h);
    }, []);

    const sel = useMemo(() => new Set(value), [value]);

    // Har viloyat uchun tanlangan tuman soni (Control A holati).
    const regionState = useMemo(() => {
        const m = new Map<string, { count: number; total: number }>();
        for (const r of UZ_REGIONS) {
            let c = 0;
            for (const d of r.districts) if (sel.has(d)) c++;
            m.set(r.name, { count: c, total: r.districts.length });
        }
        return m;
    }, [sel]);

    function toggleRegion(name: string) {
        const ds = districtsOfRegion(name);
        const st = regionState.get(name);
        const next = new Set(value);
        if (st && st.count > 0) {
            for (const d of ds) next.delete(d); // qisman/to'liq tanlangan — hammasini olib tashla
        } else {
            for (const d of ds) next.add(d); // hech biri — hammasini belgila
        }
        onChange([...next]);
    }

    function toggleDistrict(d: string) {
        const next = new Set(value);
        if (next.has(d)) next.delete(d);
        else next.add(d);
        onChange([...next]);
    }

    // Control A yorlig'i — to'liq tanlangan viloyatlar.
    const fullRegions = UZ_REGION_NAMES.filter((n) => {
        const st = regionState.get(n);
        return st && st.count === st.total;
    });
    const regionLabel =
        fullRegions.length === 0 ? tr("Viloyat / shahar") : fullRegions.length === 1 ? fullRegions[0] : `${fullRegions[0]} +${fullRegions.length - 1}`;

    // Control B yorlig'i — tanlangan tumanlar.
    const districtLabel = value.length === 0 ? tr("Barcha tumanlar") : value.length === 1 ? value[0] : `${value[0]} +${value.length - 1}`;

    const q = query.trim().toLowerCase();
    const panelStyle = {
        background: AUS.elevated,
        border: `1px solid ${AUS.borderStrong}`,
        boxShadow: "0 16px 36px -16px rgba(0,0,0,0.7)",
    } as const;

    return (
        <div ref={wrapRef} className="flex flex-wrap items-center gap-2">
            {/* ── Control A: viloyat / shahar ── */}
            <div className="relative" style={{ minWidth: regionMinWidth }}>
                <button type="button" onClick={() => { setOpenA((o) => !o); setOpenB(false); }}
                    className="flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-[13px]"
                    style={{ background: AUS.surface, border: `1px solid ${fullRegions.length ? AUS.borderStrong : AUS.border}`, color: fullRegions.length ? AUS.ink : AUS.muted }}>
                    <span className="truncate">{regionLabel}</span>
                    <ChevronDown size={14} style={{ color: AUS.muted }} />
                </button>
                {openA && (
                    <div className="absolute left-0 z-30 mt-1 max-h-72 w-full min-w-[220px] overflow-auto rounded-lg p-1" style={panelStyle}>
                        {fullRegions.length > 0 && (
                            <button type="button" onClick={() => onChange([])}
                                className="mb-1 w-full rounded-md px-2.5 py-1 text-left text-[12px] transition hover:bg-[var(--aus-hover)]" style={{ color: AUS.muted }}>
                                {tr("Tozalash (")}{fullRegions.length})
                            </button>
                        )}
                        {UZ_REGION_NAMES.map((n) => {
                            const st = regionState.get(n)!;
                            const full = st.count === st.total && st.count > 0;
                            const partial = st.count > 0 && !full;
                            return (
                                <button key={n} type="button" onClick={() => toggleRegion(n)}
                                    className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left text-[13px] transition hover:bg-[var(--aus-hover)]"
                                    style={{ color: full || partial ? AUS.ink : AUS.ink2 }}>
                                    <span className="flex h-[16px] w-[16px] shrink-0 items-center justify-center rounded"
                                        style={{ background: full ? AUS.bronze : "transparent", border: full ? "none" : `1px solid ${AUS.borderStrong}` }}>
                                        {full && <Check size={11} color={AUS.onBronze} />}
                                        {partial && <Minus size={11} style={{ color: AUS.bronze }} />}
                                    </span>
                                    <span className="truncate">{n}</span>
                                </button>
                            );
                        })}
                    </div>
                )}
            </div>

            {/* ── Control B: tuman (guruhlangan) ── */}
            <div className="relative" style={{ minWidth: districtMinWidth }}>
                <button type="button" onClick={() => { setOpenB((o) => !o); setOpenA(false); }}
                    className="flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-[13px]"
                    style={{ background: AUS.surface, border: `1px solid ${value.length ? AUS.borderStrong : AUS.border}`, color: value.length ? AUS.ink : AUS.muted }}>
                    <span className="truncate">{districtLabel}</span>
                    <ChevronDown size={14} style={{ color: AUS.muted }} />
                </button>
                {openB && (
                    <div className="absolute left-0 z-30 mt-1 w-[260px] rounded-lg p-1" style={panelStyle}>
                        <div className="flex items-center gap-1.5 rounded-md px-2 py-1" style={{ background: AUS.surface, border: `1px solid ${AUS.border}` }}>
                            <Search size={13} style={{ color: AUS.muted }} />
                            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={tr("Tuman qidirish…")}
                                className="min-w-0 flex-1 bg-transparent text-[12.5px] outline-none placeholder:opacity-60" style={{ color: AUS.ink }} />
                        </div>
                        {value.length > 0 && (
                            <button type="button" onClick={() => onChange([])}
                                className="mt-1 w-full rounded-md px-2.5 py-1 text-left text-[12px] transition hover:bg-[var(--aus-hover)]" style={{ color: AUS.muted }}>
                                {tr("Tozalash (")}{value.length})
                            </button>
                        )}
                        <div className="mt-1 max-h-64 overflow-auto">
                            {UZ_REGIONS.map((r) => {
                                const districts = q ? r.districts.filter((d) => d.toLowerCase().includes(q)) : r.districts;
                                if (districts.length === 0) return null;
                                return (
                                    <div key={r.name}>
                                        <div className="sticky top-0 px-2 py-1 text-[11px] font-semibold" style={{ background: AUS.elevated, color: AUS.muted }}>
                                            {r.name}
                                        </div>
                                        {districts.map((d) => {
                                            const active = sel.has(d);
                                            return (
                                                <button key={d} type="button" onClick={() => toggleDistrict(d)}
                                                    className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 pl-3 text-left text-[13px] transition hover:bg-[var(--aus-hover)]"
                                                    style={{ color: active ? AUS.ink : AUS.ink2 }}>
                                                    <span className="flex h-[16px] w-[16px] shrink-0 items-center justify-center rounded"
                                                        style={{ background: active ? AUS.bronze : "transparent", border: active ? "none" : `1px solid ${AUS.borderStrong}` }}>
                                                        {active && <Check size={11} color={AUS.onBronze} />}
                                                    </span>
                                                    <span className="truncate">{d}</span>
                                                </button>
                                            );
                                        })}
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}
