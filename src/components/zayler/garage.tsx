"use client";
// Garaj: mijoz mashinalari (telefon xotirasi + Telegram CloudStorage) va mashina tanlash oynasi.
import { useMemo, useState } from "react";
import { CAR_BRANDS, CAR_LIST, carImg, carOf, findCars, type Car } from "@/lib/zayler/cars";
import { BrandLogo, Icon } from "./icons";
import { webApp } from "./telegram";

export type Garage = { cars: string[]; car: string | null };
export const EMPTY_GARAGE: Garage = { cars: [], car: null };
const KEY = "garage", MAX = 8;

const valid = (v: unknown): Garage | null => {
    const g = v as Partial<Garage> | null;
    if (!Array.isArray(g?.cars)) return null;
    const cars = [...new Set(g.cars.filter((c): c is string => typeof c === "string" && !!carOf(c)))].slice(0, MAX);
    return { cars, car: g.car && cars.includes(g.car) ? g.car : cars[0] ?? null };
};
export const addCar = (g: Garage, title: string): Garage => ({ cars: g.cars.includes(title) ? g.cars : [title, ...g.cars].slice(0, MAX), car: title });
export const dropCar = (g: Garage, title: string): Garage => { const cars = g.cars.filter((c) => c !== title); return { cars, car: g.car === title ? cars[0] ?? null : g.car }; };

const cloud = () => { const w = webApp(); return w?.initData && w.isVersionAtLeast("6.9") ? w.CloudStorage : undefined; };
/** Boshqa telefonda qo'shilgan mashinalar ham ko'rinsin. */
export const cloudGarage = () => new Promise<Garage | null>((res) => {
    const c = cloud();
    if (!c) return res(null);
    c.getItem(KEY, (e, v) => { try { res(e || !v ? null : valid(JSON.parse(v))); } catch { res(null); } });
});
export const saveCloud = (g: Garage) => cloud()?.setItem(KEY, JSON.stringify(g));
export const readGarage = valid;

const FAV = "yoqdi", MAX_FAV = 60; // CloudStorage qiymati 4096 belgigacha
export const cloudFav = () => new Promise<string[]>((res) => {
    const c = cloud();
    if (!c) return res([]);
    c.getItem(FAV, (e, v) => { try { const a: unknown = e || !v ? [] : JSON.parse(v); res(Array.isArray(a) ? a.filter((x): x is string => typeof x === "string") : []); } catch { res([]); } });
});
export const toggleFav = (list: string[], article: string) => (list.includes(article) ? list.filter((a) => a !== article) : [article, ...list].slice(0, MAX_FAV));
export const saveFav = (list: string[]) => cloud()?.setItem(FAV, JSON.stringify(list));

/** Mashinalar ro'yxati: brend yorliqlari, qidiruv, haqiqiy rasmlar. */
export function CarPicker({ picked, onPick }: { picked: string[]; onPick: (title: string) => void }) {
    const [q, setQ] = useState(""), [brand, setBrand] = useState<string>(() => carOf(picked[0] ?? "")?.brand ?? CAR_BRANDS[0]);
    const list: Car[] = useMemo(() => (q.trim() ? findCars(q) : CAR_LIST.filter((c) => c.brand === brand)), [q, brand]);
    return <>
        <label className="f srch"><Icon n="find" /><input value={q} onChange={(e) => setQ(e.target.value)} maxLength={40} placeholder="Model nomi" aria-label="Mashina qidirish" autoComplete="off" /></label>
        {!q.trim() && <div className="cats" role="group" aria-label="Brendlar">{CAR_BRANDS.map((b) => <button key={b} className="pill g" aria-pressed={b === brand} onClick={(e) => { setBrand(b); e.currentTarget.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" }); }}><BrandLogo b={b} />{b}</button>)}</div>}
        <div className="cars">{list.map((c) => (
            <button key={c.id} aria-pressed={picked.includes(c.title)} onClick={() => onPick(c.title)}><img src={carImg(c, true)} alt="" loading="lazy" width={150} height={Math.round(150 / c.ratio)} /><span>{q.trim() ? c.title : c.model}</span><Icon n="ok" size={16} /></button>
        ))}{!list.length && <p className="s" style={{ gridColumn: "1/-1", padding: "14px 0" }}>Bunday mashina ro&apos;yxatda yo&apos;q. Boshqacha yozib ko&apos;ring.</p>}</div>
    </>;
}
