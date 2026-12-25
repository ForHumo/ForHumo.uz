"use client";

// AUS Realtor — umumiy UI primitivlari. Native <select> ISHLATILMAYDI (styled dropdown).
import { useState, useRef, useEffect } from "react";
import { useAusT } from "@/components/aus/use-aus-t";
import { ChevronDown, Check } from "lucide-react";
import { AUS } from "@/lib/aus-theme";

export type AusOpt = { value: string; label: string };

export function AusSelect({
    value,
    onChange,
    options,
    placeholder = "Tanlang",
    minWidth = 150,
}: {
    value: string;
    onChange: (v: string) => void;
    options: AusOpt[];
    placeholder?: string;
    minWidth?: number;
}) {
    const tr = useAusT();
    const [open, setOpen] = useState(false);
    const ref = useRef<HTMLDivElement>(null);
    useEffect(() => {
        function h(e: MouseEvent) {
            if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
        }
        document.addEventListener("mousedown", h);
        return () => document.removeEventListener("mousedown", h);
    }, []);
    const sel = options.find((o) => o.value === value);
    return (
        <div ref={ref} className="relative" style={{ minWidth }}>
            <button type="button" onClick={() => setOpen((o) => !o)}
                className="flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-[13px]"
                style={{ background: AUS.surface, border: `1px solid ${AUS.border}`, color: sel ? AUS.ink : AUS.muted }}>
                <span className="truncate">{sel ? tr(sel.label) : placeholder}</span>
                <ChevronDown size={14} style={{ color: AUS.muted }} />
            </button>
            {open && (
                <div className="absolute left-0 z-30 mt-1 max-h-64 w-full overflow-auto rounded-lg p-1"
                    style={{ background: AUS.elevated, border: `1px solid ${AUS.borderStrong}`, boxShadow: "0 16px 36px -16px rgba(0,0,0,0.7)" }}>
                    {options.map((o) => {
                        const active = o.value === value;
                        return (
                            <button key={o.value} type="button" onClick={() => { onChange(o.value); setOpen(false); }}
                                className="flex w-full items-center justify-between rounded-md px-2.5 py-1.5 text-left text-[13px] transition hover:bg-[var(--aus-hover)]"
                                style={{ color: active ? AUS.bronzeDark : AUS.ink2, fontWeight: active ? 600 : 400 }}>
                                <span className="truncate">{tr(o.label)}</span>
                                {active && <Check size={14} style={{ color: AUS.bronze }} />}
                            </button>
                        );
                    })}
                </div>
            )}
        </div>
    );
}

// Ko'p tanlanadigan dropdown (katakli) — bir nechta qiymatni belgilash. Native <select multiple> ISHLATILMAYDI.
export function AusMultiSelect({
    values,
    onChange,
    options,
    placeholder = "Tanlang",
    minWidth = 170,
}: {
    values: string[];
    onChange: (v: string[]) => void;
    options: AusOpt[];
    placeholder?: string;
    minWidth?: number;
}) {
    const tr = useAusT();
    const [open, setOpen] = useState(false);
    const ref = useRef<HTMLDivElement>(null);
    useEffect(() => {
        function h(e: MouseEvent) {
            if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
        }
        document.addEventListener("mousedown", h);
        return () => document.removeEventListener("mousedown", h);
    }, []);
    function toggle(v: string) {
        onChange(values.includes(v) ? values.filter((x) => x !== v) : [...values, v]);
    }
    const sel = options.filter((o) => values.includes(o.value));
    const label = sel.length === 0 ? placeholder : sel.length === 1 ? tr(sel[0].label) : `${tr(sel[0].label)} +${sel.length - 1}`;
    return (
        <div ref={ref} className="relative" style={{ minWidth }}>
            <button type="button" onClick={() => setOpen((o) => !o)}
                className="flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-[13px]"
                style={{ background: AUS.surface, border: `1px solid ${sel.length ? AUS.borderStrong : AUS.border}`, color: sel.length ? AUS.ink : AUS.muted }}>
                <span className="truncate">{label}</span>
                <ChevronDown size={14} style={{ color: AUS.muted }} />
            </button>
            {open && (
                <div className="absolute left-0 z-30 mt-1 max-h-64 w-full min-w-[200px] overflow-auto rounded-lg p-1"
                    style={{ background: AUS.elevated, border: `1px solid ${AUS.borderStrong}`, boxShadow: "0 16px 36px -16px rgba(0,0,0,0.7)" }}>
                    {sel.length > 0 && (
                        <button type="button" onClick={() => onChange([])}
                            className="mb-1 w-full rounded-md px-2.5 py-1 text-left text-[12px] transition hover:bg-[var(--aus-hover)]" style={{ color: AUS.muted }}>
                            {tr("Tozalash (")}{sel.length})
                        </button>
                    )}
                    {options.map((o) => {
                        const active = values.includes(o.value);
                        return (
                            <button key={o.value} type="button" onClick={() => toggle(o.value)}
                                className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left text-[13px] transition hover:bg-[var(--aus-hover)]"
                                style={{ color: active ? AUS.ink : AUS.ink2 }}>
                                <span className="flex h-[16px] w-[16px] shrink-0 items-center justify-center rounded"
                                    style={{ background: active ? AUS.bronze : "transparent", border: active ? "none" : `1px solid ${AUS.borderStrong}` }}>
                                    {active && <Check size={11} color={AUS.onBronze} />}
                                </span>
                                <span className="truncate">{tr(o.label)}</span>
                            </button>
                        );
                    })}
                </div>
            )}
        </div>
    );
}

