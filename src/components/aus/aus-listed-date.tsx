"use client";

import { CalendarDays } from "lucide-react";
import { useAusT } from "@/components/aus/use-aus-t";
import { AUS } from "@/lib/aus-theme";
import { formatListedDate } from "@/lib/aus-date";

/** E'lon chiqqan sana: "Bugun · 25.12.2026". Sana noma'lum bo'lsa hech narsa chiqmaydi. */
export default function AusListedDate({ date }: { date: string | null }) {
    const tr = useAusT();
    const d = formatListedDate(date);
    if (!d) return null;
    return (
        <span className="inline-flex items-center gap-1 whitespace-nowrap text-[12px] tabular-nums" style={{ color: AUS.muted }} title={tr("E'lon chiqqan sana")}>
            <CalendarDays size={13} className="shrink-0" />
            {d.rel ? `${tr(d.rel)} · ` : ""}{d.date}
        </span>
    );
}
