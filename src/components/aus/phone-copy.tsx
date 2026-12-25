"use client";

// Telefon raqam + nusxalash tugmasi. Telefon KO'RSATILGAN HAR JOYDA ishlatiladi (founder qoidasi).
import { useState } from "react";
import { useAusT } from "@/components/aus/use-aus-t";
import { Phone, Copy, Check } from "lucide-react";
import { AUS } from "@/lib/aus-theme";

export default function PhoneCopy({ phone, muted = false }: { phone: string; muted?: boolean }) {
    const tr = useAusT();
    const [done, setDone] = useState(false);
    async function copy() {
        try {
            await navigator.clipboard.writeText(phone);
            setDone(true);
            setTimeout(() => setDone(false), 1500);
        } catch {
            /* clipboard yo'q — jim */
        }
    }
    return (
        <span className="inline-flex items-center gap-1.5 text-[13px]" style={{ color: muted ? AUS.muted : AUS.ink2 }}>
            <Phone size={14} style={{ color: AUS.muted }} />
            <a href={`tel:${phone}`} className="tabular-nums hover:underline" style={{ letterSpacing: "0.01em" }}>{phone}</a>
            <button type="button" onClick={copy} aria-label={done ? tr("Nusxalandi") : tr("Nusxalash")} title={done ? tr("Nusxalandi") : tr("Nusxalash")}
                className="inline-flex h-6 w-6 items-center justify-center rounded-md transition hover:bg-[var(--aus-hover)]">
                {done ? <Check size={14} style={{ color: AUS.sale }} /> : <Copy size={14} style={{ color: AUS.muted }} />}
            </button>
        </span>
    );
}
