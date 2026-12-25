// Yopqich matosi: rasm to'r (mesh) ustiga tortiladi, kursor yoki barmoq uni prujinadek suradi va to'lqin tarqaladi.
// Tashqi kutubxona yo'q: fizika shu yerda, chizish WebGL. WebGL bo'lmasa null qaytadi (oddiy rasm qoladi).
const NX = 44, NY = 18, PAD_X = 0.08, PAD_Y = 0.34; // atrofdagi bo'sh joy: mato cho'zilganda kesilmasin
const PULL = 0.05; // rasm eniga nisbatan: shundan uzoqqa tortilsa "tortildi"

export type Cloth = {
    el: HTMLCanvasElement;
    /** Nuqta canvas ustida 0..1. held = bosib turibdi. true qaytsa mato hozirgina tortildi. */
    move(x: number, y: number, held: boolean): boolean;
    down(x: number, y: number): void;
    up(): void;
    destroy(): void;
};

const VS = "attribute vec2 p;attribute vec2 t;attribute float s;varying vec2 v;varying float h;void main(){v=t;h=s;gl_Position=vec4(p.x*2.-1.,1.-p.y*2.,0.,1.);}";
const FS = "precision mediump float;uniform sampler2D i;varying vec2 v;varying float h;void main(){vec4 c=texture2D(i,v);float k=clamp(h,-1.,1.);c.rgb=k>0.?c.rgb+(c.a-c.rgb)*k*.42:c.rgb*(1.+k*.55);gl_FragColor=c;}";

