"use client";
// Zayler Mini App — umumiy bo'laklar: asosiy tugma, tovar rasmi, tavsiyali maydon.
import { useEffect, useRef, useState, type ReactNode } from "react";
import { thumbImg } from "@/lib/zayler/product";
import { Icon } from "./icons";
import { buzz } from "./telegram";

export const calm = () => matchMedia("(prefers-reduced-motion:reduce)").matches;

/** Qizil qirra tugmani to'ldiradi, keyin amal bajariladi. */
export function Go({ children, onGo, wide, disabled }: { children: ReactNode; onGo: () => void | Promise<void>; wide?: boolean; disabled?: boolean }) {
    const [on, setOn] = useState(false);
    const alive = useRef(true);
    useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
    const click = () => {
        if (on) return;
        setOn(true);
        buzz();
        setTimeout(async () => {
            try { await onGo(); } finally { setTimeout(() => alive.current && setOn(false), 300); }
        }, calm() ? 0 : 280);
    };
    return <button className={`btn p g${wide ? " wide" : ""}${on ? " go" : ""}`} disabled={disabled} onClick={click}>{children}</button>;
}

/** Rasm yo'q yoki ochilmasa quti ikonkasi chiqadi (Uzum'dagi rasm keyin o'chib ketishi mumkin). */
export function Pic({ p }: { p: { images: string[]; cutout: boolean } }) {
    const [bad, setBad] = useState<string>();
    const src = p.images[0] && thumbImg(p.images[0]);
    // Rasm React ulanishidan oldin sinib bo'lsa onError kelmaydi, shuning uchun ref ham tekshiradi.
    return src && src !== bad ? <img className={`pic${p.cutout ? "" : " cv"}`} src={src} alt="" loading="lazy" onError={() => setBad(src)} ref={(el) => { if (el?.complete && !el.naturalWidth && el.currentSrc) setBad(src); }} />
        : <span className="pic none-pic"><Icon n="box" size={26} /></span>;
}

/** Yozilganda ro'yxatdan taklif beradigan maydon (native select/datalist o'rniga). */
export function Suggest({ label, value, onChange, find }: { label: string; value: string; onChange: (v: string) => void; find: (q: string) => Promise<string[]> | string[] }) {
    const [list, setList] = useState<string[]>([]);
    const seq = useRef(0), timer = useRef<ReturnType<typeof setTimeout>>(undefined);
    useEffect(() => () => clearTimeout(timer.current), []);
    const type = (v: string) => {
        onChange(v);
        clearTimeout(timer.current);
        const n = ++seq.current;
        if (!v.trim()) return setList([]);
        timer.current = setTimeout(async () => { try { const r = await find(v.trim()); if (n === seq.current) setList(r.filter((x) => x !== v)); } catch { /* takliflarsiz ham yoziladi */ } }, 220);
    };
    return (
        <div className="sg" onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setList([]); }}>
            <label className="fi"><span>{label}</span><input value={value} onChange={(e) => type(e.target.value)} maxLength={200} autoComplete="off" /></label>
            {list.length > 0 && <ul className="sgl">{list.map((x) => <li key={x}><button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => { seq.current++; onChange(x); setList([]); }}>{x}</button></li>)}</ul>}
        </div>
    );
}
