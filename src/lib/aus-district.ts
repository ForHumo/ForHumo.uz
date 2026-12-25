// AUS Realtor — tuman nomini bazadagi har xil yozuvlarga moslash (sof).
// Joymee ayrim tumanlarni boshqacha yozadi ("Shayxontoxur", "Marxamat", "Pskent"), kunlik yig'uvchi esa
// ruscha manzil beradi ("Юнусабадский район"). Moslash SO'Z BOSHIDAN: "Chirchiq" filtri "Yuqorichirchiq"ni,
// "Koson" filtri "Kosonsoy"ni ushlamasligi shart.
import type { Prisma } from "@prisma/client";
import { UZ_REGIONS, districtsOfRegion } from "./uz-regions";

/** Label → qo'shimcha yozuvlar. Ruschasi o'zak ko'rinishida ("чиланзар" → "Чиланзарский район"). */
const SPELLINGS: Record<string, string[]> = {
    "Bektemir": ["бектемир"],
    "Chilonzor": ["Chilanzar", "Chilonzar", "чиланзар", "чилонзор"],
    "Mirobod": ["Mirabad", "мирабад", "миробод"],
    "Mirzo Ulug'bek": ["mirzo-ulugbek", "Mirzo Ulugbek", "мирзо-улугбек", "мирзо улугбек"],
    "Olmazor": ["Almazar", "алмазар", "олмазор"],
    "Sergeli": ["сергели"],
    "Shayxontohur": ["Shayxontoxur", "Shayhontohur", "шайхантахур", "шайхонтохур"],
    "Uchtepa": ["учтеп"],
    "Yakkasaroy": ["Yakkasaray", "яккасар"],
    "Yangihayot": ["Yangi hayot", "янгихает", "янгихаёт", "янгиҳаёт"],
    "Yangi Toshkent": ["янги ташкент", "янги тошкент"],
    "Yashnobod": ["Yashnabad", "яшнабад", "яшнобод", "хамзин"],
    "Yunusobod": ["Yunusabad", "юнусабад", "юнусобод"],
    "Angren": ["ангрен"],
    "Bekobod": ["бекабад"],
    "Bo'ka": ["букинск"],
    "Bo'stonliq": ["бостанлык"],
    "Chinoz": ["чиназ"],
    "Chirchiq": ["чирчик"],
    "Nurafshon": ["нурафшон", "нурафшан"],
    "Ohangaron": ["Oxongaron", "ахангаран"],
    "Olmaliq": ["алмалык"],
    "Oqqo'rg'on": ["аккурган"],
    "O'rtachirchiq": ["среднечирчик"],
    "Parkent": ["паркент"],
    "Piskent": ["Pskent", "пскент", "пискент"],
    "Qibray": ["кибрай"],
    "Quyichirchiq": ["нижнечирчик"],
    "Toshkent tumani": ["ташкентский район"],
    "Yangiyo'l": ["янгиюль"],
    "Yuqorichirchiq": ["верхнечирчик"],
    "Zangiota": ["зангиат", "зангиот"],
    "Marhamat": ["Marxamat"],
    "Shahrixon": ["Shaxrixon"],
    "Xo'jaobod": ["Ho'jaobod"],
    "Bo'z": ["Bo'ston"],
    "Bag'dod": ["Bog'dod"],
    "Navbahor": ["Navbaxor"],
    "Shahrisabz": ["Shaxrisabz"],
    "Toyloq": ["Tayloq"],
};

const isCyrillic = (s: string) => /[а-яёўқғҳ]/i.test(s);
const spellings = (label: string) => [label, ...(SPELLINGS[label] ?? [])];
/** Yozuv boshlanishi: kirill — o'zak, lotin — butun so'z ("Quva " ≠ "Quvasoy"). */
const prefix = (v: string) => (isCyrillic(v) ? v : `${v} `);

/** Bitta filtr qiymati (tuman yoki viloyat nomi) uchun OR shartlari. */
export function districtWhere(label: string): Prisma.RealtorListingWhereInput[] {
    const region = districtsOfRegion(label);
    const names = region.length ? [label, ...region.flatMap(spellings)] : spellings(label);
    return names.flatMap((v) => [
        { district: { equals: v, mode: "insensitive" as const } },
        { district: { startsWith: prefix(v), mode: "insensitive" as const } },
        { district: null, addressText: { contains: v, mode: "insensitive" as const } }, // tumani yozilmagan e'lon
    ]);
}

const LOOKUP = UZ_REGIONS.flatMap((r) => r.districts).flatMap((label) => spellings(label).map((v) => ({ label, v: v.toLowerCase() })));
const labelCache = new Map<string, string | null>();

/** Bazadagi istalgan yozuv → filtrdagi yagona nom ("Shayxontoxur tumani" → "Shayxontohur"). */
export function districtLabel(raw: string | null | undefined): string | null {
    const s = (raw ?? "").trim().toLowerCase().replace(/[‘’ʻʼ`]/g, "'");
    if (!s) return null;
    const known = labelCache.get(s);
    if (known !== undefined) return known;
    const hit = LOOKUP.find(({ v }) => s === v)?.label ?? LOOKUP.find(({ v }) => s.startsWith(prefix(v)))?.label ?? null;
    if (labelCache.size < 5000) labelCache.set(s, hit);
    return hit;
}

/** Ruscha tuman nomini o'zbekcha ko'rinishga o'giradi; lotin yoki notanish yozuv o'zgarmaydi. */
export function canonDistrict(raw: string | null | undefined): string | null {
    const s = raw?.trim();
    if (!s) return null;
    const label = isCyrillic(s) ? districtLabel(s) : null;
    if (!label) return s;
    if (label === "Yangi Toshkent" || label.endsWith(" tumani")) return label;
    return `${label} ${/район|туман/i.test(s) ? "tumani" : "shahar"}`;
}

/** Joymee manzilidan ("город Ташкент, Юнусабадский район, ...") tumanni topadi; topilmasa oxirgi qismi. */
export function districtFromAddress(address: string | null | undefined): string | null {
    const parts = (address ?? "").split(",").map((p) => p.trim()).filter(Boolean);
    return canonDistrict(parts.find((p) => districtLabel(p)) ?? parts.at(-1));
}
