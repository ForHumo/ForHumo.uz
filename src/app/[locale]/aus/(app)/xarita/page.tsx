import type { Metadata } from "next";
import { setRequestLocale } from "next-intl/server";
import AusMapView from "@/components/aus/aus-map-view";

export const metadata: Metadata = {
    title: "AUS Realtor — Xaritada ko'rish",
    robots: { index: false, follow: false },
};

export default async function AusMapPage({
    params,
    searchParams,
}: {
    params: Promise<{ locale: string }>;
    searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
    const { locale } = await params;
    setRequestLocale(locale);
    const sp = await searchParams;
    return <AusMapView initial={sp} />;
}
