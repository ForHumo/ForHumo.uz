// Uzum bot — kim ishlata oladi. Ega (8090445018) doim ruxsatli va yagona odam qo'shuvchi/olib tashlovchi.
// A'zolar UzumBotUser jadvalida; ega /qosh <id>, /ochir <id>, /ruxsat bilan boshqaradi.

export const OWNER_ID = "8090445018"; // @AbduvorisKakhramonov

export function isOwner(userId: number | string): boolean {
    return String(userId) === OWNER_ID;
}

export type AccessCommand = { op: "add" | "del" | "list" | "bad"; id: string | null; name: string | null };

const OPS: Record<string, AccessCommand["op"]> = { "/qosh": "add", "/ochir": "del", "/ruxsat": "list" };

/** /qosh <id> [ism], /ochir <id>, /ruxsat. Boshqa matn → null. */
export function parseAccessCommand(text: string): AccessCommand | null {
    const parts = text.trim().split(/\s+/);
    const op = OPS[parts[0].split("@")[0].toLowerCase()];
    if (!op) return null;
    if (op === "list") return { op, id: null, name: null };
    const id = parts[1] ?? "";
    if (!/^\d{5,15}$/.test(id)) return { op: "bad", id: null, name: null };
    const name = op === "add" ? parts.slice(2).join(" ").trim().slice(0, 60) || null : null;
    return { op, id, name };
}

type Cmd = { command: string; description: string };

export const MEMBER_COMMANDS: Cmd[] = [
    { command: "yangi", description: "Yangi partiya" },
    { command: "keyingi", description: "Keyingi tovar" },
    { command: "tugadi", description: "Yakunlash va Uzum fayl olish" },
    { command: "shablon", description: "Shablon holati" },
    { command: "nusxa", description: "Oldingi tovardan nusxa: /nusxa <artikul>" },
    { command: "xato", description: "Uzum xatosini tuzatish" },
    { command: "bekor", description: "Partiyani bekor qilish" },
    { command: "joyladim", description: "Uzum'dagi tovarlarni do'konga olish" },
    { command: "dokon", description: "Do'kon: tovar, narx, qoldiq" },
    { command: "start", description: "Yordam" },
];

export const OWNER_COMMANDS: Cmd[] = [
    ...MEMBER_COMMANDS,
    { command: "qosh", description: "Odam qo'shish: /qosh <Telegram ID> <ism>" },
    { command: "ochir", description: "Odamni olib tashlash: /ochir <Telegram ID>" },
    { command: "ruxsat", description: "Ruxsatli odamlar ro'yxati" },
];

export const PUBLIC_COMMANDS: Cmd[] = [{ command: "start", description: "Boshlash" }];

export function commandsFor(owner: boolean): Cmd[] {
    return owner ? OWNER_COMMANDS : MEMBER_COMMANDS;
}
