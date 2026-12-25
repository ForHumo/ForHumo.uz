"use client";
// Zayler Mini App: do'kon → tovar → savat → to'lov (chek) → buyurtma holati.
// Asosiy naqsh: bitta tovar rasmi (stage) va Z qirralari hamma ekranda yashaydi, ekran almashganda joyini o'zgartiradi.
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { CARS, CATEGORIES, som, type ShopProduct } from "@/lib/zayler/catalog";
import { normalizePhone } from "@/lib/zayler/order";
import type { Card, OrderView } from "@/lib/zayler/shop";
import { Icon, Sprite } from "./icons";
import { MapPicker, type Place } from "./map-picker";
import { ApiError, BOT_URL, api, buzz, inTelegram, shrink, webApp } from "./telegram";

type Screen = "home" | "item" | "cart" | "pay" | "order";
type Cart = Record<string, number>;
type Saved = { cart?: Cart; car?: string | null; phone?: string; place?: Place | null; extra?: string; delivery?: "KURYER" | "POCHTA" };

const TABS: { id: Screen; title: string; icon: string }[] = [{ id: "home", title: "Do'kon", icon: "shop" }, { id: "cart", title: "Savat", icon: "bag" }, { id: "order", title: "Buyurtma", icon: "box" }];
const STORE = "zayler-v1";
const calm = () => matchMedia("(prefers-reduced-motion:reduce)").matches;
const newKey = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, "0")).join("");

