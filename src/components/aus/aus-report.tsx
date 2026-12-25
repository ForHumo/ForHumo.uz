"use client";

// AUS Realtor — "Hisobot": davrli bellashuv, shaffoflik diagrammalari, ishchi kartasi, AI tahlil (hammaga ochiq)
// + umumiy statistika. Sotuv kiritish faqat adminda (leaderboard API isAdmin qaytaradi).
import { useCallback, useEffect, useRef, useState } from "react";
import { useAusT } from "@/components/aus/use-aus-t";
import { BarChart3, Loader2, Building2, Users, Handshake, TrendingUp, Trophy, Plus, Download } from "lucide-react";
import { AUS, AUS_FONT_DISPLAY } from "@/lib/aus-theme";
import { AusSelect, type AusOpt } from "@/components/aus/aus-ui";
import AusSaleForm from "@/components/aus/aus-sale-form";
import LeaderboardRow from "@/components/aus/report/leaderboard-rows";
import TransparencyBars from "@/components/aus/report/transparency-bars";
import WorkerCardModal from "@/components/aus/report/worker-card-modal";
import AiPanel from "@/components/aus/report/ai-panel";
import PayAdmin from "@/components/aus/report/pay-admin";
import { HBar, Panel, type Leaderboard, type Trend } from "@/components/aus/report/shared";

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

const PERIOD_OPTS: AusOpt[] = [
    { value: "today", label: "Bugun" },
    { value: "week", label: "Shu hafta" },
    { value: "month", label: "Shu oy" },
    { value: "lastmonth", label: "O'tgan oy" },
    { value: "year", label: "Shu yil" },
    { value: "all", label: "Hammasi" },
    { value: "custom", label: "Ixtiyoriy" },
];

const DATE_STYLE = { background: AUS.surface, border: `1px solid ${AUS.border}`, color: AUS.ink } as const;
const POLL_MS = 45_000; // "Bugun" jonli yangilanadi (Vercel Hobby cron faqat kunlik)

