"use client";

// AUS Realtor — "Hisobot": per-xodim leaderboard (hammaga ochiq) + umumiy statistika.
// Sotuv kiritish tugmasi faqat adminda (leaderboard API isAdmin qaytaradi).
import { useCallback, useEffect, useState } from "react";
import { BarChart3, Loader2, Building2, Users, Handshake, TrendingUp, Trophy, Plus } from "lucide-react";
import { AUS, AUS_FONT_DISPLAY } from "@/lib/aus-theme";
import { AusSegment, type AusOpt } from "@/components/aus/aus-ui";
import { formatAusPrice } from "@/lib/aus-currency";
import AusSaleForm from "@/components/aus/aus-sale-form";

type Report = {
    listings: { total: number; sale: number; rent: number; newWeek: number };
    buyers: { total: number };
    districts: { district: string; count: number }[];
    leads: { byStatus: Record<string, number>; activeDeals: number; closed: number };
};

type LbRow = {
    uid: string;
    username: string;
    displayName: string;
    image: string | null;
    humoId: string;
    role: string;
    recruitedByName: string | null;
    recruitsCount: number;
    salesCount: number;
    commissionUsd: number;
    earnedUsd: number;
    listingsCount: number;
    clientsCount: number;
};
type Leaderboard = { isAdmin: boolean; period: string; rows: LbRow[] };

const PIPE: { key: string; label: string; color: string }[] = [
    { key: "NEW", label: "Yangi", color: AUS.bronzeDark },
    { key: "CONTACTED", label: "Bog'lanildi", color: AUS.rent },
    { key: "VIEWING", label: "Ko'rishda", color: AUS.warn },
    { key: "DEAL", label: "Bitim", color: AUS.sale },
    { key: "CLOSED", label: "Yopilgan", color: AUS.ink2 },
    { key: "DEAD", label: "Bekor", color: AUS.danger },
];

const ROLE_LABEL: Record<string, string> = {
    manager: "Menejer",
    dealer: "Diler",
    client_manager: "Mijoz menejeri",
    deal_realtor: "Bitim rieltori",
    admin: "Administrator",
};

const PERIOD_OPTS: AusOpt[] = [
    { value: "month", label: "Shu oy" },
    { value: "all", label: "Hammasi" },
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

function WorkerRow({ r, first }: { r: LbRow; first: boolean }) {
    const initial = (r.displayName.replace(/^@/, "").charAt(0) || "?").toUpperCase();
    return (
        <div className="flex items-start gap-3 px-4 py-3.5" style={{ borderTop: first ? "none" : `1px solid ${AUS.border}` }}>
            {r.image ? (
                <img src={r.image} alt="" width={40} height={40} className="h-10 w-10 shrink-0 rounded-full object-cover" style={{ border: `1px solid ${AUS.border}` }} />
            ) : (
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[15px] font-semibold"
                    style={{ background: AUS.surface2, color: AUS.bronzeDark, border: `1px solid ${AUS.border}` }}>
                    {initial}
                </div>
            )}
            <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <span className="text-[14px] font-semibold">{r.displayName}</span>
                    <span className="text-[12px]" style={{ color: AUS.muted }}>@{r.username}</span>
                    <span className="rounded px-1.5 py-0.5 text-[10px] font-semibold"
                        style={{ background: r.role === "admin" ? AUS.bronzeSoft : AUS.surface2, color: r.role === "admin" ? AUS.bronzeDark : AUS.muted }}>
                        {ROLE_LABEL[r.role] ?? r.role}
                    </span>
                </div>
                <div className="mt-1 text-[12px]" style={{ color: AUS.muted }}>
                    Taklif qilgan: {r.recruitedByName ?? "—"} · Ishga olgan: {r.recruitsCount} xodim
                </div>
                <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px]">
                    <span style={{ color: AUS.ink2 }}>Sotuvlar: <b style={{ color: AUS.ink }}>{r.salesCount}</b></span>
                    <span style={{ color: AUS.ink2 }}>Komissiya: <b style={{ color: AUS.ink }}>{formatAusPrice(r.commissionUsd, "USD")}</b></span>
                    <span style={{ color: AUS.ink2 }}>Maosh: <b style={{ color: AUS.bronzeDark }}>{formatAusPrice(r.earnedUsd, "USD")}</b></span>
                </div>
                <div className="mt-1 text-[12px]" style={{ color: AUS.muted }}>
                    E&apos;lonlari: {r.listingsCount} · Mijozlari: {r.clientsCount} · Qo&apos;ng&apos;iroqlar: —
                </div>
            </div>
        </div>
    );
}

