"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useAusT } from "@/components/aus/use-aus-t";
import { Link, useRouter } from "@/i18n/routing";
import { ArrowLeft, ChevronLeft, ChevronRight, MapPin, Check, Loader2, ExternalLink, Maximize2, Trash2, X, Users } from "lucide-react";
import { AUS, AUS_FONT_DISPLAY, AUS_LOGO_SRC } from "@/lib/aus-theme";
import { type AusListingDTO } from "@/lib/aus-listings";
import { useAusCurrency } from "@/components/aus/use-aus-currency";
import { listingGeo, geoWithJitter, districtCentroid } from "@/lib/aus-geo";
import { areaText } from "@/lib/aus-area";
import { formatListedDate } from "@/lib/aus-date";
import { AusHttpError, ausJson } from "@/components/aus/aus-fetch";
import { AusLoadError } from "@/components/aus/aus-states";
import AusListingActions from "@/components/aus/aus-listing-actions";
import PhoneCopy from "@/components/aus/phone-copy";
import AusSendPanel from "@/components/aus/aus-send-panel";
import AusMap, { type AusMarker } from "@/components/aus/aus-map";

type TrashInfo = { reason: string; byName: string; trashedAt: string };
type AreaBuyer = {
    id: string; name: string | null; phone: string | null; district: string | null; addressText: string | null;
    budgetMin: number | null; budgetMax: number | null; currency: string | null; rooms: number | null; dealType: string;
};

