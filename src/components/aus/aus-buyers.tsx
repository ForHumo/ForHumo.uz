"use client";

import { useEffect, useMemo, useState } from "react";
import { useAusT } from "@/components/aus/use-aus-t";
import { Link } from "@/i18n/routing";
import { Search, Loader2, Users, X, MapPin, Check } from "lucide-react";
import { AUS, AUS_FONT_DISPLAY, AUS_LOGO_SRC } from "@/lib/aus-theme";
import { type AusBuyerDTO } from "@/lib/aus-buyers";
import { type AusListingDTO } from "@/lib/aus-listings";
import { useAusCurrency } from "@/components/aus/use-aus-currency";
import { areaText } from "@/lib/aus-area";
import AusListedDate from "@/components/aus/aus-listed-date";
import { LEAD_STATUSES, LEAD_STATUS_LABEL } from "@/lib/aus-leads";
import { AusSelect, AusSegment, type AusOpt } from "@/components/aus/aus-ui";
import { ausJson } from "@/components/aus/aus-fetch";
import { AusLoadError } from "@/components/aus/aus-states";
import AusBuyerCard from "@/components/aus/aus-buyer-card";

type MatchItem = { listing: AusListingDTO; reasons: string[]; score: number; leadStatus: string | null };
const DEAL_OPTS: AusOpt[] = [{ value: "", label: "Hammasi" }, { value: "SALE", label: "Sotuv" }, { value: "RENT", label: "Ijara" }];
const STATUS_OPTS: AusOpt[] = [{ value: "", label: "Bosqich belgilash" }, ...LEAD_STATUSES.map((s) => ({ value: s, label: LEAD_STATUS_LABEL[s] }))];

export default function AusBuyers() {
    const tr = useAusT();
    const [buyers, setBuyers] = useState<AusBuyerDTO[]>([]);
    const [loading, setLoading] = useState(true);
    const [q, setQ] = useState("");
    const [deal, setDeal] = useState("");
    const [failed, setFailed] = useState(false);
    const [active, setActive] = useState<AusBuyerDTO | null>(null);

    useEffect(() => {
        let alive = true;
        (async () => {
            setLoading(true);
            try {
                const d = await ausJson<{ items: AusBuyerDTO[] }>("/api/aus/buyers");
                if (alive) setBuyers(d.items ?? []);
            } catch {
                if (alive) setFailed(true);
            } finally {
                if (alive) setLoading(false);
            }
        })();
        return () => { alive = false; };
    }, []);

    const filtered = useMemo(() => {
        const needle = q.trim().toLowerCase();
        return buyers.filter((b) => {
            if (deal && b.dealType !== deal) return false;
            if (!needle) return true;
            return [b.name, b.phone, b.district].some((v) => (v || "").toLowerCase().includes(needle));
        });
    }, [buyers, q, deal]);

    return (
        <div className="mx-auto max-w-[1180px] px-4 py-5 sm:px-6">
            <div className="flex items-end justify-between gap-3">
                <div>
                    <h1 className="flex items-center gap-2 text-[22px] font-semibold tracking-tight" style={{ fontFamily: AUS_FONT_DISPLAY }}>
                        <Users size={20} style={{ color: AUS.bronze }} /> {tr("Mijozlar")}
                    </h1>
                    <p className="mt-0.5 text-[13px]" style={{ color: AUS.muted }}>
                        {loading ? tr("Yuklanmoqda…") : tr("{0} ta mijoz", filtered.length)}
                    </p>
                </div>
                <div className="relative hidden sm:block">
                    <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2" style={{ color: AUS.muted }} />
                    <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={tr("Ism, telefon, tuman…")}
                        className="w-[260px] rounded-lg py-2 pl-9 pr-3 text-[13px] outline-none"
                        style={{ background: AUS.surface, border: `1px solid ${AUS.border}`, color: AUS.ink }} />
                </div>
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-2">
                <AusSegment value={deal} onChange={setDeal} options={DEAL_OPTS} />
                <div className="relative sm:hidden">
                    <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2" style={{ color: AUS.muted }} />
                    <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={tr("Qidirish…")}
                        className="w-full rounded-lg py-2 pl-9 pr-3 text-[13px] outline-none"
                        style={{ background: AUS.surface, border: `1px solid ${AUS.border}`, color: AUS.ink }} />
                </div>
            </div>

            {loading ? (
                <div className="flex items-center justify-center py-24" style={{ color: AUS.muted }}>
                    <Loader2 size={22} className="animate-spin" />
                </div>
            ) : failed ? <AusLoadError /> : filtered.length === 0 ? (
                <div className="flex flex-col items-center justify-center gap-2 py-24 text-center" style={{ color: AUS.muted }}>
                    <Users size={28} />
                    <p className="text-[14px]">{tr("Mijoz topilmadi.")}</p>
                </div>
            ) : (
                <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                    {filtered.map((b) => <AusBuyerCard key={b.id} b={b} onOpenMatches={setActive} />)}
                </div>
            )}

            {active && <MatchesOverlay buyer={active} onClose={() => setActive(null)} />}
        </div>
    );
}

