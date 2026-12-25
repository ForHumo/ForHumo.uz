// AUS Realtor — O'zbekiston viloyat/tuman ma'lumotnomasi (manzil filtri uchun).
// Qidiruv filtrida ishlatiladi: viloyat tanlansa — uning barcha tumanlari belgilanadi;
// "Barcha tumanlar" dropdown esa viloyat sarlavhasi (tanlab bo'lmaydigan) + tumanlar
// (tanlanadigan) ko'rinishida guruhlab ko'rsatadi. Alifbo tartibida.
//
// Eslatma: tuman NOMI filtr qiymati sifatida ishlatiladi. buildListingWhere uni
// lib/aus-district.ts (bazadagi boshqa yozuvlar + ruscha) orqali e'lon `district` maydoniga moslaydi. joymee ma'lumotining aksariyati Toshkent shahri — boshqa viloyatlarda
// e'lon kam yoki yo'q bo'lishi mumkin (filtr baribir to'g'ri ishlaydi, shunchaki bo'sh chiqadi).

export interface UzRegion {
    /** Viloyat / shahar / respublika nomi (Control A'da ko'rinadi, Control B'da sarlavha). */
    name: string;
    /** Shu hududning tumanlari (alifbo tartibida). */
    districts: string[];
}

// Viloyatlar alifbo tartibida; har birining tumanlari ham alifbo tartibida.
// Toshkent shahri tumanlari realtor-i18n.ts DISTRICTS bilan AYNAN bir xil yozilgan
// (AI qaytargan tuman nomi cascade'da to'g'ri belgilangan ko'rinishi uchun).
export const UZ_REGIONS: UzRegion[] = [
    {
        name: "Andijon viloyati",
        districts: ["Andijon", "Asaka", "Baliqchi", "Bo'z", "Buloqboshi", "Izboskan", "Jalaquduq", "Marhamat", "Oltinko'l", "Paxtaobod", "Qo'rg'ontepa", "Shahrixon", "Ulug'nor", "Xo'jaobod", "Xonobod"],
    },
    {
        name: "Buxoro viloyati",
        districts: ["Buxoro", "G'ijduvon", "Jondor", "Kogon", "Olot", "Peshku", "Qorako'l", "Qorovulbozor", "Romitan", "Shofirkon", "Vobkent"],
    },
    {
        name: "Farg'ona viloyati",
        districts: ["Bag'dod", "Beshariq", "Buvayda", "Dang'ara", "Farg'ona", "Furqat", "Marg'ilon", "Oltiariq", "Qo'qon", "Qo'shtepa", "Quva", "Quvasoy", "Rishton", "So'x", "Toshloq", "Uchko'prik", "O'zbekiston", "Yozyovon"],
    },
    {
        name: "Jizzax viloyati",
        districts: ["Arnasoy", "Baxmal", "Do'stlik", "Forish", "G'allaorol", "Jizzax", "Mirzacho'l", "Paxtakor", "Sharof Rashidov", "Yangiobod", "Zafarobod", "Zarbdor", "Zomin"],
    },
    {
        name: "Namangan viloyati",
        districts: ["Chortoq", "Chust", "Davlatobod", "Kosonsoy", "Mingbuloq", "Namangan", "Norin", "Pop", "To'raqo'rg'on", "Uchqo'rg'on", "Uychi", "Yangi Namangan", "Yangiqo'rg'on"],
    },
    {
        name: "Navoiy viloyati",
        districts: ["Karmana", "Konimex", "Navbahor", "Navoiy", "Nurota", "Qiziltepa", "Tomdi", "Uchquduq", "Xatirchi", "Zarafshon"],
    },
    {
        name: "Qashqadaryo viloyati",
        districts: ["Chiroqchi", "Dehqonobod", "G'uzor", "Kasbi", "Kitob", "Ko'kdala", "Koson", "Mirishkor", "Muborak", "Nishon", "Qamashi", "Qarshi", "Shahrisabz", "Yakkabog'"],
    },
    {
        name: "Qoraqalpog'iston Respublikasi",
        districts: ["Amudaryo", "Beruniy", "Chimboy", "Ellikqal'a", "Kegeyli", "Mo'ynoq", "Nukus", "Qanliko'l", "Qo'ng'irot", "Qorao'zak", "Shumanay", "Taxiatosh", "Taxtako'pir", "To'rtko'l", "Xo'jayli"],
    },
    {
        name: "Samarqand viloyati",
        districts: ["Bulung'ur", "Ishtixon", "Jomboy", "Kattaqo'rg'on", "Narpay", "Nurobod", "Oqdaryo", "Pastdarg'om", "Payariq", "Paxtachi", "Qo'shrabot", "Samarqand", "Toyloq", "Urgut"],
    },
    {
        name: "Sirdaryo viloyati",
        districts: ["Boyovut", "Guliston", "Mirzaobod", "Oqoltin", "Sardoba", "Sayxunobod", "Shirin", "Sirdaryo", "Xovos", "Yangiyer"],
    },
    {
        name: "Surxondaryo viloyati",
        districts: ["Angor", "Bandixon", "Boysun", "Denov", "Jarqo'rg'on", "Muzrabot", "Oltinsoy", "Qiziriq", "Qumqo'rg'on", "Sariosiyo", "Sherobod", "Sho'rchi", "Termiz", "Uzun"],
    },
    {
        name: "Toshkent shahri",
        districts: ["Bektemir", "Chilonzor", "Mirobod", "Mirzo Ulug'bek", "Olmazor", "Sergeli", "Shayxontohur", "Uchtepa", "Yakkasaroy", "Yangi Toshkent", "Yangihayot", "Yashnobod", "Yunusobod"],
    },
    {
        name: "Toshkent viloyati",
        districts: ["Angren", "Bekobod", "Bo'ka", "Bo'stonliq", "Chinoz", "Chirchiq", "Nurafshon", "Ohangaron", "Olmaliq", "Oqqo'rg'on", "O'rtachirchiq", "Parkent", "Piskent", "Qibray", "Quyichirchiq", "Toshkent tumani", "Yangiyo'l", "Yuqorichirchiq", "Zangiota"],
    },
    {
        name: "Xorazm viloyati",
        districts: ["Bog'ot", "Gurlan", "Hazorasp", "Qo'shko'pir", "Shovot", "Tuproqqal'a", "Urganch", "Xiva", "Xonqa", "Yangiariq", "Yangibozor"],
    },
];

/** Control A uchun — faqat viloyat/shahar/respublika nomlari (alifbo tartibida). */
export const UZ_REGION_NAMES: string[] = UZ_REGIONS.map((r) => r.name);

/** Tuman nomidan uning hududini topish (Control A'ni B bilan sinxronlash uchun). */
export function regionOfDistrict(district: string): string | null {
    for (const r of UZ_REGIONS) if (r.districts.includes(district)) return r.name;
    return null;
}

/** Hudud nomidan uning tumanlari ro'yxati. */
export function districtsOfRegion(name: string): string[] {
    return UZ_REGIONS.find((r) => r.name === name)?.districts ?? [];
}
