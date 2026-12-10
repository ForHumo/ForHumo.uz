"use client";

import { useSession, signIn } from "next-auth/react";
import { motion, AnimatePresence } from "framer-motion";
import Image from "next/image";
import { useParams, usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { OnboardingWizard } from "./onboarding-wizard";
import { LanguageSwitcher } from "@/components/ui/language-switcher";

// Kirishsiz ochiladigan bo'limlar (prefiks, locale'siz).
// Bozor Narxida — marketplace: mahsulotni ko'rish, qidirish va narx solishtirish
// uchun kirish TALAB QILINMAYDI (docs/BN-PLAN.md §4.1). Kirish faqat savat,
// buyurtma va kabinet uchun kerak — ular o'z ichida so'raydi.
// YukGo — logistika marketplace: e'lonlarni ko'rish friksiyasiz (kirishsiz).
// Kirish faqat kontakt ochish / haydovchi bo'lishда YukGo'ning o'z modalida
// (Telegram Login Widget) so'raladi — global Google devori emas.
// eSport — tomoshabin oqimi: turnir/efir/jamoa/standings KIRISHSIZ ko'riladi
// (homiylar olib kelgan auditoriya Google devoriga urilmaydi; SEO ham indekslaydi).
// Kirish faqat QATNASHISH uchun kerak (jamoa yaratish, ro'yxatdan o'tish, transfer) —
// har action API'si o'zi 401/403 qaytaradi va UI kirishni so'raydi.
// Qidiruv tizimlari ham shu tufayli sahifalarni indeksiy oladi.
// "/test" — bosh sahifa redizayni sinovi: kirishsiz ko'rish/ulashish uchun
// ommaviy (faqat shu sinov sahifasiga ta'sir qiladi; asosiy sahifa o'zgarmaydi).
const PUBLIC_PREFIXES = ["/bn", "/yukgo", "/esport", "/esport-test", "/test"];
// Ommaviy prefiks ichidagi ISTISNOLAR — bular baribir kirish talab qiladi.
// eSport admin paneli faqat ega/adminlarga; anonim ko'ra olmaydi.
const PUBLIC_EXCLUDE = ["/esport/admin", "/esport-test/admin"];

function isPublicPath(pathname: string | null): boolean {
    if (!pathname) return false;
    // "/uz/bn/..." → locale prefiksini olib tashlaymiz
    const withoutLocale = pathname.replace(/^\/(uz|ru|en)(?=\/|$)/, "") || "/";
    if (PUBLIC_EXCLUDE.some(p => withoutLocale === p || withoutLocale.startsWith(p + "/"))) return false;
    return PUBLIC_PREFIXES.some(p => withoutLocale === p || withoutLocale.startsWith(p + "/"));
}

// Premium loading screen
function LoadingScreen() {
    return (
        <div className="fixed inset-0 z-[100] flex flex-col items-center justify-center bg-background overflow-hidden">
            {/* Ambient background orbs */}
            <div className="absolute -top-[20%] -left-[10%] w-[55vw] h-[55vw] rounded-full bg-blue-500/15 blur-[110px] pointer-events-none" />
            <div className="absolute -bottom-[20%] -right-[10%] w-[50vw] h-[50vw] rounded-full bg-cyan-400/10 blur-[120px] pointer-events-none" />
            <div className="absolute top-[30%] left-[40%] w-[25vw] h-[25vw] rounded-full bg-blue-600/08 blur-[80px] pointer-events-none" />

            {/* Logo */}
            <motion.div
                initial={{ opacity: 0, scale: 0.7, y: 16 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                transition={{ duration: 0.7, type: "spring", bounce: 0.35 }}
                className="relative mb-6"
            >
                <motion.div
                    animate={{ y: [-7, 7, -7] }}
                    transition={{ repeat: Infinity, duration: 3.5, ease: "easeInOut" }}
                    className="relative"
                >
                    {/* Glow ring behind logo */}
                    <div className="absolute inset-[-16px] rounded-full bg-blue-500/20 blur-2xl" />
                    <div className="relative w-24 h-24">
                        <Image
                            src="/logo.png"
                            alt="For Humo"
                            fill
                            className="object-contain drop-shadow-[0_0_28px_rgba(0,136,255,0.65)]"
                            priority
                        />
                    </div>
                </motion.div>
            </motion.div>

            {/* Brand name */}
            <motion.p
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.25, duration: 0.5 }}
                className="text-2xl font-black tracking-tight text-foreground mb-8 select-none"
            >
                For Humo
            </motion.p>

            {/* Animated loading bar */}
            <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.4 }}
                className="relative w-40 h-[3px] bg-border rounded-full overflow-hidden"
            >
                <motion.div
                    className="absolute inset-y-0 left-0 rounded-full bg-gradient-to-r from-blue-500 to-cyan-400"
                    animate={{ x: ["-100%", "200%"] }}
                    transition={{ repeat: Infinity, duration: 1.4, ease: "easeInOut", repeatDelay: 0.2 }}
                    style={{ width: "50%" }}
                />
            </motion.div>
        </div>
    );
}

