// Sahna: yorug'lik, matoning silliq ko'rinishi. Barmoq/kursor nuqtasi tashqaridan beriladi (clientX, clientY).
import * as THREE from "three";
import { Cloth, N, NX, NZ, LEN, carSdf, pattern } from "./sim";
import { REST } from "./rest";

const rest = () => { const s = atob(REST), b = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i); return Float32Array.from(new Int16Array(b.buffer), (v) => v / 8000); };
const S = 2, W = (NX - 1) * S + 1, H = (NZ - 1) * S + 1; // ekranda to'r ikki barobar zich

function studio(r) {
  const s = new THREE.Scene(); s.background = new THREE.Color(0.32, 0.32, 0.335);
  const box = (x, y, z, w, h, k) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(k, k, k), side: 2 })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
  box(0, 9, -2, 14, 5, 6); box(-9, 5, 5, 4, 7, 2.6); box(8, 4, 7, 3, 6, 2.2); box(0, -6, 0, 30, 30, 0.35);
  const p = new THREE.PMREMGenerator(r), t = p.fromScene(s, 0.04).texture; p.dispose(); return t;
}

/** Mashinaning o'zi: SDF sirtidan oddiy to'r (surface nets). Mato ostida qora siluet bo'lib turadi, qimirlamaydi. */
function carMesh() {
  const h = 0.06, nx = 84, ny = 28, nz = 40, x0 = -2.5, y0 = -0.02, z0 = -1.2, f = new Float32Array(nx * ny * nz), id = new Int32Array(f.length).fill(-1), V = [], I = [];
  const at = (i, j, k) => (k * ny + j) * nx + i;
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) f[at(i, j, k)] = carSdf(x0 + i * h, y0 + j * h, z0 + k * h) + 0.035;
  const E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const g = [0, 1, 2, 3, 4, 5, 6, 7].map((c) => f[at(i + (c & 1), j + ((c >> 1) & 1), k + (c >> 2))]); let c = 0, x = 0, y = 0, z = 0;
    for (const [a, b] of E) if (g[a] < 0 !== g[b] < 0) { const t = g[a] / (g[a] - g[b]); x += (a & 1) + ((b & 1) - (a & 1)) * t; y += ((a >> 1) & 1) + (((b >> 1) & 1) - ((a >> 1) & 1)) * t; z += (a >> 2) + ((b >> 2) - (a >> 2)) * t; c++; }
    if (c) { id[at(i, j, k)] = V.length / 3; V.push(x0 + (i + x / c) * h, y0 + (j + y / c) * h, z0 + (k + z / c) * h); }
  }
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const s = f[at(i, j, k)] < 0, q = (a, b, c, d) => (s ? I.push(a, b, c, a, c, d) : I.push(a, c, b, a, d, c));
    if (s !== f[at(i + 1, j, k)] < 0) q(id[at(i, j - 1, k - 1)], id[at(i, j, k - 1)], id[at(i, j, k)], id[at(i, j - 1, k)]);
    if (s !== f[at(i, j + 1, k)] < 0) q(id[at(i - 1, j, k - 1)], id[at(i - 1, j, k)], id[at(i, j, k)], id[at(i, j, k - 1)]);
    if (s !== f[at(i, j, k + 1)] < 0) q(id[at(i - 1, j - 1, k)], id[at(i, j - 1, k)], id[at(i, j, k)], id[at(i - 1, j, k)]);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(V, 3)); g.setIndex(I); g.computeVertexNormals(); return g;
}

