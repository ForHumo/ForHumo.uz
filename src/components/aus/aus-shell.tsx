"use client";

import { useState } from "react";
import { useAusT } from "@/components/aus/use-aus-t";
import { useParams } from "next/navigation";
import { Link, usePathname } from "@/i18n/routing";
import { BarChart3, Bookmark, Building2, Contact, Handshake, Loader2, PanelLeftClose, PanelLeftOpen, Settings, ShieldCheck, Trash2, Users } from "lucide-react";
import { AUS, AUS_FONTS_HREF, AUS_FONT_DISPLAY, AUS_FONT_BODY, AUS_LOGO_SRC } from "@/lib/aus-theme";
import { prefCookie, type AusPrefs } from "@/lib/aus-prefs";
import { AusCurrencyToggle } from "@/components/aus/use-aus-currency";
import { Avatar, ROLE_LABEL } from "@/components/aus/report/shared";
import AusSettings from "@/components/aus/aus-settings";

type AusRoute = "/aus" | "/aus/mijozlar" | "/aus/realtorlar" | "/aus/bitimlar" | "/aus/hisobot" | "/aus/saqlangan" | "/aus/chiqitdon" | "/aus/admin";
type NavItem = { href: AusRoute; label: string; icon: React.ReactNode; match: (p: string) => boolean };

export default function AusShell({ username, role, isAdmin, image, prefs: initialPrefs, children }: {
    username: string;
    role: string;
    isAdmin: boolean;
    image: string | null;
    prefs: AusPrefs;
    children: React.ReactNode;
}) {
    const tr = useAusT();
    const params = useParams();
    const locale = (params?.locale as string) || "uz";
    const pathname = usePathname();
    const [loggingOut, setLoggingOut] = useState(false);
    const [prefs, setPrefs] = useState(initialPrefs);
    const [settings, setSettings] = useState(false);
    const mini = prefs.rail === "mini";

    function setPref<K extends keyof AusPrefs>(key: K, value: AusPrefs[K]) {
        document.cookie = prefCookie(key, value);
        setPrefs((p) => ({ ...p, [key]: value }));
    }

    const nav: NavItem[] = [
        { href: "/aus", label: tr("Uylar"), icon: <Building2 size={18} />, match: (p) => p === "/aus" || p.startsWith("/aus/uy") || p.startsWith("/aus/xarita") },
        { href: "/aus/mijozlar", label: tr("Mijozlar"), icon: <Users size={18} />, match: (p) => p.startsWith("/aus/mijozlar") },
        { href: "/aus/realtorlar", label: tr("Realtor'lar"), icon: <Contact size={18} />, match: (p) => p.startsWith("/aus/realtorlar") },
        { href: "/aus/bitimlar", label: tr("Bitimlar"), icon: <Handshake size={18} />, match: (p) => p.startsWith("/aus/bitimlar") },
        { href: "/aus/hisobot", label: tr("Hisobot"), icon: <BarChart3 size={18} />, match: (p) => p.startsWith("/aus/hisobot") },
        { href: "/aus/saqlangan", label: tr("Saqlanganlar"), icon: <Bookmark size={18} />, match: (p) => p.startsWith("/aus/saqlangan") },
        { href: "/aus/chiqitdon", label: tr("Chiqitdon"), icon: <Trash2 size={18} />, match: (p) => p.startsWith("/aus/chiqitdon") },
    ];
    if (isAdmin) nav.push({ href: "/aus/admin", label: tr("Xodimlar"), icon: <ShieldCheck size={18} />, match: (p) => p.startsWith("/aus/admin") });

    async function logout() {
        setLoggingOut(true);
        try {
            await fetch("/api/aus/logout", { method: "POST" });
        } finally {
            window.location.href = `/${locale}/aus/login`;
        }
    }

    const railLabel = mini ? tr("Panelni ochish") : tr("Panelni yig'ish");
    return (
        <div className="aus-scope fixed inset-0 z-[100] flex flex-col md:flex-row overflow-hidden" data-aus-theme={prefs.theme} data-aus-motion={prefs.motion}
            style={{ background: AUS.paper, color: AUS.ink, fontFamily: AUS_FONT_BODY }}>
            {/* eslint-disable-next-line @next/next/no-page-custom-font */}
            <link rel="stylesheet" href={AUS_FONTS_HREF} />

            {/* ── Desktop rail ── */}
            <aside className="aus-rail hidden overflow-hidden md:flex md:shrink-0 md:flex-col" data-mini={mini ? "1" : "0"}
                style={{ background: AUS.surface, borderRight: `1px solid ${AUS.border}` }}>
                <Link href="/aus" aria-label="AUS Realtor" className="flex h-[76px] shrink-0 items-center gap-2.5 pl-[19px]" style={{ borderBottom: `1px solid ${AUS.border}` }}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={AUS_LOGO_SRC} alt="" width={34} height={34} className="shrink-0" style={{ objectFit: "contain" }} />
                    <span className="aus-rail-text aus-metal text-[19px] font-bold tracking-tight" style={{ fontFamily: AUS_FONT_DISPLAY }}>AUS Realtor</span>
                </Link>
                <nav className="flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto overflow-x-hidden p-3">
                    {nav.map((n) => <RailLink key={n.href} item={n} active={n.match(pathname)} mini={mini} />)}
                </nav>
                <div className="flex flex-col gap-1 p-3" style={{ borderTop: `1px solid ${AUS.border}` }}>
                    <button type="button" onClick={() => setPref("rail", mini ? "open" : "mini")} aria-label={railLabel} title={railLabel} aria-expanded={!mini}
                        className="flex w-full items-center gap-3 rounded-lg px-[15px] py-2 text-[13px] font-medium hover:bg-[var(--aus-hover)]" style={{ color: AUS.muted }}>
                        {mini ? <PanelLeftOpen size={18} className="shrink-0" /> : <PanelLeftClose size={18} className="shrink-0" />}
                        <span className="aus-rail-text">{tr("Panelni yig'ish")}</span>
                    </button>
                    {!mini && (
                        <div className="flex items-center justify-between px-[15px] py-1.5">
                            <span className="text-[12px]" style={{ color: AUS.muted }}>{tr("Valyuta")}</span>
                            <AusCurrencyToggle />
                        </div>
                    )}
                    <div className={`flex items-center rounded-xl p-1.5 ${mini ? "flex-col gap-1.5" : "gap-2.5"}`} style={{ background: mini ? "transparent" : AUS.surface2 }}>
                        <span className="shrink-0 rounded-full p-[2px]" title={username} style={{ background: `linear-gradient(135deg, ${AUS.bronzeDark}, ${AUS.bronze})` }}>
                            <Avatar name={username} image={image} size={mini ? 36 : 44} />
                        </span>
                        {!mini && (
                            <div className="min-w-0 flex-1">
                                <div className="truncate text-[14px] font-semibold">{username}</div>
                                <div className="truncate text-[12px]" style={{ color: AUS.muted }}>{tr(ROLE_LABEL[role] ?? role)}</div>
                            </div>
                        )}
                        <button type="button" onClick={() => setSettings(true)} aria-label={tr("Sozlamalar")} title={tr("Sozlamalar")}
                            className="group inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg hover:bg-[var(--aus-hover)]" style={{ color: AUS.bronzeDark }}>
                            <Settings size={18} className="transition-transform duration-500 group-hover:rotate-90" />
                        </button>
                    </div>
                    <button type="button" onClick={logout} disabled={loggingOut} aria-label={tr("Chiqish")} title={tr("Chiqish")}
                        className="aus-logout flex w-full items-center gap-3 rounded-lg px-[15px] py-2.5 text-[13px] font-medium">
                        {loggingOut ? <Loader2 size={18} className="shrink-0 animate-spin" /> : <ExitIcon />}
                        <span className="aus-rail-text">{tr("Chiqish")}</span>
                    </button>
                </div>
            </aside>

            {/* ── Mobile top bar ── */}
            <header className="flex items-center gap-2.5 px-3 py-2.5 md:hidden"
                style={{ background: AUS.surface, borderBottom: `1px solid ${AUS.border}` }}>
                <Link href="/aus" aria-label="AUS Realtor" className="shrink-0">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={AUS_LOGO_SRC} alt="AUS" width={28} height={28} style={{ objectFit: "contain" }} />
                </Link>
                <nav className="flex min-w-0 flex-1 items-center gap-1 overflow-x-auto">
                    {nav.map((n) => <TopLink key={n.href} item={n} active={n.match(pathname)} />)}
                </nav>
                <button type="button" onClick={() => setSettings(true)} aria-label={tr("Sozlamalar")} className="shrink-0 rounded-full p-[2px]" style={{ background: AUS.bronze }}>
                    <Avatar name={username} image={image} size={30} />
                </button>
                <button type="button" onClick={logout} disabled={loggingOut} aria-label={tr("Chiqish")} className="aus-logout shrink-0 rounded-lg p-1.5">
                    {loggingOut ? <Loader2 size={18} className="animate-spin" /> : <ExitIcon />}
                </button>
            </header>

            {/* ── Main ── */}
            <main className="min-h-0 min-w-0 flex-1 overflow-auto"><div key={pathname} className="aus-page">{children}</div></main>

            {settings && <AusSettings prefs={prefs} setPref={setPref} onClose={() => setSettings(false)} />}
        </div>
    );
}

