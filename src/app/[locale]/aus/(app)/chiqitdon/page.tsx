import type { Metadata } from "next";
import { setRequestLocale } from "next-intl/server";
import AusTrash from "@/components/aus/aus-trash";

export const metadata: Metadata = {
    title: "AUS Realtor — Chiqitdon",
    robots: { index: false, follow: false },
};

export default async function AusTrashPage({ params }: { params: Promise<{ locale: string }> }) {
    const { locale } = await params;
    setRequestLocale(locale);
    return <AusTrash />;
}