function logo(mark, word) {
  const c = document.createElement("canvas"); c.width = 2048; c.height = 512; const x = c.getContext("2d");
  x.fillStyle = "#fff"; x.fillRect(0, 0, 2048, 512); // oq = matoning o'z rangi
  const tint = (im, w, h) => { // logoning qora qismi matoda och kulrang, qizili qizil
    const k = document.createElement("canvas"); k.width = w; k.height = h; const y = k.getContext("2d"); y.drawImage(im, 0, 0, w, h); const d = y.getImageData(0, 0, w, h), a = d.data;
    for (let i = 0; i < a.length; i += 4) { const red = a[i] > a[i + 1] + 50; a[i] = red ? 226 : 0; a[i + 1] = red ? 6 : 0; a[i + 2] = red ? 15 : 0; }
    y.putImageData(d, 0, 0); return k;
  };
  const mh = 400, mw = mh * mark.naturalWidth / mark.naturalHeight * 0.82, wh = 148, ww = wh * word.naturalWidth / word.naturalHeight * 0.88, gap = 70, L = (2048 - mw - ww - gap) / 2;
  x.drawImage(tint(mark, 960, 400), L, 56, mw, mh); x.drawImage(tint(word, 1120, 136), L + mw + gap, 150, ww, wh);
  const t = new THREE.CanvasTexture(c); t.anisotropy = 8; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; return t;
}

function weave() { // mayin g'adir-budur: mato silliq plastmassaga o'xshamasin
  const n = 256, h = new Float32Array(n * n), c = document.createElement("canvas"); c.width = c.height = n; const x = c.getContext("2d"), d = x.createImageData(n, n);
  let seed = 7; const R = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let k = 0; k < 60; k++) { const fx = Math.round(R() * 10 - 5), fy = Math.round(R() * 10 - 5), p = R() * 6.28, a = 1 / (1 + Math.hypot(fx, fy)); for (let i = 0; i < n * n; i++) h[i] += a * Math.sin(((i % n) * fx + ((i / n) | 0) * fy) / n * 6.2832 + p); }
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const g = (a, b) => h[((b + n) % n) * n + ((a + n) % n)], o = (j * n + i) * 4; d.data[o] = 128 + (g(i - 1, j) - g(i + 1, j)) * 90; d.data[o + 1] = 128 + (g(i, j - 1) - g(i, j + 1)) * 90; d.data[o + 2] = 255; d.data[o + 3] = 255; }
  x.putImageData(d, 0, 0); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(5, 3.4); return t;
}

