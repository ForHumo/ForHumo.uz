"use client";

import { Search, Home, ArrowRight } from "lucide-react";
import { useAusT } from "@/components/aus/use-aus-t";
import { AUS } from "@/lib/aus-theme";
import { type AusBuyerDTO } from "@/lib/aus-buyers";
import { LEAD_STATUS_LABEL } from "@/lib/aus-leads";
import PhoneCopy from "@/components/aus/phone-copy";
import { useAusCurrency } from "@/components/aus/use-aus-currency";

const STAGE_COLOR: Record<string, { bg: string; fg: string }> = {
    NEW: { bg: AUS.bronzeSoft, fg: AUS.bronzeDark },
    CONTACTED: { bg: "rgba(111,168,206,0.16)", fg: AUS.rent },
    VIEWING: { bg: "rgba(217,164,65,0.16)", fg: AUS.warn },
    DEAL: { bg: "rgba(60,179,126,0.16)", fg: AUS.sale },
    CLOSED: { bg: "rgba(223,236,230,0.10)", fg: AUS.ink2 },
    DEAD: { bg: AUS.dangerSoft, fg: AUS.danger },
};

function initials(name: string | null, phone: string | null): string {
    if (name && name.trim()) {
        const parts = name.trim().split(/\s+/).slice(0, 2);
        return parts.map((p) => p[0]?.toUpperCase() ?? "").join("") || "M";
    }
    if (phone) return phone.replace(/\D/g, "").slice(-2) || "M";
    return "M";
}

export default function AusBuyerCard({ b, onOpenMatches }: { b: AusBuyerDTO; onOpenMatches: (b: AusBuyerDTO) => void }) {
    const tr = useAusT();
    const { fmtBudget } = useAusCurrency();
    const isRent = b.dealType === "RENT";
    const stage = b.stage ? STAGE_COLOR[b.stage] : null;
    const specs = [
        isRent ? tr("Ijara") : tr("Sotuv"),
        b.rooms ? tr("{0} xona", b.rooms) : null,
        b.district || null,
    ].filter(Boolean).join(" · ");

    return (
        <div className="flex flex-col rounded-xl p-4" style={{ background: AUS.surface, border: `1px solid ${AUS.border}` }}>
            <div className="flex items-start gap-3">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-[15px] font-semibold"
                    style={{ background: AUS.bronzeSoft, color: AUS.bronzeDark }}>
                    {initials(b.name, b.phone)}
                </div>
                <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                        <span className="truncate text-[15px] font-semibold">{b.name || tr("Ismsiz mijoz")}</span>
                        {b.stage && stage && (
                            <span className="shrink-0 rounded-md px-2 py-0.5 text-[11px] font-semibold" style={{ background: stage.bg, color: stage.fg }}>
                                {tr(LEAD_STATUS_LABEL[b.stage as keyof typeof LEAD_STATUS_LABEL] ?? b.stage)}
                            </span>
                        )}
                    </div>
                    {b.phone ? <div className="mt-0.5"><PhoneCopy phone={b.phone} /></div> : <div className="mt-0.5 text-[12px]" style={{ color: AUS.muted }}>{tr("Telefon yo'q")}</div>}
                </div>
            </div>

            <div className="mt-3 rounded-lg p-2.5" style={{ background: AUS.surface2, border: `1px solid ${AUS.border}` }}>
                <div className="flex items-center gap-1.5 text-[12px] font-medium" style={{ color: AUS.muted }}>
                    <Search size={13} /> {tr("Qidirmoqda")}
                </div>
                <div className="mt-1 text-[13px]" style={{ color: AUS.ink }}>{specs}</div>
                <div className="mt-0.5 text-[13px] font-medium tabular-nums" style={{ color: AUS.ink2 }}>
                    {fmtBudget(b.budgetMin, b.budgetMax, b.currency)}
                </div>
                {b.note && <div className="mt-1 line-clamp-2 text-[12px]" style={{ color: AUS.muted }}>{b.note}</div>}
            </div>

            <div className="mt-3 flex items-center justify-between">
                <span className="inline-flex items-center gap-1 text-[13px]" style={{ color: AUS.ink2 }}>
                    <Home size={14} style={{ color: AUS.bronze }} />
                    <b className="tabular-nums">{b.matchCount}</b> {tr("mos uy")}
                </span>
                <button onClick={() => onOpenMatches(b)} disabled={b.matchCount === 0}
                    className="inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-[13px] font-medium transition disabled:opacity-50"
                    style={{ background: AUS.bronzeSoft, color: AUS.bronzeDark }}>
                    {tr("Mos uylarni ko'rish")} <ArrowRight size={14} />
                </button>
            </div>

            {b.hasTelegram && (
                <div className="mt-2 flex items-center gap-1 text-[11px]" style={{ color: AUS.sale }}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src="/aus/telegram.png" alt="" width={15} height={15} style={{ objectFit: "contain" }} />
                    {tr("Botga ulangan — xabar yuborish mumkin")}
                </div>
            )}
        </div>
    );
}
