"use client";

// AUS Realtor — umumiy UI primitivlari. Native <select> ISHLATILMAYDI (styled dropdown).
import { useState, useRef, useEffect } from "react";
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
                <span className="truncate">{sel ? sel.label : placeholder}</span>
                <ChevronDown size={14} style={{ color: AUS.muted }} />
            </button>
            {open && (
                <div className="absolute left-0 z-30 mt-1 max-h-64 w-full overflow-auto rounded-lg p-1"
                    style={{ background: AUS.surface, border: `1px solid ${AUS.border}`, boxShadow: "0 12px 32px -14px rgba(23,24,28,0.45)" }}>
                    {options.map((o) => {
                        const active = o.value === value;
                        return (
                            <button key={o.value} type="button" onClick={() => { onChange(o.value); setOpen(false); }}
                                className="flex w-full items-center justify-between rounded-md px-2.5 py-1.5 text-left text-[13px] transition hover:bg-black/[0.04]"
                                style={{ color: active ? AUS.bronzeDark : AUS.ink2, fontWeight: active ? 600 : 400 }}>
                                <span className="truncate">{o.label}</span>
                                {active && <Check size={14} style={{ color: AUS.bronze }} />}
                            </button>
                        );
                    })}
                </div>
            )}
        </div>
    );
}

export function AusSegment({ value, onChange, options }: { value: string; onChange: (v: string) => void; options: AusOpt[] }) {
    return (
        <div className="inline-flex rounded-lg p-0.5" style={{ background: AUS.surface2, border: `1px solid ${AUS.border}` }}>
            {options.map((o) => {
                const active = o.value === value;
                return (
                    <button key={o.value} type="button" onClick={() => onChange(o.value)}
                        className="rounded-md px-3 py-1.5 text-[13px] font-medium transition"
                        style={active
                            ? { background: AUS.surface, color: AUS.ink, boxShadow: "0 1px 2px rgba(23,24,28,0.08)" }
                            : { color: AUS.muted }}>
                        {o.label}
                    </button>
                );
            })}
        </div>
    );
}
