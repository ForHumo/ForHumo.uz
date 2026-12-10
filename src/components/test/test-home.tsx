"use client";

import React from "react";
import { motion } from "framer-motion";
import { useTranslations, useLocale } from "next-intl";
import { Link } from "@/i18n/routing";
import Image from "next/image";
import {
    ArrowRight, ArrowUpRight, Compass, Info, Sparkles, Network, Rocket,
    Cpu, Boxes, Radio, Handshake, Send, Fingerprint, Brain, Server,
    Gamepad2, ShoppingBag, CreditCard, Store, Headset, type LucideIcon,
} from "lucide-react";
import { EcosystemVisual, type EcosystemNode } from "@/components/test/ecosystem-visual";

type Loc = "uz" | "ru" | "en";

const COPY: Record<Loc, {
    navEco: string; navAbout: string; navInno: string; navContact: string;
    heroTitle: string; heroSub: string; ctaPrimary: string; ctaSecondary: string;
    ecoKicker: string; ecoTitle: string; ecoDesc: string;
    aboutKicker: string; aboutTitle: string; aboutDesc: string;
    principles: { icon: LucideIcon; t: string; d: string }[];
    innoKicker: string; innoTitle: string; innoDesc: string;
    innoTiles: { icon: LucideIcon; t: string; d: string }[];
    visionKicker: string; visionTitle: string; visionDesc: string;
    partnerKicker: string; partnerTitle: string; partnerDesc: string;
    partnerPrimary: string; partnerSecondary: string;
    featured: string; explore: string;
}> = {
    uz: {
        navEco: "Ekotizim", navAbout: "Haqida", navInno: "Innovatsiya", navContact: "Hamkorlik",
        heroTitle: "Raqamli kelajakni birgalikda quramiz.",
        heroSub: "For Humo — sun'iy intellekt, raqamli platformalar va innovatsion texnologiyalarni yagona ekotizimga birlashtiradi.",
        ctaPrimary: "Ekotizimni kashf etish", ctaSecondary: "For Humo haqida",
        ecoKicker: "Ekotizim", ecoTitle: "Bitta ekotizim. Cheksiz imkoniyatlar.",
        ecoDesc: "For Humo ekotizimi orqali bog'langan, o'sib boruvchi raqamli platformalar va xizmatlar to'plami.",
        aboutKicker: "For Humo haqida", aboutTitle: "Yaratamiz. Bog'laymiz. Yangilaymiz.",
        aboutDesc: "For Humo — insonlar, bizneslar va texnologiyalar o'rtasida yangi imkoniyatlar yaratishga intiluvchi raqamli texnologiyalar ekotizimi.",
        principles: [
            { icon: Sparkles, t: "Yaratamiz", d: "Yangi g'oyalarni amaliy yechimlarga aylantiramiz." },
            { icon: Network, t: "Bog'laymiz", d: "Raqamli xizmatlar va imkoniyatlarni birlashtiramiz." },
            { icon: Rocket, t: "Yangilaymiz", d: "Yangi texnologiyalar orqali kelajakka yo'l ochamiz." },
        ],
        innoKicker: "Innovatsiya", innoTitle: "Bugungidan ortiq texnologiya.",
        innoDesc: "Texnologiya, raqamli infratuzilma va aqlli tajribalar orqali yangi imkoniyatlarni izlaymiz.",
        innoTiles: [
            { icon: Brain, t: "Sun'iy intellekt", d: "Aqlli yordam va tavsiyalar kundalik tajribaga singdirilgan." },
            { icon: Boxes, t: "Raqamli platformalar", d: "Bir-biriga bog'langan, yagona identity ustidagi xizmatlar." },
            { icon: Cpu, t: "Aqlli texnologiyalar", d: "Tezkor, ishonchli va mahalliy ehtiyojlarga moslangan." },
            { icon: Radio, t: "Bog'langan tajribalar", d: "Har bir xizmat yagona ekotizim ichida uzviy ishlaydi." },
        ],
        visionKicker: "Vazifamiz", visionTitle: "Chegarasiz kelajak.",
        visionDesc: "Bugun yaratayotgan texnologiyalarimiz ertangi imkoniyatlarga yo'l ochadi.",
        partnerKicker: "Hamkorlik", partnerTitle: "Keling, birga ma'noli narsa quraylik.",
        partnerDesc: "G'oyangiz, taklifingiz yoki hamkorlik imkoniyatingiz bormi? Bog'lanaylik.",
        partnerPrimary: "Bog'lanish", partnerSecondary: "Telegram kanal",
        featured: "Asosiy", explore: "Ko'rish",
    },
    ru: {
        navEco: "Экосистема", navAbout: "О нас", navInno: "Инновации", navContact: "Партнёрство",
        heroTitle: "Строим цифровое будущее вместе.",
        heroSub: "For Humo объединяет искусственный интеллект, цифровые платформы и инновационные технологии в единую экосистему.",
        ctaPrimary: "Изучить экосистему", ctaSecondary: "О For Humo",
        ecoKicker: "Экосистема", ecoTitle: "Одна экосистема. Множество возможностей.",
        ecoDesc: "Растущий набор цифровых платформ и сервисов, связанных через экосистему For Humo.",
        aboutKicker: "О For Humo", aboutTitle: "Создаём. Соединяем. Внедряем.",
        aboutDesc: "For Humo — экосистема цифровых технологий, стремящаяся создавать новые возможности между людьми, бизнесом и технологиями.",
        principles: [
            { icon: Sparkles, t: "Создаём", d: "Превращаем новые идеи в практические решения." },
            { icon: Network, t: "Соединяем", d: "Объединяем цифровые сервисы и возможности." },
            { icon: Rocket, t: "Внедряем", d: "Открываем путь в будущее через новые технологии." },
        ],
        innoKicker: "Инновации", innoTitle: "Технологии за пределами сегодняшнего дня.",
        innoDesc: "Мы ищем новые возможности через технологии, цифровую инфраструктуру и умные сервисы.",
        innoTiles: [
            { icon: Brain, t: "Искусственный интеллект", d: "Умная помощь и рекомендации в повседневном опыте." },
            { icon: Boxes, t: "Цифровые платформы", d: "Связанные сервисы на единой идентичности." },
            { icon: Cpu, t: "Умные технологии", d: "Быстрые, надёжные и адаптированные под местные нужды." },
            { icon: Radio, t: "Связанный опыт", d: "Каждый сервис цельно работает внутри экосистемы." },
        ],
        visionKicker: "Наша цель", visionTitle: "Будущее без границ.",
        visionDesc: "Технологии, которые мы создаём сегодня, открывают возможности завтрашнего дня.",
        partnerKicker: "Партнёрство", partnerTitle: "Давайте создадим что-то значимое.",
        partnerDesc: "Есть идея, предложение или возможность сотрудничества? Давайте свяжемся.",
        partnerPrimary: "Связаться", partnerSecondary: "Telegram-канал",
        featured: "Основной", explore: "Открыть",
    },
    en: {
        navEco: "Ecosystem", navAbout: "About", navInno: "Innovation", navContact: "Partnership",
        heroTitle: "Building the digital future, together.",
        heroSub: "For Humo connects artificial intelligence, digital platforms and innovative technologies within one evolving ecosystem.",
        ctaPrimary: "Explore the ecosystem", ctaSecondary: "About For Humo",
        ecoKicker: "Ecosystem", ecoTitle: "One ecosystem. Many possibilities.",
        ecoDesc: "A growing collection of digital platforms and services connected through the For Humo ecosystem.",
        aboutKicker: "About For Humo", aboutTitle: "We create. We connect. We innovate.",
        aboutDesc: "For Humo is a digital technology ecosystem that strives to create new possibilities between people, businesses and technology.",
        principles: [
            { icon: Sparkles, t: "Create", d: "We turn new ideas into practical solutions." },
            { icon: Network, t: "Connect", d: "We bring digital services and possibilities together." },
            { icon: Rocket, t: "Innovate", d: "We open the way forward through new technology." },
        ],
        innoKicker: "Innovation", innoTitle: "Technology beyond today.",
        innoDesc: "We explore new possibilities through technology, digital infrastructure and intelligent experiences.",
        innoTiles: [
            { icon: Brain, t: "Artificial intelligence", d: "Smart help and recommendations woven into everyday use." },
            { icon: Boxes, t: "Digital platforms", d: "Connected services built on one identity." },
            { icon: Cpu, t: "Smart technology", d: "Fast, reliable and tuned for local needs." },
            { icon: Radio, t: "Connected experiences", d: "Every service works seamlessly inside one ecosystem." },
        ],
        visionKicker: "Our vision", visionTitle: "A future without boundaries.",
        visionDesc: "The technologies we build today open the possibilities of tomorrow.",
        partnerKicker: "Partnership", partnerTitle: "Let's build something meaningful.",
        partnerDesc: "Have an idea, a proposal or an opportunity to collaborate? Let's connect.",
        partnerPrimary: "Get in touch", partnerSecondary: "Telegram channel",
        featured: "Featured", explore: "Open",
    },
};