export function makeCloth(img: HTMLImageElement, width: number): Cloth | null {
    const el = document.createElement("canvas"), ratio = img.naturalWidth / img.naturalHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    el.width = Math.round(width * (1 + 2 * PAD_X) * dpr);
    el.height = Math.round((width / ratio) * (1 + 2 * PAD_Y) * dpr);
    const gl = el.getContext("webgl", { alpha: true, premultipliedAlpha: true, antialias: true });
    if (!gl) return null;
    const prog = gl.createProgram()!;
    for (const [type, src] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]] as const) {
        const sh = gl.createShader(type)!;
        gl.shaderSource(sh, src); gl.compileShader(sh); gl.attachShader(prog, sh);
    }
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null;
    gl.useProgram(prog);

    const n = (NX + 1) * (NY + 1), at = (i: number, j: number) => j * (NX + 1) + i;
    const data = new Float32Array(n * 5), idx = new Uint16Array(NX * NY * 6);
    // Siljish (dx, dy) va tezlik (vx, vy) rasm enining ulushida; soft = joyning harakatchanligi.
    const dx = new Float32Array(n), dy = new Float32Array(n), vx = new Float32Array(n), vy = new Float32Array(n), soft = new Float32Array(n);
    for (let j = 0, k = 0; j <= NY; j++) for (let i = 0; i <= NX; i++) {
        const a = at(i, j), v = j / NY;
        soft[a] = 0.55 + 0.45 * Math.sin(Math.min(1, v * 1.15) * Math.PI * 0.5); // tomda mato tarang, etagi erkin
        data[a * 5 + 2] = i / NX; data[a * 5 + 3] = v;
        if (i < NX && j < NY) { idx.set([a, a + 1, a + NX + 1, a + 1, a + NX + 2, a + NX + 1], k); k += 6; }
    }
    const vbo = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW);
    ([["p", 2, 0], ["t", 2, 8], ["s", 1, 16]] as const).forEach(([name, size, off]) => {
        const l = gl.getAttribLocation(prog, name);
        gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, size, gl.FLOAT, false, 20, off);
    });
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]] as const) gl.texParameteri(gl.TEXTURE_2D, k, v);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.viewport(0, 0, el.width, el.height);

    const w = 1 / (1 + 2 * PAD_X), h = 1 / (1 + 2 * PAD_Y);
    let raf = 0, last = 0, rest = 0, dead = false;
    let hand: { x: number; y: number; x0: number; y0: number; told: boolean } | null = null, prev: { x: number; y: number; t: number } | null = null;

    const draw = () => {
        for (let j = 0; j <= NY; j++) for (let i = 0; i <= NX; i++) {
            const a = at(i, j), l = at(Math.max(0, i - 1), j), r = at(Math.min(NX, i + 1), j), u = at(i, Math.max(0, j - 1)), d = at(i, Math.min(NY, j + 1));
            data[a * 5] = PAD_X * w + (i / NX + dx[a]) * w;
            data[a * 5 + 1] = PAD_Y * h + (j / NY + dy[a] * ratio) * h;
            // Burma: siqilgan joy qorayadi, taranglashgani yoritiladi.
            data[a * 5 + 4] = (dx[r] - dx[l]) * 15 + (dy[d] - dy[u]) * 13;
        }
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, data);
        gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
        gl.drawElements(gl.TRIANGLES, idx.length, gl.UNSIGNED_SHORT, 0);
    };

    const step = () => {
        const px = hand ? hand.x - hand.x0 : 0, py = hand ? hand.y - hand.y0 : 0;
        const len = Math.hypot(px, py), give = len ? (0.13 * (1 - Math.exp(-len / 0.13))) / len : 0; // qancha tortsa ham cheklangan
        let energy = 0;
        for (let j = 0; j <= NY; j++) for (let i = 0; i <= NX; i++) {
            const a = at(i, j), l = at(Math.max(0, i - 1), j), r = at(Math.min(NX, i + 1), j), u = at(i, Math.max(0, j - 1)), d = at(i, Math.min(NY, j + 1));
            let fx = (dx[l] + dx[r] + dx[u] + dx[d] - 4 * dx[a]) * 0.2 - dx[a] * 0.02, fy = (dy[l] + dy[r] + dy[u] + dy[d] - 4 * dy[a]) * 0.2 - dy[a] * 0.026;
            if (hand) {
                const ex = i / NX - hand.x0, ey = (j / NY - hand.y0) / ratio, near = Math.exp(-(ex * ex + ey * ey) / 0.014);
                fx += (px * give - dx[a]) * near * 0.4; fy += (py * give - dy[a]) * near * 0.4;
            }
            vx[a] = (vx[a] + fx * soft[a]) * 0.93; vy[a] = (vy[a] + fy * soft[a]) * 0.93;
        }
        for (let a = 0; a < n; a++) { dx[a] += vx[a]; dy[a] += vy[a]; energy = Math.max(energy, Math.abs(dx[a]) + Math.abs(vx[a]) * 6, Math.abs(dy[a]) + Math.abs(vy[a]) * 6); }
        return energy;
    };
    const frame = (t: number) => {
        if (dead) return;
        // 120 Hz ekranda ham bir xil tezlik: qadam 60 Hz'da.
        const steps = Math.min(3, Math.max(0, Math.round((t - last) / 16.7)));
        let e = 1;
        if (steps) { last = t; for (let k = 0; k < steps; k++) e = step(); draw(); }
        rest = !hand && e < 0.0006 ? rest + 1 : 0;
        if (rest > 6) { dx.fill(0); dy.fill(0); vx.fill(0); vy.fill(0); draw(); raf = 0; return; }
        raf = requestAnimationFrame(frame);
    };
    const wake = () => { rest = 0; if (!raf && !dead) { last = performance.now() - 16.7; raf = requestAnimationFrame(frame); } };
    const local = (x: number, y: number) => ({ x: (x / w) - PAD_X, y: (y / h) - PAD_Y });
    draw();

    return {
        el,
        down(x, y) { const p = local(x, y); hand = { ...p, x0: p.x, y0: p.y, told: false }; prev = null; wake(); },
        move(x, y, held) {
            const p = local(x, y), t = performance.now();
            if (held && hand) {
                hand.x = p.x; hand.y = hand.y0 + (p.y - hand.y0) / ratio;
                wake();
                if (!hand.told && Math.hypot(p.x - hand.x0, (p.y - hand.y0) / ratio) > PULL) { hand.told = true; return true; }
                return false;
            }
            // Ustidan o'tish: harakat tezligi matoni shu tomonga itaradi.
            if (prev && t - prev.t < 90) {
                const mx = Math.max(-0.05, Math.min(0.05, p.x - prev.x)), my = Math.max(-0.05, Math.min(0.05, (p.y - prev.y) / ratio));
                for (let j = 0; j <= NY; j++) for (let i = 0; i <= NX; i++) {
                    const a = at(i, j), ex = i / NX - p.x, ey = (j / NY - p.y) / ratio, near = Math.exp(-(ex * ex + ey * ey) / 0.006);
                    vx[a] += mx * near * 0.22; vy[a] += my * near * 0.18;
                }
                wake();
            }
            prev = { ...p, t };
            return false;
        },
        up() {
            // Shunchaki bosilsa ham mato jonli: bosilgan joy cho'kib, to'lqin beradi.
            if (hand && hand.x === hand.x0 && hand.y === hand.y0) for (let j = 0; j <= NY; j++) for (let i = 0; i <= NX; i++) {
                const ex = i / NX - hand.x0, ey = (j / NY - hand.y0) / ratio;
                vy[at(i, j)] += 0.006 * Math.exp(-(ex * ex + ey * ey) / 0.006);
            }
            hand = null; prev = null; wake();
        },
        destroy() { dead = true; cancelAnimationFrame(raf); gl.getExtension("WEBGL_lose_context")?.loseContext(); },
    };
}
