// Telegram Mini App SDK — kerakli qismi va API chaqiruvi (client).
type BackButton = { show(): void; hide(): void; onClick(f: () => void): void; offClick(f: () => void): void };
export type WebApp = {
    initData: string; platform?: string; ready(): void; expand(): void; openLink(url: string): void; isVersionAtLeast(v: string): boolean;
    setHeaderColor(c: string): void; setBackgroundColor(c: string): void; disableVerticalSwipes?(): void;
    initDataUnsafe?: { user?: { first_name?: string; last_name?: string; username?: string; photo_url?: string } };
    CloudStorage?: { setItem(k: string, v: string, cb?: (e: unknown) => void): void; getItem(k: string, cb: (e: unknown, v?: string) => void): void };
    BackButton: BackButton; HapticFeedback?: { impactOccurred(s: "light" | "medium"): void; notificationOccurred(t: "success" | "error"): void };
};

export const BOT_URL = "https://t.me/zaylerbot";
export const webApp = (): WebApp | null => (typeof window === "undefined" ? null : (window as unknown as { Telegram?: { WebApp?: WebApp } }).Telegram?.WebApp ?? null);
export const inTelegram = () => !!webApp()?.initData;
export const buzz = (kind: "light" | "success" | "error" = "light") => {
    const w = webApp();
    if (!w?.initData || !w.isVersionAtLeast("6.1")) return;
    if (kind === "light") w.HapticFeedback?.impactOccurred("light");
    else w.HapticFeedback?.notificationOccurred(kind);
};

/** Uzum havolasi. /uz va /ru manzillar kirish sahifasiga burilib ketadi, tilsizi ilovaga ham, brauzerga ham ochiladi. */
export const uzumUrl = (url: string) => url.replace(/^(https:\/\/(?:www\.)?uzum\.uz)\/(?:uz|ru|en)\//, "$1/");
/** Tashqi havola: telefonda ilovasi bo'lsa o'sha, bo'lmasa brauzer ochiladi. */
export function openUrl(raw: string) {
    const url = uzumUrl(raw), w = webApp();
    if (!w?.initData) return void window.open(url, "_blank", "noopener");
    try { w.openLink(url); } catch { return void window.open(url, "_blank", "noopener"); }
    // Kompyuterdagi Telegram ba'zan jim qoladi: oyna fokusda qolgan bo'lsa oddiy yo'l bilan ochiladi.
    if (!/^(android|ios)/.test(w.platform ?? "")) setTimeout(() => { if (document.hasFocus() && !document.hidden) window.open(url, "_blank", "noopener"); }, 1200);
}

const ERRORS: Record<string, string> = {
    auth: "Ilovani yopib, botdan qayta oching.", no_card: "To'lov hozircha ulanmagan. Birozdan keyin urinib ko'ring.",
    out_of_stock: "Bu tovardan omborda yetarli emas. Sonini kamaytiring.", unavailable: "Savatdagi tovar sotuvdan olingan. Uni savatdan olib tashlang.",
    bad_phone: "Telefon raqamni to'liq yozing.", bad_location: "Xaritadan O'zbekistondagi joyni belgilang.",
    too_many: "Tugallanmagan so'rovlaringiz ko'p. Avval ularni yakunlang yoki biroz kuting.", too_big: "Fayl katta. 4 MB dan kichik rasm yuklang.",
    bad_image: "Rasmni ochib bo'lmadi. Chek skrinshotini yuklang.", bad_status: "Bu buyurtma holati o'zgargan. Buyurtmalar sahifasini oching.",
    quote_expired: "Yetkazish narxi yangilandi. Jamini ko'rib, qayta bosing.", bad_tariff: "Narxlarni butun so'mda, masofani butun kilometrda yozing.",
    forbidden: "Bu bo'lim faqat do'kon jamoasi uchun.", bad_article: "Artikulni yozing: harf, raqam, nuqta va chiziqcha.", bad_name: "Tovar nomini yozing.",
    bad_price: "Narxni butun so'mda yozing.", bad_stock: "Qoldiqni butun sonda yozing yoki bo'sh qoldiring.", bad_link: "Havola noto'g'ri. https:// bilan boshlansin.",
    article_exists: "Bu artikul do'konda bor. Ro'yxatdan topib tahrirlang.", not_found: "Bu yozuv topilmadi. Sahifani qayta oching.", empty_banner: "Bannerga rasm yoki sarlavha qo'ying.",
    file_big: "Fayl katta. 4 MB dan kichik faylni yuklang yoki uni botga yuboring.", bad_file: "Bu Uzum fayliga o'xshamaydi. To'ldirilgan .xlsm faylni tanlang.",
    empty_file: "Faylda tovar yo'q. Bo'sh shablonni yangilash uchun uni botga yuboring.", no_key: "Uzum kaliti hali ulanmagan. Hozircha to'ldirilgan faylni yuklang.",
    no_shop: "Uzum kalit bilan do'kon ko'rsatmadi. Kalit yaratganda do'konni belgilang.",
    bad_key: "Uzum kalitni qabul qilmadi. Kabinetdan yangi kalit oling.", uzum_down: "Uzum javob bermadi. Birozdan keyin urinib ko'ring.",
    notify_failed: "Yuborib bo'lmadi. Birozdan keyin qayta urinib ko'ring.",
};

export class ApiError extends Error { constructor(text: string, public code = "") { super(text); } }

export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
    let r: Response;
    try {
        r = await fetch(`/api/zayler/${path}`, { ...init, headers: { ...init.headers, "X-Telegram-Init-Data": webApp()?.initData ?? "" } });
    } catch {
        throw new ApiError("Internet aloqasi yo'q. Qayta urinib ko'ring.");
    }
    const b = await r.json().catch(() => ({}));
    if (!r.ok) throw new ApiError(ERRORS[b.error] ?? "Bajarib bo'lmadi. Qayta urinib ko'ring.", b.error);
    return b as T;
}

/** Katta yoki HEIC rasmni telefonda JPEG'ga keltiradi; PDF o'zgarmaydi. */
export async function shrink(f: File): Promise<File> {
    if (f.type === "application/pdf") return f;
    try {
        const bmp = await createImageBitmap(f);
        const k = Math.min(1, 1800 / Math.max(bmp.width, bmp.height));
        const c = document.createElement("canvas");
        c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
        c.getContext("2d")!.drawImage(bmp, 0, 0, c.width, c.height);
        const b = await new Promise<Blob | null>((res) => c.toBlob(res, "image/jpeg", 0.88));
        return b ? new File([b], "chek.jpg", { type: "image/jpeg" }) : f;
    } catch {
        return f;
    }
}

/** Tovar/banner rasmi: shaffof fon saqlansin deb kichik fayl o'zgarishsiz ketadi. */
export const fitUpload = async (f: File): Promise<File> => (f.size <= 4 * 1024 * 1024 && /^image\/(png|webp|jpeg)$/.test(f.type) ? f : shrink(f));