export default function AusListingDetail({ id }: { id: string }) {
    const tr = useAusT();
    const [listing, setListing] = useState<AusListingDTO | null>(null);
    const [areaBuyers, setAreaBuyers] = useState<AreaBuyer[]>([]);
    const [state, setState] = useState<"loading" | "ok" | "notfound" | "error">("loading");
    const [view, setView] = useState(0);
    const [selected, setSelected] = useState<Set<number>>(new Set());
    const [trash, setTrash] = useState<TrashInfo | null>(null);
    const router = useRouter();
    const [zoom, setZoom] = useState(false);
    const [activeBuyer, setActiveBuyer] = useState<AreaBuyer | null>(null);
    const { fmt } = useAusCurrency();
    const touchX = useRef<number | null>(null);

    useEffect(() => {
        let alive = true;
        (async () => {
            try {
                const d = await ausJson<{ listing: AusListingDTO; areaBuyers?: AreaBuyer[]; trash?: TrashInfo | null }>(`/api/aus/listings/${id}`);
                if (!alive) return;
                setListing(d.listing);
                setTrash(d.trash ?? null);
                setAreaBuyers(d.areaBuyers ?? []);
                setSelected(new Set(d.listing.photos.map((_, i) => i)));
                setState("ok");
            } catch (e) {
                if (alive) setState(e instanceof AusHttpError && e.status === 404 ? "notfound" : "error");
            }
        })();
        return () => { alive = false; };
    }, [id]);

    const selectedPhotos = useMemo(() => [...selected].sort((a, b) => a - b), [selected]);
    const photos = listing?.photos ?? [];

    const next = () => setView((v) => (v + 1) % Math.max(1, photos.length));
    const prev = () => setView((v) => (v - 1 + Math.max(1, photos.length)) % Math.max(1, photos.length));

    function onTouchStart(e: React.TouchEvent) { touchX.current = e.touches[0].clientX; }
    function onTouchEnd(e: React.TouchEvent) {
        if (touchX.current == null || photos.length < 2) return;
        const dx = e.changedTouches[0].clientX - touchX.current;
        touchX.current = null;
        if (Math.abs(dx) > 40) (dx < 0 ? next : prev)();
    }

    // Klaviatura — lightbox ochiqligida
    useEffect(() => {
        if (!zoom) return;
        const h = (e: KeyboardEvent) => {
            if (e.key === "Escape") setZoom(false);
            else if (e.key === "ArrowRight") next();
            else if (e.key === "ArrowLeft") prev();
        };
        window.addEventListener("keydown", h);
        return () => window.removeEventListener("keydown", h);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [zoom, photos.length]);

    const l = listing;

    // Xarita nuqtalari
    const houseGeo = l ? listingGeo(l) : null;
    const markers: AusMarker[] = useMemo(() => {
        const out: AusMarker[] = [];
        if (houseGeo && l) out.push({ id: "house", lat: houseGeo.lat, lng: houseGeo.lng, kind: houseGeo.level === "exact" ? "house" : "house-dim", title: fmt(l.price, l.currency) });
        for (const b of areaBuyers) {
            const c = districtCentroid(b.district) ?? districtCentroid(b.addressText);
            if (!c) continue;
            const p = geoWithJitter(b.id, { lat: c.lat, lng: c.lng, level: "district" });
            out.push({ id: `b-${b.id}`, lat: p.lat, lng: p.lng, kind: "buyer", title: b.name || tr("Mijoz"), onClick: () => setActiveBuyer(b) });
        }
        return out;
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [houseGeo?.lat, houseGeo?.lng, areaBuyers, l?.price, l?.currency, fmt]);

    if (state === "loading") {
        return <div className="flex items-center justify-center py-28" style={{ color: AUS.muted }}><Loader2 size={24} className="animate-spin" /></div>;
    }
    if (state === "error") return <AusLoadError />;
    if (state === "notfound" || !l) {
        return (
            <div className="mx-auto max-w-[700px] px-4 py-20 text-center">
                <p className="text-[15px]" style={{ color: AUS.muted }}>{tr("E'lon topilmadi.")}</p>
                <Link href="/aus" className="mt-3 inline-flex items-center gap-1 text-[14px] font-medium" style={{ color: AUS.bronzeDark }}>
                    <ArrowLeft size={15} /> {tr("Uylarga qaytish")}
                </Link>
            </div>
        );
    }

    const isRent = l.dealType === "RENT";
    const hasPhotos = photos.length > 0;

    function toggleSelect(i: number) {
        setSelected((prev) => {
            const nx = new Set(prev);
            if (nx.has(i)) nx.delete(i); else nx.add(i);
            return nx;
        });
    }

    const specs = [
        { k: tr("Xonalar"), v: l.rooms != null ? String(l.rooms) : "—" },
        { k: tr("Maydon"), v: areaText(l, tr("sotix")) ?? "—" },
        { k: tr("Qavat"), v: l.floor || "—" },
        { k: tr("Holati"), v: l.condition || "—" },
        { k: tr("Uy turi"), v: l.propertyType ? tr(l.propertyType) : "—" },
        { k: tr("E'lon sanasi"), v: formatListedDate(l.listedAt)?.date ?? "—" },
    ];

    return (
        <div className="mx-auto max-w-[1180px] px-4 py-5 sm:px-6">
            <div className="flex items-center justify-between gap-3">
                <Link href="/aus" className="inline-flex items-center gap-1.5 text-[13px] font-medium" style={{ color: AUS.muted }}>
                    <ArrowLeft size={15} /> {tr("Uylar")}
                </Link>
                {!trash && <AusListingActions listingId={l.id} saved={l.saved} onTrashed={() => router.push("/aus")} />}
            </div>
            {trash && (
                <div className="aus-rise mt-3 flex items-start gap-2 rounded-xl px-4 py-3 text-[13px]" style={{ background: AUS.dangerSoft, color: AUS.danger }}>
                    <Trash2 size={16} className="mt-0.5 shrink-0" />
                    <span>{tr("Bu uy chiqitdonda. Sabab:")} {tr(trash.reason)} (@{trash.byName}, {formatListedDate(trash.trashedAt)?.date})</span>
                </div>
            )}

            <div className="mt-3 grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_360px]">
                {/* LEFT */}
                <div className="flex flex-col gap-4">
                    {/* gallery */}
                    <div className="overflow-hidden rounded-xl" style={{ background: AUS.surface, border: `1px solid ${AUS.border}` }}>
                        <div className="relative aspect-[4/3] w-full select-none" style={{ background: AUS.surface2 }} onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
                            {hasPhotos ? (
                                <>
                                    {/* eslint-disable-next-line @next/next/no-img-element */}
                                    <img src={photos[view]} alt="" className="h-full w-full cursor-zoom-in object-cover" onClick={() => setZoom(true)} />
                                    <div aria-hidden className="pointer-events-none absolute inset-0" style={{ backgroundImage: `url(${AUS_LOGO_SRC})`, backgroundRepeat: "repeat", backgroundSize: "110px", opacity: 0.12 }} />
                                    <span className="absolute right-3 top-3 rounded-md px-2 py-0.5 text-[12px] font-medium" style={{ background: "rgba(23,24,28,0.7)", color: "#fff" }}>{view + 1}/{photos.length}</span>
                                    <button onClick={() => setZoom(true)} aria-label={tr("Kattalashtirish")} className="absolute left-3 top-3 rounded-md p-1.5" style={{ background: "rgba(23,24,28,0.6)", color: "#fff" }}><Maximize2 size={15} /></button>
                                    {photos.length > 1 && (
                                        <>
                                            <button onClick={prev} aria-label={tr("Oldingi")} className="absolute left-2 top-1/2 -translate-y-1/2 rounded-full p-1.5" style={{ background: "rgba(0,0,0,0.5)", color: "#fff" }}><ChevronLeft size={18} /></button>
                                            <button onClick={next} aria-label={tr("Keyingi")} className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full p-1.5" style={{ background: "rgba(0,0,0,0.5)", color: "#fff" }}><ChevronRight size={18} /></button>
                                        </>
                                    )}
                                </>
                            ) : (
                                <div className="flex h-full w-full flex-col items-center justify-center gap-1" style={{ color: AUS.muted }}>
                                    <MapPin size={26} /><span className="text-[13px]">{tr("Rasm yo'q")}</span>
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
                                            <button onClick={() => toggleSelect(i)} aria-label={sel ? tr("Tanlovdan olish") : tr("Tanlash")}
                                                className="absolute right-1 top-1 flex h-4 w-4 items-center justify-center rounded"
                                                style={{ background: sel ? AUS.bronze : "rgba(0,0,0,0.55)", border: sel ? "none" : `1px solid rgba(255,255,255,0.5)` }}>
                                                {sel && <Check size={11} color={AUS.onBronze} />}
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
                                <span className="text-[24px] font-semibold tabular-nums" style={{ fontFamily: AUS_FONT_DISPLAY }}>{fmt(l.price, l.currency)}</span>
                                {l.prevPrice != null && l.price != null && l.prevPrice > l.price && (
                                    <span className="text-[14px] line-through" style={{ color: AUS.muted }}>{fmt(l.prevPrice, l.currency)}</span>
                                )}
                            </div>
                            <span className="shrink-0 rounded-md px-2 py-0.5 text-[12px] font-semibold" style={{ background: isRent ? AUS.rentSoft : AUS.saleSoft, color: isRent ? AUS.rent : AUS.sale }}>{isRent ? tr("Ijara") : tr("Sotuv")}</span>
                        </div>
                        <div className="mt-1 flex items-start gap-1 text-[13px]" style={{ color: AUS.muted }}>
                            <MapPin size={14} style={{ marginTop: 2, flexShrink: 0 }} />
                            <span>{[l.district, l.addressText].filter(Boolean).join(", ") || tr("Manzil ko'rsatilmagan")}</span>
                        </div>

                        <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3">
                            {specs.map((s) => (
                                <div key={s.k} className="rounded-lg p-2.5" style={{ background: AUS.surface2, border: `1px solid ${AUS.border}` }}>
                                    <div className="text-[11px]" style={{ color: AUS.muted }}>{s.k}</div>
                                    <div className="mt-0.5 text-[14px] font-medium">{s.v}</div>
                                </div>
                            ))}
                        </div>

                        {l.description && (
                            <div className="mt-4">
                                <div className="text-[12px] font-semibold" style={{ color: AUS.muted }}>{tr("Tavsif")}</div>
                                <p className="mt-1 whitespace-pre-line text-[14px] leading-relaxed" style={{ color: AUS.ink2 }}>{l.description}</p>
                            </div>
                        )}

                        <div className="mt-4 flex items-center justify-between gap-2 rounded-lg p-3" style={{ background: AUS.surface2, border: `1px solid ${AUS.border}` }}>
                            <div>
                                <div className="text-[13px] font-medium">{l.sellerName || tr("Egasi")}</div>
                                {l.phone ? <div className="mt-0.5"><PhoneCopy phone={l.phone} /></div> : <div className="text-[12px]" style={{ color: AUS.muted }}>{tr("Telefon yo'q")}</div>}
                            </div>
                            <span className="text-[12px]" style={{ color: AUS.muted }}>{l.propertyType ? tr(l.propertyType) : ""}</span>
                        </div>
                    </div>

                    {/* map */}
                    <div className="rounded-xl p-4" style={{ background: AUS.surface, border: `1px solid ${AUS.border}` }}>
                        <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2 text-[14px] font-medium"><MapPin size={16} style={{ color: AUS.bronze }} /> {tr("Joylashuv")}</div>
                            {houseGeo && (
                                <a href={`https://www.google.com/maps?q=${houseGeo.lat},${houseGeo.lng}`} target="_blank" rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1 text-[13px] font-medium" style={{ color: AUS.bronzeDark }}>
                                    Google Maps <ExternalLink size={13} />
                                </a>
                            )}
                        </div>
                        {houseGeo ? (
                            <>
                                <div className="mt-3">
                                    <AusMap markers={markers} center={{ lat: houseGeo.lat, lng: houseGeo.lng }} zoom={houseGeo.level === "exact" ? 15 : 13} height={320} />
                                </div>
                                <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px]" style={{ color: AUS.muted }}>
                                    <span><span className="inline-block h-2.5 w-2.5 rounded-full align-middle" style={{ background: "#C9A15E" }} /> {tr("uy")}{houseGeo.level !== "exact" ? tr(" (taxminiy — tuman markazi)") : ""}</span>
                                    {areaBuyers.length > 0 && <span><span className="inline-block h-2.5 w-2.5 rounded-full align-middle" style={{ background: "#5B8DEF" }} /> {tr("shu tumandan uy qidirayotgan")} {areaBuyers.length} {tr("mijoz (bosib ko'ring)")}</span>}
                                </div>
                            </>
                        ) : (
                            <div className="mt-3 flex items-center justify-center rounded-lg py-10 text-[13px]" style={{ background: AUS.surface2, border: `1px solid ${AUS.border}`, color: AUS.muted }}>
                                {tr("Joylashuv aniqlanmagan")}
                            </div>
                        )}
                    </div>
                </div>

                {/* RIGHT — send panel */}
                <div className="lg:sticky lg:top-5 lg:self-start">
                    {!trash && <AusSendPanel listing={l} selectedPhotos={selectedPhotos} />}
                </div>
            </div>

            {/* Rasm lightbox (kattalashtirish) */}
            {zoom && hasPhotos && (
                <div className="aus-overlay fixed inset-0 z-[120] flex items-center justify-center" style={{ background: "rgba(8,10,14,0.92)" }} onClick={() => setZoom(false)}
                    onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
                    <button onClick={() => setZoom(false)} aria-label={tr("Yopish")} className="absolute right-4 top-4 rounded-lg p-2" style={{ background: "rgba(255,255,255,0.1)", color: "#fff" }}><X size={20} /></button>
                    <span className="absolute left-1/2 top-4 -translate-x-1/2 rounded-md px-2 py-0.5 text-[13px]" style={{ background: "rgba(255,255,255,0.1)", color: "#fff" }}>{view + 1}/{photos.length}</span>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={photos[view]} alt="" className="max-h-[88vh] max-w-[94vw] object-contain" onClick={(e) => e.stopPropagation()} />
                    {photos.length > 1 && (
                        <>
                            <button onClick={(e) => { e.stopPropagation(); prev(); }} aria-label={tr("Oldingi")} className="absolute left-3 top-1/2 -translate-y-1/2 rounded-full p-2.5" style={{ background: "rgba(255,255,255,0.12)", color: "#fff" }}><ChevronLeft size={24} /></button>
                            <button onClick={(e) => { e.stopPropagation(); next(); }} aria-label={tr("Keyingi")} className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-2.5" style={{ background: "rgba(255,255,255,0.12)", color: "#fff" }}><ChevronRight size={24} /></button>
                        </>
                    )}
                </div>
            )}

            {/* Mijoz kartasi (xaritadagi ko'k pindan) */}
            {activeBuyer && (
                <div className="aus-overlay fixed inset-0 z-[120] flex items-end justify-center sm:items-center" style={{ background: "rgba(0,0,0,0.6)" }} onClick={() => setActiveBuyer(null)}>
                    <div className="aus-pop w-full max-w-[440px] rounded-t-2xl p-5 sm:rounded-2xl" style={{ background: AUS.paper }} onClick={(e) => e.stopPropagation()}>
                        <div className="flex items-start justify-between gap-2">
                            <div className="flex items-center gap-2">
                                <div className="flex h-10 w-10 items-center justify-center rounded-full" style={{ background: "#5B8DEF22", color: "#5B8DEF" }}><Users size={18} /></div>
                                <div>
                                    <div className="text-[15px] font-semibold">{activeBuyer.name || tr("Mijoz")}</div>
                                    <div className="text-[12px]" style={{ color: AUS.muted }}>{activeBuyer.dealType === "RENT" ? tr("Ijaraga qidiryapti") : tr("Sotib olmoqchi")}</div>
                                </div>
                            </div>
                            <button onClick={() => setActiveBuyer(null)} aria-label={tr("Yopish")} className="rounded-lg p-1.5 hover:bg-[var(--aus-hover)]"><X size={18} /></button>
                        </div>
                        <div className="mt-3 space-y-1.5 text-[13px]">
                            {activeBuyer.phone && <div><PhoneCopy phone={activeBuyer.phone} /></div>}
                            {(activeBuyer.budgetMin != null || activeBuyer.budgetMax != null) && (
                                <div style={{ color: AUS.ink2 }}>{tr("Byudjet:")} {fmt(activeBuyer.budgetMin, activeBuyer.currency)}{activeBuyer.budgetMax != null ? ` – ${fmt(activeBuyer.budgetMax, activeBuyer.currency)}` : ""}</div>
                            )}
                            {activeBuyer.rooms != null && <div style={{ color: AUS.ink2 }}>{tr("Xonalar:")} {activeBuyer.rooms}</div>}
                            <div style={{ color: AUS.muted }}>{[activeBuyer.district, activeBuyer.addressText].filter(Boolean).join(", ")}</div>
                        </div>
                        <Link href="/aus/mijozlar" className="mt-4 inline-flex items-center gap-1 text-[13px] font-medium" style={{ color: AUS.bronzeDark }}>
                            {tr("Mijozlar bo'limi")} <ExternalLink size={13} />
                        </Link>
                    </div>
                </div>
            )}
        </div>
    );
}
