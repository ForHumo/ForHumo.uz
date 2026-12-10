import type { Metadata } from "next";
import { setRequestLocale } from "next-intl/server";
import { TestHome } from "@/components/test/test-home";

export const metadata: Metadata = {
    title: "For Humo — redesign (test)",
    // Sinov sahifasi: qidiruv tizimlariga indekslanmasin.
    robots: { index: false, follow: false },
};

export default async function TestPage({
    params,
}: {
    params: Promise<{ locale: string }>;
}) {
    const { locale } = await params;
    setRequestLocale(locale);

    return <TestHome />;
}
