"use client";

// Shaffoflik diagrammalari — oddiy div ustunlar (chart kutubxonasi yo'q). Davr bo'sh bo'lsa ko'rinmaydi.
import { AUS } from "@/lib/aus-theme";
import { useAusT } from "@/components/aus/use-aus-t";
import { HBar, Panel, type LbRow, type Trend } from "./shared";

const shortDay = (d: string) => (d.length === 7 ? `${d.slice(5)}.${d.slice(0, 4)}` : `${d.slice(8)}.${d.slice(5, 7)}`);

function WorkerBars({ title, rows, pick, color }: { title: string; rows: LbRow[]; pick: (r: LbRow) => number; color: string }) {
    const sorted = [...rows].sort((a, b) => pick(b) - pick(a));
    const max = pick(sorted[0]);
    if (!max) return null;
    return (
        <Panel title={title}>
            <div className="mt-3 flex flex-col gap-2.5">
                {sorted.map((r) => <HBar key={r.uid} label={r.displayName} value={pick(r)} max={max} color={color} />)}
            </div>
        </Panel>
    );
}

export default function TransparencyBars({ rows, trend }: { rows: LbRow[]; trend: Trend }) {
    const tr = useAusT();
    const max = Math.max(0, ...trend.map((t) => t.count));
    if (!rows.some((r) => r.sends || r.salesCount) && !max) return null;
    return (
        <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
            {rows.length > 0 && <WorkerBars title={tr("Kim nechta uy yubordi")} rows={rows} pick={(r) => r.sends} color={AUS.bronze} />}
            {rows.length > 0 && <WorkerBars title={tr("Kim nechta sotdi")} rows={rows} pick={(r) => r.salesCount} color={AUS.sale} />}
            {max > 0 && trend.length > 1 && (
                <div className="lg:col-span-2">
                    <Panel title={trend[0].day.length === 7 ? tr("Faollik (oyma-oy)") : tr("Faollik (kunma-kun)")}>
                        <div className="mt-3 flex h-24 items-end gap-[3px]">
                            {trend.map((t) => (
                                <div key={t.day} title={`${shortDay(t.day)}: ${t.count}`} className="flex h-full flex-1 items-end">
                                    <div className="w-full rounded-sm"
                                        style={{ height: t.count ? `${Math.max(6, (t.count / max) * 100)}%` : 2, background: t.count ? AUS.bronze : AUS.elevated }} />
                                </div>
                            ))}
                        </div>
                        <div className="mt-1.5 flex justify-between text-[11px] tabular-nums" style={{ color: AUS.muted }}>
                            <span>{shortDay(trend[0].day)}</span>
                            <span>{tr("eng ko'pi:")} {max}</span>
                            <span>{shortDay(trend[trend.length - 1].day)}</span>
                        </div>
                    </Panel>
                </div>
            )}
        </div>
    );
}
