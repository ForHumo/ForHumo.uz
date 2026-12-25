"use client";

// AUS Realtor — markazdagi oyna (Esc / fon bosilsa yopiladi).
import { useEffect } from "react";
import { useAusT } from "@/components/aus/use-aus-t";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { AUS, AUS_FONT_DISPLAY } from "@/lib/aus-theme";

export default function AusModal({ title, onClose, children, maxWidth = 440 }: {
    title: string; onClose: () => void; children: React.ReactNode; maxWidth?: number;
}) {
    const tr = useAusT();
    useEffect(() => {
        const h = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
        document.addEventListener("keydown", h);
        return () => document.removeEventListener("keydown", h);
    }, [onClose]);
    // Portal: karta hoverda transform oladi — ichidagi fixed oyna karta ichida qolib ketardi.
    return createPortal(
        <div className="aus-overlay fixed inset-0 z-[130] flex items-end justify-center sm:items-center sm:p-4" style={{ background: "rgba(0,0,0,0.6)" }} onClick={onClose}>
            <div role="dialog" aria-modal="true" aria-label={title}
                className="aus-pop max-h-[92vh] w-full overflow-auto rounded-t-2xl p-5 sm:rounded-2xl"
                style={{ background: AUS.surface, border: `1px solid ${AUS.borderStrong}`, maxWidth }} onClick={(e) => e.stopPropagation()}>
                <div className="flex items-center justify-between gap-3">
                    <span className="text-[17px] font-semibold" style={{ fontFamily: AUS_FONT_DISPLAY }}>{title}</span>
                    <button type="button" onClick={onClose} aria-label={tr("Yopish")} className="rounded-md p-1.5 hover:bg-[var(--aus-hover)]" style={{ color: AUS.muted }}><X size={17} /></button>
                </div>
                {children}
            </div>
        </div>,
        document.querySelector(".aus-scope") ?? document.body,
    );
}