function MatchesOverlay({ buyer, onClose }: { buyer: AusBuyerDTO; onClose: () => void }) {
    const tr = useAusT();
    const [items, setItems] = useState<MatchItem[]>([]);
    const [loading, setLoading] = useState(true);
    const [failed, setFailed] = useState(false);
    const [saveErr, setSaveErr] = useState(false);

    useEffect(() => {
        let alive = true;
        (async () => {
            setLoading(true);
            try {
                const d = await ausJson<{ items: MatchItem[] }>(`/api/aus/buyers/${buyer.id}/matches`);
                if (alive) setItems(d.items ?? []);
            } catch {
                if (alive) setFailed(true);
            } finally {
                if (alive) setLoading(false);
            }
        })();
        return () => { alive = false; };
    }, [buyer.id]);

    async function setStatus(listingId: string, status: string) {
        if (!status) return;
        const old = items.find((m) => m.listing.id === listingId)?.leadStatus ?? null;
        const put = (v: string | null) => setItems((prev) => prev.map((m) => (m.listing.id === listingId ? { ...m, leadStatus: v } : m)));
        put(status);
        setSaveErr(false);
        try {
            await ausJson("/api/aus/leads", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ listingId, buyerId: buyer.id, status }),
            });
        } catch {
            put(old);
            setSaveErr(true);
        }
    }

    return (
        <div className="aus-overlay fixed inset-0 z-[110] flex items-end justify-center sm:items-center" style={{ background: "rgba(0,0,0,0.62)" }} onClick={onClose}>
            <div className="aus-pop flex max-h-[88vh] w-full max-w-[720px] flex-col overflow-hidden rounded-t-2xl sm:rounded-2xl"
                style={{ background: AUS.paper }} onClick={(e) => e.stopPropagation()}>
                <div className="flex items-center justify-between px-5 py-4" style={{ background: AUS.surface, borderBottom: `1px solid ${AUS.border}` }}>
                    <div>
                        <div className="text-[15px] font-semibold">{buyer.name || tr("Mijoz")} {tr("— mos uylar")}</div>
                        <div className="text-[12px]" style={{ color: AUS.muted }}>{tr("Har bir uyga bitim bosqichini belgilang")}</div>
                    </div>
                    <button onClick={onClose} aria-label={tr("Yopish")} className="rounded-lg p-1.5 hover:bg-[var(--aus-hover)]"><X size={18} /></button>
                </div>

                {saveErr && <div role="alert" className="px-5 py-2 text-[13px]" style={{ background: AUS.dangerSoft, color: AUS.danger }}>{tr("Bosqich saqlanmadi. Qayta urinib ko'ring.")}</div>}
                <div className="min-h-0 flex-1 overflow-auto p-4">
                    {loading ? (
                        <div className="flex items-center justify-center py-16" style={{ color: AUS.muted }}><Loader2 size={20} className="animate-spin" /></div>
                    ) : failed ? <AusLoadError /> : items.length === 0 ? (
                        <div className="py-16 text-center text-[14px]" style={{ color: AUS.muted }}>{tr("Mos uy topilmadi.")}</div>
                    ) : (
                        <div className="flex flex-col gap-3">
                            {items.map((m) => <MatchRow key={m.listing.id} m={m} onStatus={setStatus} />)}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}

function MatchRow({ m, onStatus }: { m: MatchItem; onStatus: (listingId: string, status: string) => void }) {
    const tr = useAusT();
    const { fmt } = useAusCurrency();
    const l = m.listing;
    const isRent = l.dealType === "RENT";
    const hasPhoto = l.photos && l.photos.length > 0;
    const specs = [l.rooms ? tr("{0} xona", l.rooms) : null, areaText(l, tr("sotix")), l.floor ? tr("{0}-qavat", l.floor) : null].filter(Boolean).join(" · ");
    return (
        <div className="flex gap-3 rounded-xl p-3" style={{ background: AUS.surface, border: `1px solid ${AUS.border}` }}>
            <Link href={`/aus/uy/${l.id}`} target="_blank" rel="noopener noreferrer" className="flex min-w-0 flex-1 gap-3 transition hover:opacity-90" title={tr("Yangi vkladkada ochish")}>
            <div className="relative h-20 w-24 shrink-0 overflow-hidden rounded-lg" style={{ background: AUS.surface2 }}>
                {hasPhoto ? (
                    <>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={l.photos[0]} alt="" loading="lazy" className="h-full w-full object-cover" />
                        <div aria-hidden className="pointer-events-none absolute inset-0" style={{ backgroundImage: `url(${AUS_LOGO_SRC})`, backgroundRepeat: "repeat", backgroundSize: "56px", opacity: 0.13 }} />
                    </>
                ) : (
                    <div className="flex h-full w-full items-center justify-center" style={{ color: AUS.muted }}><MapPin size={18} /></div>
                )}
            </div>
            <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                    <span className="text-[15px] font-semibold tabular-nums" style={{ fontFamily: AUS_FONT_DISPLAY }}>{fmt(l.price, l.currency)}</span>
                    <span className="shrink-0 rounded-md px-1.5 py-0.5 text-[10px] font-semibold" style={{ background: isRent ? AUS.rentSoft : AUS.saleSoft, color: isRent ? AUS.rent : AUS.sale }}>{isRent ? tr("Ijara") : tr("Sotuv")}</span>
                </div>
                <div className="truncate text-[12px]" style={{ color: AUS.ink2 }}>{specs}</div>
                <div className="truncate text-[12px]" style={{ color: AUS.muted }}>{[l.district, l.addressText].filter(Boolean).join(", ")}</div>
                <AusListedDate date={l.listedAt} />
                <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                    {m.reasons.slice(0, 3).map((r, i) => (
                        <span key={i} className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px]" style={{ background: AUS.surface2, color: AUS.muted, border: `1px solid ${AUS.border}` }}>
                            <Check size={10} style={{ color: AUS.sale }} />{tr(r)}
                        </span>
                    ))}
                </div>
            </div>
            </Link>
            <div className="flex shrink-0 flex-col justify-center">
                <AusSelect value={m.leadStatus ?? ""} onChange={(v) => onStatus(l.id, v)} options={STATUS_OPTS} placeholder={tr("Bosqich")} minWidth={150} />
            </div>
        </div>
    );
}
