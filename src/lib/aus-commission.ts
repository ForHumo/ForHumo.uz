// AUS Realtor — maosh/komissiya matematikasi (sof funksiyalar, DB'siz).
//
// Baza = AUS shu bitimdan ishlab topgan komissiya (misol: 50000$ uy → 500$ komissiya).
// Shu bazadan: mijoz rieltori 15%, uy rieltori 10%, taklif qilgan +1%.
// Faqat bitimda qatnashganlar oladi; bir xodim bir nechta rolda bo'lsa ulushlar yig'iladi.
//
// Stavkalar standarti bir joyda (AUS_RATES); sotuv paytida yozuvga ko'chiriladi
// (src/lib/aus-sales.ts), shuning uchun "formatni keyin o'zgartirish" faqat yangi
// sotuvlarga ta'sir qiladi — tarix o'zgarmaydi.

export const AUS_RATES = { buyer: 0.15, lister: 0.1, recruiter: 0.01 } as const;

export interface SaleShareInput {
  commission: number; // baza (AUS komissiyasi)
  buyerPct: number;
  listerPct: number;
  recruiterPct: number;
  buyerAgentId: string;
  listerAgentId: string | null;
  recruiterAgentId: string | null;
}

/**
 * Bitta bitimdagi ulushlar: agentId → shu bitimdan tushadigan puli.
 * Bir agent bir nechta rolda bo'lsa (masalan mijoz + uy rieltori), ulushlari qo'shiladi.
 */
export function saleShares(sale: SaleShareInput): Record<string, number> {
  const out: Record<string, number> = {};
  const add = (agentId: string | null, pct: number) => {
    if (!agentId) return;
    out[agentId] = (out[agentId] ?? 0) + sale.commission * pct;
  };
  add(sale.buyerAgentId, sale.buyerPct);
  add(sale.listerAgentId, sale.listerPct);
  add(sale.recruiterAgentId, sale.recruiterPct);
  return out;
}

/**
 * Davr bo'yicha maosh: agentId → barcha sotuvlardagi ulushlar yig'indisi.
 */
export function aggregateSalaries(sales: SaleShareInput[]): Record<string, number> {
  const out: Record<string, number> = {};
  for (const sale of sales) {
    const shares = saleShares(sale);
    for (const [agentId, amount] of Object.entries(shares)) {
      out[agentId] = (out[agentId] ?? 0) + amount;
    }
  }
  return out;
}
