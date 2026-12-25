"use client";

// Hisobot bo'limi uchun umumiy tiplar va mayda qismlar.
import type { ReactNode } from "react";
import { AUS } from "@/lib/aus-theme";
import { formatAusPrice } from "@/lib/aus-currency";
import type { Money2, ReportStats } from "@/lib/aus-report-rows";
import type { WorkerCard } from "@/lib/aus-workers";

export type LbRow = WorkerCard & ReportStats & {
    recruitedByName: string | null;
    recruitsCount: number;
    listingsCount: number;
    clientsCount: number;
};
export type Leaderboard = { isAdmin: boolean; period: string; rows: LbRow[] };
export type Trend = { day: string; count: number }[];

export const ROLE_LABEL: Record<string, string> = {
    manager: "Menejer",
    dealer: "Diler",
    client_manager: "Mijoz menejeri",
    deal_realtor: "Bitim rieltori",
    admin: "Administrator",
};

/** So'm va dollar yonma-yon — hech qachon kurs bilan qo'shilmaydi. */
export function money2(m: Money2): string {
    const parts = [m.usd ? formatAusPrice(m.usd, "USD") : "", m.uzs ? formatAusPrice(m.uzs, "UZS") : ""].filter(Boolean);
    return parts.join(" + ") || "0";
}

export function fmtDateTime(iso: string): string {
    return new Date(iso).toLocaleString("ru-RU", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
}

export function Avatar({ name, image, size = 40 }: { name: string; image: string | null; size?: number }) {
    const box = { width: size, height: size, border: `1px solid ${AUS.border}` };
    if (image) return <img src={image} alt="" width={size} height={size} className="shrink-0 rounded-full object-cover" style={box} />;
    return (
        <div className="flex shrink-0 items-center justify-center rounded-full text-[15px] font-semibold"
            style={{ ...box, background: AUS.surface2, color: AUS.bronzeDark }}>
            {(name.replace(/^@/, "").charAt(0) || "?").toUpperCase()}
        </div>
    );
}

export function Panel({ title, children }: { title: ReactNode; children: ReactNode }) {
    return (
        <div className="rounded-xl p-4" style={{ background: AUS.surface, border: `1px solid ${AUS.border}` }}>
            <div className="text-[14px] font-semibold">{title}</div>
            {children}
        </div>
    );
}

export function HBar({ label, value, max, color }: { label: string; value: number; max: number; color: string }) {
    return (
        <div>
            <div className="flex items-center justify-between gap-3 text-[12px]">
                <span className="truncate" style={{ color: AUS.ink2 }}>{label}</span>
                <span className="tabular-nums" style={{ color: AUS.muted }}>{value.toLocaleString("ru-RU")}</span>
            </div>
            <div className="mt-1 h-2 w-full overflow-hidden rounded-full" style={{ background: AUS.surface2 }}>
                <div className="h-full rounded-full" style={{ width: `${(value / Math.max(1, max)) * 100}%`, background: color }} />
            </div>
        </div>
    );
}
