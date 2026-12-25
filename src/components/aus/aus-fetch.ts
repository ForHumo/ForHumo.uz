// AUS Realtor — klient so'rovi. Xato javob (401/500) BO'SH ro'yxat bo'lib ko'rinmasin: xatoda throw qiladi.
export class AusHttpError extends Error {
    constructor(public status: number) { super(`HTTP ${status}`); }
}

export async function ausJson<T>(url: string, init?: RequestInit): Promise<T> {
    const r = await fetch(url, init);
    if (!r.ok) throw new AusHttpError(r.status);
    return (await r.json()) as T;
}
