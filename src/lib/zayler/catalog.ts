// Zayler do'koni — mijozga ko'rinadigan turlar va ro'yxatlar (client + server, DB'siz).
export type ShopProduct = {
    article: string; name: string; note: string; brand: string; category: string;
    cars: string[]; specs: [string, string][]; price: number; soldOut: boolean; max: number;
    images: string[]; cutout: boolean; uzumUrl: string | null;
};

export const CATEGORIES = [
    { id: "tormoz", title: "Tormoz", icon: "pad", re: /tormoz|kolodk|disk/i },
    { id: "filtr", title: "Filtr", icon: "filter", re: /filtr/i },
    { id: "sham", title: "Sham", icon: "plug", re: /\bsham/i },
    { id: "amortizator", title: "Amortizator", icon: "shock", re: /amorti/i },
    { id: "akkumulyator", title: "Akkumulyator", icon: "bat", re: /akkum/i },
    { id: "podshipnik", title: "Podshipnik", icon: "bear", re: /podship/i },
    { id: "boshqa", title: "Boshqa", icon: "box", re: /.^/ },
] as const;

export const CARS = ["Chevrolet Cobalt", "Chevrolet Gentra", "Chevrolet Onix", "Chevrolet Tracker"];
export const MAX_QTY = 9;

export const guessCategory = (name: string): string => CATEGORIES.find((c) => c.re.test(name))?.id ?? "boshqa";

/** 285000 → "285 000" */
export const som = (n: number): string => String(Math.round(n)).replace(/\B(?=(\d{3})+$)/g, "\u00a0");

/** Mahsulotning Uzum'dagi sahifasi: faqat uzum.uz havolasi. */
export function uzumLink(s: string): string | null {
    try {
        const u = new URL(s);
        return u.protocol === "https:" && /^(www\.)?uzum\.uz$/.test(u.hostname) ? u.toString() : null;
    } catch {
        return null;
    }
}
