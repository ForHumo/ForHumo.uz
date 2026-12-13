"use client";

import { useEffect, useMemo, useState } from "react";
import { Link } from "@/i18n/routing";
import { ArrowLeft, ChevronLeft, ChevronRight, MapPin, Check, Loader2, ExternalLink } from "lucide-react";
import { AUS, AUS_FONT_DISPLAY, AUS_LOGO_SRC } from "@/lib/aus-theme";
import { type AusListingDTO, formatRealtorPrice } from "@/lib/aus-listings";
import PhoneCopy from "@/components/aus/phone-copy";
import AusSendPanel from "@/components/aus/aus-send-panel";

export default function AusListingDetail({ id }: { id: string }) {
    const [listing, setListing] = useState<AusListingDTO | null>(null);
    const [state, setState] = useState<"loading" | "ok" | "notfound">("loading");
    const [view, setView] = useState(0);
    const [selected, setSelected] = useState<Set<number>>(new Set());

    useEffect(() => {
        let alive = true;
        (async () => {
            try {
                const r = await fetch(`/api/aus/listings/${id}`);
                if (!r.ok) { if (alive) setState("notfound"); return; }
                const d = (await r.json()) as { listing: AusListingDTO };
                if (!alive) return;
                setListing(d.listing);
                setSelected(new Set(d.listing.photos.map((_, i) => i)));
                setState("ok");
            } catch {
                if (alive) setState("notfound");
            }
        })();
        return () => { alive = false; };
    }, [id]);

    const selectedPhotos = useMemo(() => [...selected].sort((a, b) => a - b), [selected]);

    if (state === "loading") {
        return <div className="flex items-center justify-center py-28" style={{ color: AUS.muted }}><Loader2 size={24} className="animate-spin" /></div>;
    }
    if (state === "notfound" || !listing) {
        return (
            <div className="mx-auto max-w-[700px] px-4 py-20 text-center">
                <p className="text-[15px]" style={{ color: AUS.muted }}>E&apos;lon topilmadi.</p>
                <Link href="/aus" className="mt-3 inline-flex items-center gap-1 text-[14px] font-medium" style={{ color: AUS.bronzeDark }}>
                    <ArrowLeft size={15} /> Uylarga qaytish
                </Link>
            </div>
        );
    }

    const l = listing;
    const isRent = l.dealType === "RENT";
    const photos = l.photos;
    const hasPhotos = photos.length > 0;

    function toggleSelect(i: number) {
        setSelected((prev) => {
            const next = new Set(prev);
            if (next.has(i)) next.delete(i); else next.add(i);
            return next;
        });
    }

    const specs = [
        { k: "Xonalar", v: l.rooms != null ? String(l.rooms) : "—" },
        { k: "Maydon", v: l.areaM2 != null ? `${l.areaM2} m²` : "—" },
        { k: "Qavat", v: l.floor || "—" },
        { k: "Holati", v: l.condition || "—" },
    ];

    return (
        <div className="mx-auto max-w-[1180px] px-4 py-5 sm:px-6">
            <Link href="/aus" className="inline-flex items-center gap-1.5 text-[13px] font-medium" style={{ color: AUS.muted }}>
                <ArrowLeft size={15} /> Uylar
            </Link>

            <div className="mt-3 grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_360px]">
                {/* LEFT */}
                <div className="flex flex-col gap-4">
                    {/* gallery */}
                    <div className="overflow-hidden rounded-xl" style={{ background: AUS.surface, border: `1px solid ${AUS.border}` }}>
                        <div className="relative aspect-[4/3] w-full" style={{ background: AUS.surface2 }}>
                            {hasPhotos ? (
                                <>
                                    {/* eslint-disable-next-line @next/next/no-img-element */}
                                    <img src={photos[view]} alt="" className="h-full w-full object-cover" />
                                    <div aria-hidden className="pointer-events-none absolute inset-0" style={{ backgroundImage: `url(${AUS_LOGO_SRC})`, backgroundRepeat: "repeat", backgroundSize: "110px", opacity: 0.12 }} />
                                    <span className="absolute right-3 top-3 rounded-md px-2 py-0.5 text-[12px] font-medium" style={{ background: "rgba(23,24,28,0.7)", color: "#fff" }}>{view + 1}/{photos.length}</span>
                                    {photos.length > 1 && (
                                        <>
                                            <button onClick={() => setView((v) => (v - 1 + photos.length) % photos.length)} aria-label="Oldingi"
                                                className="absolute left-2 top-1/2 -translate-y-1/2 rounded-full p-1.5" style={{ background: "rgba(255,255,255,0.85)" }}><ChevronLeft size={18} /></button>
                                            <button onClick={() => setView((v) => (v + 1) % photos.length)} aria-label="Keyingi"
                                                className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full p-1.5" style={{ background: "rgba(255,255,255,0.85)" }}><ChevronRight size={18} /></button>
                                        </>
                                    )}
                                </>
                            ) : (
                                <div className="flex h-full w-full flex-col items-center justify-center gap-1" style={{ color: AUS.muted }}>
                                    <MapPin size={26} /><span className="text-[13px]">Rasm yo&apos;q</span>
                                </div>
                            )}
                        </div>
                        {hasPhotos && (
                            <div className="flex gap-2 overflow-x-auto p-2.5">
                                {photos.map((p, i) => {
                                    const sel = selected.has(i);
                                    return (
                                        <div key={i} className="relative h-16 w-20 shrink-0 overflow-hidden rounded-md" style={{ outline: i === view ? `2px solid ${AUS.bronze}` : "none" }}>
                                            {/* eslint-disable-next-line @next/next/no-img-element */}
                                            <img src={p} alt="" className="h-full w-full cursor-pointer object-cover" onClick={() => setView(i)} />
                                            <button onClick={() => toggleSelect(i)} aria-label={sel ? "Tanlovdan olish" : "Tanlash"}
                                                className="absolute right-1 top-1 flex h-4 w-4 items-center justify-center rounded"
                                                style={{ background: sel ? AUS.bronze : "rgba(255,255,255,0.85)", border: sel ? "none" : `1px solid ${AUS.borderStrong}` }}>
                                                {sel && <Check size={11} color="#fff" />}
                                            </button>
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </div>

                    {/* info */}
                    <div className="rounded-xl p-4" style={{ background: AUS.surface, border: `1px solid ${AUS.border}` }}>
                        <div className="flex items-center justify-between gap-2">
                            <div className="flex items-baseline gap-2">
                                <span className="text-[24px] font-semibold tabular-nums" style={{ fontFamily: AUS_FONT_DISPLAY }}>{formatRealtorPrice(l.price, l.currency)}</span>
                                {l.prevPrice != null && l.price != null && l.prevPrice > l.price && (
                                    <span className="text-[14px] line-through" style={{ color: AUS.muted }}>{formatRealtorPrice(l.prevPrice, l.currency)}</span>
                                )}
                            </div>
                            <span className="shrink-0 rounded-md px-2 py-0.5 text-[12px] font-semibold" style={{ background: isRent ? `${AUS.rent}1a` : `${AUS.sale}1a`, color: isRent ? AUS.rent : AUS.sale }}>{isRent ? "Ijara" : "Sotuv"}</span>
                        </div>
                        <div className="mt-1 flex items-start gap-1 text-[13px]" style={{ color: AUS.muted }}>
                            <MapPin size={14} style={{ marginTop: 2, flexShrink: 0 }} />
                            <span>{[l.district, l.addressText].filter(Boolean).join(", ") || "Manzil ko'rsatilmagan"}</span>
                        </div>

                        <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
                            {specs.map((s) => (
                                <div key={s.k} className="rounded-lg p-2.5" style={{ background: AUS.surface2, border: `1px solid ${AUS.border}` }}>
                                    <div className="text-[11px]" style={{ color: AUS.muted }}>{s.k}</div>
                                    <div className="mt-0.5 text-[14px] font-medium">{s.v}</div>
                                </div>
                            ))}
                        </div>

                        {l.description && (
                            <div className="mt-4">
                                <div className="text-[12px] font-semibold uppercase tracking-wide" style={{ color: AUS.muted }}>Tavsif</div>
                                <p className="mt-1 whitespace-pre-line text-[14px] leading-relaxed" style={{ color: AUS.ink2 }}>{l.description}</p>
                            </div>
                        )}

                        <div className="mt-4 flex items-center justify-between gap-2 rounded-lg p-3" style={{ background: AUS.surface2, border: `1px solid ${AUS.border}` }}>
                            <div>
                                <div className="text-[13px] font-medium">{l.sellerName || "Egasi"}</div>
                                {l.phone ? <div className="mt-0.5"><PhoneCopy phone={l.phone} /></div> : <div className="text-[12px]" style={{ color: AUS.muted }}>Telefon yo&apos;q</div>}
                            </div>
                            <span className="text-[12px]" style={{ color: AUS.muted }}>{l.propertyType || ""}</span>
                        </div>
                    </div>

                    {/* map */}
                    {l.lat != null && l.lng != null && (
                        <div className="rounded-xl p-4" style={{ background: AUS.surface, border: `1px solid ${AUS.border}` }}>
                            <div className="flex items-center justify-between">
                                <div className="flex items-center gap-2 text-[14px] font-medium"><MapPin size={16} style={{ color: AUS.bronze }} /> Joylashuv</div>
                                <a href={`https://www.google.com/maps?q=${l.lat},${l.lng}`} target="_blank" rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1 text-[13px] font-medium" style={{ color: AUS.bronzeDark }}>
                                    Google Maps <ExternalLink size={13} />
                                </a>
                            </div>
                        </div>
                    )}
                </div>

                {/* RIGHT — send panel */}
                <div className="lg:sticky lg:top-5 lg:self-start">
                    <AusSendPanel listing={l} selectedPhotos={selectedPhotos} />
                </div>
            </div>
        </div>
    );
}
