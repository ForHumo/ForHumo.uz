"use client";

// AUS Realtor — interfeys tili. Manba matn = o'zbekcha, kalit ham shu matnning o'zi (lib/aus-i18n.ts).
import { useCallback } from "react";
import { useParams } from "next/navigation";
import { ausT } from "@/lib/aus-i18n";

export type AusTr = (text: string, ...args: (string | number)[]) => string;

export function useAusT(): AusTr {
    const locale = (useParams()?.locale as string) || "uz";
    return useCallback((text, ...args) => ausT(locale, text, args), [locale]);
}
