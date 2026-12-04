// Huquqim — /api/huquq/ask so'rov tanasini tekshirish.
import type { ChatMsg } from "@/lib/ai";

const MAX_MSGS = 10;
const MAX_LEN = 4000;

export function parseAskBody(body: unknown): { ok: true; messages: ChatMsg[] } | { ok: false } {
  const raw = (body as { messages?: unknown } | null)?.messages;
  if (!Array.isArray(raw)) return { ok: false };
  const msgs: ChatMsg[] = raw
    .filter((m): m is { role: unknown; text: unknown } => !!m && typeof m === "object")
    .filter(m => (m.role === "user" || m.role === "model") && typeof m.text === "string" && m.text.trim() !== "")
    .map(m => ({ role: m.role as ChatMsg["role"], text: (m.text as string).slice(0, MAX_LEN) }))
    .slice(-MAX_MSGS);
  while (msgs.length && msgs[0].role === "model") msgs.shift();
  const last = msgs[msgs.length - 1];
  if (!last || last.role !== "user" || !last.text.trim()) return { ok: false };
  return { ok: true, messages: msgs };
}

// Murojaat yozish: ilova tarixi Humo AI javobi bilan tugaydi (route o'z buyrug'ini qo'shadi),
// shuning uchun oxirgi xabar model bo'lishi mumkin; kamida bitta foydalanuvchi xabari shart.
export function parseDraftBody(body: unknown): { ok: true; messages: ChatMsg[] } | { ok: false } {
  const raw = (body as { messages?: unknown } | null)?.messages;
  if (!Array.isArray(raw)) return { ok: false };
  const msgs: ChatMsg[] = raw
    .filter((m): m is { role: unknown; text: unknown } => !!m && typeof m === "object")
    .filter(m => (m.role === "user" || m.role === "model") && typeof m.text === "string" && m.text.trim() !== "")
    .map(m => ({ role: m.role as ChatMsg["role"], text: (m.text as string).slice(0, MAX_LEN) }))
    .slice(-MAX_MSGS);
  while (msgs.length && msgs[0].role === "model") msgs.shift();
  if (!msgs.some(m => m.role === "user")) return { ok: false };
  return { ok: true, messages: msgs };
}

const REVIEW_MAX = 8000;

export function parseReviewBody(body: unknown): { ok: true; aiBody: string; userBody: string } | { ok: false } {
  const b = body as { aiBody?: unknown; userBody?: unknown } | null;
  const ai = typeof b?.aiBody === "string" ? b.aiBody.trim() : "";
  const user = typeof b?.userBody === "string" ? b.userBody.trim() : "";
  if (!ai || !user) return { ok: false };
  return { ok: true, aiBody: ai.slice(0, REVIEW_MAX), userBody: user.slice(0, REVIEW_MAX) };
}

// Tezkor xabar: qurilmada qayta kodlangan JPEG (base64, ~1MB gacha) va/yoki qisqa izoh.
const IMAGE_MAX = 1_500_000;
const TEXT_MAX = 2000;
const B64 = /^[A-Za-z0-9+/]+={0,2}$/;

export function parseAnalyzeBody(body: unknown): { ok: true; image: string | null; text: string } | { ok: false } {
  const b = body as { image?: unknown; text?: unknown } | null;
  if (!b || typeof b !== "object") return { ok: false };
  const image = typeof b.image === "string" && b.image ? b.image : null;
  if (image && (image.length > IMAGE_MAX || !B64.test(image))) return { ok: false };
  const text = typeof b.text === "string" ? b.text.trim().slice(0, TEXT_MAX) : "";
  if (!image && !text) return { ok: false };
  return { ok: true, image, text };
}
