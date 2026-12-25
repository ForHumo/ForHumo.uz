"use client";

// Saqlanganlar va Chiqitdon qatori — e'lonning saqlangan nusxasidan chiziladi (e'lon bazada bo'lmasa ham).
import { MapPin } from "lucide-react";
import { useAusT } from "@/components/aus/use-aus-t";
import { AUS, AUS_FONT_DISPLAY } from "@/lib/aus-theme";
import { areaText } from "@/lib/aus-area";
import type { ListingSnapshot } from "@/lib/aus-trash";
import { useAusCurrency } from "@/components/aus/use-aus-currency";
import AusListedDate from "@/components/aus/aus-listed-date";

export default function AusSnapshotRow({ s, dim = false }: { s: ListingSnapshot; dim?: boolean }) {
    const tr = useAusT();
    const { fmt } = useAusCurrency();
    const isRent = s.dealType === "RENT";
    const specs = [s.rooms ? tr("{0} xona", s.rooms) : null, areaText(s, tr("sotix")), s.floor ? tr("{0}-qavat", s.floor) : null].filter(Boolean).join(" · ");
    return (
        <div className="flex min-w-0 flex-1 gap-3" style={dim ? { opacity: 0.55, filter: "grayscale(0.7)" } : undefined}>
            <div className="flex h-20 w-24 shrink-0 items-center justify-center overflow-hidden rounded-lg" style={{ background: AUS.surface2, color: AUS.muted }}>
                {s.photo
                    // eslint-disable-next-line @next/next/no-img-element
                    ? <img src={s.photo} alt="" loading="lazy" className="aus-photo h-full w-full object-cover" />
                    : <MapPin size={18} />}
            </div>
            <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[15px] font-semibold tabular-nums" style={{ fontFamily: AUS_FONT_DISPLAY }}>{fmt(s.price, s.currency)}</span>
                    <span className="rounded-md px-1.5 py-0.5 text-[10px] font-semibold" style={{ background: isRent ? AUS.rentSoft : AUS.saleSoft, color: isRent ? AUS.rent : AUS.sale }}>{isRent ? tr("Ijara") : tr("Sotuv")}</span>
                </div>
                <div className="truncate text-[12.5px]" style={{ color: AUS.ink2 }}>{specs}</div>
                <div className="truncate text-[12.5px]" style={{ color: AUS.muted }}>{[s.district, s.addressText].filter(Boolean).join(", ")}</div>
                <AusListedDate date={s.listedAt} />
            </div>
        </div>
    );
}
