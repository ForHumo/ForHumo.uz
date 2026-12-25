"use client";

// Ishchi kartasi: tanlangan davrda nima qilgani va oxirgi amallari.
import { useEffect, useState } from "react";
import { useAusT } from "@/components/aus/use-aus-t";
import { Loader2, Phone, Send, X } from "lucide-react";
import { AUS, AUS_FONT_DISPLAY } from "@/lib/aus-theme";
import type { Money2 } from "@/lib/aus-report-rows";
import type { WorkerCard } from "@/lib/aus-workers";
import { Avatar, fmtDateTime, money2, ROLE_LABEL } from "./shared";

type Detail = {
    card: WorkerCard;
    sends: number;
    salesCount: number;
    commissionUsd: number;
    commissionUzs: number;
    earned: Money2;
    byKind: Record<string, number>;
    timeline: { type: string; at: string; recipientKind: string | null }[];
};

const KIND_LABEL: Record<string, string> = { BUYER: "Mijozga", AGENT: "Ishchiga", SELF: "O'ziga" };

function Stat({ label, value }: { label: string; value: string | number }) {
    return (
        <div className="rounded-lg px-3 py-2.5" style={{ background: AUS.surface2, border: `1px solid ${AUS.border}` }}>
            <div className="text-[12px]" style={{ color: AUS.muted }}>{label}</div>
            <div className="mt-0.5 text-[15px] font-semibold tabular-nums">{value}</div>
        </div>
    );
}

export default function WorkerCardModal({ uid, period, periodLabel, onClose }: { uid: string; period: string; periodLabel: string; onClose: () => void }) {
    const tr = useAusT();
    const [data, setData] = useState<Detail | null>(null);
    const [failed, setFailed] = useState(false);

    useEffect(() => {
        let alive = true;
        fetch(`/api/aus/worker/${encodeURIComponent(uid)}?period=${encodeURIComponent(period)}`)
            .then((r) => (r.ok ? (r.json() as Promise<Detail>) : Promise.reject(new Error(String(r.status)))))
            .then((d) => { if (alive) setData(d); })
            .catch(() => { if (alive) setFailed(true); });
        return () => { alive = false; };
    }, [uid, period]);

    useEffect(() => {
        const h = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
        document.addEventListener("keydown", h);
        return () => document.removeEventListener("keydown", h);
    }, [onClose]);

    return (
        <div className="aus-overlay fixed inset-0 z-[120] flex items-center justify-center p-4" style={{ background: "rgba(0,0,0,0.6)" }} onClick={onClose}>
            <div role="dialog" aria-modal="true" aria-label={tr("Ishchi kartasi")}
                className="aus-pop max-h-[92vh] w-full max-w-[560px] overflow-auto rounded-2xl p-5"
                style={{ background: AUS.surface, border: `1px solid ${AUS.borderStrong}` }} onClick={(e) => e.stopPropagation()}>
                <div className="flex items-center justify-between">
                    <span className="text-[16px] font-semibold" style={{ fontFamily: AUS_FONT_DISPLAY }}>{tr("Ishchi kartasi")}</span>
                    <button onClick={onClose} aria-label={tr("Yopish")} className="rounded p-1 hover:bg-[var(--aus-hover)]"><X size={16} /></button>
                </div>

                {!data ? (
                    <div className="flex items-center justify-center py-14 text-[13px]" style={{ color: AUS.muted }}>
                        {failed ? tr("Kartani yuklab bo'lmadi.") : <Loader2 size={20} className="animate-spin" />}
                    </div>
                ) : (
                    <>
                        <div className="mt-4 flex items-center gap-3">
                            <Avatar name={data.card.displayName} image={data.card.image} size={48} />
                            <div className="min-w-0">
                                <div className="text-[15px] font-semibold">{data.card.displayName}</div>
                                <div className="text-[12px]" style={{ color: AUS.muted }}>
                                    @{data.card.username} · {tr(ROLE_LABEL[data.card.role] ?? data.card.role)} · {periodLabel}
                                </div>
                            </div>
                        </div>

                        <div className="mt-4 grid grid-cols-2 gap-2">
                            <Stat label={tr("Yuborishlar")} value={data.sends} />
                            <Stat label={tr("Sotuvlar")} value={data.salesCount} />
                            <Stat label={tr("Bitimlar komissiyasi")} value={money2({ usd: data.commissionUsd, uzs: data.commissionUzs })} />
                            <Stat label={tr("O'z ulushi")} value={money2(data.earned)} />
                        </div>
                        {data.sends > 0 && (
                            <div className="mt-2 text-[12px]" style={{ color: AUS.muted }}>
                                {Object.entries(KIND_LABEL).filter(([k]) => data.byKind[k]).map(([k, l]) => `${tr(l)}: ${data.byKind[k]}`).join(" · ")}
                            </div>
                        )}

                        <div className="mt-4 text-[14px] font-semibold">{tr("Oxirgi amallar")}</div>
                        {data.timeline.length === 0 ? (
                            <p className="mt-2 text-[13px]" style={{ color: AUS.muted }}>{tr("Bu davrda amal yo'q.")}</p>
                        ) : (
                            <ul className="mt-2 flex flex-col">
                                {data.timeline.map((t, i) => (
                                    <li key={`${t.at}-${i}`} className="flex items-center gap-2.5 py-2 text-[13px]" style={{ borderTop: i ? `1px solid ${AUS.border}` : "none" }}>
                                        {t.type === "CALL" ? <Phone size={14} style={{ color: AUS.rent }} /> : <Send size={14} style={{ color: AUS.bronze }} />}
                                        <span className="flex-1" style={{ color: AUS.ink2 }}>
                                            {t.type === "CALL" ? tr("Qo'ng'iroq") : `${tr(KIND_LABEL[t.recipientKind ?? ""] ?? "")} ${tr("uy yubordi")}`.trim()}
                                        </span>
                                        <span className="text-[12px] tabular-nums" style={{ color: AUS.muted }}>{fmtDateTime(t.at)}</span>
                                    </li>
                                ))}
                            </ul>
                        )}
                    </>
                )}
            </div>
        </div>
    );
}
