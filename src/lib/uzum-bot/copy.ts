// /nusxa: oldingi tovardan barqaror maydonlarni ko'chirish (artikul/narx/rasm/SKU qo'shimchasi ko'chmaydi).
import type { UzumFields } from "./fields";

const DROP: (keyof UzumFields)[] = ["article", "price", "oldPrice", "imageUrls", "skuSuffix"];
const TEXT: (keyof UzumFields)[] = ["nameRu", "nameUz", "descRu", "descUz", "shortRu", "shortUz"];

export function copyFieldsFrom(src: Partial<UzumFields>): Partial<UzumFields> {
    const out: Partial<UzumFields> = { ...src };
    for (const k of DROP) delete out[k];
    return out;
}

/** Nom/tavsiflardagi eski artikulni yangisiga almashtiradi (yangi artikul ma'lum bo'lsa). */
export function retargetArticle(f: Partial<UzumFields>, oldArticle: string): Partial<UzumFields> {
    if (!f.article || f.article === oldArticle || !oldArticle) return f;
    const out = { ...f } as Record<string, unknown>;
    for (const k of TEXT) {
        const v = out[k];
        if (typeof v === "string") out[k] = v.split(oldArticle).join(f.article);
    }
    return out as Partial<UzumFields>;
}