/** Qizil qirra tugmani to'ldiradi, keyin amal bajariladi. */
function Go({ children, onGo, wide, disabled }: { children: ReactNode; onGo: () => void | Promise<void>; wide?: boolean; disabled?: boolean }) {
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

/* Z qirralari joyi: [x, y, kenglik, ko'rinish] */
type Blade = [number, number, number, number];
const blades = (W: number, H: number): Record<string, [Blade, Blade, Blade]> => ({
    home: [[W * 1.25, H * 0.2, W, 0], [-W * 0.52, H * 0.03, W * 1.95, 1], [-W * 0.42, H * 0.045, W * 1.75, 1]],
    item: [[W * 1.25, H * 0.2, W, 0], [W * 0.2, -H * 0.125, W * 1.15, 1], [-W * 0.66, H * 0.12, W * 1.15, 1]],
    cart: [[W * 1.25, H * 0.2, W, 0], [W * 0.22, -H * 0.17, W * 1.05, 1], [-W * 0.35, H * 0.665, W * 1.5, 0]],
    pay: [[W * 1.25, H * 0.2, W, 0], [-W * 0.2, H * 0.12, W * 1.4, 1], [-W * 0.02, H * 0.075, W * 1.2, 1]],
    wait: [[W * 0.18, H * 0.18, W * 0.64, 0], [W * 0.24, H * 0.155, W * 0.64, 1], [W * 0.1, H * 0.205, W * 0.64, 1]],
    logo: [[W * 0.18, H * 0.18, W * 0.64, 1], [W * 0.18, H * 0.18, W * 0.64, 1], [W * 0.18, H * 0.18, W * 0.64, 1]],
    bare: [[W * 1.25, H * 0.2, W, 0], [W * 0.1, H * 0.5, W * 1.1, 1], [-W * 0.3, H * 0.52, W * 1.3, 1]],
});

const TITLE: Record<OrderView["status"], [string, string]> = {
    AWAIT_RECEIPT: ["To'lov kutilmoqda", "Kartaga o'tkazing va chekni yuboring."],
    CHECKING: ["Chek tekshirilmoqda", "Tasdiqlansa, botdan xabar keladi. Kutib turish shart emas."],
    PAID: ["To'lov tasdiqlandi", "Buyurtmani tayyorlayapmiz."],
    SHIPPED: ["Buyurtma yo'lda", "Yetib borganda telefon qilamiz."],
    DONE: ["Topshirildi", "Xaridingiz uchun rahmat."],
    REJECTED: ["Chek qabul qilinmadi", ""],
    CANCELED: ["Bekor qilindi", ""],
};
const STAGE: Partial<Record<OrderView["status"], number>> = { CHECKING: 1, PAID: 2, SHIPPED: 2, DONE: 4 };

export function ShopApp({ products, uzumShop, failed, openArticle, openOrders }: {
    products: ShopProduct[]; uzumShop: string | null; failed: boolean; openArticle: string | null; openOrders: boolean;
}) {
    const by = useMemo(() => new Map(products.map((p) => [p.article, p])), [products]);
    const hero = products[0];
    const linked = openArticle ? by.get(openArticle) : undefined;
    const [screen, setScreen] = useState<Screen>(openOrders ? "order" : linked ? "item" : "home");
    const [sel, setSel] = useState<ShopProduct | undefined>(linked ?? hero);
    const [pic, setPic] = useState(0);
    const [cart, setCart] = useState<Cart>({});
    const [qty, setQty] = useState(1);
    const [car, setCar] = useState<string | null>(null);
    const [cat, setCat] = useState<string>(hero?.category ?? "tormoz");
    const [delivery, setDelivery] = useState<"KURYER" | "POCHTA">("KURYER");
    const [place, setPlace] = useState<Place | null>(null);
    const [extra, setExtra] = useState("");
    const [phone, setPhone] = useState("");
    const [sheet, setSheet] = useState<"car" | "find" | "map" | null>(null);
    const [q, setQ] = useState("");
    const [orders, setOrders] = useState<OrderView[] | null>(null);
    const [card, setCard] = useState<Card | null>(null);
    const [orderId, setOrderId] = useState<string | null>(null);
    const [receipt, setReceipt] = useState<{ file: File; url: string | null } | null>(null);
    const [toast, setToast] = useState("");
    const [tgUser, setTgUser] = useState(true);
    const [boot, setBoot] = useState(true);
    const [far, setFar] = useState(false);

    const app = useRef<HTMLElement>(null), stage = useRef<HTMLDivElement>(null), z = useRef<SVGSVGElement>(null);
    const loaded = useRef(false), key = useRef(""), toastT = useRef<ReturnType<typeof setTimeout>>(undefined), opener = useRef<HTMLElement | null>(null);

    const inCart = products.filter((p) => cart[p.article]);
    const total = inCart.reduce((s, p) => s + p.price * cart[p.article], 0);
    const count = inCart.reduce((s, p) => s + cart[p.article], 0);
    const order = orders?.find((o) => o.id === orderId) ?? orders?.[0];
    const deep = screen === "item" || screen === "pay";
    const shown = screen === "home" ? hero : screen === "item" ? sel : screen === "cart" ? (sel && cart[sel.article] ? sel : inCart[0]) : undefined;
    const src = shown?.images[screen === "item" ? pic : 0];

    const say = useCallback((t: string) => {
        setToast(t);
        clearTimeout(toastT.current);
        toastT.current = setTimeout(() => setToast(""), 2600);
    }, []);
    const oops = useCallback((e: unknown) => { buzz("error"); say(e instanceof ApiError ? e.message : "Bajarib bo'lmadi. Qayta urinib ko'ring."); }, [say]);
    const go = useCallback((s: Screen) => { setScreen(s); setPic(0); setFar(false); document.getElementById(s)?.scrollTo(0, 0); }, []);
    const open = (p: ShopProduct) => { setSel(p); setQty(1); go("item"); };
    const back = useCallback(() => go(screen === "pay" ? "order" : "home"), [go, screen]);
    const show = (s: "car" | "find" | "map") => { opener.current = document.activeElement as HTMLElement; setSheet(s); };
    const shut = useCallback(() => { setSheet(null); opener.current?.focus({ preventScroll: true }); }, []);
    const copy = async (t: string) => { try { await navigator.clipboard.writeText(t); buzz("success"); say("Nusxa olindi"); } catch { say("Nusxa olinmadi, qo'lda belgilang"); } };

    // ── Telegram, saqlangan ma'lumot ──
    useEffect(() => {
        const w = webApp();
        setTgUser(inTelegram());
        if (w?.initData) {
            w.ready(); w.expand();
            if (w.isVersionAtLeast("6.1")) { w.setHeaderColor("#f5f5f6"); w.setBackgroundColor("#f5f5f6"); }
            if (w.isVersionAtLeast("7.7")) w.disableVerticalSwipes?.();
        }
        try {
            const s = JSON.parse(localStorage.getItem(STORE) ?? "{}") as Saved;
            if (s.cart) setCart(Object.fromEntries(Object.entries(s.cart).filter(([a, n]) => by.has(a) && !by.get(a)!.soldOut && n > 0).map(([a, n]) => [a, Math.min(n, by.get(a)!.max)])));
            if (s.car) setCar(s.car);
            if (s.phone) setPhone(s.phone);
            if (s.place) setPlace(s.place);
            if (s.extra) setExtra(s.extra);
            if (s.delivery) setDelivery(s.delivery);
        } catch { /* saqlangani yo'q yoki taqiqlangan */ }
        loaded.current = true;
        const t = setTimeout(() => setBoot(false), calm() ? 0 : 650);
        return () => clearTimeout(t);
    }, [by]);
    useEffect(() => {
        if (!loaded.current || boot) return;
        try { localStorage.setItem(STORE, JSON.stringify({ cart, car, phone, place, extra, delivery } satisfies Saved)); } catch { /* taqiqlangan */ }
    }, [cart, car, phone, place, extra, delivery, boot]);
    useEffect(() => {
        const b = webApp()?.initData ? webApp()!.BackButton : null;
        if (!b || !webApp()!.isVersionAtLeast("6.1")) return;
        const f = sheet ? shut : back;
        if (deep || sheet) { b.show(); b.onClick(f); } else b.hide();
        return () => b.offClick(f);
    }, [deep, sheet, back, shut]);
    useEffect(() => {
        const f = (e: KeyboardEvent) => e.key === "Escape" && sheet && shut();
        addEventListener("keydown", f);
        return () => removeEventListener("keydown", f);
    }, [sheet, shut]);

    // ── Buyurtmalar: tekshiruv paytida o'zi yangilanadi ──
    const load = useCallback(async () => {
        if (!inTelegram()) return;
        const r = await api<{ orders: OrderView[]; card: Card | null }>("orders");
        setOrders(r.orders); setCard(r.card);
    }, []);
    useEffect(() => { if (screen === "order") load().catch(oops); }, [screen, load, oops]);
    const waiting = screen === "order" && order?.status === "CHECKING";
    useEffect(() => {
        if (!waiting) return;
        const t = setInterval(() => { if (!document.hidden) load().catch(() => {}); }, 6000);
        return () => clearInterval(t);
    }, [waiting, load]);

    // ── Sahna: rasm va qirralar joyi ──
    const put = useCallback((still: boolean) => {
        const a = app.current, st = stage.current, s = a?.querySelector<HTMLElement>(`#${screen}`), zz = z.current;
        if (!a || !st || !s || !zz) return;
        const top = s.scrollTop;
        zz.style.transform = `translateY(${-top}px)`;
        const el = s.querySelector<HTMLElement>("[data-anc]");
        st.classList.toggle("still", still);
        if (!el || !el.offsetParent) { st.style.opacity = "0"; return; }
        let x = 0, y = 0;
        for (let e: HTMLElement | null = el; e && e !== s; e = e.offsetParent as HTMLElement | null) { x += e.offsetLeft; y += e.offsetTop; }
        const d = Math.min(el.offsetWidth, el.offsetHeight * (screen === "cart" ? 1 : 1.02));
        st.style.opacity = boot ? "0" : String(screen === "cart" ? 1 : Math.max(0, 1 - Math.max(0, top - 90) / 200));
        st.style.transform = `translate3d(${x + (el.offsetWidth - d) / 2}px,${y + (el.offsetHeight - d) / 2 - top}px,0) scale(${d / 320})${boot ? " translateY(46px) scale(.9)" : ""}`;
    }, [screen, boot]);
    const mark = boot ? "logo" : screen === "order" ? (!order ? "bare" : ["PAID", "SHIPPED", "DONE"].includes(order.status) ? "logo" : "wait") : screen === "cart" && !count ? "bare" : screen === "home" && !hero ? "bare" : screen;
    const setZ = useCallback(() => {
        const a = app.current;
        if (!a || !z.current) return;
        const pos = blades(a.clientWidth, a.clientHeight)[mark];
        [...z.current.children].forEach((g, i) => {
            const [x, y, w, o] = pos[i];
            Object.assign((g as SVGGElement).style, { transform: `translate(${x}px,${y}px) scale(${w / 745}) translate(-270px,-365px)`, opacity: String(o) });
        });
    }, [mark]);
    const firstPut = useRef(true);
    useLayoutEffect(() => { setZ(); put(firstPut.current); firstPut.current = false; }, [setZ, put, count, shown, order?.status]);
    useEffect(() => {
        const ro = new ResizeObserver(() => { setZ(); put(true); });
        ro.observe(app.current!);
        void document.fonts.ready.then(() => put(true));
        return () => ro.disconnect();
    }, [setZ, put]);

    // Rasm almashishi: eskisi chapga chiqadi, yangisi o'ngdan kiradi.
    const lastPic = useRef({ src: "", pic: 0 });
    useEffect(() => {
        const st = stage.current;
        if (!st || !src || src === lastPic.current.src) return;
        const fwd = pic >= lastPic.current.pic, olds = [...st.children] as HTMLElement[];
        const im = new Image();
        im.alt = ""; im.src = src;
        if (olds.length) im.className = fwd ? "from-r" : "from-l";
        st.append(im);
        st.classList.toggle("card", !shown?.cutout);
        void im.offsetWidth;
        im.className = "";
        olds.forEach((o) => { o.className = fwd ? "from-l" : "from-r"; setTimeout(() => o.remove(), 700); });
        lastPic.current = { src, pic };
    }, [src, pic, shown]);

    // ── Amallar ──
    const setItem = (a: string, n: number) => setCart((c) => { const r = { ...c }; if (n < 1) delete r[a]; else r[a] = Math.min(n, by.get(a)!.max); return r; });
    const add = () => {
        if (!sel) return;
        if (cart[sel.article]) return go("cart");
        setItem(sel.article, qty);
        buzz("success");
        say("Savatga qo'shildi");
    };
    const checkout = async () => {
        if (!place) return say("Avval xaritadan joyni belgilang");
        if (!normalizePhone(phone)) return say("Telefon raqamni to'liq yozing");
        key.current ||= newKey(); // javob kelmay qolsa, qayta bosish ikkinchi buyurtma ochmaydi
        try {
            const r = await api<{ order: OrderView; card: Card }>("orders", {
                method: "POST", headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    clientKey: key.current, items: inCart.map((p) => ({ article: p.article, qty: cart[p.article] })), delivery, phone,
                    lat: place.lat, lng: place.lng, address: [place.address, extra.trim()].filter(Boolean).join(", "),
                }),
            });
            key.current = "";
            setOrders((o) => [r.order, ...(o ?? []).filter((x) => x.id !== r.order.id)]);
            setCard(r.card); setOrderId(r.order.id); setCart({}); setReceipt(null);
            go("pay");
        } catch (e) { oops(e); }
    };
    // Savat yoki manzil o'zgarsa, bu boshqa buyurtma.
    useEffect(() => { key.current = ""; }, [cart, delivery, place, extra, phone]);
    const choose = async (f: File | undefined) => {
        if (!f) return;
        if (receipt?.url) URL.revokeObjectURL(receipt.url);
        const file = await shrink(f);
        setReceipt({ file, url: file.type.startsWith("image/") ? URL.createObjectURL(file) : null });
    };
    const send = async () => {
        if (!order || !receipt) return;
        const body = new FormData();
        body.append("order", order.id);
        body.append("file", receipt.file);
        try {
            const r = await api<{ order: OrderView }>("receipt", { method: "POST", body });
            setOrders((o) => (o ?? []).map((x) => (x.id === r.order.id ? r.order : x)));
            setReceipt(null);
            buzz("success");
            go("order");
        } catch (e) { oops(e); }
    };
    const cancel = async () => {
        if (!order) return;
        try { await api(`orders?id=${order.id}`, { method: "DELETE" }); setOrderId(null); await load(); say("Buyurtma bekor qilindi"); } catch (e) { oops(e); }
    };
    const ask = async () => {
        if (!inTelegram()) return say("So'rov yuborish uchun botni oching");
        try {
            await api("request", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text: q, car }) });
            setQ(""); shut(); say("So'rov yuborildi. Telegram'da javob beramiz");
        } catch (e) { oops(e); }
    };
    const uzum = (url: string) => { const w = webApp(); if (w?.initData) w.openLink(url); else window.open(url, "_blank", "noopener"); };

    const rows = products.filter((p) => p.category === cat);
    const cars = [...new Set([...CARS, ...products.flatMap((p) => p.cars)])];
    const found = q.trim() ? products.filter((p) => `${p.article} ${p.name} ${p.brand} ${p.cars.join(" ")}`.toLowerCase().includes(q.trim().toLowerCase())) : [];
    const scr = (id: Screen) => ({ id, className: `scr${!boot && screen === id ? " on" : ""}`, inert: screen !== id, onScroll: () => { if (screen !== id) return; put(true); setFar(document.getElementById(id)!.scrollTop > 36); } });
    const sh = (id: typeof sheet) => ({ className: `sheet${sheet === id ? " on" : ""}`, inert: sheet !== id, role: "dialog" as const });
    const step = (n: number, set: (n: number) => void, max: number, min: number) => (
        <><button onClick={() => set(Math.max(min, n - 1))} aria-label="Kamaytirish"><Icon n="minus" /></button><output>{n}</output><button onClick={() => (n < max ? set(n + 1) : say("Omborda boshqa yo'q"))} aria-label="Ko'paytirish"><Icon n="plus" /></button></>
    );
    const thumb = (p: ShopProduct) => p.images[0] ? <img className={`pic${p.cutout ? "" : " cv"}`} src={p.images[0]} alt="" loading="lazy" /> : <Icon n="box" size={30} />;

    return (
        <main className={`app${deep ? " deep" : ""}${far ? " far" : ""}`} data-s={screen} ref={app} onScroll={(e) => { if (e.target === e.currentTarget) e.currentTarget.scrollTop = 0; }}>
            <svg className="z" ref={z} aria-hidden="true">
                <g className="k"><path d="M442 376H913L433 664H279L448 546Q470 531 690 438Q480 436 447 442Q400 452 346 467Z" /></g>
                <g className="r"><path d="M1002 375 879 504 611 587 868 430Z" /></g>
                <g className="r"><path d="M963 583 862 662 467 664 700 583Z" /></g>
            </svg>
            <div className="stage" ref={stage} aria-hidden="true" />

            <header className="top">
                <button className="rnd g back" onClick={back} inert={!deep} aria-label="Orqaga"><Icon n="back" /></button>
                <div className="logo"><img src="/zayler/mark.webp" alt="" /><img src="/zayler/word.webp" alt="Zayler" /></div>
                <button className="rnd g" onClick={() => show("find")} aria-label="Qidirish"><Icon n="find" /></button>
            </header>

            <section {...scr("home")}><div className="in">
                {hero ? <>
                    <button className="pill g" onClick={() => show("car")}><Icon n="car" />{car ?? "Mashinangizni tanlang"}<Icon n="down" size={16} /></button>
                    <button className="hero" data-anc onClick={() => open(hero)} aria-label={`${hero.name}: ko'rish`} />
                    <div className="sum"><h1>{hero.name}</h1>
                        {hero.note && <p className="s" style={{ marginTop: 8 }}>{hero.note}</p>}
                        <div className="row" style={{ marginTop: 18 }}><p className="price">{som(hero.price)} <small>so&apos;m</small></p><Go onGo={() => open(hero)}>Ko&apos;rish</Go></div></div>
                    <div className="cats" role="group" aria-label="Bo'limlar">
                        {CATEGORIES.filter((c) => c.id !== "boshqa" || products.some((p) => p.category === c.id)).map((c) => (
                            <button key={c.id} className="pill g" aria-pressed={cat === c.id} onClick={(e) => { setCat(c.id); e.currentTarget.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" }); }}><Icon n={c.icon} />{c.title}</button>
                        ))}
                    </div>
                    <ul className="list">{rows.map((p) => (
                        <li key={p.article}><button onClick={() => open(p)}>{thumb(p)}<span><b>{p.name}</b><span className="s">{p.soldOut ? "Hozir tugagan" : p.cars.join(", ") || p.brand}</span></span><em>{som(p.price)}</em></button></li>
                    ))}</ul>
                    {!rows.length && <div className="none"><p><b>Bu bo&apos;limda hali tovar yo&apos;q</b></p><p className="s">Artikulni yozing, bor-yo&apos;qligini aytamiz.</p><button className="btn g" onClick={() => show("find")}>Artikul bo&apos;yicha so&apos;rash</button></div>}
                </> : <div className="blank">
                    <h1>{failed ? "Do'kon ochilmadi" : "Tovarlar tez orada"}</h1>
                    <p className="s" style={{ margin: "10px 0 22px" }}>{failed ? "Aloqa uzildi. Sahifani qayta oching." : "Kerakli qismning artikulini yozing, bor-yo'qligini aytamiz."}</p>
                    {failed ? <Go onGo={() => location.reload()}>Qayta ochish</Go> : <Go onGo={() => show("find")}>Artikul bo&apos;yicha so&apos;rash</Go>}
                </div>}
                {uzumShop && <button className="btn g wide" style={{ marginTop: 22 }} onClick={() => uzum(uzumShop)}>Uzum Market&apos;dagi do&apos;konimiz <Icon n="out" /></button>}
            </div></section>

            <section {...scr("item")}><div className="in">{sel && <>
                <Swipe onSwipe={(d) => setPic((n) => (n + d + sel.images.length) % Math.max(1, sel.images.length))} />
                {sel.images.length > 1 && <div className="th" role="group" aria-label="Rasmlar">{sel.images.slice(0, 6).map((s, i) => (
                    <button key={s} aria-label={`${i + 1}-rasm`} aria-pressed={pic === i} onClick={() => setPic(i)}><img src={s} alt="" className={sel.cutout ? "" : "cv"} /></button>
                ))}</div>}
                <h1>{sel.name}</h1>
                <div className="row" style={{ marginTop: 14 }}><p className="price">{som(sel.price)} <small>so&apos;m</small></p>{sel.soldOut && <p className="s">Hozir tugagan</p>}</div>
                {sel.cars.length > 0 && <p className="fit">{car && sel.cars.includes(car) ? <><Icon n="ok" />{car}&apos;ga mos keladi</> : <><Icon n="car" />{sel.cars.join(", ")} uchun</>}</p>}
                <dl>
                    <div><dt>Artikul</dt><dd><button className="cp" onClick={() => copy(sel.article)}>{sel.article} <Icon n="copy" /></button></dd></div>
                    {sel.brand && <div><dt>Brend</dt><dd>{sel.brand}</dd></div>}
                    {sel.specs.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
                </dl>
                {sel.uzumUrl && <button className="btn g wide" style={{ marginTop: 16 }} onClick={() => uzum(sel.uzumUrl!)}>Uzum Market&apos;da olish <Icon n="out" /></button>}
            </>}</div></section>

            <section {...scr("cart")}><div className="in">{count ? <>
                <h1>Savat</h1>
                {inCart.map((p) => (
                    <div className="line" key={p.article}>
                        {p === shown ? <div data-anc="" /> : thumb(p)}
                        <div style={{ flex: 1 }}><b style={{ fontWeight: 550 }}>{p.name}</b><p className="s">Artikul {p.article}</p>
                            <div className="row" style={{ marginTop: 6 }}><span className="price" style={{ fontSize: 18 }}>{som(p.price * cart[p.article])}</span><div className="step g sm">{step(cart[p.article], (n) => setItem(p.article, n), p.max, 0)}</div></div></div>
                    </div>
                ))}
                <h2>Yetkazish</h2>
                <div className="seg">
                    <button className="g" aria-pressed={delivery === "KURYER"} onClick={() => setDelivery("KURYER")}><Icon n="truck" /><span>Kuryer<small>Toshkent bo&apos;ylab</small></span></button>
                    <button className="g" aria-pressed={delivery === "POCHTA"} onClick={() => setDelivery("POCHTA")}><Icon n="box" /><span>Pochta<small>Viloyatlarga</small></span></button>
                </div>
                <button className="f" style={{ marginTop: 12 }} onClick={() => show("map")}><Icon n="pin" /><span>{place ? place.address || "Joy belgilandi" : "Xaritadan joyni belgilang"}</span><Icon n="down" size={16} className="side" /></button>
                <label className="f"><Icon n="shop" /><input value={extra} onChange={(e) => setExtra(e.target.value)} maxLength={80} placeholder="Uy, xonadon, mo'ljal" aria-label="Uy, xonadon, mo'ljal" autoComplete="off" /></label>
                <label className="f"><Icon n="phone" /><input type="tel" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} maxLength={20} placeholder="+998 90 123 45 67" aria-label="Telefon raqam" autoComplete="tel" /></label>
                <div className="row sumr"><span className="s">Jami</span><span className="price">{som(total)} <small>so&apos;m</small></span></div>
                {tgUser ? <Go wide onGo={checkout}>To&apos;lovga o&apos;tish</Go> : <a className="btn g wide" href={`${BOT_URL}?start=${inCart.length === 1 ? `p_${inCart[0].article}` : "shop"}`}>Telegram&apos;da buyurtma berish</a>}
            </> : <><h1>Savat bo&apos;sh</h1><p className="s" style={{ margin: "10px 0 22px" }}>Tovarni oching va savatga qo&apos;shing.</p><Go onGo={() => go("home")}>Do&apos;konga o&apos;tish</Go></>}</div></section>

            <section {...scr("pay")}><div className="in">{order && <>
                <p className="s">Kartaga o&apos;tkaziladigan summa</p>
                <div className="row"><p className="amt">{som(order.total)}</p><button className="rnd g" onClick={() => copy(String(order.total))} aria-label="Summadan nusxa olish"><Icon n="copy" /></button></div>
                <div className="card g"><div className="row"><img src="/zayler/mark.webp" alt="" /><span style={{ fontWeight: 600 }}>№{order.number}</span></div>
                    {card && <div><p style={{ marginBottom: 4, fontSize: 15 }}>{card.name}</p><div className="row"><span className="n">{card.number}</span><button className="cp" onClick={() => copy(card.number.replace(/\s/g, ""))} aria-label="Karta raqamidan nusxa olish"><Icon n="copy" /></button></div></div>}</div>
                <label className="up g"><input type="file" accept="image/*,application/pdf" onChange={(e) => { void choose(e.target.files?.[0]); e.target.value = ""; }} />
                    {receipt?.url ? <img src={receipt.url} alt="" /> : <Icon n="up" size={28} />}
                    <span><b style={{ fontWeight: 550 }}>{receipt ? "Chek tayyor" : "Chekni yuklang"}</b><span className="s" style={{ display: "block" }}>{receipt ? "Almashtirish uchun bosing" : "To'lovdan keyingi skrinshot yoki PDF"}</span></span></label>
                <Go wide disabled={!receipt} onGo={send}>Chekni yuborish</Go>
            </>}</div></section>

            <section {...scr("order")}><div className="in">{order ? <>
                <div className="gap" />
                <h1>{TITLE[order.status][0]}</h1>
                <p className="s" style={{ marginTop: 8 }}>{order.status === "REJECTED" ? `Sabab: ${order.rejectReason?.toLowerCase() ?? ""}. To'g'ri chekni qayta yuboring.` : TITLE[order.status][1]}</p>
                {STAGE[order.status] ? <ol className="steps">{["Chek yuborildi", STAGE[order.status]! > 1 ? "To'lov tasdiqlandi" : "To'lov tekshirilmoqda", order.status === "PAID" ? "Tayyorlanmoqda" : "Yo'lda", "Topshirildi"].map((t, i) => (
                    <li key={i} className={i < STAGE[order.status]! ? "ok" : i === STAGE[order.status] ? "now" : ""}><span>{t}</span></li>
                ))}</ol> : <div style={{ marginTop: 22 }}><Go wide onGo={() => { setOrderId(order.id); setReceipt(null); go("pay"); }}>{order.status === "REJECTED" ? "Chekni qayta yuborish" : "To'lash"}</Go><button className="link" onClick={cancel}>Buyurtmani bekor qilish</button></div>}
                <dl><div><dt>Buyurtma</dt><dd>№{order.number}</dd></div>{order.items.map((i) => <div key={i.article}><dt>{i.name}</dt><dd>{i.qty} dona</dd></div>)}<div><dt>Jami</dt><dd>{som(order.total)} so&apos;m</dd></div></dl>
                {orders!.length > 1 && <ul className="list ords">{orders!.filter((o) => o !== order).map((o) => (
                    <li key={o.id}><button onClick={() => { setOrderId(o.id); document.getElementById("order")?.scrollTo({ top: 0, behavior: "smooth" }); }}><Icon n="box" size={30} /><span><b>№{o.number}</b><span className="s">{TITLE[o.status][0]}</span></span><em>{som(o.total)}</em></button></li>
                ))}</ul>}
            </> : tgUser && !orders ? <h1>Yuklanmoqda</h1> : <>
                <h1>Buyurtma yo&apos;q</h1><p className="s" style={{ margin: "10px 0 22px" }}>{tgUser ? "Buyurtma bersangiz, holati shu yerda ko'rinadi." : "Buyurtmalar Telegram botda ko'rinadi."}</p>
                {tgUser ? <Go onGo={() => go("home")}>Do&apos;konga o&apos;tish</Go> : <a className="btn g" href={BOT_URL}>Botni ochish</a>}
            </>}</div></section>

            <div className="dock" inert={screen !== "item"}>
                {sel && !sel.soldOut && <>
                    <div className="step g">{cart[sel.article] ? step(cart[sel.article], (n) => setItem(sel.article, n), sel.max, 0) : step(qty, setQty, sel.max, 1)}</div>
                    <Go onGo={add}>{cart[sel.article] ? "Savatni ochish" : "Savatga qo'shish"}</Go>
                </>}
            </div>
            <nav className="g" aria-label="Asosiy" inert={deep}>
                <i style={{ transform: `translateX(${Math.max(0, TABS.findIndex((t) => t.id === screen)) * 100}%)` }} />
                {TABS.map((t) => <button key={t.id} aria-current={screen === t.id ? "page" : undefined} onClick={() => { buzz(); go(t.id); }}><Icon n={t.icon} />{t.title}{t.id === "cart" && <b className={count ? "on" : ""}>{count || ""}</b>}</button>)}
            </nav>

            <div className={`veil${sheet ? " on" : ""}`} onClick={shut} />
            <div {...sh("car")} aria-label="Mashinani tanlang"><h2>Mashinangiz</h2><div className="opts">{cars.map((c) => (
                <button key={c} className="opt" aria-pressed={c === car} onClick={() => { setCar(c === car ? null : c); setTimeout(shut, 200); }}><Icon n="car" /><span>{c}</span><Icon n="ok" /></button>
            ))}</div></div>
            <div {...sh("find")} aria-label="Qidirish"><h2>Artikul yoki tovar nomi</h2>
                <label className="f" style={{ marginBottom: 12 }}><Icon n="find" /><input value={q} onChange={(e) => setQ(e.target.value)} maxLength={120} placeholder={hero?.article ?? "Artikul"} aria-label="Artikul yoki tovar nomi" autoComplete="off" /></label>
                {found.slice(0, 5).map((p) => <button key={p.article} className="opt" onClick={() => { shut(); setQ(""); open(p); }}>{thumb(p)}<span>{p.name}<span className="s" style={{ display: "block" }}>{p.article}</span></span></button>)}
                {q.trim().length > 1 && !found.length && <><p className="s" style={{ marginBottom: 14 }}>Do&apos;konda topilmadi. So&apos;rov yuborsangiz, bor-yo&apos;qligini aytamiz.</p><Go wide onGo={ask}>So&apos;rov yuborish</Go></>}
            </div>
            <div {...sh("map")} aria-label="Joyni belgilang"><h2>Qayerga yetkazamiz?</h2>{sheet === "map" && <MapPicker value={place} onError={say} onPick={(p) => { setPlace(p); shut(); }} />}</div>
            <div className={`toast g${toast ? " on" : ""}`} role="status">{toast}</div>
            <Sprite />
        </main>
    );
}

function Swipe({ onSwipe }: { onSwipe: (d: 1 | -1) => void }) {
    const x = useRef<number | null>(null);
    return <div className="big" data-anc="" onPointerDown={(e) => { x.current = e.clientX; e.currentTarget.setPointerCapture(e.pointerId); }} onPointerCancel={() => { x.current = null; }}
        onPointerUp={(e) => { const d = x.current === null ? 0 : e.clientX - x.current; x.current = null; if (Math.abs(d) > 36) onSwipe(d < 0 ? 1 : -1); }} />;
}