export function AuthBarrier({
    children, publicHost = false,
}: { children: React.ReactNode; publicHost?: boolean }) {
    const { data: session, status } = useSession();
    const params = useParams();
    const pathname = usePathname();
    const locale = (params?.locale as string) ?? "uz";
    const t = useTranslations("Auth");
    const tCommon = useTranslations("Common");

    // Ommaviy bo'lim — darvoza ham, yuklanish ekrani ham yo'q.
    // `publicHost` serverdan keladi: bozornarxida.uz da URL "/bozorlar" bo'lgani
    // uchun yo'l bo'yicha aniqlab bo'lmaydi (middleware rewrite qiladi).
    // `isPublicPath` esa forhumo.uz/uz/bn/... uchun.
    const isPublic = publicHost || isPublicPath(pathname);

    if (status === "loading" && !isPublic) {
        return <LoadingScreen />;
    }

    if (!session && !isPublic) {
        return (
            <div className="fixed inset-0 z-[100] flex items-center justify-center bg-background p-4 overflow-hidden">
                {/* Background glow */}
                <div className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_center,_var(--tw-gradient-stops))] from-blue-500/10 via-background to-background" />
                <div className="absolute top-0 left-0 w-full h-full opacity-25 pointer-events-none">
                    <div className="absolute top-[-10%] left-[-10%] w-[50%] h-[50%] bg-blue-500/20 blur-[120px] rounded-full animate-pulse" />
                    <div className="absolute bottom-[-10%] right-[-10%] w-[50%] h-[50%] bg-cyan-400/15 blur-[120px] rounded-full animate-pulse delay-1000" />
                </div>

                {/* Language switcher */}
                <div className="absolute top-4 right-4 z-10">
                    <LanguageSwitcher />
                </div>

                <motion.div
                    initial={{ opacity: 0, scale: 0.92 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ duration: 0.35 }}
                    className="max-w-sm w-full text-center space-y-8"
                >
                    {/* Logo + title */}
                    <motion.div
                        initial={{ y: 20, opacity: 0 }}
                        animate={{ y: 0, opacity: 1 }}
                        transition={{ delay: 0.12 }}
                        className="space-y-3"
                    >
                        <div className="flex justify-center">
                            <div className="relative h-14 w-14 overflow-hidden rounded-2xl shadow-xl shadow-blue-500/25">
                                <Image src="/logo.png" alt="For Humo" fill className="object-cover" priority />
                            </div>
                        </div>
                        <div>
                            <h1 className="text-3xl font-extrabold tracking-tight text-foreground">
                                For Humo
                            </h1>
                            <p className="text-sm text-muted-foreground mt-1 font-medium">
                                {t("signin_subtitle")}
                            </p>
                        </div>
                    </motion.div>

                    {/* Sign-in card */}
                    <motion.div
                        initial={{ y: 20, opacity: 0 }}
                        animate={{ y: 0, opacity: 1 }}
                        transition={{ delay: 0.26 }}
                        className="bg-card/60 backdrop-blur-2xl border border-border/60 p-6 rounded-2xl shadow-2xl space-y-4"
                    >
                        <p className="text-sm text-muted-foreground text-left font-medium">
                            {t("signin_desc")}
                        </p>

                        <button
                            onClick={() => signIn("google")}
                            className="w-full flex items-center justify-center gap-3 bg-white text-zinc-900 hover:bg-zinc-100 font-semibold h-12 rounded-xl transition-all shadow-sm hover:shadow-md active:scale-[.98] text-sm"
                        >
                            <img
                                src="https://authjs.dev/img/providers/google.svg"
                                alt="Google"
                                className="w-5 h-5"
                            />
                            {t("signin_google")}
                        </button>

                        <p className="text-xs text-muted-foreground/70 text-center leading-relaxed">
                            {t("privacy_agree")}{" "}
                            <a href={`/${locale}/privacy-policy`} className="underline hover:text-foreground transition-colors">
                                {tCommon("privacy_policy")}
                            </a>
                            {locale === "uz" ? "ga rozilik bildirasiz." : locale === "ru" ? " For Humo." : "."}
                        </p>
                    </motion.div>
                </motion.div>
            </div>
        );
    }

    // Show onboarding wizard if user hasn't completed it yet.
    // Ommaviy bo'limda (masalan /bn) onboarding ham to'smaydi — mahsulotni
    // ko'rish uchun profil to'ldirish shart emas.
    const onboardingDone = (session?.user as { onboardingDone?: boolean } | undefined)?.onboardingDone;
    if (session && !onboardingDone && !isPublic) {
        return (
            <OnboardingWizard
                locale={locale}
                onComplete={() => {
                    // Reload the current page — JWT callback re-fetches
                    // onboardingDone from DB (while it's false) so the reloaded
                    // page sees true and AuthBarrier renders children.
                    window.location.reload();
                }}
            />
        );
    }

    return <>{children}</>;
}
