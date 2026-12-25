"use client";

import { useState } from "react";
import { useAusT } from "@/components/aus/use-aus-t";
import type { FormEvent } from "react";
import { useSearchParams, useParams } from "next/navigation";
import { signIn } from "next-auth/react";
import { Eye, EyeOff, ArrowRight, ShieldCheck, Loader2, UserRound, KeyRound, Check } from "lucide-react";
import { AUS, AUS_FONTS_HREF, AUS_FONT_DISPLAY, AUS_FONT_BODY, AUS_LOGO_SRC } from "@/lib/aus-theme";

export default function AusLogin() {
    const tr = useAusT();
    const params = useParams();
    const locale = (params?.locale as string) || "uz";
    const search = useSearchParams();
    const [step, setStep] = useState<"login" | "humoid">(search.get("step") === "humoid" ? "humoid" : "login");
    const [username, setUsername] = useState("");
    const [password, setPassword] = useState("");
    const [showPw, setShowPw] = useState(false);
    const [err, setErr] = useState("");
    const [loading, setLoading] = useState(false);

    async function submit(e: FormEvent) {
        e.preventDefault();
        setErr("");
        setLoading(true);
        try {
            const r = await fetch("/api/aus/login", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ username, password }),
            });
            if (r.ok) {
                // Qulf 1 o'tdi. Qulf 2 (Humo ID) server layout'da tekshiriladi:
                // mos kelmasa /aus/login?step=humoid ga qaytaradi.
                window.location.href = `/${locale}/aus`;
                return;
            }
            const j = (await r.json().catch(() => ({}))) as { error?: string };
            setErr(j.error === "too_many"
                ? tr("Juda ko'p urinish. Birozdan keyin qayta urining.")
                : tr("Login yoki parol noto'g'ri."));
        } catch {
            setErr(tr("Ulanishda xato. Qayta urining."));
        } finally {
            setLoading(false);
        }
    }

    const stepNum = step === "login" ? 1 : 2;

    return (
        <div style={{ fontFamily: AUS_FONT_BODY, background: AUS.paper, color: AUS.ink }}
            className="fixed inset-0 z-[100] flex items-center justify-center overflow-auto p-5">
            {/* eslint-disable-next-line @next/next/no-page-custom-font */}
            <link rel="stylesheet" href={AUS_FONTS_HREF} />
            {/* xira logo teksturasi */}
            <div aria-hidden className="pointer-events-none absolute inset-0"
                style={{ backgroundImage: `url(${AUS_LOGO_SRC})`, backgroundRepeat: "repeat", backgroundSize: "150px", opacity: 0.05 }} />

            <div className="relative w-full max-w-[420px]">
                <div className="rounded-2xl p-7 sm:p-8" style={{ background: AUS.surface, border: `1px solid ${AUS.border}`, boxShadow: "0 24px 60px -28px rgba(0,0,0,0.65)" }}>
                    <div className="flex flex-col items-center text-center">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={AUS_LOGO_SRC} alt="AUS" width={64} height={64} style={{ objectFit: "contain" }} />
                        <h1 className="mt-3 text-[22px] font-semibold tracking-tight" style={{ fontFamily: AUS_FONT_DISPLAY }}>AUS Realtor</h1>
                        <p className="mt-1 text-[13px]" style={{ color: AUS.muted }}>{tr("Ichki ish tizimi — faqat AUS jamoasi uchun")}</p>
                    </div>

                    {/* stepper */}
                    <div className="mt-6 flex items-center gap-2">
                        <StepChip n={1} active={stepNum === 1} done={stepNum > 1} label={tr("Login va parol")} />
                        <div className="h-px flex-1" style={{ background: AUS.border }} />
                        <StepChip n={2} active={stepNum === 2} done={false} label="Humo ID" />
                    </div>

                    {step === "login" ? (
                        <form onSubmit={submit} className="mt-6 flex flex-col gap-3">
                            <Field icon={<UserRound size={16} />} label={tr("Login")}>
                                <input
                                    value={username}
                                    onChange={(e) => setUsername(e.target.value)}
                                    autoComplete="username"
                                    autoFocus
                                    placeholder={tr("masalan: a.rustamov")}
                                    className="w-full bg-transparent outline-none text-[15px]"
                                    style={{ color: AUS.ink }}
                                />
                            </Field>
                            <Field icon={<KeyRound size={16} />} label={tr("Parol")} trailing={
                                <button type="button" onClick={() => setShowPw((v) => !v)} aria-label={showPw ? tr("Yashirish") : tr("Ko'rsatish")}
                                    className="shrink-0 p-1" style={{ color: AUS.muted }}>
                                    {showPw ? <EyeOff size={16} /> : <Eye size={16} />}
                                </button>
                            }>
                                <input
                                    type={showPw ? "text" : "password"}
                                    value={password}
                                    onChange={(e) => setPassword(e.target.value)}
                                    autoComplete="current-password"
                                    placeholder="••••••••"
                                    className="w-full bg-transparent outline-none text-[15px]"
                                    style={{ color: AUS.ink }}
                                />
                            </Field>

                            {err && (
                                <div className="rounded-lg px-3 py-2 text-[13px]" style={{ background: AUS.dangerSoft, color: AUS.danger, border: `1px solid color-mix(in srgb, ${AUS.danger} 25%, transparent)` }}>
                                    {err}
                                </div>
                            )}

                            <button type="submit" disabled={loading || !username || !password}
                                className="mt-1 flex items-center justify-center gap-2 rounded-xl py-3 text-[15px] font-semibold transition disabled:opacity-60"
                                style={{ background: AUS.bronze, color: AUS.onBronze }}>
                                {loading ? <Loader2 size={17} className="animate-spin" /> : <>{tr("Davom etish")} <ArrowRight size={17} /></>}
                            </button>

                            <p className="mt-1 text-[12px] leading-relaxed" style={{ color: AUS.muted }}>
                                {tr("Login va parolni administrator beradi. O'zingiz ro'yxatdan o'tolmaysiz.")}
                            </p>
                        </form>
                    ) : (
                        <div className="mt-6 flex flex-col gap-3">
                            <p className="text-[14px] leading-relaxed" style={{ color: AUS.ink2 }}>
                                {tr("Ikkinchi qavat: hisobingizga bog'langan")} <b>Humo ID</b> {tr("bilan For Humo'ga kiring. Boshqa Humo ID bilan kirsangiz tizim ochilmaydi.")}
                            </p>
                            <button onClick={() => signIn("google", { callbackUrl: `/${locale}/aus` })}
                                className="flex items-center justify-center gap-2 rounded-xl py-3 text-[15px] font-semibold transition hover:brightness-110"
                                style={{ background: AUS.bronze, color: AUS.onBronze }}>
                                {tr("For Humo'ga Google bilan kirish")} <ArrowRight size={17} />
                            </button>
                            <button onClick={() => setStep("login")} className="text-[13px] underline-offset-2 hover:underline" style={{ color: AUS.muted }}>
                                {tr("Login/parolni qayta kiritish")}
                            </button>
                        </div>
                    )}

                    {/* xavfsizlik qatori */}
                    <div className="mt-6 flex items-start gap-2 rounded-lg p-3" style={{ background: AUS.surface2, border: `1px solid ${AUS.border}` }}>
                        <ShieldCheck size={16} style={{ color: AUS.bronze, marginTop: 1 }} />
                        <p className="text-[12px] leading-relaxed" style={{ color: AUS.muted }}>
                            {tr("Ikki qavatli himoya: avval login va parol, so'ng Humo ID tasdig'i.")}
                        </p>
                    </div>
                </div>
                <p className="mt-4 text-center text-[12px]" style={{ color: AUS.muted }}>forhumo.uz/aus</p>
            </div>
        </div>
    );
}

