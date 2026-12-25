"use client";

import { useEffect, useState } from "react";
import { useAusT } from "@/components/aus/use-aus-t";
import { Loader2, Check, AlertCircle, Image as ImageIcon, MapPin, FileText, Phone } from "lucide-react";
import { ausJson } from "@/components/aus/aus-fetch";
import { AUS, AUS_LOGO_SRC } from "@/lib/aus-theme";
import { type AusListingDTO } from "@/lib/aus-listings";
import { AusSelect, AusSwitch, type AusOpt } from "@/components/aus/aus-ui";

type Recipient = { key: string; label: string; sub?: string };
type SendFields = { photos: boolean; location: boolean; full: boolean; phone: boolean };

export default function AusSendPanel({ listing, selectedPhotos }: { listing: AusListingDTO; selectedPhotos: number[] }) {
    const tr = useAusT();
    const hasPhotos = listing.photos.length > 0;
    const hasLoc = listing.lat != null && listing.lng != null;
    const hasPhone = !!listing.phone;

    const [fields, setFields] = useState<SendFields>({ photos: hasPhotos, location: hasLoc, full: true, phone: false });
    const [recipients, setRecipients] = useState<Recipient[]>([]);
    const [recipientKey, setRecipientKey] = useState("");
    const [loadingRec, setLoadingRec] = useState(true);
    const [recFailed, setRecFailed] = useState(false);
    const [sending, setSending] = useState(false);
    const [result, setResult] = useState<{ ok: boolean; msg: string } | null>(null);

    useEffect(() => {
        let alive = true;
        (async () => {
            try {
                const d = await ausJson<{ items: Recipient[] }>("/api/aus/recipients");
                if (alive) setRecipients(d.items ?? []);
            } catch {
                if (alive) setRecFailed(true);
            } finally {
                if (alive) setLoadingRec(false);
            }
        })();
        return () => { alive = false; };
    }, []);

    const recipientOpts: AusOpt[] = recipients.map((r) => ({ value: r.key, label: r.sub ? `${r.label} · ${r.sub}` : r.label }));
    const photoCount = fields.photos ? selectedPhotos.length : 0;

    const nothingSelected = !fields.photos && !fields.location && !fields.full && !fields.phone;
    const canSend = !!recipientKey && !nothingSelected && !sending;

    async function send() {
        if (!canSend) return;
        setSending(true);
        setResult(null);
        try {
            const r = await fetch("/api/aus/send", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    listingId: listing.id,
                    fields,
                    photoIndexes: fields.photos ? selectedPhotos : [],
                    recipientKey,
                }),
            });
            const d = (await r.json().catch(() => ({}))) as { ok?: boolean; error?: string };
            if (r.ok && d.ok) {
                setResult({ ok: true, msg: tr("Botda yuborildi.") });
            } else {
                setResult({ ok: false, msg: d.error === "recipient_invalid" ? tr("Qabul qiluvchi botni ochmagan.") : tr("Yuborishda xato.") });
            }
        } catch {
            setResult({ ok: false, msg: tr("Ulanishda xato.") });
        } finally {
            setSending(false);
        }
    }

    return (
        <div className="rounded-xl" style={{ background: AUS.surface, border: `1px solid ${AUS.border}` }}>
            <div className="flex items-center gap-2 px-4 py-3" style={{ borderBottom: `1px solid ${AUS.border}` }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/aus/telegram.png" alt="" width={22} height={22} style={{ objectFit: "contain" }} onError={(e) => { (e.currentTarget.style.display = "none"); }} />
                <span className="text-[14px] font-semibold">{tr("Botda yuborish")}</span>
            </div>

            <div className="p-4">
                <div className="text-[12px] font-semibold" style={{ color: AUS.muted }}>{tr("Nimalarni yuborish")}</div>
                <div className="mt-2 flex flex-col gap-1.5">
                    <Toggle icon={<ImageIcon size={15} />} label={tr("Rasmlar{0}", hasPhotos ? ` (${photoCount}/${listing.photos.length})` : "")}
                        on={fields.photos} disabled={!hasPhotos} onToggle={() => setFields((f) => ({ ...f, photos: !f.photos }))} />
                    <Toggle icon={<MapPin size={15} />} label={tr("Joylashuv")} on={fields.location} disabled={!hasLoc}
                        onToggle={() => setFields((f) => ({ ...f, location: !f.location }))} />
                    <Toggle icon={<FileText size={15} />} label={tr("To'liq ma'lumot")} on={fields.full}
                        onToggle={() => setFields((f) => ({ ...f, full: !f.full }))} />
                    <Toggle icon={<Phone size={15} />} label={tr("Egasi telefoni")} on={fields.phone} disabled={!hasPhone}
                        onToggle={() => setFields((f) => ({ ...f, phone: !f.phone }))} />
                </div>

                <div className="mt-4 text-[12px] font-semibold" style={{ color: AUS.muted }}>{tr("Kimga")}</div>
                <div className="mt-2">
                    {loadingRec ? (
                        <div className="flex items-center gap-2 text-[13px]" style={{ color: AUS.muted }}><Loader2 size={14} className="animate-spin" /> {tr("Yuklanmoqda…")}</div>
                    ) : recFailed ? (
                        <div className="text-[12px]" style={{ color: AUS.danger }}>{tr("Ro'yxatni yuklab bo'lmadi.")}</div>
                    ) : recipients.length === 0 ? (
                        <div className="text-[12px]" style={{ color: AUS.muted }}>{tr("Qabul qiluvchi yo'q. Mijoz yoki ishchi botni ochishi kerak.")}</div>
                    ) : (
                        <AusSelect value={recipientKey} onChange={setRecipientKey} options={recipientOpts} placeholder={tr("Qabul qiluvchini tanlang")} minWidth={0} />
                    )}
                </div>

                {result && (
                    <div className="mt-3 flex items-center gap-2 rounded-lg px-3 py-2 text-[13px]"
                        style={result.ok
                            ? { background: "rgba(60,179,126,0.14)", color: AUS.sale }
                            : { background: AUS.dangerSoft, color: AUS.danger }}>
                        {result.ok ? <Check size={15} /> : <AlertCircle size={15} />} {result.msg}
                    </div>
                )}

                <button onClick={send} disabled={!canSend}
                    className="aus-sheen mt-4 flex w-full items-center justify-center gap-2 rounded-xl py-3 text-[15px] font-semibold transition hover:brightness-110 disabled:opacity-50"
                    style={{ background: AUS.bronze, color: AUS.onBronze }}>
                    {sending ? <Loader2 size={17} className="animate-spin" /> : <>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src="/aus/telegram-dark.png" alt="" width={20} height={20} style={{ objectFit: "contain" }} /> {tr("Botda yuborish")}
                    </>}
                </button>
                {nothingSelected && <p className="mt-2 text-center text-[12px]" style={{ color: AUS.muted }}>{tr("Kamida bitta narsani tanlang.")}</p>}
            </div>
        </div>
    );
}

function Toggle({ icon, label, on, disabled, onToggle }: { icon: React.ReactNode; label: string; on: boolean; disabled?: boolean; onToggle: () => void }) {
    return (
        <button type="button" onClick={onToggle} disabled={disabled}
            className="flex items-center justify-between rounded-lg px-3 py-2 text-[13px] transition disabled:opacity-40"
            style={{ background: on ? AUS.bronzeSoft : AUS.surface2, border: `1px solid ${on ? AUS.bronze : AUS.border}` }}>
            <span className="flex items-center gap-2" style={{ color: on ? AUS.bronzeDark : AUS.ink2 }}>{icon}{label}</span>
            <AusSwitch on={on} asChild />
        </button>
    );
}
