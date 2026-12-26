"use client";
// Zayler Mini App: bosh sahifa (garaj, banner, filtr, tovarlar), katalog, savat → to'lov (chek) → buyurtma, profil, boshqaruv.
// Asosiy naqsh: bitta rasm (stage: mashina yoki tovar) va Z qirralari hamma ekranda yashaydi, ekran almashganda joyini o'zgartiradi.
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { carImg, carOf } from "@/lib/zayler/cars";
import { CATEGORIES, som, type ShopProduct } from "@/lib/zayler/catalog";
import { MAX_LINKED, packCart, unpackCart, type Cart } from "@/lib/zayler/cart-link";
import { normalizePhone } from "@/lib/zayler/order";
import { bannerTarget, thumbImg, type Banner } from "@/lib/zayler/product";
import type { Card, OrderView } from "@/lib/zayler/shop";
import { AdminPanel } from "./admin";
import { CarPicker, EMPTY_GARAGE, addCar, cloudFav, cloudGarage, dropCar, readGarage, saveCloud, saveFav, toggleFav, type Garage } from "./garage";
import { loadCloth, type Cloth } from "./cloth";
import { Icon, Sprite, UzumLogo } from "./icons";
import { Go, Pic, calm } from "./kit";
import { MapPicker, type Place } from "./map-picker";
import { ApiError, BOT_URL, api, buzz, inTelegram, openUrl, shrink, webApp } from "./telegram";

type Screen = "home" | "catalog" | "cart" | "me" | "item" | "pay" | "order" | "admin";
type Saved = { cart?: Cart; car?: string | null; cars?: string[]; phone?: string; place?: Place | null; extra?: string; delivery?: "KURYER" | "POCHTA"; fav?: string[] };

const TABS: { id: Screen; title: string; icon: string }[] = [
    { id: "home", title: "Asosiy", icon: "home" }, { id: "catalog", title: "Katalog", icon: "grid" }, { id: "cart", title: "Savat", icon: "bag" }, { id: "me", title: "Profil", icon: "user" },
];
const COVER = "/zayler/cover.webp?v=2"; // garaj bo'sh: Zayler yopqichidagi mashina
const HOUSE: Banner = { id: "house", image: null, title: "Kerakli qism yo'qmi?", text: "Artikulini yozing, bor-yo'qligini aytamiz.", link: "qidiruv", active: true };
const STORE = "zayler-v1";
const newKey = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, "0")).join("");

/* Z qirralari joyi: [x, y, kenglik, ko'rinish] */
type Blade = [number, number, number, number];
const blades = (W: number, H: number): Record<string, [Blade, Blade, Blade]> => ({
    home: [[W * 1.25, H * 0.2, W, 0], [-W * 0.1, H * 0.02, W * 1.35, 1], [-W * 0.42, H * 0.03, W * 1.35, 1]],
    quiet: [[W * 1.25, H * 0.2, W, 0], [W * 0.5, -H * 0.2, W, 0], [-W * 0.6, H * 0.6, W, 0]],
    item: [[W * 1.25, H * 0.2, W, 0], [W * 0.2, -H * 0.125, W * 1.15, 1], [-W * 0.66, H * 0.12, W * 1.15, 1]],
    cart: [[W * 1.25, H * 0.2, W, 0], [W * 0.22, -H * 0.17, W * 1.05, 1], [-W * 0.35, H * 0.665, W * 1.5, 0]],
    pay: [[W * 1.25, H * 0.2, W, 0], [-W * 0.2, H * 0.12, W * 1.4, 1], [-W * 0.02, H * 0.075, W * 1.2, 1]],
    wait: [[W * 0.18, H * 0.18, W * 0.64, 0], [W * 0.24, H * 0.155, W * 0.64, 1], [W * 0.1, H * 0.205, W * 0.64, 1]],
    logo: [[W * 0.18, H * 0.18, W * 0.64, 1], [W * 0.18, H * 0.18, W * 0.64, 1], [W * 0.18, H * 0.18, W * 0.64, 1]],
    bare: [[W * 1.25, H * 0.2, W, 0], [W * 0.1, H * 0.5, W * 1.1, 1], [-W * 0.3, H * 0.52, W * 1.3, 1]],
});

/* Kompyuter: telefon chizmasi rasm atrofiga (yoki markazga) kattalashtirib qo'yiladi */
const wideBlades = (W: number, H: number, mark: string, a: { x: number; y: number; w: number } | null): [Blade, Blade, Blade] => {
    const off: Blade = [W, 0, W / 2, 0];
    if (mark === "quiet" || mark === "cart") return [off, [W, -H * 0.2, W / 2, 0], [-W / 2, H * 0.6, W / 2, 0]];
    if (mark === "bare") return [off, [W * 0.46, H * 0.16, W * 0.62, 1], [W * 0.3, H * 0.2, W * 0.62, 1]];
    const U = a ? a.w * (mark === "home" ? 1.07 : 1.11) : 430, x0 = a ? a.x - U * 0.045 : (W - U) / 2, y0 = a ? a.y - U * 0.215 : 0;
    return blades(U, a ? U * 2.164 : H)[mark].map(([x, y, w, o], i) => [x + x0, y + y0, mark === "home" && i === 1 && W < 1140 ? w * 0.84 : w, mark === "item" && i === 1 ? 0 : o]) as [Blade, Blade, Blade];
};

const WIDE = "(min-width:900px)"; // zayler.css dagi kompyuter bo'limi bilan bir xil
const watchWide = (f: () => void) => { const m = matchMedia(WIDE); m.addEventListener("change", f); return () => m.removeEventListener("change", f); };
/** Elementning ekran (scr) ichidagi joyi. */
const spot = (el: HTMLElement, s: HTMLElement) => { let x = 0, y = 0; for (let e: HTMLElement | null = el; e && e !== s; e = e.offsetParent as HTMLElement | null) { x += e.offsetLeft; y += e.offsetTop; } return { x, y, w: el.offsetWidth }; };
/** Brauzer tarixi: "Orqaga" do'kon ichida ishlasin (Telegram'da o'z tugmasi bor). */
type Trail = { s: Screen; a?: string; from: Screen; n: number };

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

