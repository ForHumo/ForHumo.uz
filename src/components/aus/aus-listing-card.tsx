"use client";

import { Link } from "@/i18n/routing";
import { MapPin, Images } from "lucide-react";
import { AUS, AUS_FONT_DISPLAY, AUS_LOGO_SRC } from "@/lib/aus-theme";
import { type AusListingDTO } from "@/lib/aus-listings";
import { useAusCurrency } from "@/components/aus/use-aus-currency";

export default function AusListingCard({ l }: { l: AusListingDTO }) {
    const { fmt } = useAusCurrency();
    const isNew = Date.now() - new Date(l.importedAt).getTime() < 48 * 3600 * 1000;
    const hasPhoto = Array.isArray(l.photos) && l.photos.length > 0;
    const isRent = l.dealType === "RENT";
    const specs = [
        l.rooms ? `${l.rooms} xona` : null,
        l.areaM2 ? `${l.areaM2} m²` : null,
        l.floor ? `${l.floor}-qavat` : null,
    ].filter(Boolean).join(" · ");
    const loc = [l.district, l.addressText].filter(Boolean).join(", ") || "Manzil ko'rsatilmagan";

    return (
        <Link href={`/aus/uy/${l.id}`}
            className="group block overflow-hidden rounded-xl transition hover:-translate-y-0.5"
            style={{ background: AUS.surface, border: `1px solid ${AUS.border}` }}>
            <div className="relative aspect-[4/3] w-full overflow-hidden" style={{ background: AUS.surface2 }}>
                {hasPhoto ? (
                    <>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={l.photos[0]} alt="" loading="lazy" className="h-full w-full object-cover" />
                        <div aria-hidden className="pointer-events-none absolute inset-0"
                            style={{ backgroundImage: `url(${AUS_LOGO_SRC})`, backgroundRepeat: "repeat", backgroundSize: "84px", opacity: 0.13 }} />
                        <span className="absolute right-2 top-2 inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-medium"
                            style={{ background: "rgba(23,24,28,0.7)", color: "#fff" }}>
                            <Images size={12} />{l.photos.length}
                        </span>
                    </>
                ) : (
                    <div className="flex h-full w-full flex-col items-center justify-center gap-1" style={{ color: AUS.muted }}>
                        <MapPin size={22} />
                        <span className="text-[12px]">Joylashuv kartada</span>
                    </div>
                )}
                {isNew && (
                    <span className="absolute left-2 top-2 rounded-md px-1.5 py-0.5 text-[11px] font-semibold" style={{ background: AUS.bronze, color: AUS.onBronze }}>
                        Yangi
                    </span>
                )}
            </div>
            <div className="p-3.5">
                <div className="flex items-center justify-between gap-2">
                    <span className="text-[17px] font-semibold tabular-nums" style={{ fontFamily: AUS_FONT_DISPLAY }}>
                        {fmt(l.price, l.currency)}
                    </span>
                    <span className="shrink-0 rounded-md px-2 py-0.5 text-[11px] font-semibold"
                        style={{ background: isRent ? `${AUS.rent}1a` : `${AUS.sale}1a`, color: isRent ? AUS.rent : AUS.sale }}>
                        {isRent ? "Ijara" : "Sotuv"}
                    </span>
                </div>
                {specs && <div className="mt-1 text-[13px]" style={{ color: AUS.ink2 }}>{specs}</div>}
                <div className="mt-1.5 flex items-start gap-1 text-[13px]" style={{ color: AUS.muted }}>
                    <MapPin size={13} style={{ marginTop: 2, flexShrink: 0 }} />
                    <span className="line-clamp-1">{loc}</span>
                </div>
                <div className="mt-3 flex items-center justify-between border-t pt-2.5" style={{ borderColor: AUS.border }}>
                    <span className="text-[12px]" style={{ color: AUS.muted }}>{l.propertyType || "E'lon"}</span>
                    <span className="inline-flex items-center gap-1.5 text-[12px] font-medium" style={{ color: AUS.bronzeDark }}>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src="/aus/telegram.png" alt="" width={16} height={16} style={{ objectFit: "contain" }} />
                        Ko&apos;rish / yuborish
                    </span>
                </div>
            </div>
        </Link>
    );
}
