// Zayler yopqichi: qattiq mashina (SDF) ustidagi mato (XPBD). Metrda: x — uzunasiga (oldi +x), y — tepaga, z — tomoshabinga.
const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
const sstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
function poly(P, x, y) {
  let d = 1e9, s = 1;
  for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
    const [ax, ay] = P[i], [bx, by] = P[j], ex = bx - ax, ey = by - ay, wx = x - ax, wy = y - ay;
    const t = Math.min(1, Math.max(0, (wx * ex + wy * ey) / (ex * ex + ey * ey))), dx = wx - ex * t, dy = wy - ey * t;
    d = Math.min(d, dx * dx + dy * dy);
    const a = y >= ay, b = y < by, c = ex * wy > ey * wx;
    if ((a && b && c) || (!a && !b && !c)) s = -s;
  }
  return s * Math.sqrt(d);
}
const ext = (d2, dz, r) => Math.min(Math.max(d2, dz), 0) + Math.hypot(Math.max(d2, 0), Math.max(dz, 0)) - r;
const R1 = 0.1, R2 = 0.09;
// Chaykin: burchaklar yumaloqlanadi
const round = (P, n) => { for (; n--;) P = P.flatMap((a, i) => { const b = P[(i + 1) % P.length]; return [[a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25], [a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]]; }); return P; };
const BODY = round([[-2.12, 0.36], [-2.16, 0.62], [-2.12, 0.86], [-1.72, 0.95], [-0.6, 0.93], [0.95, 0.89], [1.62, 0.78], [2.02, 0.66], [2.14, 0.5], [2.12, 0.34]], 2);
const CABIN = round([[-1.72, 0.8], [-1.5, 0.96], [-1.02, 1.24], [-0.6, 1.37], [-0.1, 1.4], [0.28, 1.36], [0.72, 1.12], [1.16, 0.86], [1.2, 0.6], [-1.72, 0.6]], 2);
export function carSdf(x, y, z) {
  const az = Math.abs(z);
  const hw = 0.78 - 0.2 * sstep(1.45, 2.25, x) - 0.15 * sstep(1.5, 2.25, -x) - 0.05 * sstep(0.62, 0.95, y);
  let d = ext(poly(BODY, x, y), az - hw, R1);
  const cw = 0.7 - 0.36 * Math.max(0, y - 0.88) - 0.08 * sstep(0.2, 1.1, x) - 0.08 * sstep(0.7, 1.6, -x);
  d = smin(d, ext(poly(CABIN, x, y), (az - cw) * 0.93, R2), 0.1);
  const mx = (x - 0.74) / 0.09, my = (y - 0.99) / 0.07, mz = (az - 0.93) / 0.13, m = Math.hypot(mx, my, mz);
  return smin(d, (m - 1) * 0.08, 0.13);
}
const G = { x0: -2.6, y0: -0.05, h: 0.04, nx: 131, ny: 43, nz: 32 };
export function makeGrid() {
  const { nx, ny, nz, h } = G, f = new Float32Array(nx * ny * nz);
  for (let k = 0, i = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let l = 0; l < nx; l++) f[i++] = carSdf(G.x0 + l * h, G.y0 + j * h, k * h);
  return f;
}

export const NX = 121, NZ = 75, N = NX * NZ;
export const LEN = 3.13; // yarim uzunlik (andaza)
// Andaza: yon etak mashina bo'yicha bichilgan, burchaklari yumaloqlangan.
const halfW = (X) => 2.03 - 0.3 * sstep(0.35, 1.5, X) - 0.2 * sstep(0.95, 1.9, -X);
export function pattern(i, j) {
  const u = (i / (NX - 1)) * 2 - 1, v = (j / (NZ - 1)) * 2 - 1, p = 5;
  const m = Math.max(Math.abs(u), Math.abs(v)), q = (Math.abs(u) ** p + Math.abs(v) ** p) ** (1 / p), s = q ? 1 + (m / q - 1) * m * m : 1;
  const X = u * s * LEN + 0.0;
  return [X, v * s * halfW(X)];
}

