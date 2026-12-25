"use client";

// AUS Realtor — "Chiqitdon": hammaga umumiy; qaytarish faqat administratorda. 90 kundan keyin o'chadi.
import { useEffect, useState } from "react";
import { useAusT } from "@/components/aus/use-aus-t";
import { Loader2, RotateCcw, Trash2 } from "lucide-react";
import { AUS, AUS_FONT_DISPLAY } from "@/lib/aus-theme";
import type { ListingSnapshot } from "@/lib/aus-trash";
import { formatListedDate } from "@/lib/aus-date";
import AusSnapshotRow from "@/components/aus/aus-snapshot-row";
import { AusEmpty, AusRowSkeleton } from "@/components/aus/aus-states";

type Item = { id: string; snapshot: ListingSnapshot; reason: string; byName: string; trashedAt: string; daysLeft: number };

export default function AusTrash() {
    const tr = useAusT();
    const [items, setItems] = useState<Item[] | null>(null);
    const [isAdmin, setIsAdmin] = useState(false);
    const [failed, setFailed] = useState(false);
    const [busy, setBusy] = useState<string | null>(null);
    const [err, setErr] = useState("");

    useEffect(() => {
        let alive = true;
        fetch("/api/aus/trash")
            .then((r) => (r.ok ? (r.json() as Promise<{ items: Item[]; isAdmin: boolean }>) : Promise.reject(new Error(String(r.status)))))
            .then((d) => { if (alive) { setItems(d.items); setIsAdmin(d.isAdmin); } })
            .catch(() => { if (alive) setFailed(true); });
        return () => { alive = false; };
    }, []);

    async function restore(id: string) {
        setBusy(id); setErr("");
        const r = await fetch(`/api/aus/trash/${id}/restore`, { method: "POST" }).catch(() => null);
        if (r?.ok || r?.status === 404) setItems((p) => p?.filter((x) => x.id !== id) ?? null);
        else setErr(tr("Qaytarib bo'lmadi."));
        setBusy(null);
    }

    return (
        <div className="mx-auto max-w-[920px] px-4 py-5 sm:px-6">
            <h1 className="flex items-center gap-2 text-[22px] font-semibold tracking-tight" style={{ fontFamily: AUS_FONT_DISPLAY }}>
                <Trash2 size={20} style={{ color: AUS.bronze }} /> {tr("Chiqitdon")}
            </h1>
            <p className="mt-0.5 text-[13px]" style={{ color: AUS.muted }}>{tr("Hammaga umumiy. 90 kundan keyin o'zi o'chadi, faqat administrator qaytara oladi.")}</p>
            {err && <p className="mt-2 text-[13px]" style={{ color: AUS.danger }}>{err}</p>}

            {failed ? <AusEmpty icon={<Trash2 size={28} />} text={tr("Ro'yxatni yuklab bo'lmadi.")} />
                : !items ? <AusRowSkeleton />
                : items.length === 0 ? <AusEmpty icon={<Trash2 size={28} />} text={tr("Chiqitdon bo'sh.")} />
                : (
                    <div className="mt-4 flex flex-col gap-3">
                        {items.map((it, i) => (
                            <div key={it.id} className="aus-rise rounded-xl p-3" style={{ background: AUS.surface, border: `1px solid ${AUS.border}`, "--i": Math.min(i, 10) } as React.CSSProperties}>
                                <div className="flex"><AusSnapshotRow s={it.snapshot} /></div>
                                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t pt-2.5" style={{ borderColor: AUS.border }}>
                                    <div className="min-w-0">
                                        <div className="break-words text-[13px]" style={{ color: AUS.ink }}>{tr("Sabab:")} {tr(it.reason)}</div>
                                        <div className="text-[12px]" style={{ color: AUS.muted }}>
                                            @{it.byName} · {formatListedDate(it.trashedAt)?.date} · <span style={{ color: it.daysLeft <= 7 ? AUS.danger : AUS.muted }}>{tr("{0} kun qoldi", it.daysLeft)}</span>
                                        </div>
                                    </div>
                                    {isAdmin && (
                                        <button type="button" onClick={() => restore(it.id)} disabled={busy !== null}
                                            className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[13px] font-medium disabled:opacity-50"
                                            style={{ background: AUS.bronzeSoft, color: AUS.bronzeDark, border: `1px solid ${AUS.borderBrass}` }}>
                                            {busy === it.id ? <Loader2 size={14} className="animate-spin" /> : <RotateCcw size={14} />} {tr("Qaytarish")}
                                        </button>
                                    )}
                                </div>
                            </div>
                        ))}
                    </div>
                )}
        </div>
    );
}