interface Proj {
    title: string; descKey: string; href: string; icon: LucideIcon; logoSrc: string; logoSrcDark?: string;
}

const PROJECTS: Proj[] = [
    { title: "Humo ID", descKey: "id_desc", href: "/id", icon: Fingerprint, logoSrc: "/logos/humo-id.png" },
    { title: "Humo AI", descKey: "ai_desc", href: "/ai", icon: Brain, logoSrc: "/logos/humo-ai-black.png", logoSrcDark: "/logos/humo-ai-white.png" },
    { title: "Humo Nexus", descKey: "nexus_desc", href: "/nexus", icon: Server, logoSrc: "/logos/humo-nexus.png" },
    { title: "Humo eSport", descKey: "esport_desc", href: "/esport", icon: Gamepad2, logoSrc: "/logos/humo-esport.png" },
    { title: "Humo Market", descKey: "market_desc", href: "/market", icon: ShoppingBag, logoSrc: "/logos/humo-market.png" },
    { title: "For Pay", descKey: "pay_desc", href: "/pay", icon: CreditCard, logoSrc: "/logos/for-pay.png" },
    { title: "Bozor Narxida", descKey: "bn_desc", href: "/bn", icon: Store, logoSrc: "/bn/logo.png", logoSrcDark: "/bn/logo-dark.png" },
    { title: "Humo Support", descKey: "support_desc", href: "/support", icon: Headset, logoSrc: "/logos/humo-support.png" },
];

