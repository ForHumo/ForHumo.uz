"use client";

// AUS Realtor — "Hisobot": umumiy statistika (chart kutubxonasisiz, sof div barlar).
import { useEffect, useState } from "react";
import { BarChart3, Loader2, Building2, Users, Handshake, TrendingUp } from "lucide-react";
import { AUS, AUS_FONT_DISPLAY } from "@/lib/aus-theme";

type Report = {
    listings: { total: number; sale: number; rent: number; newWeek: number };
    buyers: { total: number };
    districts: { district: string; count: number }[];
    leads: { byStatus: Record<string, number>; activeDeals: number; closed: number };
};

const PIPE: { key: string; label: string; color: string }[] = [
    { key: "NEW", label: "Yangi", color: AUS.bronzeDark },
    { key: "CONTACTED", label: "Bog'lanildi", color: AUS.rent },
    { key: "VIEWING", label: "Ko'rishda", color: AUS.warn },
    { key: "DEAL", label: "Bitim", color: AUS.sale },
    { key: "CLOSED", label: "Yopilgan", color: AUS.ink2 },
    { key: "DEAD", label: "Bekor", color: AUS.danger },
];

function Kpi({ icon, label, value, color }: { icon: React.ReactNode; label: string; value: number; color?: string }) {
    return (
        <div className="rounded-xl px-4 py-3.5" style={{ background: AUS.surface, border: `1px solid ${AUS.border}` }}>
            <div className="flex items-center gap-1.5 text-[12px]" style={{ color: AUS.muted }}>{icon}{label}</div>
            <div className="mt-1 text-[24px] font-semibold tabular-nums" style={{ fontFamily: AUS_FONT_DISPLAY, color: color ?? AUS.ink }}>
                {value.toLocaleString("ru-RU")}
            </div>
        </div>
    );
}

export default function AusReport() {
    const [data, setData] = useState<Report | null>(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        let alive = true;
        (async () => {
            try {
                const r = await fetch("/api/aus/report");
                const d = (await r.json()) as Report;
                if (alive) setData(d);
            } catch {
                if (alive) setData(null);
            } finally {
                if (alive) setLoading(false);
            }
        })();
        return () => { alive = false; };
    }, []);

    if (loading) {
        return <div className="flex items-center justify-center py-28" style={{ color: AUS.muted }}><Loader2 size={24} className="animate-spin" /></div>;
    }
    if (!data) {
        return <div className="flex flex-col items-center justify-center gap-2 py-28 text-center" style={{ color: AUS.muted }}><BarChart3 size={28} /><p className="text-[14px]">Hisobotni yuklab bo&apos;lmadi.</p></div>;
    }

    const maxDistrict = Math.max(1, ...data.districts.map((d) => d.count));
    const pipeMax = Math.max(1, ...PIPE.map((p) => data.leads.byStatus[p.key] ?? 0));

    return (
        <div className="mx-auto max-w-[1020px] px-4 py-5 sm:px-6">
            <div>
                <h1 className="flex items-center gap-2 text-[22px] font-semibold tracking-tight" style={{ fontFamily: AUS_FONT_DISPLAY }}>
                    <BarChart3 size={20} style={{ color: AUS.bronze }} /> Hisobot
                </h1>
                <p className="mt-0.5 text-[13px]" style={{ color: AUS.muted }}>Bazadagi e&apos;lonlar, mijozlar va bitimlar bo&apos;yicha umumiy ko&apos;rsatkichlar.</p>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
                <Kpi icon={<Building2 size={13} />} label="Jami e'lonlar" value={data.listings.total} />
                <Kpi icon={<Building2 size={13} />} label="Sotuv" value={data.listings.sale} color={AUS.sale} />
                <Kpi icon={<Building2 size={13} />} label="Ijara" value={data.listings.rent} color={AUS.rent} />
                <Kpi icon={<TrendingUp size={13} />} label="Yangi (7 kun)" value={data.listings.newWeek} color={AUS.bronzeDark} />
                <Kpi icon={<Users size={13} />} label="Mijozlar" value={data.buyers.total} />
                <Kpi icon={<Handshake size={13} />} label="Faol bitimlar" value={data.leads.activeDeals} color={AUS.warn} />
                <Kpi icon={<Handshake size={13} />} label="Yopilgan bitimlar" value={data.leads.closed} color={AUS.sale} />
            </div>

            <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
                {/* Top tumanlar */}
                <div className="rounded-xl p-4" style={{ background: AUS.surface, border: `1px solid ${AUS.border}` }}>
                    <div className="text-[14px] font-semibold">Eng ko&apos;p e&apos;lonli tumanlar</div>
                    <div className="mt-3 flex flex-col gap-2.5">
                        {data.districts.length === 0 && <div className="text-[13px]" style={{ color: AUS.muted }}>Ma&apos;lumot yo&apos;q.</div>}
                        {data.districts.map((d) => (
                            <div key={d.district}>
                                <div className="flex items-center justify-between text-[12px]">
                                    <span style={{ color: AUS.ink2 }}>{d.district}</span>
                                    <span className="tabular-nums" style={{ color: AUS.muted }}>{d.count.toLocaleString("ru-RU")}</span>
                                </div>
                                <div className="mt-1 h-2 w-full overflow-hidden rounded-full" style={{ background: AUS.surface2 }}>
                                    <div className="h-full rounded-full" style={{ width: `${(d.count / maxDistrict) * 100}%`, background: AUS.bronze }} />
                                </div>
                            </div>
                        ))}
                    </div>
                </div>

                {/* Bitim quvuri */}
                <div className="rounded-xl p-4" style={{ background: AUS.surface, border: `1px solid ${AUS.border}` }}>
                    <div className="text-[14px] font-semibold">Bitim quvuri</div>
                    <div className="mt-3 flex flex-col gap-2.5">
                        {PIPE.map((p) => {
                            const v = data.leads.byStatus[p.key] ?? 0;
                            return (
                                <div key={p.key}>
                                    <div className="flex items-center justify-between text-[12px]">
                                        <span style={{ color: AUS.ink2 }}>{p.label}</span>
                                        <span className="tabular-nums" style={{ color: AUS.muted }}>{v}</span>
                                    </div>
                                    <div className="mt-1 h-2 w-full overflow-hidden rounded-full" style={{ background: AUS.surface2 }}>
                                        <div className="h-full rounded-full" style={{ width: `${(v / pipeMax) * 100}%`, background: p.color }} />
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </div>
            </div>
        </div>
    );
}
