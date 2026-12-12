// Uzum yuklash xatosi (skrinshot / matn / xato fayli) → bitta AI chaqiruvi → o'zbekcha tushuntirish + tuzatishlar.
import { aiJSON, aiVisionInline } from "@/lib/ai";
import { parseJsonLoose } from "./ai-extract";
import { FIXABLE, sanitizeUzumFixes } from "./uzum-errors";

export type ErrItem = { article: string; summary: string };

function prompt(errorText: string, items: ErrItem[]): string {
    return [
        "Sen Uzum Market sotuvchi yordamchisisan. Uzum tovar faylini yuklashda xato berdi.",
        "Vazifa: xatoni oddiy o'zbek tilida (lotin) 1-4 gapda tushuntir va tuzatishlarni JSON qilib ber.",
        "Faqat ANIQ bilgan tuzatishni 'fixes'ga yoz (masalan SKU band bo'lsa skuSuffix \"-2\"). Qiymatni bilmasang 'ask'ga yoz — bot foydalanuvchidan so'raydi. O'ylab topma.",
        `Maydonlar: ${FIXABLE.join(", ")}. Narx so'mda, og'irlik grammda, o'lchamlar mm.`,
        'JSON: {"explanation": string, "fixes": [{"article","field","value"}], "ask": [{"article","field"}]}',
        "",
        "Partiyadagi tovarlar (artikul | qisqacha):",
        ...items.map((i) => `${i.article} | ${i.summary}`),
        "",
        errorText ? `Uzum xatosi matni:\n${errorText.slice(0, 12000)}` : "Uzum xatosi rasmda.",
    ].join("\n");
}

export async function aiAnalyzeUzumError(p: { errorText: string; image?: { mime_type: string; data: string }; items: ErrItem[] }) {
    const articles = p.items.map((i) => i.article);
    try {
        const pr = prompt(p.errorText, p.items);
        const raw = p.image
            ? parseJsonLoose(await aiVisionInline(pr, [p.image], { json: true, temperature: 0.2 }))
            : await aiJSON<Record<string, unknown>>(pr, { temperature: 0.2 });
        return sanitizeUzumFixes(raw, articles);
    } catch {
        return sanitizeUzumFixes(null, articles);
    }
}
