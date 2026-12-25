// Mashinalar ro'yxati. Rasmlar: public/zayler/cars/<id>.webp (katta) va <id>-s.webp (ikonka), mualliflari credits.json'da.
// Mahsulotdagi moslik (ZaylerProduct.cars) shu yerdagi `title` bilan yoziladi.
export type Car = { id: string; brand: string; model: string; title: string; ratio: number; alias: string };

const RAW: [id: string, brand: string, model: string, ratio: number, alias?: string][] = [
    ["cobalt", "Chevrolet", "Cobalt", 1.73, "kobalt"],
    ["gentra", "Chevrolet", "Gentra", 1.696, "ravon daewoo jentra"],
    ["onix", "Chevrolet", "Onix", 1.752, "oniks"],
    ["tracker-2", "Chevrolet", "Tracker", 1.635, "treker"],
    ["lacetti", "Chevrolet", "Lacetti", 1.894],
    ["spark", "Chevrolet", "Spark", 1.744, "ravon r2"],
    ["nexia-3", "Chevrolet", "Nexia 3", 2.205, "ravon r3 neksiya"],
    ["nexia-2", "Chevrolet", "Nexia 2", 2.129, "daewoo neksiya"],
    ["nexia-1", "Chevrolet", "Nexia 1", 1.933, "daewoo neksiya"],
    ["matiz", "Chevrolet", "Matiz", 2.166, "daewoo"],
    ["damas", "Chevrolet", "Damas", 1.479, "daewoo"],
    ["labo", "Chevrolet", "Labo", 1.382, "daewoo"],
    ["malibu-2", "Chevrolet", "Malibu", 2.287, "malibu 2"],
    ["captiva", "Chevrolet", "Captiva", 2.199],
    ["captiva-5", "Chevrolet", "Captiva 5", 1.898],
    ["equinox", "Chevrolet", "Equinox", 1.886],
    ["trailblazer", "Chevrolet", "Trailblazer", 1.814],
    ["traverse", "Chevrolet", "Traverse", 2.098],
    ["tahoe", "Chevrolet", "Tahoe", 1.766, "taxo"],
    ["tahoe-2", "Chevrolet", "Tahoe 2025", 1.717, "taxo"],
    ["orlando", "Chevrolet", "Orlando", 2.24],
    ["epica", "Chevrolet", "Epica", 1.759],
    ["tico", "Chevrolet", "Tico", 1.755, "daewoo tiko"],
    ["byd-song-plus", "BYD", "Song Plus", 1.878],
    ["byd-chazor", "BYD", "Chazor", 2.057, "destroyer 05"],
    ["byd-yuan-up", "BYD", "Yuan Up", 1.898, "atto 2"],
    ["byd-song-pro", "BYD", "Song Pro", 1.572],
    ["byd-dolphin", "BYD", "Dolphin", 1.59],
    ["byd-e2", "BYD", "E2", 1.752],
    ["byd-han", "BYD", "Han", 2.583],
    ["byd-leopard-5", "BYD", "Leopard 5", 1.569],
    ["byd-qin-plus", "BYD", "Qin Plus", 2.281],
    ["byd-seagull", "BYD", "Seagull", 1.67],
    ["byd-seal", "BYD", "Seal", 1.842],
    ["byd-sealion-7", "BYD", "Sea Lion 07", 1.822, "sealion"],
    ["byd-tang", "BYD", "Tang", 2.014],
    ["byd-yuan-plus", "BYD", "Yuan Plus", 1.972, "atto 3"],
    ["kia-bongo", "Kia", "Bongo", 1.2],
    ["kia-carnival", "Kia", "Carnival", 1.89],
    ["kia-k5", "Kia", "K5", 1.955],
    ["kia-seltos", "Kia", "Seltos", 1.66],
    ["kia-sonet", "Kia", "Sonet", 1.727],
    ["kia-sorento", "Kia", "Sorento", 1.61],
    ["kia-sportage", "Kia", "Sportage", 1.874],
    ["hyundai-creta", "Hyundai", "Creta", 1.995],
    ["hyundai-elantra", "Hyundai", "Elantra", 2.575],
    ["hyundai-palisade", "Hyundai", "Palisade", 1.788],
    ["hyundai-porter", "Hyundai", "Porter", 2.199],
    ["hyundai-santa-fe", "Hyundai", "Santa Fe", 1.741],
    ["hyundai-sonata", "Hyundai", "Sonata", 2.009],
    ["hyundai-tucson", "Hyundai", "Tucson", 2.009],
    ["chery-arrizo-8", "Chery", "Arrizo 8", 2.211],
    ["chery-tiggo-7", "Chery", "Tiggo 7 Pro", 1.587],
    ["chery-tiggo-8", "Chery", "Tiggo 8 Pro", 2.098],
    ["haval-h6", "Haval", "H6", 1.686],
    ["haval-jolion", "Haval", "Jolion", 1.933],
    ["geely-coolray", "Geely", "Coolray", 2.048],
    ["geely-monjaro", "Geely", "Monjaro", 1.77],
    ["jetour-dashing", "Jetour", "Dashing", 1.663],
    ["jetour-t2", "Jetour", "T2", 1.475, "traveller"],
    ["jetour-x70", "Jetour", "X70", 1.502],
    ["changan-cs75", "Changan", "CS75 Plus", 2.019],
    ["changan-uni-k", "Changan", "UNI-K", 1.632],
    ["exeed-vx", "Exeed", "VX", 1.61],
    ["toyota-camry", "Toyota", "Camry", 2.228, "kamri"],
    ["toyota-corolla", "Toyota", "Corolla", 2.257],
    ["toyota-lc300", "Toyota", "Land Cruiser 300", 1.784],
    ["toyota-prado", "Toyota", "Land Cruiser Prado", 1.298],
    ["lexus-lx", "Lexus", "LX 600", 2.166],
    ["lada-2107", "Lada", "2107", 2.161, "vaz jiguli"],
    ["lada-granta", "Lada", "Granta", 2.087],
    ["lada-largus", "Lada", "Largus", 1.629],
    ["lada-niva", "Lada", "Niva", 1.657],
    ["lada-vesta", "Lada", "Vesta", 1.723],
    ["gazel", "GAZ", "Gazel", 1.523, "gazelle"],
    ["isuzu-npr", "Isuzu", "NPR", 1.363],
    ["li-l7", "Li Auto", "L7", 1.874, "lixiang"],
    ["li-l9", "Li Auto", "L9", 1.72, "lixiang"],
    ["zeekr-001", "Zeekr", "001", 1.95],
    ["leapmotor-c11", "Leapmotor", "C11", 1.673],
    ["tesla-3", "Tesla", "Model 3", 1.811],
    ["tesla-y", "Tesla", "Model Y", 1.995],
    ["vw-id4", "Volkswagen", "ID.4", 1.886],
    ["bmw-5", "BMW", "5", 2.281],
    ["bmw-x5", "BMW", "X5", 1.773],
    ["mercedes-e", "Mercedes", "E-class", 1.995],
    ["mercedes-g", "Mercedes", "G-class", 1.723, "gelik"],
    ["mercedes-s", "Mercedes", "S-class", 2.024],
];

export const CAR_LIST: Car[] = RAW.map(([id, brand, model, ratio, alias = ""]) => ({ id, brand, model, title: `${brand} ${model}`, ratio, alias }));
export const CAR_BRANDS = [...new Set(CAR_LIST.map((c) => c.brand))];
const BY_TITLE = new Map(CAR_LIST.map((c) => [c.title, c]));
export const carOf = (title: string): Car | undefined => BY_TITLE.get(title);
export const carImg = (c: Car, small = false) => `/zayler/cars/${c.id}${small ? "-s" : ""}.webp`;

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
