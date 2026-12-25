// Mashinalar ro'yxati. Rasmlar yopqichdagi mashina pozasidagi oq/kulrang 2D chizmalar, raqamida Zayler: public/zayler/cars/<id>.webp (katta) va <id>-s.webp (ikonka).
// Yangisi: scripts/zayler-cars/*.py (pose → draw/dark → plate → pack). Namuna olingan suratlar mualliflari credits.json'da.
// Mahsulotdagi moslik (ZaylerProduct.cars) shu yerdagi `title` bilan yoziladi.
export type Car = { id: string; brand: string; model: string; title: string; ratio: number; alias: string };

const RAW: [id: string, brand: string, model: string, ratio: number, alias?: string][] = [
    ["cobalt", "Chevrolet", "Cobalt", 2.339, "kobalt"],
    ["gentra", "Chevrolet", "Gentra", 2.525, "ravon daewoo jentra"],
    ["onix", "Chevrolet", "Onix", 2.465, "oniks"],
    ["tracker-2", "Chevrolet", "Tracker", 2.266, "treker"],
    ["lacetti", "Chevrolet", "Lacetti", 2.488],
    ["spark", "Chevrolet", "Spark", 2.408, "ravon r2"],
    ["nexia-3", "Chevrolet", "Nexia 3", 2.836, "ravon r3 neksiya"],
    ["nexia-2", "Chevrolet", "Nexia 2", 2.783, "daewoo neksiya"],
    ["nexia-1", "Chevrolet", "Nexia 1", 2.607, "daewoo neksiya"],
    ["matiz", "Chevrolet", "Matiz", 2.396, "daewoo"],
    ["damas", "Chevrolet", "Damas", 1.966, "daewoo"],
    ["labo", "Chevrolet", "Labo", 1.982, "daewoo"],
    ["malibu-2", "Chevrolet", "Malibu", 2.935, "malibu 2"],
    ["captiva", "Chevrolet", "Captiva", 2.65],
    ["captiva-5", "Chevrolet", "Captiva 5", 2.439],
    ["equinox", "Chevrolet", "Equinox", 2.53],
    ["trailblazer", "Chevrolet", "Trailblazer", 2.459],
    ["traverse", "Chevrolet", "Traverse", 2.75],
    ["tahoe", "Chevrolet", "Tahoe", 2.219, "taxo"],
    ["tahoe-2", "Chevrolet", "Tahoe 2025", 2.381, "taxo"],
    ["orlando", "Chevrolet", "Orlando", 2.404],
    ["epica", "Chevrolet", "Epica", 2.439],
    ["tico", "Chevrolet", "Tico", 2.408, "daewoo tiko"],
    ["byd-song-plus", "BYD", "Song Plus", 2.541],
    ["byd-chazor", "BYD", "Chazor", 2.85, "destroyer 05"],
    ["byd-yuan-up", "BYD", "Yuan Up", 2.521, "atto 2"],
    ["byd-song-pro", "BYD", "Song Pro", 2.47],
    ["byd-dolphin", "BYD", "Dolphin", 2.492],
    ["byd-e2", "BYD", "E2", 2.593],
    ["byd-han", "BYD", "Han", 3.03],
    ["byd-leopard-5", "BYD", "Leopard 5", 2.259],
    ["byd-qin-plus", "BYD", "Qin Plus", 2.844],
    ["byd-seagull", "BYD", "Seagull", 2.262],
    ["byd-seal", "BYD", "Seal", 2.582],
    ["byd-sealion-7", "BYD", "Sea Lion 07", 2.727, "sealion"],
    ["byd-tang", "BYD", "Tang", 2.577],
    ["byd-yuan-plus", "BYD", "Yuan Plus", 2.609, "atto 3"],
    ["kia-bongo", "Kia", "Bongo", 1.754],
    ["kia-carnival", "Kia", "Carnival", 2.582],
    ["kia-k5", "Kia", "K5", 2.823],
    ["kia-seltos", "Kia", "Seltos", 2.373],
    ["kia-sonet", "Kia", "Sonet", 2.353],
    ["kia-sorento", "Kia", "Sorento", 2.494],
    ["kia-sportage", "Kia", "Sportage", 2.632],
    ["hyundai-creta", "Hyundai", "Creta", 2.595],
    ["hyundai-elantra", "Hyundai", "Elantra", 3.08],
    ["hyundai-palisade", "Hyundai", "Palisade", 2.451],
    ["hyundai-porter", "Hyundai", "Porter", 2.542],
    ["hyundai-santa-fe", "Hyundai", "Santa Fe", 2.577],
    ["hyundai-sonata", "Hyundai", "Sonata", 2.834],
    ["hyundai-tucson", "Hyundai", "Tucson", 2.568],
    ["chery-arrizo-8", "Chery", "Arrizo 8", 2.874],
    ["chery-tiggo-7", "Chery", "Tiggo 7 Pro", 2.37],
    ["chery-tiggo-8", "Chery", "Tiggo 8 Pro", 2.622],
    ["haval-h6", "Haval", "H6", 2.463],
    ["haval-jolion", "Haval", "Jolion", 2.586],
    ["geely-coolray", "Geely", "Coolray", 2.577],
    ["geely-monjaro", "Geely", "Monjaro", 2.435],
    ["jetour-dashing", "Jetour", "Dashing", 2.525],
    ["jetour-t2", "Jetour", "T2", 2.235, "traveller"],
    ["jetour-x70", "Jetour", "X70", 2.342],
    ["changan-cs75", "Changan", "CS75 Plus", 2.686],
    ["changan-uni-k", "Changan", "UNI-K", 2.333],
    ["exeed-vx", "Exeed", "VX", 2.412],
    ["toyota-camry", "Toyota", "Camry", 2.841, "kamri"],
    ["toyota-corolla", "Toyota", "Corolla", 2.799],
    ["toyota-lc300", "Toyota", "Land Cruiser 300", 2.53],
    ["toyota-prado", "Toyota", "Land Cruiser Prado", 2.266],
    ["lexus-lx", "Lexus", "LX 600", 2.621],
    ["lada-2107", "Lada", "2107", 2.75, "vaz jiguli"],
    ["lada-granta", "Lada", "Granta", 2.722],
    ["lada-largus", "Lada", "Largus", 2.241],
    ["lada-niva", "Lada", "Niva", 2.333],
    ["lada-vesta", "Lada", "Vesta", 2.366],
    ["gazel", "GAZ", "Gazel", 1.991, "gazelle"],
    ["isuzu-npr", "Isuzu", "NPR", 2.222],
    ["li-l7", "Li Auto", "L7", 2.669, "lixiang"],
    ["li-l9", "Li Auto", "L9", 2.625, "lixiang"],
    ["zeekr-001", "Zeekr", "001", 2.627],
    ["leapmotor-c11", "Leapmotor", "C11", 2.392],
    ["tesla-3", "Tesla", "Model 3", 2.632],
    ["tesla-y", "Tesla", "Model Y", 2.648],
    ["vw-id4", "Volkswagen", "ID.4", 2.538],
    ["bmw-5", "BMW", "5", 2.804],
    ["bmw-x5", "BMW", "X5", 2.377],
    ["mercedes-e", "Mercedes", "E-class", 2.836],
    ["mercedes-g", "Mercedes", "G-class", 2.283, "gelik"],
    ["mercedes-s", "Mercedes", "S-class", 2.742],
];