// Sirpanuvchi switch (yoqish/o'chirish) — AUS dizayni (native checkbox ISHLATILMAYDI).
// `asChild` true bo'lsa faqat vizual ko'rinish (span) qaytaradi — tashqi button ichida ishlatish uchun
// (nested <button> bo'lmasligi uchun).
export function AusSwitch({
    on,
    onToggle,
    disabled,
    asChild = false,
    label,
}: {
    on: boolean;
    onToggle?: () => void;
    disabled?: boolean;
    asChild?: boolean;
    label?: string;
}) {
    const track = {
        background: on ? AUS.bronze : AUS.surface2,
        border: `1px solid ${on ? AUS.bronze : AUS.borderStrong}`,
    } as const;
    const knob = {
        left: on ? 19 : 3,
        background: "#FFFFFF",
        boxShadow: "0 1px 2px rgba(0,0,0,0.45)",
    } as const;
    const body = (
        <span className="relative block h-[16px] w-[16px] rounded-full transition-all" style={{ ...knob, position: "absolute", top: "50%", transform: "translateY(-50%)" }} />
    );
    if (asChild) {
        return (
            <span className="relative inline-flex h-[22px] w-[38px] shrink-0 items-center rounded-full transition" style={track}>
                {body}
            </span>
        );
    }
    return (
        <button type="button" role="switch" aria-checked={on} aria-label={label} disabled={disabled} onClick={onToggle}
            className="relative inline-flex h-[22px] w-[38px] shrink-0 items-center rounded-full transition disabled:opacity-40" style={track}>
            {body}
        </button>
    );
}

// Narx oralig'i — min/max (2 ta son input). Valyuta belgisi placeholder'da (joymee sotuv = $).
export function AusPriceRange({
    min,
    max,
    onMin,
    onMax,
    currency = "$",
}: {
    min: string;
    max: string;
    onMin: (v: string) => void;
    onMax: (v: string) => void;
    currency?: string;
}) {
    const tr = useAusT();
    const clean = (v: string) => v.replace(/[^0-9]/g, "");
    const style = { background: AUS.surface, border: `1px solid ${AUS.border}`, color: AUS.ink } as const;
    return (
        <div className="inline-flex items-center gap-1.5">
            <input value={min} onChange={(e) => onMin(clean(e.target.value))} inputMode="numeric"
                placeholder={tr("{0} dan", currency)} className="w-[96px] rounded-lg px-2.5 py-2 text-[13px] outline-none" style={style} />
            <span className="text-[13px]" style={{ color: AUS.muted }}>–</span>
            <input value={max} onChange={(e) => onMax(clean(e.target.value))} inputMode="numeric"
                placeholder={tr("{0} gacha", currency)} className="w-[96px] rounded-lg px-2.5 py-2 text-[13px] outline-none" style={style} />
        </div>
    );
}

export function AusSegment({ value, onChange, options }: { value: string; onChange: (v: string) => void; options: AusOpt[] }) {
    const tr = useAusT();
    return (
        <div className="inline-flex rounded-lg p-0.5" style={{ background: AUS.surface2, border: `1px solid ${AUS.border}` }}>
            {options.map((o) => {
                const active = o.value === value;
                return (
                    <button key={o.value} type="button" onClick={() => onChange(o.value)}
                        className="rounded-md px-3 py-1.5 text-[13px] font-medium transition"
                        style={active
                            ? { background: AUS.elevated, color: AUS.ink, boxShadow: "0 1px 2px rgba(0,0,0,0.3)" }
                            : { color: AUS.muted }}>
                        {tr(o.label)}
                    </button>
                );
            })}
        </div>
    );
}
