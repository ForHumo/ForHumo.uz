import type { Metadata } from "next";
import { setRequestLocale } from "next-intl/server";
import AusAdmin from "@/components/aus/aus-admin";

export const metadata: Metadata = {
    title: "AUS Realtor — Sozlama",
    robots: { index: false, follow: false },
};

export default async function AusAdminPage({ params }: { params: Promise<{ locale: string }> }) {
    const { locale } = await params;
    setRequestLocale(locale);
    return <AusAdmin />;
}