export function ShopApp({ products, banners, uzumShop, failed, openArticle, openCart, openScreen }: {
    products: ShopProduct[]; banners: Banner[]; uzumShop: string | null; failed: boolean; openArticle: string | null; openCart: string | null; openScreen: "order" | "admin" | null;
}) {
    const by = useMemo(() => new Map(products.map((p) => [p.article, p])), [products]);
    const router = useRouter();
    const linked = openArticle ? by.get(openArticle) : undefined;
    const [screen, setScreen] = useState<Screen>(openScreen ?? (linked ? "item" : openCart ? "cart" : "home"));
    const [sel, setSel] = useState<ShopProduct | undefined>(linked ?? products[0]);
    const [pic, setPic] = useState(0);
    const [cart, setCart] = useState<Cart>({});
    const [qty, setQty] = useState(1);
    const [garage, setGarage] = useState<Garage>(EMPTY_GARAGE);
    const [cat, setCat] = useState<string | null>(null);
    const [fit, setFit] = useState(true); // garajdagi mashinaga mos tovarlar
    const [stockOnly, setStockOnly] = useState(false);
    const [cheap, setCheap] = useState(false);
    const [fav, setFav] = useState<string[]>([]);
    const [favOnly, setFavOnly] = useState(false);
    const [admin, setAdmin] = useState(false);
    const [from, setFrom] = useState<Screen>("home"); // tovardan "orqaga" qaysi bo'limga
    const [delivery, setDelivery] = useState<"KURYER" | "POCHTA">("KURYER");
    const [place, setPlace] = useState<Place | null>(null);
    const [extra, setExtra] = useState("");
    const [phone, setPhone] = useState("");
    const [sheet, setSheet] = useState<"car" | "map" | "credits" | null>(null);
    const [q, setQ] = useState("");
    const [orders, setOrders] = useState<OrderView[] | null>(null);
    const [card, setCard] = useState<Card | null>(null);
    const [ship, setShip] = useState<Ship>(null); // kuryer narxi: null = hali yo'q
    const [askShip, setAskShip] = useState(0); // qayta hisoblash
    const [orderId, setOrderId] = useState<string | null>(null);
    const [receipt, setReceipt] = useState<{ file: File; url: string | null } | null>(null);
    const [toast, setToast] = useState("");
    const [tgUser, setTgUser] = useState(true);
    const [boot, setBoot] = useState(true);
    const [far, setFar] = useState(false);
    const wide = useSyncExternalStore(watchWide, () => matchMedia(WIDE).matches, () => false);

    const app = useRef<HTMLElement>(null), stage = useRef<HTMLDivElement>(null), z = useRef<SVGSVGElement>(null), cloth = useRef<Cloth | null>(null);
    const loaded = useRef(false), key = useRef(""), toastT = useRef<ReturnType<typeof setTimeout>>(undefined), opener = useRef<HTMLElement | null>(null);

    const inCart = products.filter((p) => cart[p.article]);
    const total = inCart.reduce((s, p) => s + p.price * cart[p.article], 0);
    const count = inCart.reduce((s, p) => s + cart[p.article], 0);
    const order = orders?.find((o) => o.id === orderId) ?? orders?.[0];
    const deep = !TABS.some((t) => t.id === screen);
    const { car, cars: myCars } = garage, carInfo = car ? carOf(car) : undefined;
    const lead = screen === "item" ? sel : screen === "cart" ? (sel && cart[sel.article] ? sel : inCart[0]) : undefined;
    const shown = screen === "home" ? { src: carInfo ? carImg(carInfo) : COVER, kind: carInfo ? "auto" : "cover" } : lead?.images.length ? { src: lead.images[screen === "item" ? pic : 0], kind: lead.cutout ? "" : "card" } : undefined;
    const src = shown?.src, kind = shown?.kind ?? "", ratio = carInfo?.ratio ?? 2.5;

    const say = useCallback((t: string) => {
        setToast(t);
        clearTimeout(toastT.current);
        toastT.current = setTimeout(() => setToast(""), 2600);
    }, []);
    const oops = useCallback((e: unknown) => { buzz("error"); say(e instanceof ApiError ? e.message : "Bajarib bo'lmadi. Qayta urinib ko'ring."); }, [say]);
    const trail = useRef<Trail>({ s: screen, a: linked?.article, from: "home", n: 0 });
    const show1 = useCallback((s: Screen) => { setScreen(s); setPic(0); setFar(false); document.getElementById(s)?.scrollTo(0, 0); }, []);
    const go = useCallback((s: Screen, a?: string, src: Screen = "home") => {
        const t = trail.current;
        if (!inTelegram() && (t.s !== s || t.a !== a)) {
            trail.current = { s, a, from: src, n: t.n + 1 };
            history.pushState({ zayler: trail.current }, "", a ? `?p=${encodeURIComponent(a)}` : location.pathname);
        }
        show1(s);
    }, [show1]);
    const open = (p: ShopProduct) => { const f = screen === "item" ? from : screen; setSel(p); setQty(1); setFrom(f); go("item", p.article, f); };
    useEffect(() => {
        if (inTelegram()) return;
        history.replaceState({ ...history.state, zayler: trail.current }, "");
        const f = (e: PopStateEvent) => {
            const t = (e.state as { zayler?: Trail } | null)?.zayler, p = t?.a ? by.get(t.a) : undefined;
            if (!t || (t.s === "item" && !p)) return;
            trail.current = t;
            if (p) { setSel(p); setQty(1); setFrom(t.from); }
            setSheet(null);
            show1(t.s);
        };
        addEventListener("popstate", f);
        return () => removeEventListener("popstate", f);
    }, [by, show1]);
    const adminBack = useRef<() => boolean>(() => false); // boshqaruv ichidagi sahifani yopadi
    const back = useCallback(() => {
        if (screen === "admin" && adminBack.current()) return;
        if (screen === "item" && trail.current.n > 0 && !inTelegram()) return history.back();
        go(screen === "pay" ? "order" : screen === "item" ? from : "me");
    }, [go, screen, from]);
    const search = (text = "") => { setQ(text); setCat(null); setFit(false); go("catalog"); setTimeout(() => document.getElementById("q")?.focus({ preventScroll: true }), 60); };
    const show = (s: "car" | "map" | "credits") => { opener.current = document.activeElement as HTMLElement; setSheet(s); };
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
            const sent = openCart && !loaded.current ? unpackCart(openCart, [...by.values()]) : {}; // saytdan o'tgan savat
            setCart({ ...Object.fromEntries(Object.entries(s.cart ?? {}).filter(([a, n]) => by.has(a) && !by.get(a)!.soldOut && n > 0).map(([a, n]) => [a, Math.min(n, by.get(a)!.max)])), ...sent });
            const g = readGarage({ cars: s.cars ?? (s.car ? [s.car] : []), car: s.car });
            if (g?.cars.length) setGarage(g);
            else void cloudGarage().then((c) => c?.cars.length && setGarage((now) => (now.cars.length ? now : c)));
            if (s.fav?.length) setFav(s.fav);
            else void cloudFav().then((c) => c.length && setFav((now) => (now.length ? now : c)));
            if (s.phone) setPhone(s.phone);
            if (s.place) setPlace(s.place);
            if (s.extra) setExtra(s.extra);
            if (s.delivery) setDelivery(s.delivery);
        } catch { /* saqlangani yo'q yoki taqiqlangan */ }
        loaded.current = true;
        const t = setTimeout(() => setBoot(false), calm() ? 0 : 650);
        return () => clearTimeout(t);
    }, [by, openCart]);
    useEffect(() => {
        if (!loaded.current || boot) return;
        try { localStorage.setItem(STORE, JSON.stringify({ cart, car, cars: myCars, phone, place, extra, delivery, fav } satisfies Saved)); } catch { /* taqiqlangan */ }
    }, [cart, car, myCars, phone, place, extra, delivery, fav, boot]);
    const changeGarage = (g: Garage) => { setGarage(g); saveCloud(g); };
    const like = (p: ShopProduct) => { const next = toggleFav(fav, p.article); setFav(next); saveFav(next); buzz(); if (!next.length) setFavOnly(false); say(next.length > fav.length ? "Yoqtirganlarga qo'shildi" : "Yoqtirganlardan olindi"); };
    useEffect(() => { if (inTelegram()) api<{ admin: boolean }>("me").then((r) => setAdmin(r.admin)).catch(() => {}); }, []);
    // Jamoa ilovani ochganda Uzum'dagi yangi tovarlar o'zi do'konga tushadi.
    useEffect(() => {
        if (!admin) return;
        api<{ added: number; error: string | null }>("admin/import?auto=1", { method: "POST" }).then((r) => { if (r.added) { say(`Uzum'dan ${r.added} ta yangi tovar tushdi`); router.refresh(); } }).catch(() => {});
    }, [admin, router, say]);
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
    useEffect(() => { if (screen === "order" || screen === "me") load().catch(oops); }, [screen, load, oops]);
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
        const { x, y } = spot(el, s), base = st.offsetWidth;
        const d = el.dataset.anc === "wide" ? el.offsetWidth : Math.min(el.offsetWidth, el.offsetHeight * (screen === "cart" ? 1 : 1.02));
        st.style.opacity = boot ? "0" : String(wide || screen === "cart" || screen === "home" ? 1 : Math.max(0, 1 - Math.max(0, top - 90) / 200));
        st.style.transform = `translate3d(${x + (el.offsetWidth - d) / 2}px,${y + (el.offsetHeight - d) / 2 - top}px,0) scale(${d / base})${boot ? " translateY(46px) scale(.9)" : ""}`;
    }, [screen, boot, wide]);
    const mark = boot ? "logo" : screen === "order" ? (!order ? "bare" : ["PAID", "SHIPPED", "DONE"].includes(order.status) ? "logo" : "wait") : screen === "cart" && !count ? "bare" : screen === "catalog" || screen === "me" || screen === "admin" ? "quiet" : screen;
    const setZ = useCallback(() => {
        const a = app.current;
        if (!a || !z.current) return;
        const s = a.querySelector<HTMLElement>(`#${screen}`), el = (mark === "home" || mark === "item") && s?.querySelector<HTMLElement>("[data-anc]");
        const pos = wide ? wideBlades(a.clientWidth, a.clientHeight, mark, s && el ? spot(el, s) : null) : blades(a.clientWidth, a.clientHeight)[mark];
        [...z.current.children].forEach((g, i) => {
            const [x, y, w, o] = pos[i];
            Object.assign((g as SVGGElement).style, { transform: `translate(${x}px,${y}px) scale(${w / 745}) translate(-270px,-365px)`, opacity: String(o) });
        });
    }, [mark, screen, wide]);
    const firstPut = useRef(true);
    useLayoutEffect(() => { setZ(); put(firstPut.current); firstPut.current = false; }, [setZ, put, count, src, order?.status, car]);
    // Kompyuterda klaviatura (bo'sh joy, PageDown) sahifani darhol aylantirsin.
    useEffect(() => { if (wide && !boot && screen !== "catalog") document.getElementById(screen)?.focus({ preventScroll: true }); }, [wide, boot, screen]);
    useEffect(() => {
        const ro = new ResizeObserver(() => { setZ(); put(true); });
        ro.observe(app.current!);
        void document.fonts.ready.then(() => put(true));
        return () => ro.disconnect();
    }, [setZ, put]);

    const noCar = useCallback(() => { buzz("error"); say("Mashina tanlamagansiz"); }, [say]);
    // Rasm almashishi: eskisi chapga chiqadi, yangisi o'ngdan kiradi.
    const lastPic = useRef({ src: "", pic: 0 });
    useEffect(() => {
        const st = stage.current;
        if (!st || !src || src === lastPic.current.src) return;
        const fwd = pic >= lastPic.current.pic, olds = [...st.children] as HTMLElement[];
        const im = new Image();
        im.alt = ""; im.src = src;
        // Mato bir marta quriladi, bo'limlar almashganda o'sha qaytadi.
        const now: HTMLElement = kind === "cover" && cloth.current ? cloth.current.el : im;
        if (olds.length) now.className = `${now === im ? "" : "mato "}${fwd ? "from-r" : "from-l"}`;
        st.append(now);
        if (kind === "cover" && now === im && !calm()) {
            // Avval tinch surat, kirish harakati tugagach o'rniga jonli mato.
            setTimeout(() => {
                if (!im.isConnected || cloth.current) return;
                const put3d = (el: HTMLElement) => { if (!im.isConnected || im.className) return false; el.classList.add("wait"); im.after(el); return true; };
                const lost = () => { const el = st.querySelector<HTMLElement>(".mato"); cloth.current = null; if (el) { if (im.isConnected) el.remove(); else el.replaceWith(im); } };
                loadCloth(put3d, noCar, lost).then((c) => {
                    if (!c) return;
                    if (!im.isConnected || im.className) { c.el.remove(); return c.destroy(); } // shu orada boshqa rasmga o'tilgan
                    cloth.current = c;
                    // Birinchi kadr chizilgach surat olinadi: miltillamaydi.
                    requestAnimationFrame(() => requestAnimationFrame(() => { c.el.classList.remove("wait"); im.remove(); }));
                }).catch(() => {});
            }, 900);
        } else if (kind === "auto") im.style.setProperty("--w", `${Math.round(100 * Math.min(0.97, 0.97 * Math.sqrt(ratio / 1.95), 0.54 * ratio))}%`);
        for (const k of ["card", "auto", "cover"]) st.classList.toggle(k, k === kind);
        void now.offsetWidth;
        now.classList.remove("from-r", "from-l");
        olds.filter((o) => o !== now).forEach((o) => { o.classList.add(fwd ? "from-l" : "from-r"); setTimeout(() => { if (/from-/.test(o.className)) o.remove(); }, 700); });
        lastPic.current = { src, pic };
    }, [src, pic, kind, ratio, noCar]);
    useEffect(() => () => { cloth.current?.destroy(); cloth.current = null; }, []);

    // ── Amallar ──
    const setItem = (a: string, n: number) => setCart((c) => { const r = { ...c }; if (n < 1) delete r[a]; else r[a] = Math.min(n, by.get(a)!.max); return r; });
    const add = () => {
        if (!sel) return;
        if (cart[sel.article]) return go("cart");
        setItem(sel.article, qty);
        buzz("success");
        say("Savatga qo'shildi");
    };
    // Kuryer narxi joy belgilangach (yoki savat ochilganda) serverda hisoblanadi.
    const courier = delivery === "KURYER", wantShip = courier && screen === "cart" && count > 0 && !!place;
    const fee = courier && ship && typeof ship === "object" && "fee" in ship ? ship.fee : 0;
    useEffect(() => { setShip(null); }, [place]);
    useEffect(() => {
        if (!wantShip || !place || !inTelegram()) return;
        let dead = false;
        api<Exclude<Ship, "error" | null>>("delivery", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ lat: place.lat, lng: place.lng }) })
            .then((r) => { if (!dead) setShip(r); }).catch(() => { if (!dead) setShip("error"); });
        return () => { dead = true; };
    }, [wantShip, place, askShip]);
    const checkout = async () => {
        if (!place) return say("Avval xaritadan joyni belgilang");
        if (courier && !ship) return say("Yetkazish narxi hisoblanmoqda");
        if (courier && ship === "error") { setShip(null); setAskShip((n) => n + 1); return say("Yetkazish narxi qayta hisoblanmoqda"); }
        if (courier && ship && typeof ship === "object" && "far" in ship) return say("Bu joyga kuryer bormaydi. Pochtani tanlang");
        if (!normalizePhone(phone)) return say("Telefon raqamni to'liq yozing");
        key.current ||= newKey(); // javob kelmay qolsa, qayta bosish ikkinchi buyurtma ochmaydi
        try {
            const r = await api<{ order: OrderView; card: Card }>("orders", {
                method: "POST", headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    clientKey: key.current, items: inCart.map((p) => ({ article: p.article, qty: cart[p.article] })), delivery, phone,
                    quote: ship && typeof ship === "object" && "quote" in ship ? ship.quote : undefined, lat: place.lat, lng: place.lng, address: [place.address, extra.trim()].filter(Boolean).join(", "),
                }),
            });
            key.current = "";
            setOrders((o) => [r.order, ...(o ?? []).filter((x) => x.id !== r.order.id)]);
            setCard(r.card); setOrderId(r.order.id); setCart({}); setReceipt(null);
            go("pay");
        } catch (e) {
            if (e instanceof ApiError && e.code === "quote_expired") { setShip(null); setAskShip((n) => n + 1); }
            oops(e);
        }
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
            setQ(""); say("So'rov yuborildi. Telegram'da javob beramiz");
        } catch (e) { oops(e); }
    };
    const uzum = (url: string) => { buzz(); openUrl(url); };
    // ── Yopqich matosi: kursor yoki barmoq ostida qimirlaydi, tortilsa xabar chiqadi ──
    const grab = useRef<{ x: number; told: boolean } | null>(null);
    const drape = {
        onPointerDown: (e: React.PointerEvent) => { if (e.button) return; e.currentTarget.setPointerCapture(e.pointerId); grab.current = { x: e.clientX, told: false }; cloth.current?.down(e.clientX, e.clientY); },
        onPointerMove: (e: React.PointerEvent) => {
            const g = grab.current;
            cloth.current?.move(e.clientX, e.clientY);
            if (g && !g.told && !cloth.current && Math.abs(e.clientX - g.x) > 24) { g.told = true; noCar(); }
        },
        onPointerUp: () => { grab.current = null; cloth.current?.up(); },
        onPointerCancel: () => { grab.current = null; cloth.current?.up(); },
    };

    const tapBanner = (b: Banner) => {
        const t = bannerTarget(b.link);
        if (!t) return;
        if ("find" in t) return search();
        if ("url" in t) return uzum(t.url);
        const p = by.get(t.article);
        if (p) open(p); else search(t.article);
    };

    // ── Ro'yxatlar ──
    const text = q.trim().toLowerCase();
    const has = (p: ShopProduct) => !text || `${p.article} ${p.name} ${p.brand} ${p.cars.join(" ")}`.toLowerCase().includes(text);
    const pickList = (inCatalog: boolean) => {
        const r = products.filter((p) => (!cat || p.category === cat) && (!stockOnly || !p.soldOut) && (!favOnly || fav.includes(p.article)) && (!car || !fit || p.cars.includes(car)) && (!inCatalog || has(p)));
        return cheap ? [...r].sort((a, b) => a.price - b.price) : r;
    };
    const live = CATEGORIES.map((c) => ({ ...c, n: products.filter((p) => p.category === c.id).length }));
    const ads = banners.length ? banners : [HOUSE];
    const w0 = typeof window === "undefined" || boot ? null : webApp()?.initDataUnsafe?.user;
    const scr = (id: Screen) => ({ id, className: `scr${!boot && screen === id ? " on" : ""}`, inert: screen !== id, tabIndex: -1, onScroll: () => { if (screen !== id) return; put(true); setFar(document.getElementById(id)!.scrollTop > 36); } });
    const sh = (id: typeof sheet) => ({ className: `sheet${sheet === id ? " on" : ""}`, inert: sheet !== id, role: "dialog" as const });
    const step = (n: number, set: (n: number) => void, max: number, min: number) => (
        <><button onClick={() => set(Math.max(min, n - 1))} aria-label="Kamaytirish"><Icon n="minus" /></button><output>{n}</output><button onClick={() => (n < max ? set(n + 1) : say("Omborda boshqa yo'q"))} aria-label="Ko'paytirish"><Icon n="plus" /></button></>
    );
    const thumb = (p: ShopProduct) => <Pic p={p} />;
    const buy = sel && !sel.soldOut && <>
        <div className="step g">{cart[sel.article] ? step(cart[sel.article], (n) => setItem(sel.article, n), sel.max, 0) : step(qty, setQty, sel.max, 1)}</div>
        <Go onGo={add}>{cart[sel.article] ? "Savatni ochish" : "Savatga qo'shish"}</Go>
    </>;
    const tab = screen === "item" ? from : deep ? "me" : screen; // menyuda yonib turadigan bo'lim
    const close = wide && <button className="rnd shut" onClick={shut} aria-label="Yopish"><Icon n="plus" className="x" /></button>;
    const inCatalogFit = car && fit;
    const heart = (p: ShopProduct) => <button className={`fav${fav.includes(p.article) ? " on" : ""}`} aria-pressed={fav.includes(p.article)} aria-label={`${p.name}: yoqtirganlar`} onClick={() => like(p)}><Icon n="heart" size={21} /></button>;
    const tile = (p: ShopProduct) => (
        <li key={p.article}><button className="tile" onClick={() => open(p)}><span className="ph"><Pic p={p} />{p.soldOut && <i className="tag">Tugagan</i>}{car && p.cars.includes(car) && <i className="tag fitted"><Icon n="ok" size={13} />Mos</i>}</span>
            <b>{som(p.price)} <small>so&apos;m</small></b><span className="nm">{p.name}</span></button>{heart(p)}</li>
    );
    const liked = fav.flatMap((a) => by.get(a) ?? []);
    const grid = (list: ShopProduct[]) => list.length ? <ul className="grid">{list.map(tile)}</ul> : <div className="none">
        <p><b>{inCatalogFit ? `${car} uchun tovar topilmadi` : text ? "Do'konda topilmadi" : "Hozircha tovar yo'q"}</b></p>
        <p className="s">{text ? "So'rov yuborsangiz, bor-yo'qligini aytamiz." : inCatalogFit ? "Hamma tovarni ko'rish yoki kerakli qismni so'rash mumkin." : "Kerakli qismning artikulini yozing, bor-yo'qligini aytamiz."}</p>
        <div className="acts">{text.length > 1 ? <Go onGo={ask}>So&apos;rov yuborish</Go> : <button className="btn g" onClick={() => search()}>Qismni so&apos;rash</button>}{(inCatalogFit || cat || stockOnly || favOnly) && <button className="btn g" onClick={() => { setFit(false); setCat(null); setStockOnly(false); setFavOnly(false); }}>Hammasi</button>}</div>
    </div>;
    const fitPill = <button className="pill g" aria-pressed={!!inCatalogFit} onClick={() => (car ? setFit(!fit) : show("car"))}><Icon n="car" />{carInfo ? carInfo.model : "Mashinam"}ga mos</button>;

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
                <button className="logo" disabled={!wide} onClick={() => go("home")}><img src="/zayler/mark.webp" alt="" /><img src="/zayler/word.webp" alt="Zayler" /></button>
                {screen === "admin" || screen === "catalog" ? <span /> : <button className="rnd g" onClick={() => search()} aria-label="Qidirish"><Icon n="find" /><span className="dsk">Artikul yoki nom</span></button>}
            </header>

            <section {...scr("home")}><div className="in">
                {car ? <button className="hero" data-anc="wide" onClick={() => show("car")} aria-label={`${car}: mashinani almashtirish`} />
                    : <div className="hero drape" data-anc="wide" role="img" aria-label="Yopqich ostidagi mashina" {...drape} />}
                {car ? <div className="row own"><div><h1>{car}</h1><p className="s">{products.filter((p) => p.cars.includes(car)).length} ta mos tovar</p></div><button className="btn g" onClick={() => show("car")}>Almashtirish</button></div>
                    : <div className="own add"><h1 className="dsk">Mashinangizni tanlang</h1><p className="s dsk">Unga mos qismlar birinchi chiqadi.</p><Go wide onGo={() => show("car")}><Icon n="plus" />Mashina qo&apos;shish</Go></div>}
                {myCars.length > 1 && <div className="cats mine" role="group" aria-label="Garajdagi mashinalar">{myCars.map((c) => <button key={c} className="g" aria-pressed={c === car} aria-label={c} onClick={() => { buzz(); changeGarage({ cars: myCars, car: c }); setFit(true); }}><img src={carImg(carOf(c)!, true)} alt="" /></button>)}</div>}
                <div className="ads" role="group" aria-label="Aksiyalar">{ads.map((b) => (
                    <button key={b.id} className={`ad${b.image ? " im" : ""}`} onClick={() => tapBanner(b)}>
                        {b.image ? <img src={b.image} alt={b.title ? "" : "Aksiya"} /> : <svg viewBox="270 365 745 310" aria-hidden="true"><path d="M1002 375 879 504 611 587 868 430Z" /><path d="M963 583 862 662 467 664 700 583Z" /></svg>}
                        {b.title && <span><b>{b.title}</b>{b.text && <small>{b.text}</small>}</span>}
                    </button>
                ))}</div>
                <div className="cats" role="group" aria-label="Filtrlar">
                    {fitPill}
                    {fav.length > 0 && <button className="pill g" aria-pressed={favOnly} onClick={() => setFavOnly(!favOnly)}><Icon n="heart" />Yoqtirganlar</button>}
                    <button className="pill g" aria-pressed={stockOnly} onClick={() => setStockOnly(!stockOnly)}><Icon n="box" />Omborda bor</button>
                    <button className="pill g" aria-pressed={cheap} onClick={() => setCheap(!cheap)}><Icon n="sort" />Arzon avval</button>
                    {live.filter((c) => c.n).map((c) => <button key={c.id} className="pill g" aria-pressed={cat === c.id} onClick={() => setCat(cat === c.id ? null : c.id)}><Icon n={c.icon} />{c.title}</button>)}
                </div>
                {failed ? <div className="none"><p><b>Do&apos;kon ochilmadi</b></p><p className="s">Aloqa uzildi. Sahifani qayta oching.</p><div className="acts"><Go onGo={() => location.reload()}>Qayta ochish</Go></div></div> : grid(pickList(false))}
            </div></section>

            <section {...scr("catalog")}><div className="in">
                <h1>Katalog</h1>
                <label className="f srch"><Icon n="find" /><input id="q" value={q} onChange={(e) => setQ(e.target.value)} maxLength={120} placeholder="Artikul yoki tovar nomi" aria-label="Artikul yoki tovar nomi" autoComplete="off" enterKeyHint="search" />{q && <button onClick={() => setQ("")} aria-label="Tozalash"><Icon n="plus" className="x" /></button>}</label>
                {(!text || wide) && <div className="kinds" role="group" aria-label="Bo'limlar">{live.map((c) => (
                    <button key={c.id} className="g" aria-pressed={cat === c.id} onClick={() => setCat(cat === c.id ? null : c.id)}><Icon n={c.icon} size={30} /><span>{c.title}<small>{c.n ? `${c.n} ta` : "hali yo'q"}</small></span></button>
                ))}</div>}
                <div className="cats">{fitPill}<button className="pill g" aria-pressed={cheap} onClick={() => setCheap(!cheap)}><Icon n="sort" />Arzon avval</button></div>
                {grid(pickList(true))}
            </div></section>

            <section {...scr("me")}><div className="in">
                <h1>{w0?.first_name ?? "Profil"}</h1>
                {w0?.username && <p className="s">@{w0.username}</p>}
                {admin && <button className="tool g" onClick={() => go("admin")}><Icon n="gear" size={28} /><span><b>Do&apos;kon boshqaruvi</b><span className="s">Tovarlar, banner, Uzum fayli</span></span><Icon n="down" size={16} className="side" /></button>}
                <div className="b1"><h2>Garaj</h2>
                <ul className="list">{myCars.map((c) => (
                    <li key={c} className="mycar"><button aria-pressed={c === car} onClick={() => { buzz(); changeGarage({ cars: myCars, car: c }); }}><img src={carImg(carOf(c)!, true)} alt="" /><span><b>{c}</b><span className="s">{c === car ? "Tanlangan" : "Tanlash"}</span></span></button>
                        <button className="rnd" onClick={() => changeGarage(dropCar(garage, c))} aria-label={`${c}: garajdan olib tashlash`}><Icon n="trash" /></button></li>
                ))}</ul>
                <button className="btn g wide" style={{ marginTop: myCars.length ? 12 : 0 }} onClick={() => show("car")}><Icon n="plus" />Mashina qo&apos;shish</button></div>
                <div className="b4"><h2>Yoqtirganlar</h2>
                {liked.length ? <ul className="grid">{liked.map(tile)}</ul> : <p className="s">Tovardagi yurakchani bossangiz, shu yerda saqlanadi.</p>}</div>
                <div className="b2"><h2>Buyurtmalar</h2>
                {orders?.length ? <ul className="list">{orders.slice(0, 5).map((o) => (
                    <li key={o.id}><button onClick={() => { setOrderId(o.id); go("order"); }}><Icon n="box" size={30} /><span><b>№{o.number}</b><span className="s">{TITLE[o.status][0]}</span></span><em>{som(o.total)}</em></button></li>
                ))}</ul> : <p className="s">{tgUser ? (orders ? "Hali buyurtma bermagansiz." : "Yuklanmoqda") : "Buyurtmalar Telegram botda ko'rinadi."}</p>}</div>
                <div className="b3"><h2>Do&apos;kon</h2>
                <ul className="list">
                    {uzumShop && <li><button onClick={() => uzum(uzumShop)}><UzumLogo size={30} /><span><b>Uzum Market&apos;dagi do&apos;konimiz</b></span><Icon n="out" size={20} /></button></li>}
                    <li><button onClick={() => show("credits")}><Icon n="image" size={28} /><span><b>Mashina rasmlari mualliflari</b></span><Icon n="down" size={16} className="side" /></button></li>
                </ul></div>
            </div></section>

            <section {...scr("admin")}><div className="in">{admin ? <AdminPanel say={say} oops={oops} backRef={adminBack} changed={() => router.refresh()} /> : <><h1>Boshqaruv</h1><p className="s" style={{ marginTop: 10 }}>Bu bo&apos;lim faqat do&apos;kon jamoasi uchun. Uni botdagi tugma orqali oching.</p></>}</div></section>

            <section {...scr("item")}><div className="in">{sel && <><div className="gal">
                <Swipe onSwipe={(d) => setPic((n) => (n + d + sel.images.length) % Math.max(1, sel.images.length))} />
                {sel.images.length > 1 && <div className="th" role="group" aria-label="Rasmlar">{sel.images.slice(0, 6).map((s, i) => (
                    <button key={s} aria-label={`${i + 1}-rasm`} aria-pressed={pic === i} onClick={() => setPic(i)}><img src={thumbImg(s)} alt="" className={sel.cutout ? "" : "cv"} /></button>
                ))}</div>}
                </div><div className="inf">
                <div className="row ttl"><h1>{sel.name}</h1>{heart(sel)}</div>
                <div className="row" style={{ marginTop: 14 }}><p className="price">{som(sel.price)} <small>so&apos;m</small></p>{sel.soldOut && <p className="s">Hozir tugagan</p>}</div>
                {sel.cars.length > 0 && <p className="fit">{car && sel.cars.includes(car) ? <><Icon n="ok" />{car}&apos;ga mos keladi</> : <><Icon n="car" />{sel.cars.join(", ")} uchun</>}</p>}
                {car && !sel.cars.includes(car) && <p className="s" style={{ marginTop: 8 }}>{car}&apos;ga mosligi ko&apos;rsatilmagan. Buyurtmadan oldin so&apos;rab oling.</p>}
                {wide && buy && <div className="buy">{buy}</div>}
                <dl>
                    <div><dt>Artikul</dt><dd><button className="cp" onClick={() => copy(sel.article)}>{sel.article} <Icon n="copy" /></button></dd></div>
                    {sel.brand && <div><dt>Brend</dt><dd>{sel.brand}</dd></div>}
                    {sel.specs.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
                </dl>
                {sel.uzumUrl && <button className="btn g wide" style={{ marginTop: 16 }} onClick={() => uzum(sel.uzumUrl!)}><UzumLogo size={24} />Uzum Market&apos;da olish <Icon n="out" /></button>}
            </div></>}</div></section>

            <section {...scr("cart")}><div className="in">{count ? <><div className="cl">
                <h1>Savat</h1>
                {inCart.map((p) => (
                    <div className="line" key={p.article}>
                        {p === lead && src ? <div data-anc="" /> : thumb(p)}
                        <div style={{ flex: 1 }}><b style={{ fontWeight: 550 }}>{p.name}</b><p className="s">Artikul {p.article}</p>
                            <div className="row" style={{ marginTop: 6 }}><span className="price" style={{ fontSize: 18 }}>{som(p.price * cart[p.article])}</span><div className="step g sm">{step(cart[p.article], (n) => setItem(p.article, n), p.max, 0)}</div></div></div>
                    </div>
                ))}
                </div><div className="cr">
                {(!wide || tgUser) && <><h2>Yetkazish</h2>
                <div className="seg">
                    <button className="g" aria-pressed={delivery === "KURYER"} onClick={() => setDelivery("KURYER")}><Icon n="truck" /><span>Kuryer<small>Toshkent va atrofi</small></span></button>
                    <button className="g" aria-pressed={delivery === "POCHTA"} onClick={() => setDelivery("POCHTA")}><Icon n="box" /><span>Pochta<small>Viloyatlarga</small></span></button>
                </div>
                <button className="f" style={{ marginTop: 12 }} onClick={() => show("map")}><Icon n="pin" /><span>{place ? place.address || "Joy belgilandi" : "Xaritadan joyni belgilang"}</span><Icon n="down" size={16} className="side" /></button>
                <label className="f"><Icon n="shop" /><input value={extra} onChange={(e) => setExtra(e.target.value)} maxLength={80} placeholder="Uy, xonadon, mo'ljal" aria-label="Uy, xonadon, mo'ljal" autoComplete="off" /></label>
                <label className="f"><Icon n="phone" /><input type="tel" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} maxLength={20} placeholder="+998 90 123 45 67" aria-label="Telefon raqam" autoComplete="tel" /></label></>}
                <dl className="sums">
                    <div><dt>Tovarlar</dt><dd>{som(total)} so&apos;m</dd></div>
                    {(!wide || tgUser) && <div aria-live="polite"><dt>{courier ? `Kuryer${ship && typeof ship === "object" && "km" in ship ? `, ${String(ship.km).replace(".", ",")} km` : ""}` : "Pochtaga topshirish"}</dt><dd>{courier ? shipText(ship, !!place, tgUser) : "Bepul"}</dd></div>}
                </dl>
                {wide && !tgUser && <p className="s">Yetkazish va to&apos;lov Telegram botda rasmiylashtiriladi.</p>}
                {!tgUser && inCart.length > MAX_LINKED && <p className="s">Botga birinchi {MAX_LINKED} xil tovar o&apos;tadi. Qolganini botda qo&apos;shing.</p>}
                {!courier && (!wide || tgUser) && <p className="s">Pochta haqini o&apos;zingiz pochtaga to&apos;laysiz, u jamiga kirmaydi.</p>}
                <div className="row sumr"><span className="s">Jami</span><span className="price">{som(total + fee)} <small>so&apos;m</small></span></div>
                {tgUser ? <Go wide onGo={checkout}>To&apos;lovga o&apos;tish</Go> : <a className="btn g wide" href={`${BOT_URL}?start=c_${packCart(inCart.map((p) => [p.article, cart[p.article]]))}`}>Telegram&apos;da buyurtma berish</a>}
            </div></> : <><h1>Savat bo&apos;sh</h1><p className="s" style={{ margin: "10px 0 22px" }}>Tovarni oching va savatga qo&apos;shing.</p><Go onGo={() => go("catalog")}>Katalogni ochish</Go></>}</div></section>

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
                <dl><div><dt>Buyurtma</dt><dd>№{order.number}</dd></div>{order.items.map((i) => <div key={i.article}><dt>{i.name}</dt><dd>{i.qty} dona</dd></div>)}<div><dt>{order.delivery === "KURYER" ? "Kuryer" : "Pochta haqi"}</dt><dd>{order.delivery === "KURYER" ? `${som(order.deliveryFee)} so'm` : "O'zingiz to'laysiz"}</dd></div><div><dt>Jami</dt><dd>{som(order.total)} so&apos;m</dd></div></dl>
                {orders!.length > 1 && <ul className="list ords">{orders!.filter((o) => o !== order).map((o) => (
                    <li key={o.id}><button onClick={() => { setOrderId(o.id); document.getElementById("order")?.scrollTo({ top: 0, behavior: "smooth" }); }}><Icon n="box" size={30} /><span><b>№{o.number}</b><span className="s">{TITLE[o.status][0]}</span></span><em>{som(o.total)}</em></button></li>
                ))}</ul>}
            </> : tgUser && !orders ? <h1>Yuklanmoqda</h1> : <>
                <h1>Buyurtma yo&apos;q</h1><p className="s" style={{ margin: "10px 0 22px" }}>{tgUser ? "Buyurtma bersangiz, holati shu yerda ko'rinadi." : "Buyurtmalar Telegram botda ko'rinadi."}</p>
                {tgUser ? <Go onGo={() => go("home")}>Do&apos;konga o&apos;tish</Go> : <a className="btn g" href={BOT_URL}>Botni ochish</a>}
            </>}</div></section>

            {!wide && <div className="dock" inert={screen !== "item"}>{buy}</div>}
            <nav className="g" aria-label="Asosiy" inert={deep && !wide}>
                <i style={{ transform: `translateX(${Math.max(0, TABS.findIndex((t) => t.id === tab)) * 100}%)` }} />
                {TABS.map((t) => <button key={t.id} aria-current={tab === t.id ? "page" : undefined} onClick={() => { buzz(); go(t.id); }}><Icon n={t.icon} />{t.title}{t.id === "cart" && <b className={count ? "on" : ""}>{count || ""}</b>}</button>)}
            </nav>

            <div className={`veil${sheet ? " on" : ""}`} onClick={shut} />
            <div {...sh("car")} aria-label="Mashinangizni tanlang"><h2>Mashinangiz</h2>{close}{sheet === "car" && <CarPicker picked={myCars} onPick={(c) => { buzz(); changeGarage(addCar(garage, c)); setFit(true); setTimeout(shut, 180); }} />}</div>
            <div {...sh("credits")} aria-label="Rasm mualliflari"><h2>Rasm mualliflari</h2>{close}{sheet === "credits" && <Credits onOpen={uzum} />}</div>
            <div {...sh("map")} aria-label="Joyni belgilang"><h2>Qayerga yetkazamiz?</h2>{close}{sheet === "map" && <MapPicker value={place} onError={say} onPick={(p) => { setPlace(p); shut(); }} />}</div>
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

