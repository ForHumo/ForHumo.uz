// Mashinalar ro'yxati. Rasmlar yopqichdagi mashina pozasidagi oq/kulrang 2D chizmalar, raqamida Zayler: public/zayler/cars/<id>.webp (katta) va <id>-s.webp (ikonka).
// Yangisi: scripts/zayler-cars/*.py (pose → draw/dark → plate → pack). Namuna olingan suratlar mualliflari credits.json'da.
// Mahsulotdagi moslik (ZaylerProduct.cars) shu yerdagi `title` bilan yoziladi.
export type Car = { id: string; brand: string; model: string; title: string; ratio: number; alias: string };

const RAW: [id: string, brand: string, model: string, ratio: number, alias?: string][] = [
    ["cobalt", "Chevrolet", "Cobalt", 1.938, "kobalt"],
    ["gentra", "Chevrolet", "Gentra", 1.868, "ravon daewoo jentra"],
    ["onix", "Chevrolet", "Onix", 1.756, "oniks"],
    ["tracker-2", "Chevrolet", "Tracker", 1.636, "treker"],
    ["lacetti", "Chevrolet", "Lacetti", 1.847],
    ["spark", "Chevrolet", "Spark", 1.753, "ravon r2"],
    ["nexia-3", "Chevrolet", "Nexia 3", 2.127, "ravon r3 neksiya"],
    ["nexia-2", "Chevrolet", "Nexia 2", 1.983, "daewoo neksiya"],
    ["nexia-1", "Chevrolet", "Nexia 1", 1.879, "daewoo neksiya"],
    ["matiz", "Chevrolet", "Matiz", 1.76, "daewoo"],
    ["damas", "Chevrolet", "Damas", 1.482, "daewoo"],
    ["labo", "Chevrolet", "Labo", 1.477, "daewoo"],
    ["malibu-2", "Chevrolet", "Malibu", 2.086, "malibu 2"],
    ["captiva", "Chevrolet", "Captiva", 1.979],
    ["captiva-5", "Chevrolet", "Captiva 5", 1.775],
    ["equinox", "Chevrolet", "Equinox", 1.864],
    ["trailblazer", "Chevrolet", "Trailblazer", 1.798],
    ["traverse", "Chevrolet", "Traverse", 2.039],
    ["tahoe", "Chevrolet", "Tahoe", 1.779, "taxo"],
    ["tahoe-2", "Chevrolet", "Tahoe 2025", 1.723, "taxo"],
    ["orlando", "Chevrolet", "Orlando", 1.916],
    ["epica", "Chevrolet", "Epica", 1.806],
    ["tico", "Chevrolet", "Tico", 1.842, "daewoo tiko"],
    ["byd-song-plus", "BYD", "Song Plus", 1.857],
    ["byd-chazor", "BYD", "Chazor", 2.089, "destroyer 05"],
    ["byd-yuan-up", "BYD", "Yuan Up", 1.842, "atto 2"],
    ["byd-song-pro", "BYD", "Song Pro", 1.815],
    ["byd-dolphin", "BYD", "Dolphin", 1.846],
    ["byd-e2", "BYD", "E2", 1.95],
    ["byd-han", "BYD", "Han", 2.21],
    ["byd-leopard-5", "BYD", "Leopard 5", 1.659],
    ["byd-qin-plus", "BYD", "Qin Plus", 2.071],
    ["byd-seagull", "BYD", "Seagull", 1.677],
    ["byd-seal", "BYD", "Seal", 1.901],
    ["byd-sealion-7", "BYD", "Sea Lion 07", 2.039, "sealion"],
    ["byd-tang", "BYD", "Tang", 1.906],
    ["byd-yuan-plus", "BYD", "Yuan Plus", 1.975, "atto 3"],
    ["kia-bongo", "Kia", "Bongo", 1.355],
    ["kia-carnival", "Kia", "Carnival", 1.93],
    ["kia-k5", "Kia", "K5", 2.017],
    ["kia-seltos", "Kia", "Seltos", 1.729],
    ["kia-sonet", "Kia", "Sonet", 1.743],
    ["kia-sorento", "Kia", "Sorento", 1.81],
    ["kia-sportage", "Kia", "Sportage", 1.887],
    ["hyundai-creta", "Hyundai", "Creta", 1.978],
    ["hyundai-elantra", "Hyundai", "Elantra", 2.235],
    ["hyundai-palisade", "Hyundai", "Palisade", 1.784],
    ["hyundai-porter", "Hyundai", "Porter", 1.886],
    ["hyundai-santa-fe", "Hyundai", "Santa Fe", 1.963],
    ["hyundai-sonata", "Hyundai", "Sonata", 2.071],
    ["hyundai-tucson", "Hyundai", "Tucson", 1.999],
    ["chery-arrizo-8", "Chery", "Arrizo 8", 2.118],
    ["chery-tiggo-7", "Chery", "Tiggo 7 Pro", 1.727],
    ["chery-tiggo-8", "Chery", "Tiggo 8 Pro", 1.99],
    ["haval-h6", "Haval", "H6", 1.846],
    ["haval-jolion", "Haval", "Jolion", 1.916],
    ["geely-coolray", "Geely", "Coolray", 1.873],
    ["geely-monjaro", "Geely", "Monjaro", 1.798],
    ["jetour-dashing", "Jetour", "Dashing", 1.873],
    ["jetour-t2", "Jetour", "T2", 1.636, "traveller"],
    ["jetour-x70", "Jetour", "X70", 1.706],
    ["changan-cs75", "Changan", "CS75 Plus", 1.996],
    ["changan-uni-k", "Changan", "UNI-K", 1.727],
    ["exeed-vx", "Exeed", "VX", 1.758],
    ["toyota-camry", "Toyota", "Camry", 2.071, "kamri"],
    ["toyota-corolla", "Toyota", "Corolla", 2.047],
    ["toyota-lc300", "Toyota", "Land Cruiser 300", 1.815],
    ["toyota-prado", "Toyota", "Land Cruiser Prado", 1.68],
    ["lexus-lx", "Lexus", "LX 600", 1.997],
    ["lada-2107", "Lada", "2107", 1.988, "vaz jiguli"],
    ["lada-granta", "Lada", "Granta", 1.993],
    ["lada-largus", "Lada", "Largus", 1.718],
    ["lada-niva", "Lada", "Niva", 1.729],
    ["lada-vesta", "Lada", "Vesta", 1.755],
    ["gazel", "GAZ", "Gazel", 1.53, "gazelle"],
    ["isuzu-npr", "Isuzu", "NPR", 1.653],
    ["li-l7", "Li Auto", "L7", 1.97, "lixiang"],
    ["li-l9", "Li Auto", "L9", 1.922, "lixiang"],
    ["zeekr-001", "Zeekr", "001", 1.939],
    ["leapmotor-c11", "Leapmotor", "C11", 1.765],
    ["tesla-3", "Tesla", "Model 3", 1.95],
    ["tesla-y", "Tesla", "Model Y", 1.943],
    ["vw-id4", "Volkswagen", "ID.4", 1.854],
    ["bmw-5", "BMW", "5", 1.981],
    ["bmw-x5", "BMW", "X5", 1.778],
    ["mercedes-e", "Mercedes", "E-class", 2.099],
    ["mercedes-g", "Mercedes", "G-class", 1.771, "gelik"],
    ["mercedes-s", "Mercedes", "S-class", 2.019],
];

export const CAR_LIST: Car[] = RAW.map(([id, brand, model, ratio, alias = ""]) => ({ id, brand, model, title: `${brand} ${model}`, ratio, alias }));
export const CAR_BRANDS = [...new Set(CAR_LIST.map((c) => c.brand))];
const BY_TITLE = new Map(CAR_LIST.map((c) => [c.title, c]));
export const carOf = (title: string): Car | undefined => BY_TITLE.get(title);
export const carImg = (c: Car, small = false) => `/zayler/cars/${c.id}${small ? "-s" : ""}.webp?v=4`;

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