function daysAgo(n: number) {
    return new Date(Date.now() - n * 86_400_000).toISOString().slice(0, 10);
}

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
    const tr = useAusT();
    const [data, setData] = useState<Report | null>(null);
    const [loading, setLoading] = useState(true);

    const [preset, setPreset] = useState("month");
    const [from, setFrom] = useState(() => daysAgo(6));
    const [to, setTo] = useState(() => daysAgo(0));
    const period = preset === "custom" ? `${from}..${to}` : preset;
    const periodLabel = preset === "custom" ? `${from} — ${to}` : tr(PERIOD_OPTS.find((o) => o.value === preset)?.label ?? "");
    const [lb, setLb] = useState<Leaderboard | null>(null);
    const [trend, setTrend] = useState<Trend>([]);
    const [openUid, setOpenUid] = useState<string | null>(null);
    const [payTick, setPayTick] = useState(0); // sotuv/sozlama o'zgarsa maoshlar qayta yuklanadi
    const reqId = useRef(0);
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

    // silent = fon yangilanishi: spinner chiqmaydi, xato bo'lsa ekrandagi ma'lumot qoladi.
    const loadLb = useCallback(async (silent = false) => {
        const id = ++reqId.current; // davr tez almashsa, eski javob yangisini bosib ketmasin
        const q = `?period=${encodeURIComponent(period)}`;
        if (!silent) setLbLoading(true);
        try {
            const [r, a] = await Promise.all([fetch(`/api/aus/leaderboard${q}`), fetch(`/api/aus/activity${q}`)]);
            if (!r.ok) throw new Error(String(r.status));
            const d = (await r.json()) as Leaderboard;
            const t = a.ok ? ((await a.json()) as { trend: Trend }).trend : [];
            if (id !== reqId.current) return;
            setLb(d);
            setTrend(t);
        } catch {
            if (id === reqId.current && !silent) { setLb(null); setTrend([]); }
        } finally {
            if (id === reqId.current) setLbLoading(false);
        }
    }, [period]);

    useEffect(() => { loadLb(); }, [loadLb]);

    useEffect(() => {
        if (preset !== "today") return;
        const t = setInterval(() => { if (!document.hidden) loadLb(true); }, POLL_MS);
        return () => clearInterval(t);
    }, [preset, loadLb]);

    const closeCard = useCallback(() => setOpenUid(null), []);
    const refreshPay = useCallback(() => { setPayTick((n) => n + 1); loadLb(true); }, [loadLb]);

    if (loading) {
        return <div className="flex items-center justify-center py-28" style={{ color: AUS.muted }}><Loader2 size={24} className="animate-spin" /></div>;
    }
    if (!data) {
        return <div className="flex flex-col items-center justify-center gap-2 py-28 text-center" style={{ color: AUS.muted }}><BarChart3 size={28} /><p className="text-[14px]">{tr("Hisobotni yuklab bo'lmadi.")}</p></div>;
    }

    const maxDistrict = Math.max(1, ...data.districts.map((d) => d.count));
    const pipeMax = Math.max(1, ...PIPE.map((p) => data.leads.byStatus[p.key] ?? 0));
    const workers = lb?.rows.map((r) => ({ uid: r.uid, username: r.username, displayName: r.displayName })) ?? [];

    return (
        <div className="mx-auto max-w-[1020px] px-4 py-5 sm:px-6">
            <div className="flex items-end justify-between gap-3">
                <div>
                    <h1 className="flex items-center gap-2 text-[22px] font-semibold tracking-tight" style={{ fontFamily: AUS_FONT_DISPLAY }}>
                        <BarChart3 size={20} style={{ color: AUS.bronze }} /> {tr("Hisobot")}
                    </h1>
                    <p className="mt-0.5 text-[13px]" style={{ color: AUS.muted }}>{tr("Xodimlar bo'yicha natijalar va bazadagi umumiy ko'rsatkichlar.")}</p>
                </div>
                {lb?.isAdmin && (
                    <button onClick={() => setShowSale(true)}
                        className="inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-2 text-[13px] font-medium"
                        style={{ background: AUS.bronze, color: AUS.onBronze }}>
                        <Plus size={15} /> {tr("Yangi sotuv")}
                    </button>
                )}
            </div>

            {/* Leaderboard — hammaga ochiq */}
            <div className="mt-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2 text-[15px] font-semibold">
                        <Trophy size={17} style={{ color: AUS.bronze }} /> {tr("Bellashuv")}
                        {preset === "today" && (
                            <span className="inline-flex items-center gap-1.5 text-[12px] font-normal" style={{ color: AUS.muted }}>
                                <span className="h-1.5 w-1.5 animate-pulse rounded-full" style={{ background: AUS.ok }} /> {tr("Jonli")}
                            </span>
                        )}
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                        {preset === "custom" && (
                            <>
                                <input type="date" aria-label={tr("Boshlanish sanasi")} value={from} max={to} onChange={(e) => { if (e.target.value) setFrom(e.target.value); }}
                                    className="rounded-lg px-2.5 py-2 text-[13px] outline-none" style={DATE_STYLE} />
                                <input type="date" aria-label={tr("Tugash sanasi")} value={to} min={from} onChange={(e) => { if (e.target.value) setTo(e.target.value); }}
                                    className="rounded-lg px-2.5 py-2 text-[13px] outline-none" style={DATE_STYLE} />
                            </>
                        )}
                        <AusSelect value={preset} onChange={setPreset} options={PERIOD_OPTS} minWidth={130} />
                        <a href={`/api/aus/report/export?period=${encodeURIComponent(period)}`} download
                            className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-[13px] font-medium"
                            style={{ background: AUS.surface, border: `1px solid ${AUS.border}`, color: AUS.ink2 }}>
                            <Download size={14} /> Excel
                        </a>
                    </div>
                </div>
                <div className="mt-3 overflow-hidden rounded-xl" style={{ background: AUS.surface, border: `1px solid ${AUS.border}` }}>
                    {lbLoading ? (
                        <div className="flex items-center justify-center py-12" style={{ color: AUS.muted }}><Loader2 size={20} className="animate-spin" /></div>
                    ) : !lb || lb.rows.length === 0 ? (
                        <div className="flex flex-col items-center gap-1 py-12 text-center" style={{ color: AUS.muted }}>
                            <Users size={24} />
                            <p className="text-[13px]">{lb ? tr("Hali xodim yo'q.") : tr("Bellashuvni yuklab bo'lmadi.")}</p>
                        </div>
                    ) : (
                        lb.rows.map((r, i) => <LeaderboardRow key={r.uid} r={r} first={i === 0} onOpen={() => setOpenUid(r.uid)} />)
                    )}
                </div>
                {!lbLoading && lb && <TransparencyBars rows={lb.rows} trend={trend} />}
                <AiPanel key={period} period={period} />
            </div>

            {lb?.isAdmin && <PayAdmin refreshKey={payTick} onConfigSaved={refreshPay} />}

            <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
                <Kpi icon={<Building2 size={13} />} label={tr("Jami e'lonlar")} value={data.listings.total} />
                <Kpi icon={<Building2 size={13} />} label={tr("Sotuv")} value={data.listings.sale} color={AUS.sale} />
                <Kpi icon={<Building2 size={13} />} label={tr("Ijara")} value={data.listings.rent} color={AUS.rent} />
                <Kpi icon={<TrendingUp size={13} />} label={tr("Yangi (7 kun)")} value={data.listings.newWeek} color={AUS.bronzeDark} />
                <Kpi icon={<Users size={13} />} label={tr("Mijozlar")} value={data.buyers.total} />
                <Kpi icon={<Handshake size={13} />} label={tr("Faol bitimlar")} value={data.leads.activeDeals} color={AUS.warn} />
                <Kpi icon={<Handshake size={13} />} label={tr("Yopilgan bitimlar")} value={data.leads.closed} color={AUS.sale} />
            </div>

            <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
                <Panel title={<>{tr("Eng ko'p e'lonli tumanlar")}</>}>
                    <div className="mt-3 flex flex-col gap-2.5">
                        {data.districts.length === 0 && <div className="text-[13px]" style={{ color: AUS.muted }}>{tr("Ma'lumot yo'q.")}</div>}
                        {data.districts.map((d) => <HBar key={d.district} label={d.district} value={d.count} max={maxDistrict} color={AUS.bronze} />)}
                    </div>
                </Panel>
                <Panel title={tr("Bitim quvuri")}>
                    <div className="mt-3 flex flex-col gap-2.5">
                        {PIPE.map((p) => <HBar key={p.key} label={tr(p.label)} value={data.leads.byStatus[p.key] ?? 0} max={pipeMax} color={p.color} />)}
                    </div>
                </Panel>
            </div>

            {openUid && <WorkerCardModal uid={openUid} period={period} periodLabel={periodLabel} onClose={closeCard} />}
            {showSale && (
                <AusSaleForm
                    workers={workers}
                    onClose={() => setShowSale(false)}
                    onSaved={() => { setShowSale(false); refreshPay(); }}
                />
            )}
        </div>
    );
}
