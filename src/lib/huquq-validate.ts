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
