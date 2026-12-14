import type { Metadata } from "next";
import { setRequestLocale } from "next-intl/server";
import AusRealtors from "@/components/aus/aus-realtors";

export const metadata: Metadata = {
    title: "AUS Realtor — Realtor'lar",
    robots: { index: false, follow: false },
};

export default async function AusRealtorsPage({ params }: { params: Promise<{ locale: string }> }) {
    const { locale } = await params;
    setRequestLocale(locale);
    return <AusRealtors />;
}
