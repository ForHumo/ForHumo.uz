"use client";

import { useState } from "react";
import { useParams } from "next/navigation";
import { Link, usePathname } from "@/i18n/routing";
import { Building2, Users, Contact, Handshake, BarChart3, ShieldCheck, LogOut, Loader2 } from "lucide-react";
import { AUS, AUS_FONTS_HREF, AUS_FONT_DISPLAY, AUS_FONT_BODY, AUS_LOGO_SRC } from "@/lib/aus-theme";
import { AusCurrencyToggle } from "@/components/aus/use-aus-currency";

type AusRoute = "/aus" | "/aus/mijozlar" | "/aus/realtorlar" | "/aus/bitimlar" | "/aus/hisobot" | "/aus/admin";
type NavItem = { href: AusRoute; label: string; icon: React.ReactNode; match: (p: string) => boolean };

const ROLE_LABEL: Record<string, string> = {
    admin: "Administrator",
    manager: "Menejer",
    dealer: "Diler",
    client_manager: "Mijoz menejeri",
    deal_realtor: "Bitim rieltori",
};

export default function AusShell({
    username,
    role,
    isAdmin,
    children,
}: {
    username: string;
    role: string;
    isAdmin: boolean;
    children: React.ReactNode;
}) {
    const params = useParams();
    const locale = (params?.locale as string) || "uz";
    const pathname = usePathname();
    const [loggingOut, setLoggingOut] = useState(false);

    const nav: NavItem[] = [
        { href: "/aus", label: "Uylar", icon: <Building2 size={18} />, match: (p) => p === "/aus" || p.startsWith("/aus/uy") },
        { href: "/aus/mijozlar", label: "Mijozlar", icon: <Users size={18} />, match: (p) => p.startsWith("/aus/mijozlar") },
        { href: "/aus/realtorlar", label: "Realtor'lar", icon: <Contact size={18} />, match: (p) => p.startsWith("/aus/realtorlar") },
        { href: "/aus/bitimlar", label: "Bitimlar", icon: <Handshake size={18} />, match: (p) => p.startsWith("/aus/bitimlar") },
        { href: "/aus/hisobot", label: "Hisobot", icon: <BarChart3 size={18} />, match: (p) => p.startsWith("/aus/hisobot") },
    ];
    if (isAdmin) nav.push({ href: "/aus/admin", label: "Sozlama", icon: <ShieldCheck size={18} />, match: (p) => p.startsWith("/aus/admin") });

    async function logout() {
        setLoggingOut(true);
        try {
            await fetch("/api/aus/logout", { method: "POST" });
        } finally {
            window.location.href = `/${locale}/aus/login`;
        }
    }

    return (
        <div className="aus-scope fixed inset-0 z-[100] flex flex-col md:flex-row overflow-hidden"
            style={{ background: AUS.paper, color: AUS.ink, fontFamily: AUS_FONT_BODY }}>
            {/* eslint-disable-next-line @next/next/no-page-custom-font */}
            <link rel="stylesheet" href={AUS_FONTS_HREF} />

            {/* ── Desktop rail ── */}
            <aside className="hidden md:flex md:w-[240px] md:flex-col md:shrink-0"
                style={{ background: AUS.surface, borderRight: `1px solid ${AUS.border}` }}>
                <Link href="/aus" className="flex items-center gap-2.5 px-5 py-5 transition hover:opacity-90" style={{ borderBottom: `1px solid ${AUS.border}` }}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={AUS_LOGO_SRC} alt="AUS" width={34} height={34} style={{ objectFit: "contain" }} />
                    <span className="text-[16px] font-semibold tracking-tight" style={{ fontFamily: AUS_FONT_DISPLAY }}>AUS Realtor</span>
                </Link>
                <nav className="flex flex-1 flex-col gap-1 p-3">
                    {nav.map((n) => (
                        <RailLink key={n.href} item={n} active={n.match(pathname)} />
                    ))}
                </nav>
                <div className="p-3" style={{ borderTop: `1px solid ${AUS.border}` }}>
                    <div className="mb-2 flex items-center justify-between px-2">
                        <span className="text-[12px]" style={{ color: AUS.muted }}>Valyuta</span>
                        <AusCurrencyToggle />
                    </div>
                    <div className="mb-2 px-2">
                        <div className="text-[13px] font-semibold">{username}</div>
                        <div className="text-[12px]" style={{ color: AUS.muted }}>{ROLE_LABEL[role] ?? role}</div>
                    </div>
                    <button onClick={logout} disabled={loggingOut}
                        className="flex w-full items-center gap-2 rounded-lg px-2 py-2 text-[13px] font-medium transition hover:bg-white/[0.05]"
                        style={{ color: AUS.ink2 }}>
                        {loggingOut ? <Loader2 size={16} className="animate-spin" /> : <LogOut size={16} />}
                        Chiqish
                    </button>
                </div>
            </aside>

            {/* ── Mobile top bar ── */}
            <header className="flex items-center gap-3 px-4 py-3 md:hidden"
                style={{ background: AUS.surface, borderBottom: `1px solid ${AUS.border}` }}>
                <Link href="/aus" aria-label="AUS Realtor" className="shrink-0">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={AUS_LOGO_SRC} alt="AUS" width={28} height={28} style={{ objectFit: "contain" }} />
                </Link>
                <nav className="flex flex-1 items-center gap-1 overflow-x-auto">
                    {nav.map((n) => (
                        <TopLink key={n.href} item={n} active={n.match(pathname)} />
                    ))}
                </nav>
                <AusCurrencyToggle className="shrink-0" />
                <button onClick={logout} disabled={loggingOut} aria-label="Chiqish" style={{ color: AUS.ink2 }}>
                    {loggingOut ? <Loader2 size={18} className="animate-spin" /> : <LogOut size={18} />}
                </button>
            </header>

            {/* ── Main ── */}
            <main className="min-h-0 flex-1 overflow-auto">{children}</main>
        </div>
    );
}

function RailLink({ item, active }: { item: NavItem; active: boolean }) {
    return (
        <Link href={item.href}
            className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-[14px] font-medium transition ${active ? "" : "hover:bg-white/[0.04]"}`}
            style={active
                ? { background: AUS.bronzeSoft, color: AUS.bronzeDark, boxShadow: `inset 2px 0 0 ${AUS.bronze}` }
                : { color: AUS.ink2 }}>
            <span style={{ color: active ? AUS.bronze : AUS.muted }}>{item.icon}</span>
            {item.label}
        </Link>
    );
}

function TopLink({ item, active }: { item: NavItem; active: boolean }) {
    return (
        <Link href={item.href}
            className="flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-[13px] font-medium transition"
            style={active
                ? { background: AUS.bronzeSoft, color: AUS.bronzeDark }
                : { color: AUS.ink2 }}>
            {item.icon}
            {item.label}
        </Link>
    );
}
