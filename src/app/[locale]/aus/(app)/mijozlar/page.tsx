import type { Metadata } from "next";
import { setRequestLocale } from "next-intl/server";
import AusBuyers from "@/components/aus/aus-buyers";

export const metadata: Metadata = {
    title: "AUS Realtor — Mijozlar",
    robots: { index: false, follow: false },
};

export default async function AusBuyersPage({ params }: { params: Promise<{ locale: string }> }) {
    const { locale } = await params;
    setRequestLocale(locale);
    return <AusBuyers />;
}
