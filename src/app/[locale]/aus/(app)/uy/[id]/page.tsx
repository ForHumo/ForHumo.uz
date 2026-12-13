import type { Metadata } from "next";
import { setRequestLocale } from "next-intl/server";
import AusListingDetail from "@/components/aus/aus-listing-detail";

export const metadata: Metadata = {
    title: "AUS Realtor — Uy kartasi",
    robots: { index: false, follow: false },
};

export default async function AusListingPage({ params }: { params: Promise<{ locale: string; id: string }> }) {
    const { locale, id } = await params;
    setRequestLocale(locale);
    return <AusListingDetail id={id} />;
}
