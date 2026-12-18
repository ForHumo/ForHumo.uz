"use client";

import { useEffect, useState } from "react";
import { Users, Plus, Loader2, ShieldAlert, Check, Copy, X } from "lucide-react";
import { AUS, AUS_FONT_DISPLAY } from "@/lib/aus-theme";
import { AusSelect, type AusOpt } from "@/components/aus/aus-ui";

type AusUserRow = { id: string; username: string; role: string; humoId: string; telegramId: string | null; active: boolean; createdAt: string; recruitedById: string | null };
type Created = { username: string; password: string; generated: boolean };

const CUSTOM = "__custom__";
const ROLE_OPTS: AusOpt[] = [
    { value: "manager", label: "Menejer" },
    { value: "dealer", label: "Diler" },
    { value: "client_manager", label: "Mijoz menejeri" },
    { value: "deal_realtor", label: "Bitim rieltori" },
    { value: "admin", label: "Administrator" },
    { value: CUSTOM, label: "Boshqa (qo'lda yozish)" },
];
const ROLE_LABEL: Record<string, string> = {
    manager: "Menejer",
    dealer: "Diler",
    client_manager: "Mijoz menejeri",
    deal_realtor: "Bitim rieltori",
    admin: "Administrator",
};

export default function AusAdmin() {
    const [users, setUsers] = useState<AusUserRow[]>([]);
    const [state, setState] = useState<"loading" | "ok" | "denied">("loading");
    const [showForm, setShowForm] = useState(false);
    const [created, setCreated] = useState<Created | null>(null);

    async function load() {
        setState("loading");
        try {
            const r = await fetch("/api/aus/users");
            if (r.status === 403) { setState("denied"); return; }
            const d = (await r.json()) as { items: AusUserRow[] };
            setUsers(d.items ?? []);
            setState("ok");
        } catch {
            setState("denied");
        }
    }
    useEffect(() => { load(); }, []);

    if (state === "loading") {
        return <div className="flex items-center justify-center py-28" style={{ color: AUS.muted }}><Loader2 size={24} className="animate-spin" /></div>;
    }
    if (state === "denied") {
        return (
            <div className="mx-auto flex max-w-[520px] flex-col items-center gap-2 px-4 py-24 text-center">
                <ShieldAlert size={30} style={{ color: AUS.danger }} />
                <p className="text-[15px] font-medium">Ruxsat yo&apos;q</p>
                <p className="text-[13px]" style={{ color: AUS.muted }}>Bu bo&apos;lim faqat adminlar uchun.</p>
            </div>
        );
    }

    return (
        <div className="mx-auto max-w-[920px] px-4 py-5 sm:px-6">
            <div className="flex items-end justify-between gap-3">
                <div>
                    <h1 className="flex items-center gap-2 text-[22px] font-semibold tracking-tight" style={{ fontFamily: AUS_FONT_DISPLAY }}>
                        <Users size={20} style={{ color: AUS.bronze }} /> Foydalanuvchilar
                    </h1>
                    <p className="mt-0.5 text-[13px]" style={{ color: AUS.muted }}>{users.length} ta</p>
                </div>
                <button onClick={() => { setShowForm((v) => !v); setCreated(null); }}
                    className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-[13px] font-medium" style={{ background: AUS.bronze, color: AUS.onBronze }}>
                    <Plus size={15} /> Yangi
                </button>
            </div>

            {showForm && <CreateForm users={users} onClose={() => setShowForm(false)} onCreated={(c) => { setCreated(c); setShowForm(false); load(); }} />}
            {created && <CredentialBox created={created} onDismiss={() => setCreated(null)} />}

            <div className="mt-4 overflow-hidden rounded-xl" style={{ background: AUS.surface, border: `1px solid ${AUS.border}` }}>
                {users.map((u, i) => (
                    <div key={u.id} className="flex items-center justify-between gap-3 px-4 py-3" style={{ borderTop: i ? `1px solid ${AUS.border}` : "none" }}>
                        <div className="min-w-0">
                            <div className="flex items-center gap-2">
                                <span className="truncate text-[14px] font-medium">@{u.username}</span>
                                <span className="shrink-0 rounded px-1.5 py-0.5 text-[10px] font-semibold"
                                    style={{ background: u.role === "admin" ? AUS.bronzeSoft : AUS.surface2, color: u.role === "admin" ? AUS.bronzeDark : AUS.muted }}>
                                    {ROLE_LABEL[u.role] ?? u.role}
                                </span>
                                {!u.active && <span className="shrink-0 rounded px-1.5 py-0.5 text-[10px]" style={{ background: AUS.dangerSoft, color: AUS.danger }}>o&apos;chirilgan</span>}
                            </div>
                            <div className="mt-0.5 flex items-center gap-1 text-[12px]" style={{ color: AUS.muted }}>
                                <span>{u.humoId}</span>
                                {u.telegramId && (
                                    <span className="inline-flex items-center gap-1">
                                        ·{/* eslint-disable-next-line @next/next/no-img-element */}
                                        <img src="/aus/telegram.png" alt="" width={15} height={15} style={{ objectFit: "contain" }} /> ulangan
                                    </span>
                                )}
                            </div>
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );
}

function CreateForm({ users, onClose, onCreated }: { users: AusUserRow[]; onClose: () => void; onCreated: (c: Created) => void }) {
    const [username, setUsername] = useState("");
    const [humoId, setHumoId] = useState("");
    const [role, setRole] = useState("manager");
    const [customRole, setCustomRole] = useState("");
    const [telegramId, setTelegramId] = useState("");
    const [recruitedById, setRecruitedById] = useState("");
    const [password, setPassword] = useState("");
    const [busy, setBusy] = useState(false);
    const [err, setErr] = useState("");

    const RECRUITER_OPTS: AusOpt[] = [
        { value: "", label: "— yo'q —" },
        ...users.map((u) => ({ value: u.id, label: `@${u.username}` })),
    ];

    const ERR: Record<string, string> = {
        username_invalid: "Username yaroqsiz (kichik harf, raqam, . _ -).",
        humoid_invalid: "Humo ID formati: UZ + 7 raqam.",
        role_invalid: "Rol yaroqsiz.",
        username_taken: "Bu username band.",
        invalid: "Ma'lumot yaroqsiz.",
    };

    async function submit() {
        const effectiveRole = role === CUSTOM ? customRole.trim() : role;
        if (!effectiveRole) { setErr(ERR.role_invalid); return; }
        setBusy(true); setErr("");
        try {
            const r = await fetch("/api/aus/users", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ username, humoId, role: effectiveRole, telegramId: telegramId || undefined, recruitedById: recruitedById || undefined, password: password || undefined }),
            });
            const d = (await r.json().catch(() => ({}))) as { ok?: boolean; error?: string; user?: { username: string }; password?: string; generated?: boolean };
            if (r.ok && d.ok && d.user) {
                onCreated({ username: d.user.username, password: d.password ?? "", generated: !!d.generated });
            } else {
                setErr(ERR[d.error ?? "invalid"] ?? "Xato.");
            }
        } catch {
            setErr("Ulanishda xato.");
        } finally {
            setBusy(false);
        }
    }

    const inputCls = "w-full rounded-lg px-3 py-2 text-[13px] outline-none";
    const inputStyle = { background: AUS.surface2, border: `1px solid ${AUS.border}`, color: AUS.ink } as const;

    return (
        <div className="mt-4 rounded-xl p-4" style={{ background: AUS.surface, border: `1px solid ${AUS.border}` }}>
            <div className="flex items-center justify-between">
                <span className="text-[14px] font-semibold">Yangi foydalanuvchi</span>
                <button onClick={onClose} aria-label="Yopish" className="rounded p-1 hover:bg-white/[0.05]"><X size={16} /></button>
            </div>
            <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                    <label className="text-[12px]" style={{ color: AUS.muted }}>Username (login)</label>
                    <input value={username} onChange={(e) => setUsername(e.target.value)} placeholder="masalan: aziz" className={`mt-1 ${inputCls}`} style={inputStyle} />
                </div>
                <div>
                    <label className="text-[12px]" style={{ color: AUS.muted }}>Humo ID</label>
                    <input value={humoId} onChange={(e) => setHumoId(e.target.value)} placeholder="UZ1234567" className={`mt-1 ${inputCls}`} style={inputStyle} />
                </div>
                <div>
                    <label className="text-[12px]" style={{ color: AUS.muted }}>Rol</label>
                    <div className="mt-1"><AusSelect value={role} onChange={setRole} options={ROLE_OPTS} minWidth={0} /></div>
                    {role === CUSTOM && (
                        <input value={customRole} onChange={(e) => setCustomRole(e.target.value)} placeholder="Yangi rol nomi (mas: Buxgalter)"
                            className={`mt-2 ${inputCls}`} style={inputStyle} maxLength={32} />
                    )}
                </div>
                <div>
                    <label className="text-[12px]" style={{ color: AUS.muted }}>Telegram ID (ixtiyoriy)</label>
                    <input value={telegramId} onChange={(e) => setTelegramId(e.target.value)} placeholder="o'ziga yuborish uchun" className={`mt-1 ${inputCls}`} style={inputStyle} />
                </div>
                <div>
                    <label className="text-[12px]" style={{ color: AUS.muted }}>Kim taklif qildi (ixtiyoriy)</label>
                    <div className="mt-1"><AusSelect value={recruitedById} onChange={setRecruitedById} options={RECRUITER_OPTS} minWidth={0} /></div>
                </div>
                <div className="sm:col-span-2">
                    <label className="text-[12px]" style={{ color: AUS.muted }}>Parol (bo&apos;sh qoldirsangiz avtomatik yaratiladi)</label>
                    <input value={password} onChange={(e) => setPassword(e.target.value)} placeholder="kamida 6 belgi yoki bo'sh" className={`mt-1 ${inputCls}`} style={inputStyle} />
                </div>
            </div>
            {err && <div className="mt-2 text-[12px]" style={{ color: AUS.danger }}>{err}</div>}
            <button onClick={submit} disabled={busy || !username || !humoId || (role === CUSTOM && !customRole.trim())}
                className="mt-3 inline-flex items-center gap-2 rounded-lg px-4 py-2 text-[13px] font-semibold disabled:opacity-50" style={{ background: AUS.bronze, color: AUS.onBronze }}>
                {busy ? <Loader2 size={15} className="animate-spin" /> : <Plus size={15} />} Yaratish
            </button>
        </div>
    );
}