function StepChip({ n, active, done, label }: { n: number; active: boolean; done: boolean; label: string }) {
    const activeOrDone = active || done;
    return (
        <div className="flex items-center gap-2">
            <span className="flex h-6 w-6 items-center justify-center rounded-full text-[12px] font-semibold"
                style={{
                    background: activeOrDone ? AUS.bronze : AUS.bronzeSoft,
                    color: activeOrDone ? AUS.onBronze : AUS.bronzeDark,
                }}>
                {done ? <Check size={13} /> : n}
            </span>
            <span className="text-[12px] font-medium" style={{ color: active ? AUS.ink : AUS.muted }}>{label}</span>
        </div>
    );
}

function Field({ icon, label, trailing, children }: { icon: React.ReactNode; label: string; trailing?: React.ReactNode; children: React.ReactNode }) {
    return (
        <label className="flex items-center gap-2 rounded-xl px-3 py-2.5" style={{ background: AUS.surface2, border: `1px solid ${AUS.border}` }}>
            <span style={{ color: AUS.muted }}>{icon}</span>
            <span className="flex flex-col flex-1 min-w-0">
                <span className="text-[11px] font-medium" style={{ color: AUS.muted }}>{label}</span>
                {children}
            </span>
            {trailing}
        </label>
    );
}
