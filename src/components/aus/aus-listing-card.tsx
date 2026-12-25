"use client";

import { Link } from "@/i18n/routing";
import { useAusT } from "@/components/aus/use-aus-t";
import { MapPin, Images } from "lucide-react";
import { areaText } from "@/lib/aus-area";
import { isFreshListing } from "@/lib/aus-date";
import AusListedDate from "@/components/aus/aus-listed-date";
import AusListingActions from "@/components/aus/aus-listing-actions";
import { AUS, AUS_FONT_DISPLAY, AUS_LOGO_SRC } from "@/lib/aus-theme";
import { type AusListingDTO } from "@/lib/aus-listings";
import { useAusCurrency } from "@/components/aus/use-aus-currency";

export default function AusListingCard({ l, index = 0, onTrashed }: { l: AusListingDTO; index?: number; onTrashed: () => void }) {
    const tr = useAusT();
    const { fmt } = useAusCurrency();
    const isNew = isFreshListing(l.listedAt);
    const hasPhoto = Array.isArray(l.photos) && l.photos.length > 0;
    const isRent = l.dealType === "RENT";
    const specs = [
        l.rooms ? tr("{0} xona", l.rooms) : null,
        areaText(l, tr("sotix")),
        l.floor ? tr("{0}-qavat", l.floor) : null,
    ].filter(Boolean).join(" · ");
    const loc = [l.district, l.addressText].filter(Boolean).join(", ") || tr("Manzil ko'rsatilmagan");

    return (
        <div className="aus-rise relative" style={{ "--i": index } as React.CSSProperties}>
        <div className="aus-card relative h-full overflow-hidden rounded-xl" style={{ background: AUS.surface, border: `1px solid ${AUS.border}` }}>
        <Link href={`/aus/uy/${l.id}`} className="flex h-full flex-col">
            <div className="relative aspect-[4/3] w-full overflow-hidden" style={{ background: AUS.surface2 }}>
                {hasPhoto ? (
                    <>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={l.photos[0]} alt="" loading="lazy" className="aus-photo h-full w-full object-cover" />
                        <div aria-hidden className="pointer-events-none absolute inset-0"
                            style={{ backgroundImage: `url(${AUS_LOGO_SRC})`, backgroundRepeat: "repeat", backgroundSize: "84px", opacity: 0.13 }} />
                        <span className="absolute bottom-2 left-2 inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-medium"
                            style={{ background: "rgba(23,24,28,0.7)", color: "#fff" }}>
                            <Images size={12} />{l.photos.length}
                        </span>
                    </>
                ) : (
                    <div className="flex h-full w-full flex-col items-center justify-center gap-1" style={{ color: AUS.muted }}>
                        <MapPin size={22} />
                        <span className="text-[12px]">{tr("Joylashuv kartada")}</span>
                    </div>
                )}
                {isNew && (
                    <span className="absolute left-2 top-2 rounded-md px-1.5 py-0.5 text-[11px] font-semibold" style={{ background: AUS.bronze, color: AUS.onBronze }}>
                        {tr("Yangi")}
                    </span>
                )}
            </div>
            <div className="flex flex-1 flex-col p-3.5">
                <div className="flex items-center justify-between gap-2">
                    <span className="text-[17px] font-semibold tabular-nums" style={{ fontFamily: AUS_FONT_DISPLAY }}>
                        {fmt(l.price, l.currency)}
                    </span>
                    <span className="shrink-0 rounded-md px-2 py-0.5 text-[11px] font-semibold"
                        style={{ background: isRent ? AUS.rentSoft : AUS.saleSoft, color: isRent ? AUS.rent : AUS.sale }}>
                        {isRent ? tr("Ijara") : tr("Sotuv")}{l.propertyType ? ` · ${tr(l.propertyType)}` : ""}
                    </span>
                </div>
                {specs && <div className="mt-1 text-[13px]" style={{ color: AUS.ink2 }}>{specs}</div>}
                <div className="mb-3 mt-1.5 flex items-start gap-1 text-[13px]" style={{ color: AUS.muted }}>
                    <MapPin size={13} style={{ marginTop: 2, flexShrink: 0 }} />
                    <span className="line-clamp-1">{loc}</span>
                </div>
                <div className="mt-auto flex items-center justify-between gap-2 border-t pt-2.5" style={{ borderColor: AUS.border }}>
                    <AusListedDate date={l.listedAt} />
                    <span className="inline-flex items-center gap-1.5 text-[12px] font-medium" style={{ color: AUS.bronzeDark }}>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src="/aus/telegram.png" alt="" width={16} height={16} style={{ objectFit: "contain" }} />
                        {tr("Ko'rish / yuborish")}
                    </span>
                </div>
            </div>
        </Link>
        <div className="absolute right-2 top-2"><AusListingActions listingId={l.id} saved={l.saved} onTrashed={onTrashed} onPhoto /></div>
        </div>
        </div>
    );
}
