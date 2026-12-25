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

/** Ixtiyoriy maydonlar: bo'sh — mumkin, noto'g'ri — xato (jim o'tkazib yuborilmaydi). */
export function userFieldError(b: { password?: unknown; telegramId?: unknown }): "password_short" | "telegram_invalid" | null {
  if (typeof b.password === "string" && b.password && b.password.length < 6) return "password_short";
  if (typeof b.telegramId === "string" && b.telegramId.trim() && !/^\d{5,15}$/.test(b.telegramId.trim())) return "telegram_invalid";
  return null;
}

/** Admin xodim ustida: faollashtirish/o'chirish yoki yangi parol berish. */
export function parseUserPatch(raw: unknown, isSelf: boolean): { active: boolean } | { resetPassword: true } | { error: string } {
  const b = (raw ?? {}) as Record<string, unknown>;
  if (b.resetPassword === true) return { resetPassword: true };
  if (typeof b.active !== "boolean") return { error: "invalid" };
  return isSelf && !b.active ? { error: "self_deactivate" } : { active: b.active };
}
