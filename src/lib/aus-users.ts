// AUS Realtor — xodim yaratish yordamchilari (sof funksiyalar).

/**
 * Taklifchini normallashtiradi: `raw` string va mavjud AusUser id'lari (`validIds`) ichida
 * bo'lsa qaytaradi, aks holda null. Yangi yaratilayotgan xodim hali id'siz — shuning uchun
 * validIds mavjudlardan iborat, o'z-o'ziga taklif imkonsiz.
 */
export function normalizeRecruiter(raw: unknown, validIds: string[]): string | null {
  if (typeof raw !== "string") return null;
  const v = raw.trim();
  if (!v) return null;
  return validIds.includes(v) ? v : null;
}
