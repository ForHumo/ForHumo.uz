import type { Metadata } from "next";
import { setRequestLocale } from "next-intl/server";
import AusSaved from "@/components/aus/aus-saved";

export const metadata: Metadata = {
    title: "AUS Realtor — Saqlanganlar",
    robots: { index: false, follow: false },
};

export default async function AusSavedPage({ params }: { params: Promise<{ locale: string }> }) {
    const { locale } = await params;
    setRequestLocale(locale);
    return <AusSaved />;
}
