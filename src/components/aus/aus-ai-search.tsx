"use client";

// AUS Realtor — Humo AI qidiruv qatori: matn yoki mikrofon. Uylar ro'yxati va xaritada bir xil ishlaydi.
import { useEffect, useRef, useState, type FormEvent } from "react";
import { useAusT } from "@/components/aus/use-aus-t";
import { useParams } from "next/navigation";
import { Loader2, Mic, Square } from "lucide-react";
import { AUS, AUS_AI_LOGO_DARK, AUS_AI_LOGO_WHITE } from "@/lib/aus-theme";

export type AusAiFilters = { query: Record<string, string>; poi: string[] };

const MAX_SEC = 30;
const MIMES = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg;codecs=opus"];
const ERR: Record<string, string> = {
    ai_unavailable: "Humo AI hozircha mavjud emas.",
    not_understood: "Tushunolmadim — boshqacharoq aytib ko'ring.",
    empty: "Hech narsa eshitilmadi — qayta urinib ko'ring.",
};

export default function AusAiSearch({ onResult, canClear, onClear, className = "" }: {
    onResult: (r: AusAiFilters) => void;
    canClear: boolean;
    onClear: () => void;
    className?: string;
}) {
    const tr = useAusT();
    const locale = (useParams()?.locale as string) || "uz";
    const [text, setText] = useState("");
    const [busy, setBusy] = useState(false);
    const [recording, setRecording] = useState(false);
    const [sec, setSec] = useState(0);
    const [reply, setReply] = useState("");
    const [err, setErr] = useState("");
    const rec = useRef<MediaRecorder | null>(null);
    const alive = useRef(true);

    useEffect(() => {
        alive.current = true;
        return () => {
            alive.current = false;
            rec.current?.stream.getTracks().forEach((x) => x.stop()); // sahifadan chiqilsa mikrofon o'chsin
        };
    }, []);

    useEffect(() => {
        if (!recording) return;
        const id = setInterval(() => setSec((s) => s + 1), 1000);
        return () => clearInterval(id);
    }, [recording]);
    useEffect(() => { if (recording && sec >= MAX_SEC) rec.current?.stop(); }, [recording, sec]);

    async function ask(init: RequestInit) {
        setBusy(true); setErr(""); setReply("");
        try {
            const r = await fetch("/api/aus/ai-search", { method: "POST", ...init });
            const d = (await r.json().catch(() => ({}))) as { error?: string; heard?: string; query?: Record<string, string>; poi?: string[]; reply?: string };
            if (!alive.current) return;
            if (!r.ok) { setErr(tr(ERR[d.error ?? ""] ?? "Xatolik yuz berdi.")); return; }
            if (d.heard) setText(d.heard);
            const query = d.query ?? {};
            const poi = d.poi ?? [];
            if (!Object.keys(query).length && !poi.length) {
                setErr(tr("Filtr aniqlanmadi — tuman, narx yoki xonani aniqroq ayting."));
                return; // joriy filtrlar joyida qoladi
            }
            onResult({ query, poi });
            setReply(d.reply ?? "");
        } catch {
            if (alive.current) setErr(tr("Tarmoq xatosi — qayta urinib ko'ring."));
        } finally {
            if (alive.current) setBusy(false);
        }
    }

    function submit(e: FormEvent) {
        e.preventDefault();
        const q = text.trim();
        if (!q || busy) return;
        void ask({ headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text: q, lang: locale }) });
    }

    async function toggleMic() {
        if (recording) { rec.current?.stop(); return; }
        setErr(""); setReply("");
        const mime = typeof MediaRecorder === "undefined" ? undefined : MIMES.find((m) => MediaRecorder.isTypeSupported(m));
        if (!mime || !navigator.mediaDevices) { setErr(tr("Bu brauzerda ovoz yozib bo'lmaydi.")); return; }
        let stream: MediaStream;
        try {
            stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        } catch {
            setErr(tr("Mikrofonga ruxsat berilmadi."));
            return;
        }
        if (!alive.current) { stream.getTracks().forEach((x) => x.stop()); return; }
        const chunks: Blob[] = [];
        const r = new MediaRecorder(stream, { mimeType: mime, audioBitsPerSecond: 32000 });
        r.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
        r.onstop = () => {
            stream.getTracks().forEach((x) => x.stop());
            if (!alive.current) return;
            setRecording(false);
            const form = new FormData();
            form.set("audio", new Blob(chunks, { type: mime.split(";")[0] }), "voice");
            form.set("lang", locale);
            void ask({ body: form });
        };
        rec.current = r;
        setSec(0);
        setRecording(true);
        r.start();
    }

    function clear() {
        setText(""); setErr(""); setReply("");
        onClear();
    }

    return (
        <div className={className}>
            <form onSubmit={submit} className="flex items-center gap-2 rounded-xl px-3 py-1.5"
                style={{ background: AUS.surface, border: `1px solid ${recording || reply ? AUS.bronze : AUS.borderStrong}` }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={AUS_AI_LOGO_WHITE} alt="Humo AI" width={20} height={20} className="shrink-0" style={{ objectFit: "contain" }} />
                <input value={recording ? "" : text} onChange={(e) => setText(e.target.value)} disabled={busy || recording} maxLength={500}
                    aria-label={tr("Humo AI qidiruvi")}
                    placeholder={recording ? tr("Tinglayapman… gapiring") : tr("Chilonzordan 2 xona, 80 000$ gacha")}
                    className="min-w-0 flex-1 bg-transparent py-1 text-[13px] outline-none placeholder:opacity-60" style={{ color: AUS.ink }} />
                {recording && <span className="text-[12px] tabular-nums" style={{ color: AUS.danger }}>0:{String(sec).padStart(2, "0")}</span>}
                {(canClear || text) && !recording && !busy && (
                    <button type="button" onClick={clear} className="shrink-0 rounded-md px-1.5 py-1 text-[12px]" style={{ color: AUS.muted }}>{tr("Tozalash")}</button>
                )}
                <button type="button" onClick={toggleMic} disabled={busy} aria-pressed={recording}
                    aria-label={recording ? tr("Yozishni tugatish") : tr("Ovoz bilan qidirish")} title={recording ? tr("Yozishni tugatish") : tr("Ovoz bilan qidirish")}
                    className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full disabled:opacity-50 ${recording ? "aus-rec" : "hover:bg-[var(--aus-hover)]"}`}
                    style={recording ? { background: AUS.danger, color: "#fff" } : { color: AUS.bronzeDark, border: `1px solid ${AUS.border}` }}>
                    {recording ? <Square size={13} fill="currentColor" /> : <Mic size={16} />}
                </button>
                <button type="submit" disabled={busy || recording || !text.trim()}
                    className="aus-sheen inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-[13px] font-semibold disabled:opacity-50"
                    style={{ background: AUS.bronze, color: AUS.onBronze }}>
                    {busy ? <Loader2 size={14} className="animate-spin" /> : (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={AUS_AI_LOGO_DARK} alt="" width={15} height={15} style={{ objectFit: "contain" }} />
                    )}
                    {tr("So'rash")}
                </button>
            </form>
            {(reply || err) && (
                <p role="status" className="aus-rise mt-1 px-1 text-[12px]" style={{ color: err ? AUS.danger : AUS.ink2 }}>{err || reply}</p>
            )}
        </div>
    );
}
