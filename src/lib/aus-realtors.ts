// AUS Realtor — "Realtor'lar" ro'yxati uchun sof funksiyalar (test qilinadigan).
// Maqsad: scraper olib kelgan e'lonlardan bir xil telefon raqamli 3+ e'lon qo'yganlarni
// aniqlash — bular ko'pincha boshqa rieltor/faol sotuvchi, ular bilan jiddiyroq ishlanadi.

export interface RealtorListingLite {
    phone: string | null;
    sellerName: string | null;
    district: string | null;
    dealType?: string | null;
}

export interface RealtorGroup {
    phone: string;          // normallashtirilgan (oxirgi 9 raqam)
    name: string;           // ko'rsatish uchun asosiy ism
    names: string[];        // e'lonlardagi barcha ismlar (dedup)
    count: number;          // e'lonlar soni
    sale: number;           // sotuv e'lonlari
    rent: number;           // ijara e'lonlari
    districts: string[];    // uchragan tumanlar (dedup)
}

/** Telefonni faqat raqamga keltiradi va oxirgi 9 raqamni qaytaradi (+998 variantlarini birlashtirish uchun).
 *  9 raqamdan kam bo'lsa null (yaroqsiz). */
export function normalizeRealtorPhone(phone: string | null | undefined): string | null {
    if (!phone) return null;
    const digits = String(phone).replace(/\D/g, "");
    if (digits.length < 9) return null;
    return digits.slice(-9);
}

/** E'lonlarni normallashtirilgan telefon bo'yicha guruhlaydi; `minCount` dan kam e'lonlilar
 *  chiqarib tashlanadi. Natija e'lon soni bo'yicha kamayish tartibida. */
export function groupRealtors(listings: RealtorListingLite[], minCount = 3): RealtorGroup[] {
    const map = new Map<string, { names: Map<string, number>; districts: Set<string>; count: number; sale: number; rent: number }>();

    for (const l of listings) {
        const phone = normalizeRealtorPhone(l.phone);
        if (!phone) continue;
        let g = map.get(phone);
        if (!g) {
            g = { names: new Map(), districts: new Set(), count: 0, sale: 0, rent: 0 };
            map.set(phone, g);
        }
        g.count += 1;
        if (l.dealType === "RENT") g.rent += 1; else g.sale += 1;
        const nm = (l.sellerName ?? "").trim();
        if (nm) g.names.set(nm, (g.names.get(nm) ?? 0) + 1);
        const d = (l.district ?? "").trim();
        if (d) g.districts.add(d);
    }

    const out: RealtorGroup[] = [];
    for (const [phone, g] of map) {
        if (g.count < minCount) continue;
        // Eng ko'p uchragan ism birinchi
        const names = [...g.names.entries()].sort((a, b) => b[1] - a[1]).map(([n]) => n);
        out.push({
            phone,
            name: names[0] ?? "Noma'lum",
            names,
            count: g.count,
            sale: g.sale,
            rent: g.rent,
            districts: [...g.districts],
        });
    }
    out.sort((a, b) => b.count - a.count);
    return out;
}
