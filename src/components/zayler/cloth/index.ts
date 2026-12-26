// Yopqich matosi (founder tasdiqlagan): 3D mato qattiq mashina ustida yotadi, mashina qimirlamaydi. three.js faqat kerak bo'lganda yuklanadi.
// Qurilma ko'tara olmasa null: cover.webp (shu sahnaning tinch turgan surati) o'zi qoladi.
export type Cloth = { el: HTMLElement; down(x: number, y: number): void; move(x: number, y: number): void; up(): void; destroy(): void };

const load = (src: string) => new Promise<HTMLImageElement>((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });

/** `place` sahna elementini sahifaga qo'yadi: o'lchami shu paytda olinadi. false qaytsa mato kerak emas. */
export async function loadCloth(place: (el: HTMLElement) => boolean, onPull: () => void, onLost: () => void): Promise<Cloth | null> {
    const [{ mount }, mark, word] = await Promise.all([import("./view"), load("/zayler/mark.webp"), load("/zayler/word.webp")]);
    const el = document.createElement("div");
    el.className = "mato";
    if (!place(el)) return null;
    try {
        const s = mount(el, { mark, word, onPull });
        el.querySelector("canvas")!.addEventListener("webglcontextlost", onLost);
        return { el, ...s };
    } catch (e) {
        console.warn("[zayler] mato", e);
        onLost();
        return null;
    }
}