export default function AusReport() {
    const [data, setData] = useState<Report | null>(null);
    const [loading, setLoading] = useState(true);

    const [period, setPeriod] = useState("month");
    const [lb, setLb] = useState<Leaderboard | null>(null);
    const [lbLoading, setLbLoading] = useState(true);
    const [showSale, setShowSale] = useState(false);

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

    const loadLb = useCallback(async () => {
        setLbLoading(true);
        try {
            const r = await fetch(`/api/aus/leaderboard?period=${period}`);
            const d = (await r.json()) as Leaderboard;
            setLb(d);
        } catch {
            setLb(null);
        } finally {
            setLbLoading(false);
        }
    }, [period]);

    useEffect(() => { loadLb(); }, [loadLb]);

    if (loading) {
        return <div className="flex items-center justify-center py-28" style={{ color: AUS.muted }}><Loader2 size={24} className="animate-spin" /></div>;
    }
    if (!data) {
        return <div className="flex flex-col items-center justify-center gap-2 py-28 text-center" style={{ color: AUS.muted }}><BarChart3 size={28} /><p className="text-[14px]">Hisobotni yuklab bo&apos;lmadi.</p></div>;
    }

    const maxDistrict = Math.max(1, ...data.districts.map((d) => d.count));
    const pipeMax = Math.max(1, ...PIPE.map((p) => data.leads.byStatus[p.key] ?? 0));
    const workers = lb?.rows.map((r) => ({ uid: r.uid, username: r.username, displayName: r.displayName })) ?? [];

    return (
        <div className="mx-auto max-w-[1020px] px-4 py-5 sm:px-6">
            <div className="flex items-end justify-between gap-3">
                <div>
                    <h1 className="flex items-center gap-2 text-[22px] font-semibold tracking-tight" style={{ fontFamily: AUS_FONT_DISPLAY }}>
                        <BarChart3 size={20} style={{ color: AUS.bronze }} /> Hisobot
                    </h1>
                    <p className="mt-0.5 text-[13px]" style={{ color: AUS.muted }}>Xodimlar bo&apos;yicha natijalar va bazadagi umumiy ko&apos;rsatkichlar.</p>
                </div>
                {lb?.isAdmin && (
                    <button onClick={() => setShowSale(true)}
                        className="inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-2 text-[13px] font-medium"
                        style={{ background: AUS.bronze, color: AUS.onBronze }}>
                        <Plus size={15} /> Yangi sotuv
                    </button>
                )}
            </div>

            {/* Leaderboard — hammaga ochiq */}
            <div className="mt-5">
                <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2 text-[15px] font-semibold">
                        <Trophy size={17} style={{ color: AUS.bronze }} /> Xodimlar leaderboard
                    </div>
                    <AusSegment value={period} onChange={setPeriod} options={PERIOD_OPTS} />
                </div>
                <div className="mt-3 overflow-hidden rounded-xl" style={{ background: AUS.surface, border: `1px solid ${AUS.border}` }}>
                    {lbLoading ? (
                        <div className="flex items-center justify-center py-12" style={{ color: AUS.muted }}><Loader2 size={20} className="animate-spin" /></div>
                    ) : !lb || lb.rows.length === 0 ? (
                        <div className="flex flex-col items-center gap-1 py-12 text-center" style={{ color: AUS.muted }}>
                            <Users size={24} />
                            <p className="text-[13px]">Hali xodim yoki sotuv yo&apos;q.</p>
                        </div>
                    ) : (
                        lb.rows.map((r, i) => <WorkerRow key={r.uid} r={r} first={i === 0} />)
                    )}
                </div>
            </div>

            <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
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

            {showSale && (
                <AusSaleForm
                    workers={workers}
                    onClose={() => setShowSale(false)}
                    onSaved={() => { setShowSale(false); loadLb(); }}
                />
            )}
        </div>
    );
}
