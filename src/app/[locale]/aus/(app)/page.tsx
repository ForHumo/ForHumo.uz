import type { Metadata } from "next";
import { setRequestLocale } from "next-intl/server";
import AusListings from "@/components/aus/aus-listings";

export const metadata: Metadata = {
    title: "AUS Realtor — Uylar",
    robots: { index: false, follow: false },
};

export default async function AusHomePage({ params }: { params: Promise<{ locale: string }> }) {
    const { locale } = await params;
    setRequestLocale(locale);
    return <AusListings />;
}
