// AUS Realtor — bitim quvuri (RealtorLead) holatlari (sof, test qilinadigan).
export const LEAD_STATUSES = ["NEW", "CONTACTED", "VIEWING", "DEAL", "CLOSED", "DEAD"] as const;
export type LeadStatus = (typeof LEAD_STATUSES)[number];

export function isValidLeadStatus(s: unknown): s is LeadStatus {
    return typeof s === "string" && (LEAD_STATUSES as readonly string[]).includes(s);
}

export const LEAD_STATUS_LABEL: Record<LeadStatus, string> = {
    NEW: "Yangi",
    CONTACTED: "Bog'lanildi",
    VIEWING: "Ko'rishga chiqdi",
    DEAL: "Kelishuv",
    CLOSED: "Yopildi",
    DEAD: "Bekor",
};
