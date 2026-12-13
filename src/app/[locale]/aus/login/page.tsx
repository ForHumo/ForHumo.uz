import type { Metadata } from "next";
import { Suspense } from "react";
import { setRequestLocale } from "next-intl/server";
import AusLogin from "@/components/aus/aus-login";

export const metadata: Metadata = {
    title: "AUS Realtor — Kirish",
    robots: { index: false, follow: false },
};

export default async function AusLoginPage({ params }: { params: Promise<{ locale: string }> }) {
    const { locale } = await params;
    setRequestLocale(locale);
    return (
        <Suspense fallback={null}>
            <AusLogin />
        </Suspense>
    );
}
