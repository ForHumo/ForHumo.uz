// Huquqim — murojaat qabul qiluvchilar katalogi. AI bu manzillarni HECH QACHON o'zi yozmaydi:
// faqat shu ro'yxatdagi id'ni taklif qiladi. Ommaga faqat `verifiedAt` to'ldirilgan yozuvlar chiqadi.
// Yangi organ: rasmiy manbadan tekshiring, `source` ga havola, `verifiedAt` ga sana yozing.
// Tekshirilmagan yozuvga aloqa manzili (url/email/telegram) qo'ymang.

export interface CatalogOrgan {
  id: string;
  name: string;
  kind: "portal" | "organ";
  url?: string;
  androidPackage?: string;
  email?: string;
  telegram?: string;
  topics: string[];
  verifiedAt: string;
  source: string;
}

export const CATALOG_VERSION = "2026-12-04b";

export const CATALOG: CatalogOrgan[] = [
  {
    id: "pm",
    name: "Prezidentning Virtual qabulxonasi",
    kind: "portal",
    url: "https://pm.gov.uz",
    topics: ["umumiy", "davlat organlari ustidan shikoyat"],
    verifiedAt: "2026-12-04",
    source: "https://pm.gov.uz",
  },
  {
    id: "my",
    name: "Yagona interaktiv davlat xizmatlari portali (my.gov.uz)",
    kind: "portal",
    url: "https://my.gov.uz",
    // Play Store: "MyGov: Davlat xizmatlari" (Uzinfocom), 2026-12-04 tekshirildi.
    androidPackage: "uz.uzinfocom.mygov",
    topics: ["davlat xizmatlari", "ariza"],
    verifiedAt: "2026-12-04",
    source: "https://my.gov.uz",
  },
  // Quyidagilar founder tasdiqlashini kutmoqda (docs/superpowers/specs/huquqim-katalog-qoralama.md).
  { id: "mehnat-inspeksiya", name: "Davlat mehnat inspeksiyasi", kind: "organ", topics: ["ish haqi", "mehnat"], verifiedAt: "", source: "" },
  { id: "prokuratura", name: "Prokuratura", kind: "organ", topics: ["qonun buzilishi"], verifiedAt: "", source: "" },
  { id: "iiv", name: "Ichki ishlar organlari", kind: "organ", topics: ["huquqbuzarlik", "jinoyat"], verifiedAt: "", source: "" },
  { id: "istemolchi", name: "Raqobatni rivojlantirish va iste'molchilar huquqlarini himoya qilish qo'mitasi", kind: "organ", topics: ["iste'molchi", "xizmat sifati"], verifiedAt: "", source: "" },
];

export function publicCatalog(): { version: string; organs: Omit<CatalogOrgan, "source">[] } {
  return {
    version: CATALOG_VERSION,
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    organs: CATALOG.filter(o => o.verifiedAt).map(({ source, ...rest }) => rest),
  };
}