export const CAR_LIST: Car[] = RAW.map(([id, brand, model, ratio, alias = ""]) => ({ id, brand, model, title: `${brand} ${model}`, ratio, alias }));
export const CAR_BRANDS = [...new Set(CAR_LIST.map((c) => c.brand))];
const BY_TITLE = new Map(CAR_LIST.map((c) => [c.title, c]));
export const carOf = (title: string): Car | undefined => BY_TITLE.get(title);
export const carImg = (c: Car, small = false) => `/zayler/cars/${c.id}${small ? "-s" : ""}.webp?v=3`;

const norm = (s: string) => ` ${s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim()} `;
export const findCars = (q: string): Car[] => {
    const words = norm(q).trim().split(" ").filter(Boolean);
    return CAR_LIST.filter((c) => { const t = norm(`${c.title} ${c.alias}`); return words.every((w) => t.includes(w)); });
};

// Kirillcha nomlar Uzum'dagi ruscha sarlavhalarda uchraydi.
const RU: Record<string, string> = { cobalt: "кобальт", gentra: "джентра", onix: "оникс", "tracker-2": "трекер", lacetti: "лачетти", spark: "спарк", matiz: "матиз", damas: "дамас", labo: "лабо", "malibu-2": "малибу", captiva: "каптива", equinox: "эквинокс", trailblazer: "трейлблейзер", traverse: "траверс", tahoe: "тахо", orlando: "орландо", epica: "эпика" };
/** Tovar NOMIDA aniq yozilgan modellar. Moslikni taxmin qilmaydi: nomda bo'lmasa bo'sh. */
export function guessCars(name: string): string[] {
    const t = norm(name);
    const hits = CAR_LIST.filter((c) => {
        // Qisqa yoki umumiy so'z (Han, Seal, T2, 5) brendi bilan yozilgandagina hisoblanadi.
        const m = norm(c.model), plain = c.brand === "Chevrolet" && c.model.length > 3;
        return t.includes(norm(c.title)) || (plain && t.includes(m)) || (RU[c.id] && t.includes(` ${RU[c.id]} `));
    });
    // "Captiva 5" topilsa "Captiva" ham mos kelib qoladi: aniqrog'i qoladi.
    return hits.filter((c) => !hits.some((h) => h !== c && h.model.startsWith(`${c.model} `))).map((c) => c.title);
}
