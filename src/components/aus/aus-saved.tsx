"use client";

// AUS Realtor — "Saqlanganlar": har xodimning shaxsiy ro'yxati.
import { useEffect, useState } from "react";
import { useAusT } from "@/components/aus/use-aus-t";
import { Bookmark, BookmarkX, Building2, Trash2 } from "lucide-react";
import { Link } from "@/i18n/routing";
import { AUS, AUS_FONT_DISPLAY } from "@/lib/aus-theme";
import type { ListingSnapshot } from "@/lib/aus-trash";
import AusSnapshotRow from "@/components/aus/aus-snapshot-row";
import { AusEmpty, AusRowSkeleton } from "@/components/aus/aus-states";

type Item = { id: string; savedAt: string; listingId: string | null; snapshot: ListingSnapshot };

export default function AusSaved() {
    const tr = useAusT();
    const [items, setItems] = useState<Item[] | null>(null);
    const [failed, setFailed] = useState(false);

    useEffect(() => {
        let alive = true;
        fetch("/api/aus/saved")
            .then((r) => (r.ok ? (r.json() as Promise<{ items: Item[] }>) : Promise.reject(new Error(String(r.status)))))
            .then((d) => { if (alive) setItems(d.items); })
            .catch(() => { if (alive) setFailed(true); });
        return () => { alive = false; };
    }, []);

    async function remove(it: Item) {
        const r = await fetch(`/api/aus/saved?id=${encodeURIComponent(it.id)}`, { method: "DELETE" }).catch(() => null);
        if (r?.ok || r?.status === 404) setItems((p) => p?.filter((x) => x.id !== it.id) ?? null);
    }

    return (
        <div className="mx-auto max-w-[920px] px-4 py-5 sm:px-6">
            <h1 className="flex items-center gap-2 text-[22px] font-semibold tracking-tight" style={{ fontFamily: AUS_FONT_DISPLAY }}>
                <Bookmark size={20} style={{ color: AUS.bronze }} /> {tr("Saqlanganlar")}
            </h1>
            <p className="mt-0.5 text-[13px]" style={{ color: AUS.muted }}>{tr("Faqat sizga ko'rinadi.")}</p>

            {failed ? <AusEmpty icon={<Bookmark size={28} />} text={tr("Ro'yxatni yuklab bo'lmadi.")} />
                : !items ? <AusRowSkeleton />
                : items.length === 0 ? <AusEmpty icon={<Bookmark size={28} />} text={tr("Hali saqlangan uy yo'q. Uy kartasidagi belgini bosing.")} />
                : (
                    <div className="mt-4 flex flex-col gap-3">
                        {items.map((it, i) => (
                            <div key={it.id} className="aus-rise aus-card flex items-center gap-3 rounded-xl p-3" style={{ background: AUS.surface, border: `1px solid ${AUS.border}`, "--i": Math.min(i, 10) } as React.CSSProperties}>
                                {it.listingId ? (
                                    <Link href={`/aus/uy/${it.listingId}`} className="flex min-w-0 flex-1"><AusSnapshotRow s={it.snapshot} /></Link>
                                ) : (
                                    <div className="min-w-0 flex-1">
                                        <div className="mb-2 inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-[12px] font-medium" style={{ background: AUS.dangerSoft, color: AUS.danger }}>
                                            <Building2 size={13} /> {tr("Uy endi ro'yxatda yo'q")}
                                        </div>
                                        <div className="flex"><AusSnapshotRow s={it.snapshot} dim /></div>
                                    </div>
                                )}
                                <button type="button" onClick={() => remove(it)} aria-label={tr("Saqlanganlardan olish")} title={tr("Saqlanganlardan olish")}
                                    className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full hover:bg-[var(--aus-hover)]"
                                    style={{ color: it.listingId ? AUS.muted : AUS.danger, border: `1px solid ${AUS.border}` }}>
                                    {it.listingId ? <BookmarkX size={17} /> : <Trash2 size={16} />}
                                </button>
                            </div>
                        ))}
                    </div>
                )}
        </div>
    );
}
