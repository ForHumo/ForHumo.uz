// AUS yopilgan-sotuv yozuvi — validatsiya + create-data quruvchi (sof funksiyalar).
// Sotuv kiritish FAQAT admin (route guard). Stavkalar sotuv paytida admin sozlamasidan
// (AusPayConfig; berilmasa AUS_RATES)
// yozuvga ko'chiriladi — audit uchun o'zgarmas.

import { AUS_RATES } from "./aus-commission";
import type { AusCur } from "./aus-currency";
import { tashkentDay } from "./aus-date";

export interface NewSaleInput {
  saleAmount: number;
  commission: number;
  currency: AusCur; // "USD" | "UZS"
  buyerAgentId: string;
  listerAgentId: string | null;
  listingId: string | null;
  buyerId: string | null;
  note: string | null;
  soldAt: Date;
}

/** Xom kirishni tekshirib NewSaleInput yoki {error} qaytaradi. */
export function validateSaleInput(raw: unknown, now = new Date()): NewSaleInput | { error: string } {
  if (!raw || typeof raw !== "object") return { error: "invalid_body" };
  const b = raw as Record<string, unknown>;

  const saleAmount = Number(b.saleAmount);
  if (!Number.isFinite(saleAmount) || saleAmount <= 0) return { error: "amount_invalid" };

  const commission = Number(b.commission);
  if (!Number.isFinite(commission) || commission <= 0) return { error: "commission_invalid" };

  const currency = b.currency;
  if (currency !== "USD" && currency !== "UZS") return { error: "currency_invalid" };

  const buyerAgentId = typeof b.buyerAgentId === "string" ? b.buyerAgentId.trim() : "";
  if (!buyerAgentId) return { error: "buyer_required" };

  const listerAgentId =
    typeof b.listerAgentId === "string" && b.listerAgentId.trim() ? b.listerAgentId.trim() : null;
  const listingId = typeof b.listingId === "string" && b.listingId.trim() ? b.listingId.trim() : null;
  const buyerId = typeof b.buyerId === "string" && b.buyerId.trim() ? b.buyerId.trim() : null;
  const note = typeof b.note === "string" && b.note.trim() ? b.note.trim() : null;

  let soldAt: Date;
  if (b.soldAt == null || b.soldAt === "") {
    soldAt = new Date(tashkentDay(now));
  } else {
    soldAt = new Date(b.soldAt as string | number | Date);
    if (Number.isNaN(soldAt.getTime())) return { error: "soldAt_invalid" };
    if (soldAt.toISOString().slice(0, 10) > tashkentDay(now)) return { error: "soldAt_future" };
  }

  return { saleAmount, commission, currency, buyerAgentId, listerAgentId, listingId, buyerId, note, soldAt };
}

export interface AusSaleCreateData {
  saleAmount: number;
  commission: number;
  currency: AusCur;
  buyerAgentId: string;
  listerAgentId: string | null;
  recruiterAgentId: string | null;
  buyerPct: number;
  listerPct: number;
  recruiterPct: number;
  listingId: string | null;
  buyerId: string | null;
  note: string | null;
  soldAt: Date;
  createdBy: string;
}

/**
 * AusSale.create uchun ma'lumot: stavkalar `rates`dan (default AUS_RATES) nusxalanadi; recruiterAgentId =
 * mijoz rieltorining (buyerAgent) recruitedById nusxasi — agar u buyerAgentId'ga teng
 * bo'lsa (o'ziga taklif) null.
 */
export function buildSaleData(
  input: NewSaleInput,
  buyerAgentRecruitedById: string | null,
  createdBy: string,
  rates: { buyer: number; lister: number; recruiter: number } = AUS_RATES,
): AusSaleCreateData {
  const recruiterAgentId =
    buyerAgentRecruitedById && buyerAgentRecruitedById !== input.buyerAgentId
      ? buyerAgentRecruitedById
      : null;
  return {
    saleAmount: input.saleAmount,
    commission: input.commission,
    currency: input.currency,
    buyerAgentId: input.buyerAgentId,
    listerAgentId: input.listerAgentId,
    recruiterAgentId,
    buyerPct: rates.buyer,
    listerPct: rates.lister,
    recruiterPct: rates.recruiter,
    listingId: input.listingId,
    buyerId: input.buyerId,
    note: input.note,
    soldAt: input.soldAt,
    createdBy,
  };
}