/** Lucide "log-out" chizmasi, qismlarga bo'lingan — hoverda strelka eshikdan siljib chiqadi. */
function ExitIcon() {
    return (
        <svg width={18} height={18} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className="shrink-0 overflow-visible" aria-hidden>
            <path className="aus-exit-door" d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
            <path className="aus-exit-arrow" d="M16 17l5-5-5-5M21 12H9" />
        </svg>
    );
}

function RailLink({ item, active, mini }: { item: NavItem; active: boolean; mini: boolean }) {
    return (
        <Link href={item.href} title={mini ? item.label : undefined} aria-label={item.label} aria-current={active ? "page" : undefined}
            className={`group flex shrink-0 items-center gap-3 rounded-lg px-[15px] py-2.5 text-[14px] font-medium transition ${active ? "" : "hover:bg-[var(--aus-hover)]"}`}
            style={active
                ? { background: AUS.bronzeSoft, color: AUS.bronzeDark, boxShadow: `inset 3px 0 0 ${AUS.bronze}` }
                : { color: AUS.ink2 }}>
            <span className="shrink-0 transition-transform duration-300 group-hover:scale-110" style={{ color: active ? AUS.bronze : AUS.muted }}>{item.icon}</span>
            <span className="aus-rail-text">{item.label}</span>
        </Link>
    );
}

function TopLink({ item, active }: { item: NavItem; active: boolean }) {
    return (
        <Link href={item.href} aria-current={active ? "page" : undefined}
            className="flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-[13px] font-medium transition"
            style={active ? { background: AUS.bronzeSoft, color: AUS.bronzeDark } : { color: AUS.ink2 }}>
            {item.icon}
            {item.label}
        </Link>
    );
}
