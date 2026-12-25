"use client";

// Maosh (FAQAT admin): oylik to'lovlar ro'yxati + sozlama muharriri. "To'landi" — faqat belgi, pul o'tkazilmaydi.
import { useCallback, useEffect, useRef, useState } from "react";
import { useAusT } from "@/components/aus/use-aus-t";
import { AlertTriangle, CheckCircle2, Loader2, Save, Settings2, Wallet } from "lucide-react";
import { AUS } from "@/lib/aus-theme";
import { AusSelect, type AusOpt } from "@/components/aus/aus-ui";
import { formatAusPrice } from "@/lib/aus-currency";
import { toTashkent } from "@/lib/aus-date";
import type { PayConfig, PayoutRow } from "@/lib/aus-pay";

type Row = Omit<PayoutRow, "paidAt"> & { displayName: string; paidAt: string | null };
type Payouts = { period: string; rate: number; ended: boolean; rows: Row[] };

const MONTHS = ["Yanvar", "Fevral", "Mart", "Aprel", "May", "Iyun", "Iyul", "Avgust", "Sentabr", "Oktabr", "Noyabr", "Dekabr"];
const uzs = (n: number) => formatAusPrice(n, "UZS");

function monthOptions(): AusOpt[] {
    const now = toTashkent(new Date());
    return Array.from({ length: 12 }, (_, i) => {
        const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1));
        return { value: d.toISOString().slice(0, 7), label: `${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}` };
    });
}

