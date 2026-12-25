"use client";

// AUS Realtor — e'londa ikki amal: o'ziga saqlash (shaxsiy) va umumiy chiqitdonga tashlash (sabab majburiy).
import { useState } from "react";
import { useAusT } from "@/components/aus/use-aus-t";
import { Bookmark, Loader2, Trash2 } from "lucide-react";
import { AUS } from "@/lib/aus-theme";
import AusModal from "@/components/aus/aus-modal";

const REASONS = ["Uy sotilgan", "Egasi sotmayapti", "Telefon ishlamayapti", "Takroriy e'lon", "Ma'lumoti noto'g'ri"];

export default function AusListingActions({ listingId, saved: initial, onTrashed, onPhoto = false }: {
    listingId: string; saved: boolean; onTrashed: () => void; onPhoto?: boolean;
}) {
    const tr = useAusT();
    const [saved, setSaved] = useState(initial);
    const [busy, setBusy] = useState(false);
    const [open, setOpen] = useState(false);

    async function toggleSave() {
        const next = !saved;
        setSaved(next); setBusy(true);
        try {
            const r = await fetch("/api/aus/saved", {
                method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ listingId, saved: next }),
            });
            if (!r.ok) setSaved(!next);
        } catch {
            setSaved(!next);
        } finally {
            setBusy(false);
        }
    }

    const cls = "inline-flex h-9 w-9 items-center justify-center rounded-full";
    const base = onPhoto
        ? { background: "rgba(14,22,19,0.72)", color: "#fff", backdropFilter: "blur(6px)" }
        : { background: AUS.surface2, color: AUS.ink2, border: `1px solid ${AUS.border}` };
    return (
        <>
            <div className="flex items-center gap-1.5">
                <button type="button" onClick={toggleSave} disabled={busy} aria-pressed={saved} className={`${cls} hover:brightness-125`}
                    aria-label={saved ? tr("Saqlanganlardan olish") : tr("Saqlab qo'yish")} title={saved ? tr("Saqlanganlardan olish") : tr("Saqlab qo'yish")}
                    style={saved ? { ...base, color: onPhoto ? "#F0CF8A" : AUS.bronzeDark } : base}>
                    <Bookmark key={String(saved)} size={17} className={saved ? "aus-mark" : ""} fill={saved ? "currentColor" : "none"} />
                </button>
                <button type="button" onClick={() => setOpen(true)} aria-label={tr("Chiqitdonga tashlash")} title={tr("Chiqitdonga tashlash")} className={`${cls} hover:brightness-125`} style={base}>
                    <Trash2 size={16} />
                </button>
            </div>
            {open && <TrashDialog listingId={listingId} onClose={() => setOpen(false)} onDone={() => { setOpen(false); onTrashed(); }} />}
        </>
    );
}

function TrashDialog({ listingId, onClose, onDone }: { listingId: string; onClose: () => void; onDone: () => void }) {
    const tr = useAusT();
    const [reason, setReason] = useState("");
    const [busy, setBusy] = useState(false);
    const [err, setErr] = useState("");
    const ok = reason.trim().length >= 3;

    async function submit() {
        if (!ok || busy) return;
        setBusy(true); setErr("");
        try {
            const r = await fetch("/api/aus/trash", {
                method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ listingId, reason }),
            });
            const d = (await r.json().catch(() => ({}))) as { error?: string };
            if (r.ok || d.error === "already_trashed") { onDone(); return; }
            setErr(tr("Chiqitdonga tashlab bo'lmadi."));
        } catch {
            setErr(tr("Ulanishda xato."));
        }
        setBusy(false);
    }

    return (
        <AusModal title={tr("Chiqitdonga tashlash")} onClose={onClose}>
            <p className="mt-1.5 text-[13px]" style={{ color: AUS.muted }}>
                {tr("E'lon hamma xodimning ro'yxatidan yo'qoladi va 90 kundan keyin butunlay o'chadi. Uni faqat administrator qaytara oladi.")}
            </p>
            <div className="mt-4 text-[12px] font-semibold" style={{ color: AUS.muted }}>{tr("Sababi (majburiy)")}</div>
            <div className="mt-2 flex flex-wrap gap-1.5">
                {REASONS.map((r) => (
                    <button key={r} type="button" onClick={() => setReason(tr(r))} className="rounded-full px-3 py-1.5 text-[12.5px]"
                        style={reason === tr(r) ? { background: AUS.bronzeSoft, color: AUS.bronzeDark, border: `1px solid ${AUS.bronze}` } : { background: AUS.surface2, color: AUS.ink2, border: `1px solid ${AUS.border}` }}>
                        {tr(r)}
                    </button>
                ))}
            </div>
            <textarea value={reason} onChange={(e) => setReason(e.target.value)} maxLength={300} rows={3} placeholder={tr("Nega tashlayapsiz?")} aria-label={tr("Sababi")}
                className="mt-2.5 w-full resize-none rounded-lg px-3 py-2 text-[13px] outline-none" style={{ background: AUS.surface2, border: `1px solid ${AUS.border}`, color: AUS.ink }} />
            {err && <p className="mt-1 text-[12px]" style={{ color: AUS.danger }}>{err}</p>}
            <div className="mt-3 flex justify-end gap-2">
                <button type="button" onClick={onClose} className="rounded-lg px-4 py-2 text-[13px] font-medium" style={{ color: AUS.ink2, border: `1px solid ${AUS.border}` }}>{tr("Bekor qilish")}</button>
                <button type="button" onClick={submit} disabled={!ok || busy} className="inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-[13px] font-semibold disabled:opacity-50" style={{ background: "#C6432C", color: "#fff" }}>
                    {busy ? <Loader2 size={15} className="animate-spin" /> : <Trash2 size={15} />} {tr("Tashlash")}
                </button>
            </div>
        </AusModal>
    );
}