function CredentialBox({ created, onDismiss }: { created: Created; onDismiss: () => void }) {
    const [copied, setCopied] = useState(false);
    const text = `username: ${created.username}\nparol: ${created.password}`;
    async function copy() {
        try { await navigator.clipboard.writeText(text); setCopied(true); setTimeout(() => setCopied(false), 1500); } catch { /* ignore */ }
    }
    return (
        <div className="mt-4 rounded-xl p-4" style={{ background: AUS.bronzeSoft, border: `1px solid ${AUS.bronze}` }}>
            <div className="flex items-center justify-between">
                <span className="text-[13px] font-semibold" style={{ color: AUS.bronzeDark }}>Foydalanuvchi yaratildi — parolni hozir saqlang</span>
                <button onClick={onDismiss} aria-label="Yopish" className="rounded p-1"><X size={15} /></button>
            </div>
            <p className="mt-1 text-[12px]" style={{ color: AUS.ink2 }}>Parol boshqa ko&apos;rsatilmaydi. Foydalanuvchiga bering.</p>
            <div className="mt-2 flex items-center justify-between gap-2 rounded-lg px-3 py-2" style={{ background: AUS.surface, border: `1px solid ${AUS.border}` }}>
                <code className="truncate text-[13px]" style={{ color: AUS.ink }}>@{created.username} · {created.password}</code>
                <button onClick={copy} className="inline-flex shrink-0 items-center gap-1 text-[12px] font-medium" style={{ color: AUS.bronzeDark }}>
                    {copied ? <Check size={14} /> : <Copy size={14} />} {copied ? "Nusxalandi" : "Nusxa"}
                </button>
            </div>
        </div>
    );
}
