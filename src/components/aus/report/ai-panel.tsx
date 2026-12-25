"use client";

// Humo AI tahlili — faqat tugma bosilganda ishlaydi (har bosish = 1 ta pullik chaqiruv).
import { useState } from "react";
import { useAusT } from "@/components/aus/use-aus-t";
import { Loader2, Sparkles } from "lucide-react";
import { AUS } from "@/lib/aus-theme";
import type { InsightResult } from "@/lib/aus-ai-insight";

const ERR: Record<string, string> = {
    rate: "Biroz kuting — tahlilni daqiqada bir marta so'rash mumkin.",
    no_data: "Bu davrda tahlil qiladigan faoliyat yo'q.",
    ai_unavailable: "Humo AI hozir javob bermadi. Birozdan keyin urinib ko'ring.",
};

export default function AiPanel({ period }: { period: string }) {
    const tr = useAusT();
    const [busy, setBusy] = useState(false);
    const [result, setResult] = useState<InsightResult | null>(null);
    const [err, setErr] = useState("");

    async function run() {
        setBusy(true);
        setErr("");
        try {
            const r = await fetch("/api/aus/ai-analyze", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ period }),
            });
            const d = (await r.json().catch(() => ({}))) as { result?: InsightResult; error?: string };
            if (r.ok && d.result) setResult(d.result);
            else setErr(tr(ERR[d.error ?? ""] ?? "Tahlil qilib bo'lmadi."));
        } catch {
            setErr(tr("Ulanishda xato."));
        } finally {
            setBusy(false);
        }
    }

    return (
        <div className="mt-4 rounded-xl p-4" style={{ background: AUS.surface, border: `1px solid ${AUS.border}` }}>
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                    <div className="text-[14px] font-semibold">{tr("Humo AI tahlili")}</div>
                    <p className="mt-0.5 text-[12px]" style={{ color: AUS.muted }}>{tr("Tanlangan davr bo'yicha. AI'ga ism va telefon yuborilmaydi.")}</p>
                </div>
                <button onClick={run} disabled={busy}
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-2 text-[13px] font-medium disabled:opacity-50"
                    style={{ background: AUS.surface2, border: `1px solid ${AUS.borderBrass}`, color: AUS.bronzeDark }}>
                    {busy ? <Loader2 size={15} className="animate-spin" /> : <Sparkles size={15} />} {tr("Tahlil qilish")}
                </button>
            </div>
            {err && <p role="status" className="mt-3 text-[13px]" style={{ color: AUS.warn }}>{err}</p>}
            {result && (
                <div className="mt-3 text-[13px] leading-relaxed" style={{ color: AUS.ink2 }}>
                    <p>{result.summary}</p>
                    <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1">
                        {result.topLabel && <span>{tr("Eng faol:")} <b style={{ color: AUS.ok }}>{result.topLabel}</b></span>}
                        {result.lowLabel && result.lowLabel !== result.topLabel && <span>{tr("Yordam kerak:")} <b style={{ color: AUS.warn }}>{result.lowLabel}</b></span>}
                    </div>
                    {result.tips.length > 0 && (
                        <ul className="mt-2 list-disc space-y-1 pl-5">{result.tips.map((t, i) => <li key={i}>{t}</li>)}</ul>
                    )}
                </div>
            )}
        </div>
    );
}