type Ship = { km: number; fee: number; quote: string } | { far: true } | "error" | null;
const shipText = (s: Ship, placed: boolean, tg: boolean) => (!placed ? "Joyni belgilang" : !tg ? "Botda hisoblanadi" : !s ? "Hisoblanmoqda" : s === "error" ? "Hisoblab bo'lmadi" : "far" in s ? "Bu joyga bormaydi" : `${som(s.fee)} so'm`);

type Credit = [car: string, author: string, licence: string, source: string];
/** Renderlar uchun namuna bo'lgan Wikimedia suratlari: CC BY/BY-SA muallifni ko'rsatishni talab qiladi. */
function Credits({ onOpen }: { onOpen: (url: string) => void }) {
    const [list, setList] = useState<Credit[]>([]);
    useEffect(() => { fetch("/zayler/cars/credits.json").then((r) => r.json()).then(setList).catch(() => {}); }, []);
    return <div className="opts"><p className="s" style={{ marginBottom: 10 }}>Mashina rasmlarini sun&apos;iy intellekt yordamida o&apos;zimiz yaratganmiz. Ular Wikimedia Commons&apos;dagi quyidagi suratlar asosida chizilgan va o&apos;sha litsenziyada tarqatiladi.</p>
        {list.map(([car, author, licence, source]) => <button key={source} className="opt" onClick={() => onOpen(source)}><span>{car}<span className="s" style={{ display: "block" }}>{[author || "Muallif ko'rsatilmagan", licence].join(", ")}</span></span></button>)}</div>;
}