const reveal = {
    initial: { opacity: 0, y: 24 },
    whileInView: { opacity: 1, y: 0 },
    viewport: { once: true, margin: "-80px" },
    transition: { duration: 0.6, ease: [0.22, 1, 0.36, 1] as const },
};

export function TestHome() {
    const rawLocale = useLocale();
    const locale: Loc = rawLocale in COPY ? (rawLocale as Loc) : "uz";
    const c = COPY[locale];
    const tProjects = useTranslations("Projects");
    const tStatus = useTranslations("Status");

    const nodes: EcosystemNode[] = PROJECTS.map((p) => ({
        title: p.title, href: p.href, logoSrc: p.logoSrc, logoSrcDark: p.logoSrcDark,
    }));

    return (
        <div className="relative w-full overflow-hidden bg-background text-foreground">
            {/* static premium backdrop */}
            <div aria-hidden className="pointer-events-none fixed inset-0 -z-10">
                <div className="absolute -top-1/3 left-1/2 h-[720px] w-[720px] -translate-x-1/2 rounded-full blur-[120px]"
                    style={{ background: "radial-gradient(circle, hsl(var(--primary)/0.14), transparent 65%)" }} />
                <div className="absolute inset-0"
                    style={{ backgroundImage: "radial-gradient(hsl(var(--foreground)/0.035) 1px, transparent 1px)", backgroundSize: "26px 26px" }} />
            </div>

            {/* ===== HERO ===== */}
            <section className="relative mx-auto flex min-h-[88vh] max-w-[1280px] flex-col items-center gap-10 px-5 pb-16 pt-20 lg:flex-row lg:gap-8 lg:pt-28">
                <div className="flex-1 text-center lg:text-left">
                    <motion.div
                        initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6 }}
                        className="mb-6 inline-flex items-center gap-2 rounded-full border border-primary/25 bg-primary/5 px-4 py-1.5 text-sm font-medium text-primary"
                    >
                        <span className="relative flex h-2 w-2">
                            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-primary/60" />
                            <span className="relative inline-flex h-2 w-2 rounded-full bg-primary" />
                        </span>
                        One ecosystem. Many possibilities.
                    </motion.div>

                    <motion.h1
                        initial={{ opacity: 0, y: 22 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, delay: 0.05 }}
                        className="mx-auto max-w-[16ch] text-balance text-4xl font-semibold leading-[1.05] tracking-tight sm:text-5xl lg:mx-0 lg:text-6xl"
                    >
                        {c.heroTitle}
                    </motion.h1>

                    <motion.p
                        initial={{ opacity: 0, y: 22 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, delay: 0.15 }}
                        className="mx-auto mt-6 max-w-[52ch] text-lg leading-relaxed text-muted-foreground lg:mx-0"
                    >
                        {c.heroSub}
                    </motion.p>

                    <motion.div
                        initial={{ opacity: 0, y: 22 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, delay: 0.25 }}
                        className="mt-9 flex flex-col items-center gap-3 sm:flex-row lg:justify-start"
                    >
                        <a href="#ecosystem"
                            className="group inline-flex h-12 items-center justify-center gap-2 rounded-full bg-primary px-7 font-medium text-primary-foreground transition-transform hover:scale-[1.02]">
                            <Compass className="h-4 w-4" /> {c.ctaPrimary}
                        </a>
                        <a href="#about"
                            className="inline-flex h-12 items-center justify-center gap-2 rounded-full border border-border bg-card/60 px-7 font-medium text-foreground backdrop-blur transition-colors hover:border-primary/40 hover:text-primary">
                            <Info className="h-4 w-4" /> {c.ctaSecondary}
                        </a>
                    </motion.div>

                    <motion.nav
                        initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.6, delay: 0.4 }}
                        className="mt-10 flex flex-wrap justify-center gap-2 lg:justify-start"
                        aria-label="Bo'limlar"
                    >
                        {[["#ecosystem", c.navEco], ["#about", c.navAbout], ["#innovation", c.navInno], ["#contact", c.navContact]].map(([h, l]) => (
                            <a key={h} href={h}
                                className="rounded-full border border-border px-3.5 py-1.5 text-sm text-muted-foreground transition-colors hover:border-primary/40 hover:text-primary">
                                {l}
                            </a>
                        ))}
                    </motion.nav>
                </div>

                <motion.div
                    initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.9, delay: 0.2, ease: [0.22, 1, 0.36, 1] }}
                    className="w-full flex-1"
                >
                    <EcosystemVisual nodes={nodes} />
                </motion.div>
            </section>

            {/* ===== ECOSYSTEM ===== */}
            <section id="ecosystem" className="relative mx-auto max-w-[1280px] scroll-mt-24 px-5 py-20">
                <SectionHead kicker={c.ecoKicker} title={c.ecoTitle} desc={c.ecoDesc} />
                <div className="mt-12 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
                    {PROJECTS.map((p, i) => (
                        <ProjCard
                            key={p.title} p={p} i={i}
                            desc={tProjects(p.descKey)} active={tStatus("active")}
                            featured={i === 0} featuredLabel={c.featured} explore={c.explore}
                        />
                    ))}
                </div>
            </section>

            {/* ===== ABOUT ===== */}
            <section id="about" className="relative mx-auto max-w-[1280px] scroll-mt-24 px-5 py-20">
                <div className="grid items-center gap-12 lg:grid-cols-2">
                    <motion.div {...reveal}>
                        <Kicker>{c.aboutKicker}</Kicker>
                        <h2 className="mt-4 max-w-[18ch] text-balance text-3xl font-semibold tracking-tight sm:text-4xl">{c.aboutTitle}</h2>
                        <p className="mt-5 max-w-[48ch] text-lg leading-relaxed text-muted-foreground">{c.aboutDesc}</p>
                    </motion.div>
                    <div className="grid gap-4">
                        {c.principles.map((pr, i) => (
                            <motion.div key={pr.t} {...reveal} transition={{ ...reveal.transition, delay: i * 0.08 }}
                                className="flex items-start gap-4 rounded-2xl border border-border bg-card/60 p-5 backdrop-blur">
                                <div className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                                    <pr.icon className="h-5 w-5" />
                                </div>
                                <div>
                                    <h3 className="font-medium">{pr.t}</h3>
                                    <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{pr.d}</p>
                                </div>
                            </motion.div>
                        ))}
                    </div>
                </div>
            </section>

            {/* ===== INNOVATION ===== */}
            <section id="innovation" className="relative mx-auto max-w-[1280px] scroll-mt-24 px-5 py-20">
                <SectionHead kicker={c.innoKicker} title={c.innoTitle} desc={c.innoDesc} />
                <div className="mt-12 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
                    {c.innoTiles.map((tile, i) => (
                        <motion.div key={tile.t} {...reveal} transition={{ ...reveal.transition, delay: i * 0.08 }}
                            className="group relative overflow-hidden rounded-2xl border border-border bg-card/60 p-6 backdrop-blur transition-colors hover:border-primary/40">
                            <div className="mb-5 flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10 text-primary transition-transform duration-300 group-hover:scale-110">
                                <tile.icon className="h-6 w-6" />
                            </div>
                            <h3 className="text-lg font-medium">{tile.t}</h3>
                            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{tile.d}</p>
                        </motion.div>
                    ))}
                </div>
            </section>

            {/* ===== VISION ===== */}
            <section className="relative mx-auto max-w-[1280px] px-5 py-24">
                <motion.div {...reveal}
                    className="relative overflow-hidden rounded-3xl border border-primary/20 bg-card/60 px-6 py-20 text-center backdrop-blur sm:px-10">
                    <div aria-hidden className="pointer-events-none absolute inset-0"
                        style={{ background: "radial-gradient(circle at 50% 0%, hsl(var(--primary)/0.16), transparent 60%)" }} />
                    <div className="relative">
                        <Kicker center>{c.visionKicker}</Kicker>
                        <h2 className="mx-auto mt-5 max-w-[14ch] text-balance text-4xl font-semibold tracking-tight sm:text-6xl">{c.visionTitle}</h2>
                        <p className="mx-auto mt-6 max-w-[46ch] text-lg leading-relaxed text-muted-foreground">{c.visionDesc}</p>
                    </div>
                </motion.div>
            </section>

            {/* ===== PARTNERSHIP ===== */}
            <section id="contact" className="relative mx-auto max-w-[1280px] scroll-mt-24 px-5 pb-28">
                <motion.div {...reveal}
                    className="flex flex-col items-center gap-8 rounded-3xl border border-border bg-card/60 px-6 py-16 text-center backdrop-blur sm:px-12 lg:flex-row lg:justify-between lg:text-left">
                    <div>
                        <Kicker>{c.partnerKicker}</Kicker>
                        <h2 className="mt-4 max-w-[20ch] text-balance text-3xl font-semibold tracking-tight sm:text-4xl">{c.partnerTitle}</h2>
                        <p className="mt-4 max-w-[46ch] text-lg leading-relaxed text-muted-foreground">{c.partnerDesc}</p>
                    </div>
                    <div className="flex flex-shrink-0 flex-col gap-3 sm:flex-row">
                        <Link href="/support"
                            className="inline-flex h-12 items-center justify-center gap-2 rounded-full bg-primary px-7 font-medium text-primary-foreground transition-transform hover:scale-[1.02]">
                            <Handshake className="h-4 w-4" /> {c.partnerPrimary}
                        </Link>
                        <a href="https://t.me/ForHumo" target="_blank" rel="noopener noreferrer"
                            className="inline-flex h-12 items-center justify-center gap-2 rounded-full border border-border bg-card/60 px-7 font-medium text-foreground backdrop-blur transition-colors hover:border-primary/40 hover:text-primary">
                            <Send className="h-4 w-4" /> {c.partnerSecondary}
                        </a>
                    </div>
                </motion.div>
            </section>
        </div>
    );
}

