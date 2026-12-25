"use client";

// AUS Realtor — Sozlamalar: til, rejim, valyuta, animatsiya, yon panel.
import { useParams } from "next/navigation";
import { useAusT } from "@/components/aus/use-aus-t";
import { Languages, Moon, PanelLeft, Sparkles, Sun, Wallet } from "lucide-react";
import { AUS } from "@/lib/aus-theme";
import type { AusPrefs } from "@/lib/aus-prefs";
import { AusSegment, AusSwitch } from "@/components/aus/aus-ui";
import { AusCurrencyToggle } from "@/components/aus/use-aus-currency";
import AusModal from "@/components/aus/aus-modal";

const LANGS = [{ value: "uz", label: "O'zbekcha" }, { value: "ru", label: "Русский" }, { value: "en", label: "English" }];
const THEMES = [{ value: "dark", label: "To'q" }, { value: "light", label: "Yorug'" }];

export default function AusSettings({ prefs, setPref, onClose }: {
    prefs: AusPrefs;
    setPref: <K extends keyof AusPrefs>(key: K, value: AusPrefs[K]) => void;
    onClose: () => void;
}) {
    const tr = useAusT();
    const locale = (useParams()?.locale as string) || "uz";
    function setLocale(next: string) {
        if (next === locale) return;
        const { pathname, search } = window.location;
        window.location.assign(pathname.replace(/^\/[a-z]{2}(?=\/)/, `/${next}`) + search);
    }
    return (
        <AusModal title={tr("Sozlamalar")} onClose={onClose} maxWidth={480}>
            <div className="mt-3">
                <Row icon={<Languages size={17} />} label={tr("Til")}><AusSegment value={locale} onChange={setLocale} options={LANGS} /></Row>
                <Row icon={prefs.theme === "light" ? <Sun size={17} /> : <Moon size={17} />} label={tr("Rejim")}>
                    <AusSegment value={prefs.theme} onChange={(v) => setPref("theme", v === "light" ? "light" : "dark")} options={THEMES} />
                </Row>
                <Row icon={<Wallet size={17} />} label={tr("Narxlar valyutasi")}><AusCurrencyToggle /></Row>
                <Row icon={<Sparkles size={17} />} label={tr("Animatsiyalar")} hint={tr("Eski telefon yoki kompyuterda o'chirsangiz tezroq ishlaydi")}>
                    <AusSwitch label={tr("Animatsiyalar")} on={prefs.motion === "on"} onToggle={() => setPref("motion", prefs.motion === "on" ? "off" : "on")} />
                </Row>
                <div className="hidden md:block">
                    <Row icon={<PanelLeft size={17} />} label={tr("Yon panelni yig'ish")} hint={tr("Faqat ikonkalar qoladi")}>
                        <AusSwitch label={tr("Yon panelni yig'ish")} on={prefs.rail === "mini"} onToggle={() => setPref("rail", prefs.rail === "mini" ? "open" : "mini")} />
                    </Row>
                </div>
            </div>
            <p className="mt-3 text-[12px]" style={{ color: AUS.muted }}>{tr("Sozlamalar shu qurilmada saqlanadi.")}</p>
        </AusModal>
    );
}

function Row({ icon, label, hint, children }: { icon: React.ReactNode; label: string; hint?: string; children: React.ReactNode }) {
    return (
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-3" style={{ borderBottom: `1px solid ${AUS.border}` }}>
            <div className="flex min-w-0 items-center gap-2.5">
                <span style={{ color: AUS.bronze }}>{icon}</span>
                <div>
                    <div className="text-[14px] font-medium">{label}</div>
                    {hint && <div className="max-w-[250px] text-[12px]" style={{ color: AUS.muted }}>{hint}</div>}
                </div>
            </div>
            {children}
        </div>
    );
}