export class Cloth {
  constructor(rest) {
    this.sdf = makeGrid();
    this.p = new Float32Array(N * 3); this.q = new Float32Array(N * 3); this.v = new Float32Array(N * 3); this.touch = new Float32Array(N);
    this.pat = new Float32Array(N * 2);
    for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) { const a = j * NX + i, [X, Z] = pattern(i, j); this.pat[a * 2] = X; this.pat[a * 2 + 1] = Z; }
    const A = [], B = [], L = [], C = [];
    const add = (i, j, k, l, c) => { if (k < 0 || l < 0 || k >= NX || l >= NZ || i >= NX) return; const a = j * NX + i, b = l * NX + k; A.push(a); B.push(b); L.push(Math.hypot(this.pat[a * 2] - this.pat[b * 2], this.pat[a * 2 + 1] - this.pat[b * 2 + 1])); C.push(c); };
    // yumshoqlik: 0 — cho'zilmaydi; qiyshayish va egilish yumshoqroq
    for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) add(i, j, i + 1, j, 0);
    for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) add(i, j, i, j + 1, 0);
    for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) { add(i, j, i + 1, j + 1, 1); add(i + 1, j, i, j + 1, 1); }
    for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) { add(i, j, i + 2, j, 2); add(i, j, i, j + 2, 2); }
    this.A = new Uint16Array(A); this.B = new Uint16Array(B); this.L = new Float32Array(L); this.C = new Uint8Array(C);
    this.bend = C.indexOf(2); this.odd = false; this.hand = null; this.home = null; this.pull = 0; this.damp = 1.6; this.energy = 1;
    if (rest) { this.p.set(rest); this.home = Float32Array.from(rest); } else this.flat();
  }
  flat() { for (let a = 0; a < N; a++) { const X = this.pat[a * 2], Z = this.pat[a * 2 + 1]; this.p[a * 3] = X; this.p[a * 3 + 1] = 1.56 + 0.012 * Math.sin(X * 7.3 + Z * 3.1) + 0.012 * Math.sin(Z * 9.1 - X * 2.2); this.p[a * 3 + 2] = Z; } }
  /** Bitta kichik qadam (dt ~ 2 ms). */
  sub(dt) {
    const { p, q, v, A, B, L, C, sdf, touch } = this, g = -9.81 * dt, k = Math.exp(-this.damp * dt), H = this.hand, home = this.home;
    for (let i = 0; i < p.length; i += 3) {
      v[i] *= k; v[i + 1] = v[i + 1] * k + g; v[i + 2] *= k;
      if (home && this.pull) {
        // Tomdagi mato sekin o'z joyiga suriladi; osilib turgan etagi erkin.
        const t = touch[i / 3] * this.pull * dt;
        if (t) { v[i] += (home[i] - p[i]) * t; v[i + 2] += (home[i + 2] - p[i + 2]) * t; }
      }
    }
    if (H) for (let n = 0; n < H.ids.length; n++) {
      const i = H.ids[n] * 3, w = H.w[n]; let fx = H.x + H.off[n * 3] - p[i], fy = H.y + H.off[n * 3 + 1] - p[i + 1], fz = H.z + H.off[n * 3 + 2] - p[i + 2];
      const f = Math.hypot(fx, fy, fz), s = f ? Math.min(900 * f, H.max) * w * dt / f : 0, c = Math.exp(-28 * w * dt);
      v[i] = v[i] * c + fx * s; v[i + 1] = v[i + 1] * c + fy * s; v[i + 2] = v[i + 2] * c + fz * s;
    }
    for (let i = 0; i < p.length; i++) { q[i] = p[i]; p[i] += v[i] * dt; }
    const K = [1, 0.35, 0.04], end = (this.odd = !this.odd) ? this.bend : A.length; // egilish har ikkinchi qadamda
    for (let c = 0; c < end; c++) {
      const a = A[c] * 3, b = B[c] * 3, x = p[a] - p[b], y = p[a + 1] - p[b + 1], z = p[a + 2] - p[b + 2], d = Math.sqrt(x * x + y * y + z * z) || 1e-6;
      const s = 0.5 * K[C[c]] * (d - L[c]) / d;
      p[a] -= x * s; p[a + 1] -= y * s; p[a + 2] -= z * s; p[b] += x * s; p[b + 1] += y * s; p[b + 2] += z * s;
    }
    const { nx, ny, nz, h, x0, y0 } = G, nxy = nx * ny, TH = 0.03;
    for (let i = 0, a = 0; i < p.length; i += 3, a++) {
      let hit = 0;
      const z = p[i + 2], az = Math.abs(z), gx = (p[i] - x0) / h, gy = (p[i + 1] - y0) / h, gz = az / h, ix = gx | 0, iy = gy | 0, iz = gz | 0;
      if (gx > 0 && gy > 0 && ix < nx - 1 && iy < ny - 1 && iz < nz - 1) {
        const o = iz * nxy + iy * nx + ix, fx = gx - ix, fy = gy - iy, fz = gz - iz;
        const a0 = sdf[o], a1 = sdf[o + 1], a2 = sdf[o + nx], a3 = sdf[o + nx + 1], b0 = sdf[o + nxy], b1 = sdf[o + nxy + 1], b2 = sdf[o + nxy + nx], b3 = sdf[o + nxy + nx + 1];
        const l0 = a0 + (a1 - a0) * fx, l1 = a2 + (a3 - a2) * fx, l2 = b0 + (b1 - b0) * fx, l3 = b2 + (b3 - b2) * fx, m0 = l0 + (l1 - l0) * fy, m1 = l2 + (l3 - l2) * fy, d = m0 + (m1 - m0) * fz;
        if (d < TH) {
          let Gx = ((a1 - a0) * (1 - fy) + (a3 - a2) * fy) * (1 - fz) + ((b1 - b0) * (1 - fy) + (b3 - b2) * fy) * fz, Gy = (l1 - l0) * (1 - fz) + (l3 - l2) * fz, Gz = m1 - m0;
          const gl = Math.hypot(Gx, Gy, Gz) || 1; Gx /= gl; Gy /= gl; Gz *= (z < 0 ? -1 : 1) / gl;
          this.contact(i, Gx, Gy, Gz, TH - d, 0.32, dt); hit = 1;
        }
      }
      if (p[i + 1] < 0.012) { this.contact(i, 0, 1, 0, 0.012 - p[i + 1], 0.5, dt); }
      touch[a] += (hit - touch[a]) * 0.02;
    }
    let e = 0; const inv = 1 / dt;
    for (let i = 0; i < p.length; i++) { const n = (p[i] - q[i]) * inv; v[i] = n > 9 ? 9 : n < -9 ? -9 : n; e += v[i] * v[i]; }
    this.energy = e / N;
  }
  contact(i, nx, ny, nz, pen, mu, dt) {
    const { p, q } = this;
    p[i] += nx * pen; p[i + 1] += ny * pen; p[i + 2] += nz * pen;
    const dx = p[i] - q[i], dy = p[i + 1] - q[i + 1], dz = p[i + 2] - q[i + 2], dn = dx * nx + dy * ny + dz * nz, tx = dx - dn * nx, ty = dy - dn * ny, tz = dz - dn * nz, t = Math.hypot(tx, ty, tz);
    const lim = mu * pen + 2e-6, s = t <= lim ? 1 : lim / t; // Kulon ishqalanishi
    p[i] -= tx * s; p[i + 1] -= ty * s; p[i + 2] -= tz * s;
  }
  step(dt, n = 8) { for (let k = 0; k < n; k++) this.sub(dt / n); }
  grab(x, y, z, r = 0.13) {
    const ids = [], w = [], off = [], { p } = this;
    for (let a = 0; a < N; a++) { const dx = p[a * 3] - x, dy = p[a * 3 + 1] - y, dz = p[a * 3 + 2] - z, d2 = dx * dx + dy * dy + dz * dz; if (d2 < r * r * 2.2) { ids.push(a); w.push(Math.exp(-d2 / (r * r * 0.6))); off.push(dx, dy, dz); } }
    this.hand = { ids, w, off, x, y, z, max: 420 };
  }
  /** Kaft bilan siypash: yaqin joyni harakat tomonga suradi. */
  brush(x, y, z, dx, dy, dz, r = 0.2) {
    const { p, v } = this;
    for (let i = 0; i < p.length; i += 3) { const a = p[i] - x, b = p[i + 1] - y, c = p[i + 2] - z, d2 = a * a + b * b + c * c; if (d2 < r * r * 4) { const w = Math.exp(-d2 / (r * r)); v[i] += dx * w; v[i + 1] += dy * w; v[i + 2] += dz * w; } }
  }
}