/** @param {HTMLElement} host @param {{ mark: HTMLImageElement, word: HTMLImageElement, onPull: () => void }} o */
export function mount(host, { mark, word, onPull }) {
  const r = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: "high-performance" });
  r.outputColorSpace = THREE.SRGBColorSpace; r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.05; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
  host.append(r.domElement);
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(20, 2, 1, 60); scene.environment = studio(r); scene.environmentIntensity = 0.62;
  const sun = new THREE.DirectionalLight(0xffffff, 2.1); sun.position.set(-2.6, 6.5, 3.4); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.radius = 9; sun.shadow.normalBias = 0.03; sun.shadow.bias = -0.0004;
  Object.assign(sun.shadow.camera, { left: -3.6, right: 3.6, top: 2.6, bottom: -2.6, near: 1, far: 14 }); scene.add(sun);

  const cloth = new Cloth(rest()), pos = new Float32Array(W * H * 3), nor = new Float32Array(W * H * 3), col = new Float32Array(W * H * 3).fill(1), uv = new Float32Array(W * H * 2), uv1 = new Float32Array(W * H * 2), idx = [];
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const a = j * W + i, [X, Z] = pattern(i / S, j / S);
    uv1[a * 2] = X / LEN; uv1[a * 2 + 1] = Z / LEN;
    if (i < W - 1 && j < H - 1) idx.push(a, a + W, a + 1, a + 1, a + W, a + W + 1);
  }
  const g = new THREE.BufferGeometry(), P = new THREE.BufferAttribute(pos, 3), Nn = new THREE.BufferAttribute(nor, 3), Cc = new THREE.BufferAttribute(col, 3);
  for (const x of [P, Nn, Cc]) x.setUsage(THREE.DynamicDrawUsage);
  g.setAttribute("position", P); g.setAttribute("normal", Nn); g.setAttribute("color", Cc); g.setAttribute("uv", new THREE.BufferAttribute(uv, 2)); g.setAttribute("uv1", new THREE.BufferAttribute(uv1, 2)); g.setIndex(idx);
  const wv = weave(); wv.channel = 1;
  const mat = new THREE.MeshPhysicalMaterial({ color: 0x3d3f43, roughness: 0.56, metalness: 0, sheen: 0.5, sheenRoughness: 0.45, sheenColor: new THREE.Color(0x9a9ca3), side: THREE.DoubleSide, vertexColors: true, normalMap: wv, normalScale: new THREE.Vector2(0.1, 0.1) });
  const lg = { value: logo(mark, word) };
  // Logo rangni almashtiradi (ko'paytirmaydi): oq harflar qora matoda ko'rinsin.
  mat.defines = { ...mat.defines, USE_UV: "" };
  mat.onBeforeCompile = (s) => {
    s.uniforms.lg = lg;
    s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nuniform sampler2D lg;").replace("#include <color_fragment>", "#include <color_fragment>\nif (gl_FrontFacing) { vec3 L = texture2D(lg, vUv).rgb; float red = smoothstep(.2,.6,L.r-L.g); float ink = max(red, 1.-L.r); diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(.72), vec3(.74,.012,.022), red)*vColor.rgb, clamp(ink,0.,1.)); }");
  };
  const mesh = new THREE.Mesh(g, mat); mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; scene.add(mesh);

  const black = new THREE.MeshStandardMaterial({ color: 0x0c0d0f, roughness: 0.5 }), car = new THREE.Mesh(carMesh(), black); car.castShadow = car.receiveShadow = true; scene.add(car);
  const tyre = new THREE.CylinderGeometry(0.32, 0.32, 0.2, 40).rotateX(Math.PI / 2);
  for (const x of [-1.36, 1.33]) for (const z of [-0.72, 0.72]) { const m = new THREE.Mesh(tyre, black); m.position.set(x, 0.32, z); m.castShadow = true; scene.add(m); }
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(14, 8).rotateX(-Math.PI / 2), new THREE.ShadowMaterial({ opacity: 0.13 })); floor.receiveShadow = true; scene.add(floor);
  { const c = document.createElement("canvas"); c.width = 512; c.height = 256; const x = c.getContext("2d"); x.filter = "blur(17px)"; x.fillStyle = "rgba(0,0,0,.62)"; x.beginPath(); x.roundRect(72, 62, 368, 132, 46); x.fill();
    const m = new THREE.Mesh(new THREE.PlaneGeometry(6.35, 3.6).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false })); m.position.y = 0.002; scene.add(m); }

  // Logo tekis tursin: joyi andazadan emas, yopilgan matoning yon ko'rinishidan olinadi (burmalar tekislangan nusxada).
  { let f = Float32Array.from(cloth.home); for (let n = 0; n < 14; n++) { const o = f.slice(); for (let j = 1; j < NZ - 1; j++) for (let i = 1; i < NX - 1; i++) { const a = (j * NX + i) * 3; for (let k = 0; k < 2; k++) o[a + k] = (f[a - 3 + k] + f[a + 3 + k] + f[a - NX * 3 + k] + f[a + NX * 3 + k]) / 4; } f = o; }
    const at = (i, j, k) => f[(Math.min(NZ - 1, j) * NX + Math.min(NX - 1, i)) * 3 + k];
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const a = (j * W + i) * 2, i0 = i >> 1, j0 = j >> 1, u = (i & 1) / 2, v = (j & 1) / 2, m = (k) => (at(i0, j0, k) * (1 - u) + at(i0 + 1, j0, k) * u) * (1 - v) + (at(i0, j0 + 1, k) * (1 - u) + at(i0 + 1, j0 + 1, k) * u) * v; const side = j > H * 0.62; uv[a] = side ? (m(0) + 1.32) / 2.5 : -1; uv[a + 1] = side ? (m(1) - 0.27) / 0.625 : -1; } }

  const p = cloth.p, tmp = new Float32Array(W * NZ * 3);
  function refine() { // Katmull-Rom: burmalar yumaloq chiqadi
    const cr = (a, b, c, d) => (9 * (b + c) - a - d) / 16;
    for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) for (let k = 0; k < 3; k++) {
      const o = (j * NX + i) * 3 + k, t = (j * W + i * 2) * 3 + k; tmp[t] = p[o];
      if (i < NX - 1) tmp[t + 3] = cr(p[i ? o - 3 : o], p[o], p[o + 3], p[i < NX - 2 ? o + 6 : o + 3]);
    }
    const R = W * 3;
    for (let j = 0; j < NZ; j++) { const o = j * R, t = j * 2 * R, a = j ? o - R : o, c = o + R, d = j < NZ - 2 ? o + 2 * R : c; for (let i = 0; i < R; i++) { pos[t + i] = tmp[o + i]; if (j < NZ - 1) pos[t + R + i] = cr(tmp[a + i], tmp[o + i], tmp[c + i], tmp[d + i]); } }
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
      const o = (j * W + i) * 3, l = i ? o - 3 : o, q = i < W - 1 ? o + 3 : o, u = j ? o - R : o, d = j < H - 1 ? o + R : o;
      const ax = pos[q] - pos[l], ay = pos[q + 1] - pos[l + 1], az = pos[q + 2] - pos[l + 2], bx = pos[d] - pos[u], by = pos[d + 1] - pos[u + 1], bz = pos[d + 2] - pos[u + 2];
      let x = by * az - bz * ay, y = bz * ax - bx * az, z = bx * ay - by * ax; const n = Math.sqrt(x * x + y * y + z * z) || 1; nor[o] = x /= n; nor[o + 1] = y /= n; nor[o + 2] = z /= n;
      // Botiq burma ichi qorong'iroq
      const L = Math.max(0, i - 3) * 3 + j * R, Q = Math.min(W - 1, i + 3) * 3 + j * R, U = Math.max(0, j - 3) * R + i * 3, D = Math.min(H - 1, j + 3) * R + i * 3;
      const c = (pos[L] + pos[Q] + pos[U] + pos[D] - 4 * pos[o]) * x + (pos[L + 1] + pos[Q + 1] + pos[U + 1] + pos[D + 1] - 4 * pos[o + 1]) * y + (pos[L + 2] + pos[Q + 2] + pos[U + 2] + pos[D + 2] - 4 * pos[o + 2]) * z;
      const e = Math.max(0.42, Math.min(1.12, 1 - c * 3.2)) * (0.72 + 0.28 * Math.min(1, pos[o + 1] * 2.2)); col[o] = col[o + 1] = col[o + 2] = e;
    }
    P.needsUpdate = Nn.needsUpdate = Cc.needsUpdate = true;
  }

  const size = () => {
    const w = host.clientWidth, h = host.clientHeight; if (!w || !h) return; r.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); r.setSize(w, h, false);
    cam.aspect = w / h; const dir = new THREE.Vector3(0.3, 0.17, 1).normalize(), half = 2.66, dist = half / (Math.tan((cam.fov * Math.PI) / 360) * cam.aspect) + 0.9;
    cam.position.copy(dir.multiplyScalar(dist)).add(new THREE.Vector3(0, 0.66, 0)); cam.lookAt(0, 0.66, 0); cam.updateProjectionMatrix(); dirty = true; wake();
  };

  // ── Boshqaruv ──
  const el = r.domElement, ndc = new THREE.Vector2(), ray = new THREE.Raycaster(), pt = new THREE.Vector3(), pl = new THREE.Plane(), view = new THREE.Vector3(); let hold = null, last = null, wind = 0;
  const aim = (x, y) => { const b = el.getBoundingClientRect(); ndc.set(((x - b.left) / b.width) * 2 - 1, 1 - ((y - b.top) / b.height) * 2); ray.setFromCamera(ndc, cam); };
  const hit = () => { // nurga eng yaqin, oldindagi nuqta
    const o = ray.ray.origin, d = ray.ray.direction; let best = 1e9, a = -1, dep = 0;
    for (let i = 0; i < N; i++) { const x = p[i * 3] - o.x, y = p[i * 3 + 1] - o.y, z = p[i * 3 + 2] - o.z, t = x * d.x + y * d.y + z * d.z, q = x * x + y * y + z * z - t * t; if (q < 0.0045 && t < best) { best = t; a = i; } }
    if (a < 0) return null; dep = best; return new THREE.Vector3(p[a * 3], p[a * 3 + 1], p[a * 3 + 2]);
  };
  const onPlane = (c) => { cam.getWorldDirection(view); pl.setFromNormalAndCoplanarPoint(view, c); return ray.ray.intersectPlane(pl, pt); };
  const down = (x, y) => { aim(x, y); const c = hit(); if (!c) return; cloth.grab(c.x, c.y, c.z); const s = onPlane(c); hold = { c, s: s ? s.clone() : c.clone(), told: false }; wake(); };
  const move = (x, y) => {
    aim(x, y);
    if (hold) {
      const s = onPlane(hold.c); if (!s) return; const d = s.clone().sub(hold.s), n = d.length();
      if (n > 0.16 && !hold.told) { hold.told = true; onPull(); }
      const far = n > 1e-5 ? (1.1 * (1 - Math.exp(-n / 1.1))) / n : 0; d.multiplyScalar(far); cam.getWorldDirection(view);
      const out = Math.min(0.3, n * 0.45); // qo'l matoni ko'tarib, o'ziga tortadi
      Object.assign(cloth.hand, { x: hold.c.x + d.x - view.x * out, y: Math.max(0.03, hold.c.y + d.y - view.y * out), z: hold.c.z + d.z - view.z * out }); wake(); return;
    }
    const c = hit(); if (!c) { last = null; return; }
    const now = performance.now(); if (last && now - last.t < 120) { const s = onPlane(c), d = s.clone().sub(last.s), k = Math.min(1, 0.2 / (d.length() || 1)) * 7; cam.getWorldDirection(view); cloth.brush(c.x, c.y, c.z, d.x * k, d.y * k, d.z * k + d.length() * 2.5 * k * 0.4); last = { t: now, s: s.clone() }; wake(); }
    else last = { t: now, s: onPlane(c).clone() };
  };
  const up = () => { last = null; if (!hold) return; cloth.hand = null; hold = null; free = performance.now(); wake(); };

  const DT = 1 / 480; let acc = 0, raf = 0, prev = 0, dirty = true, free = 0, calm = 0, load = 8, dead = false; const stat = { ms: 1.4, sub: 8 };
  const frame = (t) => {
    raf = 0; if (dead) return; acc = Math.min(acc + Math.max(0, t - prev) / 1000, 0.034); prev = Math.max(prev, t);
    cloth.pull = hold ? 0 : 9 * Math.min(1, Math.max(0, (t - free - 500) / 1500));
    // Qadam doimiy (1/480 s): ekran tezligi qanday bo'lsa ham mato bir xil. Sekin telefonda kadrga kamroq qadam.
    const a = performance.now(); let k = 0; while (acc >= DT && k < stat.sub) { cloth.sub(DT); acc -= DT; k++; } if (k === stat.sub) acc = 0;
    if (k) { stat.ms += ((performance.now() - a) / k - stat.ms) * 0.05; stat.sub = Math.max(5, Math.min(16, Math.floor(13 / stat.ms))); }
    refine(); r.render(scene, cam); dirty = false;
    calm = !hold && cloth.energy < 0.00004 && t - free > 2500 ? calm + 1 : 0; if (calm < 20) wake();
  };
  const wake = () => { if (!raf && !dead) { if (performance.now() - prev > 100) prev = performance.now(); raf = requestAnimationFrame(frame); } };
  const ro = new ResizeObserver(size); ro.observe(host); size();
  return { down, move, up, destroy() { dead = true; cancelAnimationFrame(raf); ro.disconnect(); r.dispose(); r.forceContextLoss(); } };
}
