"use client";
// Do'kon boshqaruvi (Jaloliddin va jamoa): tovarlar, bannerlar, Uzum fayli. Ruxsat serverda tekshiriladi.
import { useCallback, useEffect, useState, type MutableRefObject } from "react";
import type { AdminProduct } from "@/lib/zayler/admin";
import { CATEGORIES, som } from "@/lib/zayler/catalog";
import { guessCars } from "@/lib/zayler/cars";
import type { Tariff } from "@/lib/zayler/delivery";
import type { Banner, ImportItem, ProductInput } from "@/lib/zayler/product";
import type { TemplateColumn } from "@/lib/zayler/uzum-file";
import { CarPicker } from "./garage";
import { Icon, UzumLogo } from "./icons";
import { Go, Pic, Suggest } from "./kit";
import { api, buzz, fitUpload } from "./telegram";

type Data = { products: AdminProduct[]; banners: Banner[]; tariff: Tariff; uzumKey: boolean; template: { date: string; columns: TemplateColumn[]; countries: string[] } | null };
type Ctx = { say: (t: string) => void; oops: (e: unknown) => void; changed: () => void };
const json = (body: unknown): RequestInit => ({ method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
const EMPTY: ProductInput = { article: "", name: "", note: "", brand: "", category: "boshqa", cars: [], specs: [], price: 0, stock: null, images: [], cutout: false, uzumUrl: null, active: true };
const TABS = [["tovar", "Tovarlar"], ["banner", "Banner"], ["yol", "Yetkazish"], ["fayl", "Uzum"]] as const;

async function upload(f: File): Promise<{ url: string; cutout: boolean }> {
    const body = new FormData();
    body.append("file", await fitUpload(f));
    return api("admin/upload", { method: "POST", body });
}

export function AdminPanel({ say, oops, changed, backRef }: Ctx & { backRef: MutableRefObject<() => boolean> }) {
    const [d, setD] = useState<Data | null>(null);
    const [tab, setTab] = useState<(typeof TABS)[number][0]>("tovar");
    const [edit, setEdit] = useState<AdminProduct | "new" | null>(null);
    const [q, setQ] = useState(""), [asked, setAsked] = useState<string | null>(null);
    const load = useCallback(() => api<Data>("admin").then(setD), []);
    useEffect(() => { load().catch(oops); }, [load, oops]);
    useEffect(() => { backRef.current = () => { if (!edit) return false; setEdit(null); return true; }; return () => { backRef.current = () => false; }; }, [edit, backRef]);
    useEffect(() => { document.getElementById("admin")?.scrollTo(0, 0); }, [edit, tab]);

    if (!d) return <h1>Yuklanmoqda</h1>;
    const remove = async (article: string) => {
        try {
            await api(`admin/products?article=${encodeURIComponent(article)}`, { method: "DELETE" });
            setD({ ...d, products: d.products.filter((x) => x.article !== article) });
            setAsked(null); setEdit(null); changed(); buzz("success"); say("Tovar o'chirildi");
        } catch (e) { oops(e); }
    };
    if (edit) return <ProductForm key={edit === "new" ? "new" : edit.article} start={edit === "new" ? EMPTY : edit} fresh={edit === "new"} tpl={d.template} say={say} oops={oops} onRemove={remove} onSaved={(p) => {
        setD({ ...d, products: [p, ...d.products.filter((x) => x.article !== p.article)] });
        setEdit(null); changed(); buzz("success"); say(p.price ? "Saqlandi" : "Saqlandi. Narx qo'yilgach mijozga ko'rinadi");
    }} />;
    const t = q.trim().toLowerCase();
    const list = d.products.filter((p) => !t || `${p.article} ${p.name} ${p.brand}`.toLowerCase().includes(t));
    return <>
        <h1>Boshqaruv</h1>
        <div className="tabs g" role="tablist">{TABS.map(([id, title]) => <button key={id} role="tab" aria-selected={tab === id} onClick={() => setTab(id)}>{title}</button>)}</div>
        {tab === "tovar" && <>
            <Go wide onGo={() => setEdit("new")}><Icon n="plus" />Tovar qo&apos;shish</Go>
            {d.products.length > 6 && <label className="f srch"><Icon n="find" /><input value={q} onChange={(e) => setQ(e.target.value)} maxLength={60} placeholder="Artikul yoki nomi" aria-label="Tovar qidirish" autoComplete="off" /></label>}
            <ul className="list adm">{list.slice(0, 100).map((p) => (
                <li key={p.article}><div className="row0"><button onClick={() => setEdit(p)}><Pic p={p} /><span><b>{p.name}</b><span className="s">{p.article}{!p.active ? ", yashirin" : !p.price ? ", narxsiz" : p.stock === 0 ? ", tugagan" : ""}</span></span><em>{p.price ? som(p.price) : "—"}</em></button><button className="rnd" onClick={() => setAsked(asked === p.article ? null : p.article)} aria-expanded={asked === p.article} aria-label={`${p.name}: o'chirish`}><Icon n="trash" /></button></div>
                {asked === p.article && <Ask onYes={() => remove(p.article)} onNo={() => setAsked(null)} />}</li>
            ))}</ul>
            {!list.length && <p className="s" style={{ marginTop: 16 }}>{t ? "Topilmadi." : "Hali tovar yo'q. Qo'lda qo'shing yoki Uzum faylini yuklang."}</p>}
            {list.length > 100 && <p className="s">Yana {list.length - 100} ta. Qidiruvdan foydalaning.</p>}
        </>}
        {tab === "banner" && <Banners start={d.banners} say={say} oops={oops} onSaved={(banners) => { setD({ ...d, banners }); changed(); }} />}
        {tab === "yol" && <Delivery start={d.tariff} say={say} oops={oops} onSaved={(tariff) => setD({ ...d, tariff })} />}
        {tab === "fayl" && <Import tpl={d.template} uzumKey={d.uzumKey} have={new Set(d.products.map((p) => p.article))} say={say} oops={oops} onSaved={() => { changed(); setTab("tovar"); load().catch(oops); }} />}
    </>;
}

const Field = ({ label, value, onChange, ...rest }: { label: string; value: string; onChange: (v: string) => void; inputMode?: "numeric" | "url"; readOnly?: boolean; maxLength?: number }) => (
    <label className="fi"><span>{label}</span><input value={value} onChange={(e) => onChange(e.target.value)} autoComplete="off" maxLength={200} {...rest} /></label>
);
const digits = (s: string) => s.replace(/\D/g, "").slice(0, 9);
const Switch = ({ on, set, children }: { on: boolean; set: (v: boolean) => void; children: string }) => <button className="sw" role="switch" aria-checked={on} onClick={() => set(!on)}><span>{children}</span><i /></button>;

const Ask = ({ onYes, onNo }: { onYes: () => Promise<void>; onNo: () => void }) => (
    <div className="ask" role="group" aria-label="O'chirishni tasdiqlash"><p>Tovar do&apos;kondan butunlay o&apos;chiriladi. Vaqtincha olib turish uchun uni yashirish mumkin.</p>
        <div className="acts"><Go onGo={onYes}>Ha, o&apos;chirish</Go><button className="btn g" onClick={onNo}>Qoldirish</button></div></div>
);

function ProductForm({ start, fresh, tpl, say, oops, onSaved, onRemove }: { start: ProductInput; fresh: boolean; tpl: Data["template"]; onRemove: (article: string) => Promise<void>; onSaved: (p: AdminProduct) => void } & Omit<Ctx, "changed">) {
    const [v, setV] = useState<ProductInput>(start);
    const [busy, setBusy] = useState(0), [ask, setAsk] = useState(false), [cars, setCars] = useState(false), [touched, setTouched] = useState(!!start.cars.length);
    const set = <K extends keyof ProductInput>(k: K, x: ProductInput[K]) => setV((o) => ({ ...o, [k]: x }));
    const spec = (k: string) => v.specs.find((s) => s[0] === k)?.[1] ?? "";
    const setSpec = (k: string, x: string) => setV((o) => ({ ...o, specs: o.specs.some((s) => s[0] === k) ? o.specs.map((s) => (s[0] === k ? [k, x] : s)) : [...o.specs, [k, x]] }));
    // Faol Uzum shablonidagi maydonlar + shablonda yo'q, lekin tovarda bor eski xususiyatlar.
    const cols = tpl?.columns ?? [], known = new Set(cols.map((c) => c.label));
    const old = start.specs.filter(([k]) => !known.has(k));
    const addPics = async (files: FileList | null) => {
        for (const f of [...(files ?? [])].slice(0, 10 - v.images.length)) {
            setBusy((n) => n + 1);
            try { const r = await upload(f); setV((o) => ({ ...o, images: [...o.images, r.url], cutout: o.images.length ? o.cutout && r.cutout : r.cutout })); } catch (e) { oops(e); } finally { setBusy((n) => n - 1); }
        }
    };
    const save = async () => {
        if (busy) return say("Rasm yuklanyapti, biroz kuting");
        try { onSaved((await api<{ product: AdminProduct }>("admin/products", json({ mode: fresh ? "new" : "edit", item: { ...v, specs: v.specs.filter(([, x]) => x.trim()) } }))).product); } catch (e) { oops(e); }
    };
    return <>
        <h1>{fresh ? "Yangi tovar" : "Tovarni tahrirlash"}</h1>
        <div className="shots">{v.images.map((s, i) => (
            <div key={s}><button onClick={() => set("images", [s, ...v.images.filter((x) => x !== s)])} aria-label={i ? "Asosiy rasm qilish" : "Asosiy rasm"} aria-pressed={!i}><img src={s} alt="" className={v.cutout ? "" : "cv"} /></button><button className="rm" onClick={() => set("images", v.images.filter((x) => x !== s))} aria-label="Rasmni olib tashlash"><Icon n="plus" size={14} className="x" /></button></div>
        ))}{v.images.length < 10 && <label className="g"><input type="file" accept="image/*" multiple onChange={(e) => { void addPics(e.target.files).finally(() => { e.target.value = ""; }); }} /><Icon n="image" size={26} /><span>{busy ? "Yuklanmoqda" : "Rasm"}</span></label>}</div>
        {v.images.length > 1 && <p className="s">Birinchi rasm asosiy. Almashtirish uchun kerakligini bosing.</p>}
        <Field label="Artikul" value={v.article} onChange={(x) => set("article", x)} readOnly={!fresh} maxLength={60} />
        <Field label="Nomi" value={v.name} maxLength={160} onChange={(x) => setV((o) => ({ ...o, name: x, cars: touched ? o.cars : guessCars(x), category: fresh && o.category === "boshqa" ? CATEGORIES.find((c) => c.re.test(x))?.id ?? "boshqa" : o.category }))} />
        <div className="two"><Field label="Narxi, so'm" inputMode="numeric" value={v.price ? som(v.price) : ""} onChange={(x) => set("price", Number(digits(x)))} />
            <Field label="Qoldiq, dona" inputMode="numeric" value={v.stock === null ? "" : String(v.stock)} onChange={(x) => { const n = digits(x).slice(0, 5); set("stock", n ? Number(n) : null); }} /></div>
        <p className="s hint">Qoldiq bo&apos;sh qolsa, tovar doim bor deb ko&apos;rsatiladi.</p>
        <Suggest label="Brend" value={v.brand} onChange={(x) => set("brand", x)} find={async (q) => (await api<{ brands: string[] }>(`admin?brand=${encodeURIComponent(q)}`)).brands} />
        <Field label="Qisqa izoh" value={v.note} maxLength={160} onChange={(x) => set("note", x)} />
        <h2>Bo&apos;lim</h2>
        <div className="wrap">{CATEGORIES.map((c) => <button key={c.id} className="pill g" aria-pressed={v.category === c.id} onClick={() => set("category", c.id)}><Icon n={c.icon} />{c.title}</button>)}</div>
        <h2>Qaysi mashinalarga mos</h2>
        <div className="wrap">{v.cars.map((c) => <button key={c} className="pill g" onClick={() => { setTouched(true); set("cars", v.cars.filter((x) => x !== c)); }} aria-label={`${c}: olib tashlash`}>{c}<Icon n="plus" size={14} className="x" /></button>)}<button className="pill g" aria-expanded={cars} onClick={() => setCars(!cars)}><Icon n="car" />{cars ? "Yopish" : "Mashina tanlash"}</button></div>
        {cars && <div className="incar"><CarPicker picked={v.cars} onPick={(c) => { setTouched(true); setV((o) => ({ ...o, cars: o.cars.includes(c) ? o.cars.filter((x) => x !== c) : [...o.cars, c] })); }} /></div>}
        <h2>Xususiyatlar</h2>
        {cols.map((c) => c.kind === "country"
            ? <Suggest key={c.title} label={c.label} value={spec(c.label)} onChange={(x) => setSpec(c.label, x)} find={(q) => tpl!.countries.filter((n) => n.toLowerCase().includes(q.toLowerCase())).slice(0, 6)} />
            : <Field key={c.title} label={c.label} value={spec(c.label)} inputMode={c.kind === "number" ? "numeric" : undefined} onChange={(x) => setSpec(c.label, x)} />)}
        {old.map(([k]) => <Field key={k} label={k} value={spec(k)} onChange={(x) => setSpec(k, x)} />)}
        <Field label="Uzum'dagi sahifasi (havola)" inputMode="url" maxLength={400} value={v.uzumUrl ?? ""} onChange={(x) => set("uzumUrl", x || null)} />
        <Switch on={v.active} set={(x) => set("active", x)}>Mijozga ko&apos;rinadi</Switch>
        <div style={{ marginTop: 20 }}><Go wide onGo={save}>Saqlash</Go></div>
        {!fresh && (ask ? <Ask onYes={() => onRemove(start.article)} onNo={() => setAsk(false)} /> : <button className="btn g wide" style={{ marginTop: 10 }} onClick={() => setAsk(true)}><Icon n="trash" />Tovarni o&apos;chirish</button>)}
    </>;
}

function Banners({ start, say, oops, onSaved }: { start: Banner[]; onSaved: (b: Banner[]) => void } & Omit<Ctx, "changed">) {
    const [list, setList] = useState(start);
    const [busy, setBusy] = useState(false);
    const set = (id: string, x: Partial<Banner>) => setList((l) => l.map((b) => (b.id === id ? { ...b, ...x } : b)));
    const pic = async (id: string, f?: File) => {
        if (!f) return;
        setBusy(true);
        try { set(id, { image: (await upload(f)).url }); } catch (e) { oops(e); } finally { setBusy(false); }
    };
    const save = async () => {
        if (busy) return say("Rasm yuklanyapti, biroz kuting");
        try { const r = await api<{ banners: Banner[] }>("admin", json(list)); setList(r.banners); onSaved(r.banners); buzz("success"); say("Bannerlar saqlandi"); } catch (e) { oops(e); }
    };
    return <>
        <p className="s" style={{ marginBottom: 6 }}>Bosh sahifada chiqadi. Rasm 1200x560 atrofida bo&apos;lsa to&apos;liq ko&apos;rinadi.</p>
        {list.map((b, i) => <div className="bn" key={b.id}>
            <label className={`shot g${b.image ? " has" : ""}`}><input type="file" accept="image/*" onChange={(e) => { void pic(b.id, e.target.files?.[0]); e.target.value = ""; }} />{b.image ? <img src={b.image} alt="" /> : <><Icon n="image" size={28} /><span>{busy ? "Yuklanmoqda" : "Rasm tanlash"}</span></>}</label>
            <Field label="Sarlavha" value={b.title} maxLength={70} onChange={(x) => set(b.id, { title: x })} />
            <Field label="Matn" value={b.text} maxLength={140} onChange={(x) => set(b.id, { text: x })} />
            <Field label="Bosilganda: artikul, havola yoki qidiruv" value={b.link} maxLength={400} onChange={(x) => set(b.id, { link: x.trim() })} />
            <Switch on={b.active} set={(x) => set(b.id, { active: x })}>Ko&apos;rinadi</Switch>
            <div className="acts">{i > 0 && <button className="btn g" onClick={() => setList((l) => { const n = [...l]; [n[i - 1], n[i]] = [n[i], n[i - 1]]; return n; })}>Yuqoriga</button>}
                {b.image && <button className="btn g" onClick={() => set(b.id, { image: null })}>Rasmsiz</button>}<button className="btn g" onClick={() => setList((l) => l.filter((x) => x.id !== b.id))}><Icon n="trash" />O&apos;chirish</button></div>
        </div>)}
        {list.length < 10 && <button className="btn g wide" style={{ margin: "14px 0" }} onClick={() => setList((l) => [...l, { id: `b${Date.now().toString(36)}`, image: null, title: "", text: "", link: "", active: true }])}><Icon n="plus" />Banner qo&apos;shish</button>}
        {(list.length > 0 || start.length > 0) && <Go wide onGo={save}>Saqlash</Go>}
    </>;
}

function Delivery({ start, say, oops, onSaved }: { start: Tariff; onSaved: (t: Tariff) => void } & Omit<Ctx, "changed">) {
    const [v, setV] = useState({ base: String(start.base), baseKm: String(start.baseKm), perKm: String(start.perKm), maxKm: String(start.maxKm) });
    const field = (k: keyof Tariff, label: string) => <Field label={label} value={v[k]} inputMode="numeric" maxLength={7} onChange={(x) => setV({ ...v, [k]: x.replace(/\D/g, "") })} />;
    const n = (s: string) => (s ? Number(s) : NaN), at = 10;
    const sample = Math.ceil((n(v.base) + Math.max(0, at - n(v.baseKm)) * n(v.perKm)) / 1000) * 1000;
    const save = async () => {
        try {
            const r = await api<{ tariff: Tariff }>("admin", { ...json({ base: n(v.base), baseKm: n(v.baseKm), perKm: n(v.perKm), maxKm: n(v.maxKm) }), method: "PUT" });
            onSaved(r.tariff); buzz("success"); say("Yetkazish narxi saqlandi");
        } catch (e) { oops(e); }
    };
    return <>
        <p className="s" style={{ marginBottom: 6 }}>Kuryer narxi yetkazish joyimizdan mijozgacha bo&apos;lgan yo&apos;l bo&apos;yicha hisoblanadi. Viloyatga pochta haqini mijoz o&apos;zi to&apos;laydi.</p>
        {field("base", "Boshlang'ich narx, so'm")}
        {field("baseKm", "Shu narxga kiradigan masofa, km")}
        {field("perKm", "Keyingi har km, so'm")}
        {field("maxKm", "Kuryer eng uzoq boradigan masofa, km")}
        <p className="s" style={{ margin: "14px 0" }}>{Number.isFinite(sample) ? `Masalan, ${at} km uchun ${som(sample)} so'm.` : "Hamma maydonni to'ldiring."}</p>
        <Go wide onGo={save}>Saqlash</Go>
    </>;
}

function Import({ tpl, uzumKey, have, say, oops, onSaved }: { tpl: Data["template"]; uzumKey: boolean; have: Set<string>; onSaved: () => void } & Omit<Ctx, "changed">) {
    const [items, setItems] = useState<ImportItem[] | null>(null);
    const [off, setOff] = useState<Set<string>>(new Set());
    const [busy, setBusy] = useState(false);
    const read = async (init: RequestInit) => {
        setBusy(true);
        try { setItems((await api<{ items: ImportItem[] }>("admin/import", init)).items); setOff(new Set()); } catch (e) { oops(e); } finally { setBusy(false); }
    };
    const file = (f?: File) => {
        if (!f) return;
        if (f.size > 4 * 1024 * 1024) return say("Fayl katta. Uni botga yuboring");
        const body = new FormData();
        body.append("file", f);
        void read({ method: "POST", body });
    };
    const on = (items ?? []).filter((i) => !off.has(i.article));
    const save = async () => {
        try { const r = await api<{ saved: number }>("admin/products", json({ mode: "import", items: on })); buzz("success"); say(`Do'konga tushdi: ${r.saved} ta`); onSaved(); } catch (e) { oops(e); }
    };
    if (items) return <>
        <p className="s">{items.length} ta tovar topildi. Narxlarni tekshiring, keraksizini bosib olib tashlang.</p>
        <ul className="list adm">{items.map((i) => (
            <li key={i.article} className={off.has(i.article) ? "off" : ""}><button aria-pressed={!off.has(i.article)} onClick={() => setOff((o) => { const n = new Set(o); if (!n.delete(i.article)) n.add(i.article); return n; })}><Pic p={{ images: i.images, cutout: false }} /><span><b>{i.name}</b><span className="s">{i.article}{have.has(i.article) ? ", yangilanadi" : ", yangi"}{i.cars.length ? "" : ", mashinasi yo'q"}</span></span><em>{i.price ? som(i.price) : "—"}</em></button></li>
        ))}</ul>
        <div style={{ marginTop: 18 }}><Go wide disabled={!on.length} onGo={save}>{`Do'konga qo'yish: ${on.length} ta`}</Go></div>
        <button className="link" onClick={() => setItems(null)}>Boshqa fayl</button>
    </>;
    return <>
        <label className="up g"><input type="file" accept=".xlsm,.xlsx" disabled={busy} onChange={(e) => { file(e.target.files?.[0]); e.target.value = ""; }} /><Icon n="file" size={28} /><span><b style={{ fontWeight: 550 }}>{busy ? "O'qilmoqda" : "To'ldirilgan Uzum faylini yuklang"}</b><span className="s" style={{ display: "block" }}>Tovarlar avval ro&apos;yxat bo&apos;lib ko&apos;rinadi</span></span></label>
        <button className="tool g" disabled={busy} onClick={() => (uzumKey ? void read({ method: "POST" }) : say("Uzum kaliti ulanmagan. Botda /joyladim yozing, tartibi chiqadi"))}><UzumLogo size={30} /><span><b>Uzum&apos;dagi do&apos;kondan olish</b><span className="s">{uzumKey ? "Yangi tovarlar o'zi tushadi. Bosib narxlarni ham yangilang" : "Uzum kaliti hali ulanmagan"}</span></span></button>
        <h2>Uzum shabloni</h2>
        {tpl ? <p className="s">{tpl.date.slice(0, 10).split("-").reverse().join(".")} da yangilangan. Tovar formasidagi xususiyatlar shundan olinadi: {tpl.columns.map((c) => c.label).join("; ")}.</p> : <p className="s">Shablon hali yuklanmagan.</p>}
        <p className="s" style={{ marginTop: 8 }}>Yangilash uchun bo&apos;sh shablonni botga fayl qilib yuboring, bu forma ham yangilanadi.</p>
    </>;
}
