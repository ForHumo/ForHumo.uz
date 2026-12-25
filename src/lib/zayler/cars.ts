// Mashinalar ro'yxati. Rasmlar bir xil pozadagi renderlar: public/zayler/cars/<id>.webp (katta) va <id>-s.webp (ikonka).
// Yangisi: node scripts/zayler-cars/render.mjs. Namuna olingan suratlar mualliflari credits.json'da.
// Mahsulotdagi moslik (ZaylerProduct.cars) shu yerdagi `title` bilan yoziladi.
export type Car = { id: string; brand: string; model: string; title: string; ratio: number; alias: string };

const RAW: [id: string, brand: string, model: string, ratio: number, alias?: string][] = [
    ["cobalt", "Chevrolet", "Cobalt", 1.747, "kobalt"],
    ["gentra", "Chevrolet", "Gentra", 1.87, "ravon daewoo jentra"],
    ["onix", "Chevrolet", "Onix", 1.792, "oniks"],
    ["tracker-2", "Chevrolet", "Tracker", 1.6, "treker"],
    ["lacetti", "Chevrolet", "Lacetti", 1.852],
    ["spark", "Chevrolet", "Spark", 1.787, "ravon r2"],
    ["nexia-3", "Chevrolet", "Nexia 3", 2.183, "ravon r3 neksiya"],
    ["nexia-2", "Chevrolet", "Nexia 2", 2.041, "daewoo neksiya"],
    ["nexia-1", "Chevrolet", "Nexia 1", 1.906, "daewoo neksiya"],
    ["matiz", "Chevrolet", "Matiz", 1.796, "daewoo"],
    ["damas", "Chevrolet", "Damas", 1.482, "daewoo"],
    ["labo", "Chevrolet", "Labo", 1.473, "daewoo"],
    ["malibu-2", "Chevrolet", "Malibu", 2.153, "malibu 2"],
    ["captiva", "Chevrolet", "Captiva", 2.024],
    ["captiva-5", "Chevrolet", "Captiva 5", 1.815],
    ["equinox", "Chevrolet", "Equinox", 1.873],
    ["trailblazer", "Chevrolet", "Trailblazer", 1.74],
    ["traverse", "Chevrolet", "Traverse", 2.094],
    ["tahoe", "Chevrolet", "Tahoe", 1.792, "taxo"],
    ["tahoe-2", "Chevrolet", "Tahoe 2025", 1.744, "taxo"],
    ["orlando", "Chevrolet", "Orlando", 1.83],
    ["epica", "Chevrolet", "Epica", 1.798],
    ["tico", "Chevrolet", "Tico", 1.853, "daewoo tiko"],
    ["byd-song-plus", "BYD", "Song Plus", 1.863],
    ["byd-chazor", "BYD", "Chazor", 2.109, "destroyer 05"],
    ["byd-yuan-up", "BYD", "Yuan Up", 1.873, "atto 2"],
    ["byd-song-pro", "BYD", "Song Pro", 1.821],
    ["byd-dolphin", "BYD", "Dolphin", 1.85],
    ["byd-e2", "BYD", "E2", 1.955],
    ["byd-han", "BYD", "Han", 2.258],
    ["byd-leopard-5", "BYD", "Leopard 5", 1.673],
    ["byd-qin-plus", "BYD", "Qin Plus", 2.119],
    ["byd-seagull", "BYD", "Seagull", 1.678],
    ["byd-seal", "BYD", "Seal", 1.907],
    ["byd-sealion-7", "BYD", "Sea Lion 07", 2.045, "sealion"],
    ["byd-tang", "BYD", "Tang", 1.929],
    ["byd-yuan-plus", "BYD", "Yuan Plus", 1.985, "atto 3"],
    ["kia-bongo", "Kia", "Bongo", 1.356],
    ["kia-carnival", "Kia", "Carnival", 1.935],
    ["kia-k5", "Kia", "K5", 2.058],
    ["kia-seltos", "Kia", "Seltos", 1.734],
    ["kia-sonet", "Kia", "Sonet", 1.756],
    ["kia-sorento", "Kia", "Sorento", 1.834],
    ["kia-sportage", "Kia", "Sportage", 1.926],
    ["hyundai-creta", "Hyundai", "Creta", 2.023],
    ["hyundai-elantra", "Hyundai", "Elantra", 2.305],
    ["hyundai-palisade", "Hyundai", "Palisade", 1.788],
    ["hyundai-porter", "Hyundai", "Porter", 1.925],
    ["hyundai-santa-fe", "Hyundai", "Santa Fe", 1.995],
    ["hyundai-sonata", "Hyundai", "Sonata", 2.08],
    ["hyundai-tucson", "Hyundai", "Tucson", 2.004],
    ["chery-arrizo-8", "Chery", "Arrizo 8", 2.142],
    ["chery-tiggo-7", "Chery", "Tiggo 7 Pro", 1.736],
    ["chery-tiggo-8", "Chery", "Tiggo 8 Pro", 2.018],
    ["haval-h6", "Haval", "H6", 1.852],
    ["haval-jolion", "Haval", "Jolion", 1.938],
    ["geely-coolray", "Geely", "Coolray", 1.929],
    ["geely-monjaro", "Geely", "Monjaro", 1.813],
    ["jetour-dashing", "Jetour", "Dashing", 1.882],
    ["jetour-t2", "Jetour", "T2", 1.64, "traveller"],
    ["jetour-x70", "Jetour", "X70", 1.725],
    ["changan-cs75", "Changan", "CS75 Plus", 2.018],
    ["changan-uni-k", "Changan", "UNI-K", 1.73],
    ["exeed-vx", "Exeed", "VX", 1.764],
    ["toyota-camry", "Toyota", "Camry", 2.098, "kamri"],
    ["toyota-corolla", "Toyota", "Corolla", 2.068],
    ["toyota-lc300", "Toyota", "Land Cruiser 300", 1.854],
    ["toyota-prado", "Toyota", "Land Cruiser Prado", 1.688],
    ["lexus-lx", "Lexus", "LX 600", 2.049],
    ["lada-2107", "Lada", "2107", 2.047, "vaz jiguli"],
    ["lada-granta", "Lada", "Granta", 2.028],
    ["lada-largus", "Lada", "Largus", 1.667],
    ["lada-niva", "Lada", "Niva", 1.734],
    ["lada-vesta", "Lada", "Vesta", 1.76],
    ["gazel", "GAZ", "Gazel", 1.551, "gazelle"],
    ["isuzu-npr", "Isuzu", "NPR", 1.651],
    ["li-l7", "Li Auto", "L7", 1.983, "lixiang"],
    ["li-l9", "Li Auto", "L9", 1.951, "lixiang"],
    ["zeekr-001", "Zeekr", "001", 1.946],
    ["leapmotor-c11", "Leapmotor", "C11", 1.775],
    ["tesla-3", "Tesla", "Model 3", 1.964],
    ["tesla-y", "Tesla", "Model Y", 1.979],
    ["vw-id4", "Volkswagen", "ID.4", 1.872],
    ["bmw-5", "BMW", "5", 2.035],
    ["bmw-x5", "BMW", "X5", 1.811],
    ["mercedes-e", "Mercedes", "E-class", 2.106],
    ["mercedes-g", "Mercedes", "G-class", 1.819, "gelik"],
    ["mercedes-s", "Mercedes", "S-class", 2.025],
];

export const CAR_LIST: Car[] = RAW.map(([id, brand, model, ratio, alias = ""]) => ({ id, brand, model, title: `${brand} ${model}`, ratio, alias }));
export const CAR_BRANDS = [...new Set(CAR_LIST.map((c) => c.brand))];
const BY_TITLE = new Map(CAR_LIST.map((c) => [c.title, c]));
export const carOf = (title: string): Car | undefined => BY_TITLE.get(title);
export const carImg = (c: Car, small = false) => `/zayler/cars/${c.id}${small ? "-s" : ""}.webp?v=2`;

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