function Kicker({ children, center }: { children: React.ReactNode; center?: boolean }) {
    return (
        <span className={`inline-flex items-center gap-2 text-sm font-medium text-primary ${center ? "justify-center" : ""}`}>
            <span className="h-px w-6 bg-primary/50" />
            {children}
        </span>
    );
}

function SectionHead({ kicker, title, desc }: { kicker: string; title: string; desc: string }) {
    return (
        <motion.div {...reveal} className="mx-auto max-w-2xl text-center">
            <div className="flex justify-center"><Kicker>{kicker}</Kicker></div>
            <h2 className="mt-4 text-balance text-3xl font-semibold tracking-tight sm:text-4xl">{title}</h2>
            <p className="mx-auto mt-4 max-w-[48ch] text-lg leading-relaxed text-muted-foreground">{desc}</p>
        </motion.div>
    );
}

function ProjCard({
    p, i, desc, active, featured, featuredLabel, explore,
}: {
    p: Proj; i: number; desc: string; active: string; featured?: boolean; featuredLabel: string; explore: string;
}) {
    return (
        <motion.div
            initial={{ opacity: 0, y: 26 }} whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: "-50px" }}
            transition={{ duration: 0.55, delay: (i % 3) * 0.06, ease: [0.22, 1, 0.36, 1] }}
            className={featured ? "sm:col-span-2" : ""}
        >
            <Link href={p.href}
                className={`group relative flex h-full flex-col overflow-hidden rounded-2xl border border-border bg-card/70 p-6 backdrop-blur
                    transition-all duration-300 hover:-translate-y-1 hover:border-primary/40
                    hover:shadow-[0_18px_50px_-24px_hsl(var(--primary)/0.6)]
                    ${featured ? "sm:flex-row sm:items-center sm:gap-7 sm:p-8" : ""}`}
            >
                <div className="mb-5 flex items-start justify-between sm:mb-0">
                    <div className={`relative flex-shrink-0 transition-transform duration-300 group-hover:scale-105 ${featured ? "h-24 w-24" : "h-16 w-16"}`}>
                        <Image src={p.logoSrc} alt={p.title} fill sizes={featured ? "96px" : "64px"}
                            className={`object-contain ${p.logoSrcDark ? "block dark:hidden" : ""}`} />
                        {p.logoSrcDark && (
                            <Image src={p.logoSrcDark} alt={p.title} fill sizes={featured ? "96px" : "64px"} className="hidden object-contain dark:block" />
                        )}
                    </div>
                    {featured && (
                        <span className="ml-auto inline-flex items-center gap-1 rounded-full border border-primary/30 bg-primary/10 px-3 py-1 text-xs font-medium text-primary sm:hidden">
                            {featuredLabel}
                        </span>
                    )}
                </div>

                <div className="flex flex-1 flex-col">
                    <div className="flex items-center gap-2">
                        <h3 className={`font-semibold ${featured ? "text-2xl" : "text-lg"}`}>{p.title}</h3>
                        {featured && (
                            <span className="hidden items-center gap-1 rounded-full border border-primary/30 bg-primary/10 px-3 py-1 text-xs font-medium text-primary sm:inline-flex">
                                {featuredLabel}
                            </span>
                        )}
                        <span className="ml-auto inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2.5 py-1 text-xs font-medium text-emerald-600 dark:text-emerald-400">
                            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" /> {active}
                        </span>
                    </div>
                    <p className={`mt-2.5 text-sm leading-relaxed text-muted-foreground ${featured ? "line-clamp-3 max-w-[52ch]" : "line-clamp-3"}`}>{desc}</p>
                    <span className="mt-5 inline-flex items-center gap-1.5 text-sm font-medium text-primary opacity-0 transition-all duration-300 group-hover:opacity-100">
                        {explore}
                        {featured ? <ArrowUpRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                            : <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />}
                    </span>
                </div>
            </Link>
        </motion.div>
    );
}
