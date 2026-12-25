"use client";

// AUS Realtor — yangi sotuv kiritish formasi (modal). FAQAT admin ko'radi/ishlatadi.
// Taqsimot "taxminiy" — haqiqiy recruiterAgentni (mijoz rieltorining taklifchisi) server hal qiladi.
import { useEffect, useState } from "react";
import { useAusT } from "@/components/aus/use-aus-t";
import { X, Loader2, Save } from "lucide-react";
import { AUS, AUS_FONT_DISPLAY } from "@/lib/aus-theme";
import { AusSelect, type AusOpt } from "@/components/aus/aus-ui";
import { formatAusPrice, type AusCur } from "@/lib/aus-currency";
import { AUS_RATES } from "@/lib/aus-commission";
import type { PayConfig } from "@/lib/aus-pay";

type WorkerLite = { uid: string; username: string; displayName: string };

const CUR_OPTS: AusOpt[] = [
    { value: "USD", label: "USD ($)" },
    { value: "UZS", label: "so'm (UZS)" },
];

function todayStr() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export default function AusSaleForm({
    workers,
    onClose,
    onSaved,
}: {
    workers: WorkerLite[];
    onClose: () => void;
    onSaved: () => void;
}) {
    const tr = useAusT();
    const [saleAmount, setSaleAmount] = useState("");
    const [commission, setCommission] = useState("");
    const [currency, setCurrency] = useState<AusCur>("USD");
    const [buyerAgentId, setBuyerAgentId] = useState("");
    const [listerAgentId, setListerAgentId] = useState("");
    const [soldAt, setSoldAt] = useState(todayStr());
    const [note, setNote] = useState("");
    const [busy, setBusy] = useState(false);
    const [err, setErr] = useState("");
    const [rates, setRates] = useState<{ buyer: number; lister: number; recruiter: number }>(AUS_RATES);

    // Admin sozlamasidagi joriy stavkalar — server ham sotuvga aynan shularni yozadi.
    useEffect(() => {
        let alive = true;
        fetch("/api/aus/pay-config")
            .then((r) => (r.ok ? (r.json() as Promise<PayConfig>) : null))
            .then((c) => { if (alive && c) setRates({ buyer: c.buyerRate, lister: c.listerRate, recruiter: c.recruiterRate }); })
            .catch(() => {});
        return () => { alive = false; };
    }, []);
    const pct = (n: number) => `${Math.round(n * 10000) / 100}%`;

    const buyerOpts: AusOpt[] = workers.map((w) => ({ value: w.uid, label: `${w.displayName} (@${w.username})` }));
    const listerOpts: AusOpt[] = [{ value: "", label: tr("— yo'q —") }, ...buyerOpts];

    const comm = Number(commission) || 0;
    const buyerCut = comm * rates.buyer;
    const listerCut = listerAgentId ? comm * rates.lister : 0;
    const recrCut = comm * rates.recruiter;
    const ausCut = comm - buyerCut - listerCut - recrCut;

    const ERR: Record<string, string> = {
        amount_invalid: "Sotuv narxi noto'g'ri.",
        commission_invalid: "Komissiya 0 dan katta bo'lishi kerak.",
        currency_invalid: "Valyuta noto'g'ri.",
        buyer_required: "Mijoz rieltorini tanlang.",
        buyer_not_found: "Mijoz rieltori topilmadi.",
        soldAt_invalid: "Sana noto'g'ri.",
        soldAt_future: "Sotuv sanasi kelajakda bo'lishi mumkin emas.",
        lister_not_found: "Uy rieltori topilmadi.",
        invalid_body: "Ma'lumot yaroqsiz.",
    };

    async function submit() {
        if (!buyerAgentId) {
            setErr(tr(ERR.buyer_required));
            return;
        }
        setBusy(true);
        setErr("");
        try {
            const r = await fetch("/api/aus/sales", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    saleAmount: Number(saleAmount),
                    commission: Number(commission),
                    currency,
                    buyerAgentId,
                    listerAgentId: listerAgentId || null,
                    soldAt,
                    note: note || null,
                }),
            });
            const d = (await r.json().catch(() => ({}))) as { sale?: unknown; error?: string };
            if (r.ok && d.sale) {
                onSaved();
            } else {
                setErr(tr(ERR[d.error ?? "invalid_body"] ?? "Xato."));
            }
        } catch {
            setErr(tr("Ulanishda xato."));
        } finally {
            setBusy(false);
        }
    }

    const inputCls = "w-full rounded-lg px-3 py-2 text-[13px] outline-none";
    const inputStyle = { background: AUS.surface2, border: `1px solid ${AUS.border}`, color: AUS.ink } as const;
    const labelCls = "text-[12px]";

    return (
        <div
            className="aus-overlay fixed inset-0 z-[120] flex items-center justify-center p-4"
            style={{ background: "rgba(0,0,0,0.6)" }}
            onClick={onClose}
        >
            <div
                className="aus-pop max-h-[92vh] w-full max-w-[560px] overflow-auto rounded-2xl p-5"
                style={{ background: AUS.surface, border: `1px solid ${AUS.borderStrong}` }}
                onClick={(e) => e.stopPropagation()}
            >
                <div className="flex items-center justify-between">
                    <span className="text-[16px] font-semibold" style={{ fontFamily: AUS_FONT_DISPLAY }}>
                        {tr("Yangi sotuv")}
                    </span>
                    <button onClick={onClose} aria-label={tr("Yopish")} className="rounded p-1 hover:bg-[var(--aus-hover)]">
                        <X size={16} />
                    </button>
                </div>

                <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                        <label className={labelCls} style={{ color: AUS.muted }}>{tr("Uy sotuv narxi")}</label>
                        <input value={saleAmount} onChange={(e) => setSaleAmount(e.target.value.replace(/[^0-9]/g, ""))}
                            inputMode="numeric" placeholder="50000" className={`mt-1 ${inputCls}`} style={inputStyle} />
                    </div>
                    <div>
                        <label className={labelCls} style={{ color: AUS.muted }}>{tr("Valyuta")}</label>
                        <div className="mt-1"><AusSelect value={currency} onChange={(v) => setCurrency(v as AusCur)} options={CUR_OPTS} minWidth={0} /></div>
                    </div>
                    <div>
                        <label className={labelCls} style={{ color: AUS.muted }}>{tr("AUS komissiyasi (baza)")}</label>
                        <input value={commission} onChange={(e) => setCommission(e.target.value.replace(/[^0-9]/g, ""))}
                            inputMode="numeric" placeholder="500" className={`mt-1 ${inputCls}`} style={inputStyle} />
                    </div>
                    <div>
                        <label className={labelCls} style={{ color: AUS.muted }}>{tr("Sotilgan sana")}</label>
                        <input type="date" value={soldAt} onChange={(e) => setSoldAt(e.target.value)} className={`mt-1 ${inputCls}`} style={inputStyle} />
                    </div>
                    <div>
                        <label className={labelCls} style={{ color: AUS.muted }}>{tr("Mijoz rieltori (")}{pct(rates.buyer)})</label>
                        <div className="mt-1"><AusSelect value={buyerAgentId} onChange={setBuyerAgentId} options={buyerOpts} placeholder={tr("Xodim tanlang")} minWidth={0} /></div>
                    </div>
                    <div>
                        <label className={labelCls} style={{ color: AUS.muted }}>{tr("Uy rieltori (")}{pct(rates.lister)}{tr(", ixtiyoriy)")}</label>
                        <div className="mt-1"><AusSelect value={listerAgentId} onChange={setListerAgentId} options={listerOpts} minWidth={0} /></div>
                    </div>
                    <div className="sm:col-span-2">
                        <label className={labelCls} style={{ color: AUS.muted }}>{tr("Izoh (ixtiyoriy)")}</label>
                        <input value={note} onChange={(e) => setNote(e.target.value)} placeholder={tr("qo'shimcha izoh")} className={`mt-1 ${inputCls}`} style={inputStyle} />
                    </div>
                </div>

                <div className="mt-3 rounded-lg px-3 py-2 text-[12px] leading-relaxed" style={{ background: AUS.surface2, border: `1px solid ${AUS.border}`, color: AUS.ink2 }}>
                    <span style={{ color: AUS.muted }}>{tr("Taqsimot (taxminiy):")} </span>
                    {tr("Mijoz rieltori")} {formatAusPrice(buyerCut, currency)} {tr("· Uy rieltori")} {listerAgentId ? formatAusPrice(listerCut, currency) : "—"} {tr("· Taklif +")}{pct(rates.recruiter)} {formatAusPrice(recrCut, currency)} · AUS {formatAusPrice(ausCut, currency)}
                </div>

                {err && <div className="mt-2 text-[12px]" style={{ color: AUS.danger }}>{err}</div>}
                <button onClick={submit} disabled={busy || !saleAmount || !commission || !buyerAgentId}
                    className="mt-3 inline-flex items-center gap-2 rounded-lg px-4 py-2 text-[13px] font-semibold disabled:opacity-50"
                    style={{ background: AUS.bronze, color: AUS.onBronze }}>
                    {busy ? <Loader2 size={15} className="animate-spin" /> : <Save size={15} />} {tr("Saqlash")}
                </button>
            </div>
        </div>
    );
}
