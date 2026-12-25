// AUS Realtor — botga yuborish rejasi (sof, test qilinadigan). RealtorListing TEGILMAYDI.
import { formatRealtorPrice } from "@/lib/aus-listings";
import { areaText } from "@/lib/aus-area";

export type SendFields = { photos: boolean; location: boolean; full: boolean; phone: boolean };

// buildSendPlan kerak bo'lgan e'lon maydonlari (RealtorListing kichik to'plami)
export interface PlanListing {
    photos: string[];
    lat: number | null;
    lng: number | null;
    price: number | null;
    currency: string | null;
    dealType: string;
    propertyType: string | null;
    rooms: number | null;
    areaM2: number | null;
    floor: string | null;
    district: string | null;
    addressText: string | null;
    condition: string | null;
    description: string | null;
    sellerName: string | null;
    phone: string | null;
}

export interface SendPlan {
    text: string | null;
    photoUrls: string[];
    location: { lat: number; lng: number } | null;
}

export function buildSendPlan(l: PlanListing, fields: SendFields, photoIndexes?: number[]): SendPlan {
    // Rasmlar: tanlangan indekslar (berilsa) yoki hammasi
    let photoUrls: string[] = [];
    if (fields.photos && l.photos.length) {
        if (photoIndexes) {
            // Massiv berilgan (bo'sh bo'lsa ham hurmat qilinadi — "hech qaysi" degani)
            photoUrls = photoIndexes
                .filter((i) => Number.isInteger(i) && i >= 0 && i < l.photos.length)
                .map((i) => l.photos[i]);
        } else {
            photoUrls = [...l.photos];
        }
    }

    const location = fields.location && l.lat != null && l.lng != null ? { lat: l.lat, lng: l.lng } : null;

    const lines: string[] = [];
    if (fields.full) {
        lines.push(`${formatRealtorPrice(l.price, l.currency)} — ${l.dealType === "RENT" ? "Ijara" : "Sotuv"}`);
        const specs = [
            l.propertyType || null,
            l.rooms != null ? `${l.rooms} xona` : null,
            areaText(l),
            l.floor ? `${l.floor} qavat` : null,
            l.condition || null,
        ].filter(Boolean).join(" · ");
        if (specs) lines.push(specs);
        const where = [l.district, l.addressText].filter(Boolean).join(", ");
        if (where) lines.push(where);
        if (l.description) lines.push("", l.description);
    }
    if (fields.phone && l.phone) {
        lines.push(`Egasi: ${l.sellerName || "-"} ${l.phone}`);
    }
    const text = lines.length ? lines.join("\n") : null;

    return { text, photoUrls, location };
}

// ── Qabul qiluvchilar (faqat Telegram chat id'si borlar — "/start" bosmaganlar chiqmaydi) ──
export interface RecipientAgent { id: string; name: string | null; telegramId: string | null }
export interface RecipientBuyer { id: string; name: string | null; telegramChatId: string | null }
export interface RecipientSelf { username: string; telegramId: string | null }
export interface EligibleRecipient { key: string; label: string; sub?: string; chatId: string }

export function eligibleRecipients(agents: RecipientAgent[], buyers: RecipientBuyer[], self: RecipientSelf | null): EligibleRecipient[] {
    const out: EligibleRecipient[] = [];
    if (self?.telegramId) out.push({ key: `self:${self.telegramId}`, label: "O'zimga", chatId: self.telegramId });
    for (const a of agents) if (a.telegramId) out.push({ key: `agent:${a.id}`, label: a.name || "Ishchi", sub: "Ishchi", chatId: a.telegramId });
    for (const b of buyers) if (b.telegramChatId) out.push({ key: `buyer:${b.id}`, label: b.name || "Mijoz", sub: "Mijoz", chatId: b.telegramChatId });
    return out;
}


// Qabul qiluvchi kaliti ("self:<tgId>" | "agent:<id>" | "buyer:<id>") → tur + id (faoliyat jurnali uchun).
export type RecipientKind = "SELF" | "AGENT" | "BUYER";
const RECIPIENT_KINDS = new Map<string, RecipientKind>([["self", "SELF"], ["agent", "AGENT"], ["buyer", "BUYER"]]);

export function parseRecipientKey(key: string): { kind: RecipientKind; ref: string } | null {
    const i = key.indexOf(":");
    if (i < 0) return null;
    const kind = RECIPIENT_KINDS.get(key.slice(0, i));
    const ref = key.slice(i + 1);
    return kind && ref ? { kind, ref } : null;
}
