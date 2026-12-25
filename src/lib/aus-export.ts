// AUS Realtor — Uylar va Realtor'lar ro'yxatini Excel ochadigan CSV'ga aylantirish (sof).
import { listingArea } from "./aus-area";
import { formatListedDate } from "./aus-date";
import { csvCell } from "./aus-report-export";
import { normalizeRealtorPhone, type RealtorGroup } from "./aus-realtors";

type Cell = string | number;

/** ru/uz Excel uchun ";" ajratkichli bitta qator. */
export function csvLine(cells: Cell[]): string {
    return cells.map((c) => csvCell(c, ";")).join(";");
}

// "+" bilan boshlansa Excel formula deb o'ylaydi, yaxlit raqam bo'lsa 9,98E+11 qiladi — bo'shliq bilan matn bo'lib qoladi.
function phoneCell(phone: string | null): string {
    const p = normalizeRealtorPhone(phone);
    return p ? `998 ${p.slice(0, 2)} ${p.slice(2, 5)} ${p.slice(5, 7)} ${p.slice(7)}` : phone ?? "";
}

export const LISTING_HEADER = ["E'lon sanasi", "Bitim", "Uy turi", "Narx", "Valyuta", "Xonalar", "Maydon (m²)", "Sotix", "Qavat", "Tuman", "Manzil", "Sotuvchi", "Telefon", "Havola"];

export interface ListingExportRow {
    listedAt: Date | null;
    dealType: string;
    propertyType: string | null;
    price: number | null;
    currency: string | null;
    rooms: number | null;
    areaM2: number | null;
    floor: string | null;
    district: string | null;
    addressText: string | null;
    sellerName: string | null;
    phone: string | null;
    link: string | null;
    description: string | null;
}

export function listingCells(l: ListingExportRow): Cell[] {
    const area = listingArea(l);
    return [
        formatListedDate(l.listedAt)?.date ?? "",
        l.dealType === "RENT" ? "Ijara" : "Sotuv",
        l.propertyType ?? "",
        l.price ?? "",
        l.currency === "y.e" ? "$" : "so'm",
        l.rooms ?? "",
        area?.m2 ?? "",
        area?.sotix ?? "",
        l.floor ? `${l.floor}-qavat` : "", // yalang' "3/9" ni Excel sana (3-sentabr) deb o'qiydi
        l.district ?? "",
        l.addressText ?? "",
        l.sellerName ?? "",
        phoneCell(l.phone),
        l.link ?? "",
    ];
}

export const REALTOR_HEADER = ["Ism", "Telefon", "E'lonlar", "Sotuv", "Ijara", "Tumanlar", "Boshqa nomlar"];

export function realtorCells(g: RealtorGroup): Cell[] {
    return [g.name, phoneCell(g.phone), g.count, g.sale, g.rent, g.districts.join(", "), g.names.slice(1).join(", ")];
}
