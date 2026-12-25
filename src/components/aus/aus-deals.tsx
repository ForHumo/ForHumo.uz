"use client";

// AUS Realtor — "Bitimlar": faol/yopilgan bitimlar (RealtorLead: VIEWING | DEAL | CLOSED).
import { useEffect, useState } from "react";
import { useAusT } from "@/components/aus/use-aus-t";
import { Handshake, Loader2, MapPin, ArrowRight } from "lucide-react";
import { AUS, AUS_FONT_DISPLAY } from "@/lib/aus-theme";
import { useAusCurrency } from "@/components/aus/use-aus-currency";
import { ausJson } from "@/components/aus/aus-fetch";
import { AusLoadError } from "@/components/aus/aus-states";
import PhoneCopy from "@/components/aus/phone-copy";

type Listing = { id: string; price: number | null; currency: string | null; district: string | null; propertyType: string | null; dealType: string | null; addressText: string | null; rooms: number | null } | null;
type Buyer = { id: string; name: string | null; phone: string | null; dealType: string | null } | null;
type Deal = { id: number; status: string; note: string | null; updatedAt: string; listing: Listing; buyer: Buyer };

const STAGE_META: Record<string, { label: string; color: string }> = {
    VIEWING: { label: "Ko'rishda", color: AUS.warn },
    DEAL: { label: "Bitim", color: AUS.sale },
    CLOSED: { label: "Yopilgan", color: AUS.ink2 },
};
const ORDER = ["VIEWING", "DEAL", "CLOSED"];

export default function AusDeals() {
    const tr = useAusT();
    const { fmt } = useAusCurrency();
    const [items, setItems] = useState<Deal[]>([]);
    const [counts, setCounts] = useState<Record<string, number>>({});
    const [loading, setLoading] = useState(true);
    const [failed, setFailed] = useState(false);

    useEffect(() => {
        let alive = true;
        (async () => {
            try {
                const d = await ausJson<{ items: Deal[]; countByStatus: Record<string, number> }>("/api/aus/deals");
                if (alive) { setItems(d.items ?? []); setCounts(d.countByStatus ?? {}); }
            } catch {
                if (alive) setFailed(true);
            } finally {
                if (alive) setLoading(false);
            }
        })();
        return () => { alive = false; };
    }, []);

    return (
        <div className="mx-auto max-w-[1020px] px-4 py-5 sm:px-6">
            <div>
                <h1 className="flex items-center gap-2 text-[22px] font-semibold tracking-tight" style={{ fontFamily: AUS_FONT_DISPLAY }}>
                    <Handshake size={20} style={{ color: AUS.bronze }} /> {tr("Bitimlar")}
                </h1>
                <p className="mt-0.5 text-[13px]" style={{ color: AUS.muted }}>{tr("Ko'rishga chiqqan, kelishilgan va yopilgan bitimlar.")}</p>
            </div>

            {/* quvur bo'yicha sanoq */}
            <div className="mt-4 grid grid-cols-3 gap-3">
                {ORDER.map((s) => (
                    <div key={s} className="rounded-xl px-4 py-3" style={{ background: AUS.surface, border: `1px solid ${AUS.border}` }}>
                        <div className="text-[22px] font-semibold tabular-nums" style={{ fontFamily: AUS_FONT_DISPLAY, color: STAGE_META[s].color }}>{counts[s] ?? 0}</div>
                        <div className="text-[12px]" style={{ color: AUS.muted }}>{tr(STAGE_META[s].label)}</div>
                    </div>
                ))}
            </div>

            {loading ? (
                <div className="flex items-center justify-center py-24" style={{ color: AUS.muted }}><Loader2 size={22} className="animate-spin" /></div>
            ) : failed ? <AusLoadError /> : items.length === 0 ? (
                <div className="flex flex-col items-center justify-center gap-2 py-24 text-center" style={{ color: AUS.muted }}>
                    <Handshake size={28} />
                    <p className="text-[14px]">{tr("Hali faol bitim yo'q. Mijozlar bo'limida bosqichni belgilang.")}</p>
                </div>
            ) : (
                <div className="mt-4 flex flex-col gap-3">
                    {items.map((d) => {
                        const meta = STAGE_META[d.status] ?? { label: d.status, color: AUS.muted };
                        const specs = [d.listing?.rooms ? tr("{0} xona", d.listing.rooms) : null, d.listing?.propertyType ? tr(d.listing.propertyType) : null, d.listing?.district].filter(Boolean).join(" · ");
                        return (
                            <div key={d.id} className="flex flex-col gap-3 rounded-xl p-4 sm:flex-row sm:items-center sm:justify-between" style={{ background: AUS.surface, border: `1px solid ${AUS.border}` }}>
                                <div className="min-w-0 flex-1">
                                    <div className="flex items-center gap-2">
                                        <span className="text-[16px] font-semibold tabular-nums" style={{ fontFamily: AUS_FONT_DISPLAY }}>
                                            {d.listing ? fmt(d.listing.price, d.listing.currency) : tr("E'lon o'chirilgan")}
                                        </span>
                                        <span className="shrink-0 rounded-md px-2 py-0.5 text-[11px] font-semibold" style={{ background: `color-mix(in srgb, ${meta.color} 14%, transparent)`, color: meta.color }}>{tr(meta.label)}</span>
                                    </div>
                                    {specs && <div className="mt-0.5 flex items-start gap-1 text-[12px]" style={{ color: AUS.muted }}><MapPin size={12} style={{ marginTop: 2 }} /><span className="line-clamp-1">{specs}</span></div>}
                                </div>
                                <div className="flex items-center gap-2 sm:shrink-0">
                                    <ArrowRight size={15} style={{ color: AUS.muted }} className="hidden sm:block" />
                                    <div className="rounded-lg px-3 py-2" style={{ background: AUS.surface2, border: `1px solid ${AUS.border}` }}>
                                        <div className="text-[13px] font-medium">{d.buyer?.name || tr("Mijoz")}</div>
                                        {d.buyer?.phone && <div className="mt-0.5"><PhoneCopy phone={d.buyer.phone} muted /></div>}
                                    </div>
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}
        </div>
    );
}
