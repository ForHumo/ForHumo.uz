"use client";

// AUS Realtor — "Realtor'lar": bir xil telefonli 3+ e'lon qo'yganlar (faol sotuvchi/rieltor).
import { useEffect, useState } from "react";
import { useAusT } from "@/components/aus/use-aus-t";
import { Contact, Download, Loader2, Building2, MapPin } from "lucide-react";
import { AUS, AUS_FONT_DISPLAY } from "@/lib/aus-theme";
import { AusSelect, type AusOpt } from "@/components/aus/aus-ui";
import { ausJson } from "@/components/aus/aus-fetch";
import { AusLoadError } from "@/components/aus/aus-states";
import PhoneCopy from "@/components/aus/phone-copy";

type Group = { phone: string; name: string; names: string[]; count: number; sale: number; rent: number; districts: string[] };

const MIN_OPTS: AusOpt[] = [
    { value: "3", label: "3+ e'lon" },
    { value: "5", label: "5+ e'lon" },
    { value: "10", label: "10+ e'lon" },
];

function fmtPhone(p: string) {
    return p.length === 9 ? `+998 ${p.slice(0, 2)} ${p.slice(2, 5)} ${p.slice(5, 7)} ${p.slice(7, 9)}` : p;
}
function initials(name: string) {
    const parts = name.trim().split(/\s+/).filter(Boolean);
    if (!parts.length || name === "Noma'lum") return "–";
    return (parts[0][0] + (parts[1]?.[0] ?? "")).toUpperCase();
}

export default function AusRealtors() {
    const tr = useAusT();
    const [min, setMin] = useState("3");
    const [items, setItems] = useState<Group[]>([]);
    const [loading, setLoading] = useState(true);
    const [failed, setFailed] = useState(false);

    useEffect(() => {
        let alive = true;
        setLoading(true);
        setFailed(false);
        (async () => {
            try {
                const d = await ausJson<{ items: Group[] }>(`/api/aus/realtors?min=${min}`);
                if (alive) setItems(d.items ?? []);
            } catch {
                if (alive) setFailed(true);
            } finally {
                if (alive) setLoading(false);
            }
        })();
        return () => { alive = false; };
    }, [min]);

    return (
        <div className="mx-auto max-w-[1020px] px-4 py-5 sm:px-6">
            <div className="flex items-end justify-between gap-3">
                <div>
                    <h1 className="flex items-center gap-2 text-[22px] font-semibold tracking-tight" style={{ fontFamily: AUS_FONT_DISPLAY }}>
                        <Contact size={20} style={{ color: AUS.bronze }} /> {tr("Realtor'lar")}
                    </h1>
                    <p className="mt-0.5 max-w-[560px] text-[13px]" style={{ color: AUS.muted }}>
                        {tr("Bir xil telefon raqamidan ko'p e'lon qo'yganlar — ehtimol boshqa rieltor yoki faol sotuvchi. Bular bilan jiddiyroq ishlanadi.")}
                    </p>
                </div>
                <div className="flex shrink-0 flex-wrap items-center justify-end gap-2">
                    <AusSelect value={min} onChange={setMin} options={MIN_OPTS} minWidth={120} />
                    <a href={`/api/aus/realtors?min=${min}&format=csv`} download
                        className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-[13px] font-medium"
                        style={{ background: AUS.surface, border: `1px solid ${AUS.border}`, color: AUS.ink2 }}>
                        <Download size={14} /> Excel
                    </a>
                </div>
            </div>

            {loading ? (
                <div className="flex items-center justify-center py-24" style={{ color: AUS.muted }}><Loader2 size={22} className="animate-spin" /></div>
            ) : failed ? <AusLoadError /> : items.length === 0 ? (
                <div className="flex flex-col items-center justify-center gap-2 py-24 text-center" style={{ color: AUS.muted }}>
                    <Contact size={28} />
                    <p className="text-[14px]">{tr("Hozircha bunday ko'p e'lonli raqam topilmadi.")}</p>
                </div>
            ) : (
                <>
                    <p className="mt-4 text-[13px]" style={{ color: AUS.muted }}>{items.length} {tr("ta topildi")}</p>
                    <div className="mt-2 grid grid-cols-1 gap-3 sm:grid-cols-2">
                        {items.map((g, i) => (
                            <div key={g.phone} className="aus-rise rounded-xl p-4" style={{ background: AUS.surface, border: `1px solid ${AUS.border}`, "--i": Math.min(i, 14) } as React.CSSProperties}>
                                <div className="flex items-start gap-3">
                                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-[15px] font-semibold"
                                        style={{ background: AUS.bronzeSoft, color: AUS.bronzeDark, fontFamily: AUS_FONT_DISPLAY }}>
                                        {initials(g.name)}
                                    </div>
                                    <div className="min-w-0 flex-1">
                                        <div className="flex items-center justify-between gap-2">
                                            <span className="truncate text-[15px] font-semibold">{tr(g.name)}</span>
                                            <span className="inline-flex shrink-0 items-center gap-1 rounded-md px-2 py-0.5 text-[12px] font-semibold tabular-nums"
                                                style={{ background: AUS.bronzeSoft, color: AUS.bronzeDark }}>
                                                <Building2 size={12} /> {g.count}
                                            </span>
                                        </div>
                                        <div className="mt-1"><PhoneCopy phone={fmtPhone(g.phone)} /></div>
                                        <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[11px]">
                                            {g.sale > 0 && (
                                                <span className="rounded px-1.5 py-0.5 font-medium" style={{ background: AUS.saleSoft, color: AUS.sale }}>{tr("Sotuv")} {g.sale}</span>
                                            )}
                                            {g.rent > 0 && (
                                                <span className="rounded px-1.5 py-0.5 font-medium" style={{ background: AUS.rentSoft, color: AUS.rent }}>{tr("Ijara")} {g.rent}</span>
                                            )}
                                        </div>
                                        {g.districts.length > 0 && (
                                            <div className="mt-1.5 flex items-start gap-1 text-[12px]" style={{ color: AUS.muted }}>
                                                <MapPin size={12} style={{ marginTop: 2, flexShrink: 0 }} />
                                                <span className="line-clamp-1">{g.districts.join(", ")}</span>
                                            </div>
                                        )}
                                        {g.names.length > 1 && (
                                            <div className="mt-1 text-[11px]" style={{ color: AUS.muted }}>
                                                {tr("Boshqa nomlar:")} {g.names.slice(1, 4).join(", ")}
                                            </div>
                                        )}
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                </>
            )}
        </div>
    );
}