function PayoutList({ refreshKey }: { refreshKey: number }) {
    const tr = useAusT();
    const [opts] = useState(monthOptions);
    const [month, setMonth] = useState(opts[0].value);
    const [data, setData] = useState<Payouts | null>(null);
    const [loading, setLoading] = useState(true);
    const [confirmUid, setConfirmUid] = useState<string | null>(null);
    const [busy, setBusy] = useState(false);
    const [err, setErr] = useState("");
    const reqId = useRef(0);

    const load = useCallback(async () => {
        const id = ++reqId.current;
        setLoading(true);
        try {
            const r = await fetch(`/api/aus/payouts?period=${month}`);
            if (!r.ok) throw new Error(String(r.status));
            const d = (await r.json()) as Payouts;
            if (id === reqId.current) setData(d);
        } catch {
            if (id === reqId.current) setData(null);
        } finally {
            if (id === reqId.current) setLoading(false);
        }
    }, [month]);

    useEffect(() => { load(); }, [load, refreshKey]);

    async function markPaid(uid: string) {
        setBusy(true);
        setErr("");
        try {
            const r = await fetch(`/api/aus/payouts/${encodeURIComponent(uid)}/mark-paid`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ periodKey: month, uid }),
            });
            if (!r.ok) {
                const d = (await r.json().catch(() => ({}))) as { error?: string };
                setErr(d.error === "already_paid" ? tr("Bu maosh allaqachon to'langan deb belgilangan.") : tr("Belgilab bo'lmadi. Qayta urinib ko'ring."));
            }
            setConfirmUid(null);
            await load();
        } catch {
            setErr(tr("Ulanishda xato."));
        } finally {
            setBusy(false);
        }
    }

    return (
        <div>
            <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-[12px]" style={{ color: AUS.muted }}>
                    {tr("Baza + komissiya ulushi + bonus, hammasi so'mda.")}{data && <> {tr("Kurs: $1 =")} {uzs(data.rate)}.</>}
                </p>
                <AusSelect value={month} onChange={(v) => { setMonth(v); setConfirmUid(null); setErr(""); }} options={opts.map((o) => ({ ...o, label: o.label.replace(/^\S+/, (m) => tr(m)) }))} minWidth={150} />
            </div>
            {err && <p role="alert" className="mt-2 text-[12px]" style={{ color: AUS.danger }}>{err}</p>}
            {loading && !data ? (
                <div className="flex justify-center py-10" style={{ color: AUS.muted }}><Loader2 size={20} className="animate-spin" /></div>
            ) : !data ? (
                <p className="py-10 text-center text-[13px]" style={{ color: AUS.muted }}>{tr("Maoshlarni yuklab bo'lmadi.")}</p>
            ) : (
                <div className="mt-3" style={{ opacity: loading ? 0.5 : 1 }}>
                    {data.rows.map((r, i) => (
                        <div key={r.uid} className="py-3" style={{ borderTop: i ? `1px solid ${AUS.border}` : "none" }}>
                            <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
                                <div className="min-w-0">
                                    <div className="text-[14px] font-semibold">{r.displayName}</div>
                                    <div className="mt-0.5 text-[12px] tabular-nums" style={{ color: AUS.muted }}>
                                        {tr("Baza")} {uzs(r.base)} {tr("· Komissiya")} {uzs(r.commission)} {tr("· Bonus")} {uzs(r.bonus)}
                                        {r.total < r.base + r.commission + r.bonus && tr(" · yillik limit qo'llangan")}
                                    </div>
                                </div>
                                <div className="flex items-center gap-3">
                                    <span className="text-[15px] font-semibold tabular-nums" style={{ color: AUS.bronzeDark }}>{uzs(r.total)}</span>
                                    {r.status === "PAID" ? (
                                        <span className="inline-flex items-center gap-1 text-[12px] font-medium" style={{ color: AUS.ok }}>
                                            <CheckCircle2 size={14} /> {tr("To'landi")}{r.paidAt && ` ${new Date(r.paidAt).toLocaleDateString("ru-RU")}`}
                                        </span>
                                    ) : r.total > 0 && confirmUid !== r.uid ? (
                                        <button onClick={() => setConfirmUid(r.uid)} disabled={loading || busy}
                                            className="rounded-lg px-3 py-1.5 text-[12px] font-medium disabled:opacity-50"
                                            style={{ background: AUS.surface2, border: `1px solid ${AUS.borderBrass}`, color: AUS.bronzeDark }}>
                                            {tr("To'landi")}
                                        </button>
                                    ) : null}
                                </div>
                            </div>
                            {r.lateCommission > 0 && (
                                <p className="mt-2 flex items-start gap-1.5 text-[12px]" style={{ color: AUS.warn }}>
                                    <AlertTriangle size={14} className="mt-px shrink-0" />
                                    {tr("To'langandan keyin shu oyga yana sotuv kiritilgan:")} {uzs(r.lateCommission)} {tr("ulush bu summaga kirmagan.")}
                                </p>
                            )}
                            {confirmUid === r.uid && r.status === "PENDING" && (
                                <div className="mt-2.5 rounded-lg px-3 py-2.5 text-[12px]" style={{ background: AUS.surface2, border: `1px solid ${AUS.border}`, color: AUS.ink2 }}>
                                    {!data.ended && (
                                        <p className="mb-1.5 flex items-start gap-1.5" style={{ color: AUS.warn }}>
                                            <AlertTriangle size={14} className="mt-px shrink-0" />
                                            {tr("Oy hali tugamagan. Shu oyning keyingi sotuvlari bu maoshga qo'shilmaydi.")}
                                        </p>
                                    )}
                                    <p>{uzs(r.total)} {tr("to'landi deb belgilanadi va summa qotib qoladi. Buni ortga qaytarib bo'lmaydi.")}</p>
                                    <div className="mt-2 flex gap-2">
                                        <button onClick={() => markPaid(r.uid)} disabled={busy}
                                            className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-semibold disabled:opacity-50" style={{ background: AUS.bronze, color: AUS.onBronze }}>
                                            {busy && <Loader2 size={13} className="animate-spin" />} {tr("Ha, to'landi")}
                                        </button>
                                        <button onClick={() => setConfirmUid(null)} disabled={busy} className="rounded-lg px-3 py-1.5" style={{ border: `1px solid ${AUS.border}` }}>{tr("Bekor")}</button>
                                    </div>
                                </div>
                            )}
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
}

const MONEY_FIELDS = [
    ["baseSalary", "Bazaviy oylik (so'm)"],
    ["bonus1", "1-o'rin bonusi (so'm)"],
    ["bonus2", "2-o'rin bonusi (so'm)"],
    ["bonus3", "3-o'rin bonusi (so'm)"],
    ["annualCap", "Yillik limit (so'm, bo'sh = yo'q)"],
] as const;
const RATE_FIELDS = [
    ["buyerRate", "Mijoz rieltori (%)"],
    ["listerRate", "Uy rieltori (%)"],
    ["recruiterRate", "Taklif qilgan (%)"],
] as const;
type Field = (typeof MONEY_FIELDS)[number][0] | (typeof RATE_FIELDS)[number][0];
type Form = Record<Field, string>;

const CFG_ERR: Record<string, string> = {
    money_invalid: "Summalardan biri noto'g'ri yoki bo'sh.",
    rate_invalid: "Stavkalar 0 dan 100% gacha bo'lishi kerak.",
    rate_sum_invalid: "Uchta stavka yig'indisi 100% dan oshmasin.",
    cap_invalid: "Yillik limit noto'g'ri.",
};

const digits = (n: number | null) => (n == null ? "" : String(n));
const group = (s: string) => s.replace(/\B(?=(\d{3})+(?!\d))/g, " ");
function toForm(c: PayConfig): Form {
    const pct = (n: number) => String(Math.round(n * 10000) / 100);
    return {
        baseSalary: digits(c.baseSalary), bonus1: digits(c.bonus1), bonus2: digits(c.bonus2), bonus3: digits(c.bonus3), annualCap: digits(c.annualCap),
        buyerRate: pct(c.buyerRate), listerRate: pct(c.listerRate), recruiterRate: pct(c.recruiterRate),
    };
}

function ConfigEditor({ onSaved }: { onSaved: () => void }) {
    const tr = useAusT();
    const [form, setForm] = useState<Form | null>(null);
    const [busy, setBusy] = useState(false);
    const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

    useEffect(() => {
        let alive = true;
        fetch("/api/aus/pay-config")
            .then((r) => (r.ok ? (r.json() as Promise<PayConfig>) : Promise.reject(new Error(String(r.status)))))
            .then((c) => { if (alive) setForm(toForm(c)); })
            .catch(() => { if (alive) setMsg({ ok: false, text: tr("Sozlamani yuklab bo'lmadi.") }); });
        return () => { alive = false; };
    }, [tr]);

    async function save() {
        if (!form) return;
        setBusy(true);
        setMsg(null);
        // Bo'sh maydon null ketadi — server rad etadi (jimgina 0 bo'lib saqlanmasin).
        const num = (s: string) => (s === "" ? null : Number(s));
        const rate = (s: string) => (s === "" ? null : Math.round(Number(s) * 100) / 10000);
        try {
            const r = await fetch("/api/aus/pay-config", {
                method: "PUT",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    baseSalary: num(form.baseSalary), bonus1: num(form.bonus1), bonus2: num(form.bonus2), bonus3: num(form.bonus3), annualCap: num(form.annualCap),
                    buyerRate: rate(form.buyerRate), listerRate: rate(form.listerRate), recruiterRate: rate(form.recruiterRate),
                    currency: "UZS", periodType: "MONTHLY",
                }),
            });
            const d = (await r.json().catch(() => ({}))) as PayConfig & { error?: string };
            if (r.ok) {
                setForm(toForm(d));
                setMsg({ ok: true, text: tr("Saqlandi.") });
                onSaved();
            } else setMsg({ ok: false, text: tr(CFG_ERR[d.error ?? ""] ?? "Saqlab bo'lmadi.") });
        } catch {
            setMsg({ ok: false, text: tr("Ulanishda xato.") });
        } finally {
            setBusy(false);
        }
    }

    const set = (k: Field, v: string) => { setForm((f) => (f ? { ...f, [k]: v } : f)); setMsg(null); };
    const field = (k: Field, label: string, value: string, clean: (v: string) => string, mode: "numeric" | "decimal") => (
        <label key={k} className="block text-[12px]" style={{ color: AUS.muted }}>
            {tr(label)}
            <input value={value} onChange={(e) => set(k, clean(e.target.value))} inputMode={mode}
                className="mt-1 w-full rounded-lg px-3 py-2 text-[13px] tabular-nums outline-none"
                style={{ background: AUS.surface2, border: `1px solid ${AUS.border}`, color: AUS.ink }} />
        </label>
    );

    return (
        <div>
            {form ? (
                <>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                        {RATE_FIELDS.map(([k, l]) => field(k, l, form[k], (v) => v.replace(",", ".").replace(/[^0-9.]/g, ""), "decimal"))}
                        {MONEY_FIELDS.map(([k, l]) => field(k, l, group(form[k]), (v) => v.replace(/\D/g, ""), "numeric"))}
                    </div>
                    <p className="mt-3 text-[12px]" style={{ color: AUS.muted }}>
                        {tr("Maosh oyma-oy hisoblanadi. Yangi stavka faqat keyingi kiritiladigan sotuvlarga ta'sir qiladi; to'langan maoshlar o'zgarmaydi.")}
                    </p>
                    <button onClick={save} disabled={busy}
                        className="mt-3 inline-flex items-center gap-2 rounded-lg px-4 py-2 text-[13px] font-semibold disabled:opacity-50"
                        style={{ background: AUS.bronze, color: AUS.onBronze }}>
                        {busy ? <Loader2 size={15} className="animate-spin" /> : <Save size={15} />} {tr("Saqlash")}
                    </button>
                </>
            ) : !msg && <div className="flex justify-center py-6" style={{ color: AUS.muted }}><Loader2 size={20} className="animate-spin" /></div>}
            {msg && <p role="status" className="mt-2 text-[12px]" style={{ color: msg.ok ? AUS.ok : AUS.danger }}>{msg.text}</p>}
        </div>
    );
}

export default function PayAdmin({ refreshKey, onConfigSaved }: { refreshKey: number; onConfigSaved: () => void }) {
    const tr = useAusT();
    const [showConfig, setShowConfig] = useState(false);
    return (
        <div className="mt-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-[15px] font-semibold">
                    <Wallet size={17} style={{ color: AUS.bronze }} /> {tr("Maoshlar")}
                    <span className="text-[12px] font-normal" style={{ color: AUS.muted }}>{tr("faqat admin ko'radi")}</span>
                </div>
                <button onClick={() => setShowConfig((v) => !v)} aria-expanded={showConfig}
                    className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-[13px] font-medium"
                    style={{ background: showConfig ? AUS.elevated : AUS.surface, border: `1px solid ${AUS.border}`, color: AUS.ink2 }}>
                    <Settings2 size={14} /> {tr("Sozlama")}
                </button>
            </div>
            {showConfig && (
                <div className="mt-3 rounded-xl p-4" style={{ background: AUS.surface, border: `1px solid ${AUS.border}` }}>
                    <ConfigEditor onSaved={onConfigSaved} />
                </div>
            )}
            <div className="mt-3 rounded-xl p-4" style={{ background: AUS.surface, border: `1px solid ${AUS.border}` }}>
                <PayoutList refreshKey={refreshKey} />
            </div>
        </div>
    );
}
