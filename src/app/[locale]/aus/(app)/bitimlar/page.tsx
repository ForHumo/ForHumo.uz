import type { Metadata } from "next";
import { setRequestLocale } from "next-intl/server";
import AusDeals from "@/components/aus/aus-deals";

export const metadata: Metadata = {
    title: "AUS Realtor — Bitimlar",
    robots: { index: false, follow: false },
};

export default async function AusDealsPage({ params }: { params: Promise<{ locale: string }> }) {
    const { locale } = await params;
    setRequestLocale(locale);
    return <AusDeals />;
}
