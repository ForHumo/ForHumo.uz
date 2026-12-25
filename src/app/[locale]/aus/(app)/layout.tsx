// AUS Realtor gated layout — 2 qulf gate (server).
// Qulf 1 (cookie) yo'q → /aus/login. Qulf 1 bor, qulf 2 (Humo ID) yo'q → /aus/login?step=humoid.
// Login sahifasi bu (app) route-group TASHQARISIDA, shuning uchun gate uni bloklamaydi.

import type { Metadata } from "next";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getAusAuth, getAusCookieUser } from "@/lib/aus-session";
import { parseAusPrefs } from "@/lib/aus-prefs";
import AusShell from "@/components/aus/aus-shell";

export const metadata: Metadata = {
    robots: { index: false, follow: false },
};

export default async function AusAppLayout({
    children,
    params,
}: {
    children: React.ReactNode;
    params: Promise<{ locale: string }>;
}) {
    const { locale } = await params;
    const ctx = await getAusAuth();
    if (!ctx) {
        const cookieUser = await getAusCookieUser();
        redirect(cookieUser ? `/${locale}/aus/login?step=humoid` : `/${locale}/aus/login`);
    }
    const store = await cookies();
    const prefs = parseAusPrefs((k) => store.get(k)?.value);
    return (
        <AusShell username={ctx.username} role={ctx.role} isAdmin={ctx.isAdmin} image={ctx.image ?? null} prefs={prefs}>
            {children}
        </AusShell>
    );
}
