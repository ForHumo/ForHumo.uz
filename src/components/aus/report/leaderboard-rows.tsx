"use client";

// Bellashuv qatori: o'rin, yuborishlar, sotuvlar, pul (so'm/$ alohida), bonus. Bosilsa ishchi kartasi ochiladi.
import { Crown, Medal } from "lucide-react";
import { AUS } from "@/lib/aus-theme";
import { formatAusPrice } from "@/lib/aus-currency";
import { Avatar, fmtDateTime, money2, ROLE_LABEL, type LbRow } from "./shared";

function Rank({ r }: { r: LbRow }) {
    // Toj va medal faqat sotuvi borlarga — nol natija g'olib bo'lib ko'rinmasin.
    const winner = r.commissionUsd > 0;
    return (
        <div className="flex h-10 w-6 shrink-0 items-center justify-center" aria-label={`${r.rank}-o'rin`}>
            {winner && r.rank === 1 ? <Crown size={18} style={{ color: AUS.bronzeDark }} />
                : winner && r.rank <= 3 ? <Medal size={17} style={{ color: AUS.bronze }} />
                    : <span className="text-[13px] tabular-nums" style={{ color: AUS.muted }}>{r.rank}</span>}
        </div>
    );
}

export default function LeaderboardRow({ r, first, onOpen }: { r: LbRow; first: boolean; onOpen: () => void }) {
    return (
        <button type="button" onClick={onOpen}
            className="flex w-full items-start gap-3 px-4 py-3.5 text-left transition hover:bg-white/[0.03]"
            style={{ borderTop: first ? "none" : `1px solid ${AUS.border}` }}>
            <Rank r={r} />
            <Avatar name={r.displayName} image={r.image} />
            <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <span className="text-[14px] font-semibold">{r.displayName}</span>
                    <span className="text-[12px]" style={{ color: AUS.muted }}>@{r.username}</span>
                    <span className="rounded px-1.5 py-0.5 text-[10px] font-semibold"
                        style={{ background: r.role === "admin" ? AUS.bronzeSoft : AUS.surface2, color: r.role === "admin" ? AUS.bronzeDark : AUS.muted }}>
                        {ROLE_LABEL[r.role] ?? r.role}
                    </span>
                    {r.bonusUzs > 0 && (
                        <span className="rounded px-1.5 py-0.5 text-[11px] font-semibold" style={{ background: AUS.bronzeSoft, color: AUS.bronzeDark }}>
                            Bonus: {formatAusPrice(r.bonusUzs, "UZS")}
                        </span>
                    )}
                </div>
                <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px]" style={{ color: AUS.ink2 }}>
                    <span>Yuborishlar: <b style={{ color: AUS.ink }}>{r.sends}</b></span>
                    <span>Sotuvlar: <b style={{ color: AUS.ink }}>{r.salesCount}</b></span>
                    <span>Komissiya: <b style={{ color: AUS.ink }}>{money2(r.commission)}</b></span>
                    <span>Ulushi: <b style={{ color: AUS.bronzeDark }}>{money2(r.earned)}</b></span>
                </div>
                <div className="mt-1 text-[12px]" style={{ color: AUS.muted }}>
                    Qo&apos;ng&apos;iroqlar: — · E&apos;lonlari: {r.listingsCount} · Mijozlari: {r.clientsCount}
                    {r.lastActivityAt && <> · Oxirgi amal: {fmtDateTime(r.lastActivityAt)}</>}
                </div>
                <div className="mt-0.5 text-[12px]" style={{ color: AUS.muted }}>
                    Taklif qilgan: {r.recruitedByName ?? "—"} · Ishga olgan: {r.recruitsCount} xodim
                </div>
            </div>
        </button>
    );
}
