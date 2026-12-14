import type { Metadata } from "next";
import { setRequestLocale } from "next-intl/server";
import AusReport from "@/components/aus/aus-report";

export const metadata: Metadata = {
    title: "AUS Realtor — Hisobot",
    robots: { index: false, follow: false },
};

export default async function AusReportPage({ params }: { params: Promise<{ locale: string }> }) {
    const { locale } = await params;
    setRequestLocale(locale);
    return <AusReport />;
}
