// AUS Realtor — mijoz (RealtorBuyer) DTO va byudjet formatlagich (sof).

export interface AusBuyerDTO {
    id: string;
    name: string | null;
    phone: string | null;
    dealType: string;
    propertyType: string | null;
    rooms: number | null;
    budgetMin: number | null;
    budgetMax: number | null;
    currency: string | null;
    areaMin: number | null;
    areaMax: number | null;
    district: string | null;
    note: string | null;
    hasTelegram: boolean;   // telegramChatId bor (obunachi — botga ulangan)
    matchCount: number;     // nechta uy mos keladi
    stage: string | null;   // eng ilgarilagan bitim bosqichi (RealtorLead holati) yoki null
}

/** Byudjetni ko'rsatish: y.e → "$40 000 – $70 000", so'm → "… gacha/dan". */
export function formatBudget(
    min: number | null | undefined,
    max: number | null | undefined,
    currency: string | null | undefined,
): string {
    const unit = currency === "y.e" ? "$" : "";
    const suffix = currency === "y.e" ? "" : " so'm";
    const f = (n: number) => `${unit}${Math.round(n).toLocaleString("ru-RU")}${suffix}`;
    if (min != null && max != null) return `${f(min)} – ${f(max)}`;
    if (max != null) return `${f(max)} gacha`;
    if (min != null) return `${f(min)} dan`;
    return "Byudjet ko'rsatilmagan";
}
