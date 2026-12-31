// The fighters. Each body is modelled from round 3D shapes, then drawn like a comic: thick ink lines, flat colour and hard shadows.
const PX = 0.744;            // screen units per game unit. The screen is 640 x 360 units
const HD = 2;                // real pixels per screen unit
const BW = 300, BH = 250; // the picture of one fighter, in screen units
const FQ = { v: HD };         // how finely fighters are drawn: phones and slow computers use a lower number
const RAD = Math.PI / 180;
const rgb = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const pack = c => (255 << 24 | clamp(c[2], 0, 255) << 16 | clamp(c[1], 0, 255) << 8 | clamp(c[0], 0, 255)) >>> 0;
const mix3 = (a, b, q) => [a[0] + (b[0] - a[0]) * q, a[1] + (b[1] - a[1]) * q, a[2] + (b[2] - a[2]) * q];
const rampCache = {}; let rampN = 1;
function ramp(hex, gloss = 0) { // four flat colours: ink-dark, shadow, the colour itself, and light. Shadows lean purple, light leans warm
  const key = hex + gloss; if (rampCache[key]) return rampCache[key];
  const b = rgb(hex), sh = [b[0] * 0.56 + 4, b[1] * 0.44 + 2, b[2] * 0.62 + 14], deep = [b[0] * 0.24 + 6, b[1] * 0.16 + 3, b[2] * 0.3 + 18], hot = mix3(b.map(v => v * 1.12 + 8), [255, 244, 214], gloss > 0.5 ? 0.72 : 0.3);
  const r = Uint32Array.from([deep, sh, b, hot], pack); r.line = pack([16, 9, 20]); r.gloss = gloss; r.n = rampN++; return rampCache[key] = r;
}
const lerpC = (a, b, q) => (255 << 24 | ((a >> 16 & 255) + ((b >> 16 & 255) - (a >> 16 & 255)) * q) << 16 | ((a >> 8 & 255) + ((b >> 8 & 255) - (a >> 8 & 255)) * q) << 8 | ((a & 255) + ((b & 255) - (a & 255)) * q)) >>> 0;
const flat = hex => pack(rgb(hex)); // a colour that ignores the light
const V = { add: (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
  cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], norm: a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; } };
const hash = n => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); };

class Raster {
  constructor(w, h) {
    this.w = w; this.h = h; const n = w * h; this.Z = new Float32Array(n); this.X = new Float32Array(n); this.Y = new Float32Array(n); this.N = new Float32Array(n);
    this.id = new Int16Array(n); this.g = new Uint8Array(n); this.mt = new Int32Array(n); this.cv = document.createElement('canvas'); this.cv.width = w; this.cv.height = h; this.cx = this.cv.getContext('2d');
    this.img = this.cx.createImageData(w, h); this.px = new Uint32Array(this.img.data.buffer); this.prims = []; this.lines = []; this.clear();
  }
  normals() { this.nc = document.createElement('canvas'); this.nc.width = this.w; this.nc.height = this.h; this.nx = this.nc.getContext('2d'); this.ni = this.nx.createImageData(this.w, this.h); this.np = new Uint32Array(this.ni.data.buffer); return this; } // also keep which way every pixel faces, for the lights in gfx.js
  clear() { if (this.np) this.np.fill(0); this.id.fill(-1); this.g.fill(0); this.px.fill(0); this.prims.length = 0; this.x0 = this.w; this.y0 = this.h; this.x1 = 0; this.y1 = 0; }
  view(ox, oy, s) { this.ox = ox; this.oy = oy; this.s = s; }
  P(p) { return [this.ox + p[0] * this.s, this.oy - p[1] * this.s, p[2] * this.s]; }
  grow(x0, y0, x1, y1) { x0 = Math.max(1, Math.floor(x0)); y0 = Math.max(1, Math.floor(y0)); x1 = Math.min(this.w - 2, Math.ceil(x1)); y1 = Math.min(this.h - 2, Math.ceil(y1)); this.x0 = Math.min(this.x0, x0); this.y0 = Math.min(this.y0, y0); this.x1 = Math.max(this.x1, x1); this.y1 = Math.max(this.y1, y1); return [x0, y0, x1, y1]; }
  emit(i, z, nx, ny, nz, id, g, k) {
    if (this.id[i] < 0) { this.Z[i] = z; this.X[i] = nx; this.Y[i] = ny; this.N[i] = nz; this.id[i] = id; this.g[i] = g; return; }
    if (this.g[i] !== g) { if (z > this.Z[i]) { this.Z[i] = z; this.X[i] = nx; this.Y[i] = ny; this.N[i] = nz; this.id[i] = id; this.g[i] = g; } return; }
    const h = 0.5 + 0.5 * (z - this.Z[i]) / k; if (h <= 0) return;
    if (h >= 1) { this.Z[i] = z; this.X[i] = nx; this.Y[i] = ny; this.N[i] = nz; this.id[i] = id; return; }
    this.Z[i] += (z - this.Z[i]) * h + k * h * (1 - h); this.X[i] += (nx - this.X[i]) * h; this.Y[i] += (ny - this.Y[i]) * h; this.N[i] += (nz - this.N[i]) * h; if (h > 0.5) this.id[i] = id;
  }
  // A limb: two round ends with a smooth taper. fr is the frame used to paint it.
  cap(g, mat, a3, b3, ra, rb, fr, k = 4) {
    const a = this.P(a3), b = this.P(b3), S = this.s; ra *= S; rb *= S; k *= S; const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], L = Math.hypot(dx, dy, dz) || 0.001, ux = dx / L, uy = dy / L, uz = dz / L, q2 = ux * ux + uy * uy, axy = Math.sqrt(q2);
    const id = this.prims.push({ mat, fr }) - 1, R = Math.max(ra, rb), [x0, y0, x1, y1] = this.grow(Math.min(a[0] - ra, b[0] - rb), Math.min(a[1] - ra, b[1] - rb), Math.max(a[0] + ra, b[0] + rb), Math.max(a[1] + ra, b[1] + rb));
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const px = x + 0.5 - a[0], py = y + 0.5 - a[1]; let s;
      if (axy < 0.08) s = uz > 0 ? L : 0;
      else { const s0 = (px * ux + py * uy) / q2, ex = px - ux * s0, ey = py - uy * s0, d2 = ex * ex + ey * ey; if (d2 > R * R) continue; const r0 = ra + (rb - ra) * clamp(s0 / L, 0, 1), h = r0 * r0 - d2; s = clamp(s0 + (h > 0 ? Math.sqrt(h) / axy * uz : 0), 0, L); }
      const ex = px - ux * s, ey = py - uy * s, r = ra + (rb - ra) * s / L, q = r * r - ex * ex - ey * ey; if (q <= 0) continue;
      const e = Math.sqrt(q); this.emit(y * this.w + x, a[2] + uz * s + e, ex / r, ey / r, e / r, id, g, k);
    }
  }
  // A stretched ball. ax: three unit directions, r: radius along each.
  ell(g, mat, c3, ax, r, fr, k = 4) {
    const c = this.P(c3), S = this.s, A = ax.map(v => [v[0], -v[1], v[2]]), R = r.map(v => v * S); k *= S;
    const bx = Math.hypot(A[0][0] * R[0], A[1][0] * R[1], A[2][0] * R[2]), by = Math.hypot(A[0][1] * R[0], A[1][1] * R[1], A[2][1] * R[2]), id = this.prims.push({ mat, fr }) - 1;
    const [x0, y0, x1, y1] = this.grow(c[0] - bx, c[1] - by, c[0] + bx, c[1] + by), d = [A[0][2] / R[0], A[1][2] / R[1], A[2][2] / R[2]], qa = d[0] * d[0] + d[1] * d[1] + d[2] * d[2];
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const px = x + 0.5 - c[0], py = y + 0.5 - c[1], o0 = (px * A[0][0] + py * A[0][1]) / R[0], o1 = (px * A[1][0] + py * A[1][1]) / R[1], o2 = (px * A[2][0] + py * A[2][1]) / R[2];
      const qb = o0 * d[0] + o1 * d[1] + o2 * d[2], di = qb * qb - qa * (o0 * o0 + o1 * o1 + o2 * o2 - 1); if (di <= 0) continue;
      const t = (-qb + Math.sqrt(di)) / qa, l0 = (o0 + t * d[0]) / R[0], l1 = (o1 + t * d[1]) / R[1], l2 = (o2 + t * d[2]) / R[2];
      const nx = l0 * A[0][0] + l1 * A[1][0] + l2 * A[2][0], ny = l0 * A[0][1] + l1 * A[1][1] + l2 * A[2][1], nz = l0 * A[0][2] + l1 * A[1][2] + l2 * A[2][2], n = Math.hypot(nx, ny, nz);
      this.emit(y * this.w + x, c[2] + t, nx / n, ny / n, nz / n, id, g, k);
    }
  }
  // Gives every pixel one of a few flat colours, then draws the ink lines. flip mirrors the result. pen: how thick the lines are
  shade(flip, light, pen = 1) {
    const { w, h, Z, X, Y, N, id, px, prims, s, mt, g } = this, m = flip ? -1 : 1, K = V.norm([-0.5 * m, -0.7, 0.52]), RM = V.norm([0.9 * m, -0.3, -0.12]), rim = light.rim, x0 = Math.max(1, this.x0 - 1), x1 = Math.min(w - 2, this.x1 + 1), y0 = Math.max(1, this.y0 - 1), y1 = Math.min(h - 2, this.y1 + 1), np = this.np, B = [0, 0]; // B: bumps, set by the materials
    const T1 = 0.2, T2 = 0.47, T3 = 0.93, soft = 0.02;
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const i = y * w + x; if (id[i] < 0) continue; const o = y * w + (flip ? w - 1 - x : x), p = prims[id[i]], z = Z[i]; let nx = X[i], ny = Y[i], nz = N[i];
      const f = p.fr, wx = (x + 0.5 - this.ox) / s - f.o[0], wy = -(y + 0.5 - this.oy) / s - f.o[1], wz = z / s - f.o[2];
      const lf = wx * f.F[0] + wy * f.F[1] + wz * f.F[2], lu = wx * f.U[0] + wy * f.U[1] + wz * f.U[2], ls = wx * f.S[0] + wy * f.S[1] + wz * f.S[2];
      B[0] = B[1] = 0; const col = p.mat(lf, lu, ls, B), num = typeof col === 'number'; mt[i] = num ? -1 : col.n; if (np) np[o] = (255 << 24 | (num ? 0 : (col.skin ? 128 : 0) + Math.min(127, col.gloss * 127 | 0)) << 16 | (ny * 127 + 128 & 255) << 8 | (nx * m * 127 + 128 & 255)) >>> 0; if (num) { px[o] = col; continue; }
      if (B[0] || B[1]) { nx += (f.U[0] * B[0] + f.S[0] * B[1]) * 0.7; ny -= (f.U[1] * B[0] + f.S[1] * B[1]) * 0.7; nz += (f.U[2] * B[0] + f.S[2] * B[1]) * 0.7; const l = 1 / (Math.sqrt(nx * nx + ny * ny + nz * nz) || 1); nx *= l; ny *= l; nz *= l; }
      const lam = nx * K[0] + ny * K[1] + nz * K[2]; let v = 0.34 + lam * 0.62;
      if (lam > 0) for (let q = 1; q <= 4; q++) { const d = q * 3 * s, j = Math.round(y + K[1] * d) * w + Math.round(x + K[0] * d); if (j > 0 && j < id.length && id[j] >= 0) { const over = Z[j] - (z + K[2] * d); if (over > 2 * s && over < 30 * s) { v = Math.min(v, 0.36); break; } } } // a hard shadow from another part of the body
      if (col.gloss > 0.3 && nx * K[0] * 0.55 + ny * K[1] * 0.55 + nz * 0.84 > 0.975) v = 1.2;
      let c = v < T1 ? col[0] : v < T2 ? col[1] : v < T3 ? col[2] : col[3];
      if (v > T1 - soft && v < T1 + soft) c = lerpC(col[0], col[1], (v - T1 + soft) / soft / 2); else if (v > T2 - soft && v < T2 + soft) c = lerpC(col[1], col[2], (v - T2 + soft) / soft / 2); else if (v > T3 - soft && v < T3 + soft) c = lerpC(col[2], col[3], (v - T3 + soft) / soft / 2);
      if ((1 - nz) * Math.max(0, nx * RM[0] + ny * RM[1] + nz * RM[2] + 0.1) > 0.5) c = blend(c, rim, 0.6); // light from behind, as one clean shape
      px[o] = c;
    }
    // ink: a stamp of soft-edged dots along every edge. Outside the body it is thick, inside it is thin
    const ink = light.line & 0xffffff, dot = r => { const R = Math.ceil(r + 0.5), L = []; for (let b = -R; b <= R; b++) for (let a = -R; a <= R; a++) { const q = clamp(r + 0.5 - Math.hypot(a, b), 0, 1); if (q > 0) L.push([a, b, q]); } return L; }, big = dot(1.15 * HD * pen), thin = dot(0.5 * HD * pen), fold = dot(0.28 * HD * pen), lines = this.lines; lines.length = 0;
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const i = y * w + x; if (id[i] < 0) continue; const z = Z[i], a = i + 1, b = i + w; let e = 0;
      if (id[i - 1] < 0 || id[a] < 0 || id[i - w] < 0 || id[b] < 0) e = 3;
      else { let d = 0; for (const j of [i - 1, a, i - w, b]) { const q = Z[j] - z; if (q > d) d = q; if (q > 1.6 * s && g[j] !== g[i]) d = 99 * s; } if (d > 4.6 * s) e = 2; else if (mt[i] > 0 && (mt[a] > 0 && mt[a] !== mt[i] || mt[b] > 0 && mt[b] !== mt[i])) e = 1; }
      if (e) lines.push(x, y, e);
    }
    for (let n = 0; n < lines.length; n += 3) { const x = lines[n], y = lines[n + 1], e = lines[n + 2]; for (const [a, b, q] of e === 3 ? big : e === 2 ? thin : fold) {
      const X2 = x + a, Y2 = y + b; if (X2 < 0 || Y2 < 0 || X2 >= w || Y2 >= h) continue; const i = Y2 * w + X2, o = Y2 * w + (flip ? w - 1 - X2 : X2);
      if (id[i] < 0) { if (e === 3) { const A = px[o] >>> 24, Q = q * 255 | 0; if (Q > A) { px[o] = (Q << 24 | ink) >>> 0; if (np && Q > 127) np[o] = 0xff008080; } } }
      else if (e !== 3 || a * a + b * b < 2) px[o] = q >= 1 ? light.line : lerpC(px[o], light.line, q);
    } }
    if (np) this.nx.putImageData(this.ni, 0, 0); this.cx.putImageData(this.img, 0, 0); return this.cv;
  }
}
const blend = (a, c, q) => (255 << 24 | ((a >> 16 & 255) + (c[2] - (a >> 16 & 255)) * q) << 16 | ((a >> 8 & 255) + (c[1] - (a >> 8 & 255)) * q) << 8 | ((a & 255) + (c[0] - (a & 255)) * q)) >>> 0;

// ---------- what each fighter wears. Materials receive a point: f forward, u along the bone, s to the near side ----------
const folds = (u, a, B, k = 1) => { const e = Math.sin(u * 0.17 + a * 0.36 + 0.6), g2 = Math.sin(u * 0.33 - a * 0.3 + 2); B[0] = (e * e * e * 0.34 + (u > 34 || u < 12 ? g2 * 0.2 : 0)) * k; };
function makeFace(o) { // eyes, brows and mouth, in units of the head's radius
  const white = flat('#f4f0ec'), ink = flat('#1c1018'), iris = flat(o.iris), lip = ramp(o.lip), teeth = flat('#fff8ee'), brow = flat(o.brow);
  return (f, u, s, mood) => {
    if (f < 0.35) return null; const a = Math.abs(s), hurt = mood === 'hurt', yell = mood === 'yell', eu = u - 0.02, es = (a - 0.4) / 0.2;
    if (es * es < 1) { const top = 0.12 * Math.sqrt(1 - es * es); if (hurt) { if (Math.abs(eu + a * 0.12) < 0.05) return ink; } else if (eu < top + 0.05 && eu > -top * 0.8) { if (eu > top - 0.025) return ink; const q = (a - 0.4 + (s > 0 ? -0.04 : 0.02)) / 0.085; return q * q < 1 ? (q * q < 0.25 ? ink : iris) : white; } }
    const by = u - 0.27 + (o.calm ? (a - 0.42) * (a - 0.42) * 1.2 : (0.6 - a) * (yell ? 0.45 : 0.28)); if (a > 0.14 && a < 0.68 && Math.abs(by) < (o.thick || 0.065)) return brow;
    if (yell) { const m = s * s / 0.075 + (u + 0.56) * (u + 0.56) / 0.026; if (m < 1) return u > -0.49 ? teeth : flat('#5c1420'); if (m < 1.5) return lip; }
    else if (hurt) { if (a < 0.24 && Math.abs(u + 0.55) < 0.085) return Math.abs(u + 0.55) < 0.05 ? teeth : ink; }
    else { if (a < 0.25 && Math.abs(u + 0.53 - a * a * 0.6) < 0.022) return ink; if (a < 0.2 && u > -0.65 && u < -0.47) return lip; }
    return null;
  };
}
function outfit(c, alt) { // builds the materials for one fighter, in its normal or second colours
  const L = { ...LOOK[c.head], ...(alt ? LOOK[c.head].alt : {}) }, skin = Object.assign(ramp(L.skin, 0.16), { skin: 1 }), A = ramp(L.a), A2 = ramp(L.a2), P = ramp(L.p), P2 = ramp(L.p2), T = ramp(L.trim), M = ramp(L.metal, 0.6), hair = ramp(L.hair, 0.2), glow = flat(L.glow), glow2 = flat(L.glow2), K = {}, id = c.head;
  const face = makeFace(L.face); K.mood = ''; K.skin = () => skin; K.hair = (f, u, s, B) => { B[0] = Math.sin(s * 3 + f * 2) * 0.25; return hair; }; K.cloth = (f, u, s, B) => { B[0] = Math.sin(u * 0.6) * 0.2; return T; }; K.metal = () => M; K.glow = () => glow;
  if (id === 'kaito') {
    K.torso = (f, u, s, B) => {
      if (u > 3 && u < 11) { B[0] = u > 9.5 ? 0.5 : u < 4.5 ? -0.5 : 0; return T; } if (u <= 3) { folds(s, f, B); return P; }
      const c0 = s - 1.5, hw = (u - 25) * 0.4; if (f > 0 && u > 25) { if (Math.abs(c0) < hw) return skin; if (Math.abs(c0) < hw + 3.4) { B[1] = c0 > 0 ? -0.35 : 0.35; return A2; } }
      if (f > 0 && u <= 25 && Math.abs(c0 + (25 - u) * 0.45) < 1.8) return A2; B[0] = Math.sin(u * 0.45 + s * 0.4) * 0.16 * (u < 34 ? 1 : 0.4); B[1] = Math.sin(s * 0.5 + u * 0.3) * 0.14; return A;
    };
    K.upper = (f, u, s, B) => u < 11 + Math.sin(f * 1.7 + s) * 1.8 ? (B[0] = Math.sin(u * 0.8) * 0.2, A) : skin;
    K.fore = (f, u, s, B) => u > 12 ? (B[0] = Math.sin((u + f * 0.4) * 1.5) * 0.4, P) : skin; K.fist = (f, u, s) => u < 3 ? P : skin;
    K.thigh = (f, u, s, B) => { folds(u, f, B, 1.1); return P; }; K.shin = (f, u, s, B) => { if (u > 38) return skin; folds(u, f, B, 1.3); return u > 36 ? P2 : P; }; K.foot = K.skin; K.band = T;
  }
  if (id === 'zara') {
    K.torso = (f, u, s, B) => { if (u < 5) { folds(s, f, B); return u > 2 ? T : P; } if (u < 7) return M; if (u > 33) { if (f > 4 && u > 49 && Math.abs(s) < (u - 49) * 1.1 + 2) return skin; if (u < 35.5) return A2; if (Math.abs(s - 9) < 2.2 && u > 47) return A2; B[1] = Math.sin(s * 0.7 + u * 0.4) * 0.12; return A; } if (f > 0 && Math.abs(s) < 1 && u > 11 && u < 28) { B[1] = 0.3; } return skin; };
    K.upper = (f, u) => u > 14 && u < 18 ? M : skin; K.fore = (f, u, s, B) => u > 13 ? (B[0] = Math.sin(u * 1.4) * 0.35, A) : skin; K.fist = (f, u) => u < 2.5 ? A : skin;
    K.thigh = (f, u, s, B) => { folds(u, f, B, 0.9); return s > 6.5 && Math.abs(f) < 4 ? T : P; }; K.shin = (f, u, s, B) => { if (u > 39) return u < 41.5 ? M : skin; folds(u, f, B, 1.2); return s > 6 && Math.abs(f) < 4 ? T : u > 36 ? P2 : P; }; K.foot = K.skin; K.band = ramp(L.band); K.cloth = () => K.band;
  }
  if (id === 'bruno') {
    K.torso = (f, u, s, B) => { if (u < 13) { if (f > 5 && Math.abs(s) < 9 && u > 1) { const q = Math.hypot(s / 9, (u - 7) / 6); return q < 0.55 ? P : (B[1] = s * 0.05, M); } if (u > 3) return A2; folds(s, f, B); return P; } return skin; };
    K.upper = K.skin; K.fore = (f, u, s, B) => u > 16 && u < 26 ? (B[0] = Math.sin(u * 1.6) * 0.3, T) : skin; K.fist = K.skin;
    K.thigh = (f, u, s) => u > 26 ? skin : u > 22.5 ? M : s > 9 && Math.abs(f) < 5 ? M : P; K.knee = (f, u, s, B) => { B[0] = Math.sin(u) * 0.2; return A2; }; K.shin = (f, u, s, B) => { if (u < 8) return A2; if (u < 11) return M; if (f > 3 && Math.abs(s) < 3.4) return Math.floor(u / 2.2) % 2 ? T : A; return A; }; K.foot = (f, u) => A;
  }
  if (id === 'volt') {
    const dark = ramp('#23242f'); K.torso = (f, u, s, B) => { if (u > 2 && u < 8) return f > 6 && Math.abs(s) < 4.5 ? M : A2; if (u <= 2) return P; const c0 = Math.abs(s - 1); if (f > 0 && c0 < 5.2) { const z = u > 40 ? s - 1 + (u - 46) * 0.5 : s - 1 - (u - 34) * 0.5; if (u > 26 && u < 52 && Math.abs(z) < 1.5) return glow; return dark; } if (f > 0 && c0 < 6.8) return glow; if (u > 40 && u < 42 && c0 < 17) return glow2; if (u < 11) return A2; B[0] = Math.sin(u * 0.5 + s * 0.5) * 0.15; return A; };
    K.upper = (f, u) => u < 7 ? A : u < 9 ? glow2 : skin; K.fore = (f, u, s) => u > 9 ? u < 11 ? glow : Math.abs(f) < 1.2 && s > 0 ? glow2 : T : skin; K.fist = (f, u) => u > 6.5 ? A2 : T;
    K.thigh = (f, u, s, B) => { folds(u, f, B, 0.7); return s > 8 && u > 14 && u < 28 ? P2 : P; }; K.knee = K.metal; K.shin = (f, u, s, B) => { if (u > 20) return u < 22.5 ? glow : T; folds(u, f, B, 0.9); return P; }; K.foot = (f, u, s) => u < 0 ? glow : T;
  }
  if (id === 'nyx') { // dark suit, purple sash, wrapped arms and legs
    K.torso = (f, u, s, B) => { if (u > 5 && u < 14) { B[0] = Math.sin(u * 1.5 + s * 0.2) * 0.35; return A2; } if (u <= 5) { folds(s, f, B, 0.6); return P; } const d = s - (u - 34) * 0.62; if (f > 0 && Math.abs(d) < 1.3) return glow2; if (f > 0 && d < 0 && u > 40) { B[1] = 0.2; return P2; } if (u > 53) return A2; B[1] = Math.sin(s * 0.6 + u * 0.3) * 0.12; return A; };
    K.upper = (f, u) => u < 9 ? (u > 7 ? A2 : A) : u > 24 ? P2 : skin; K.fore = (f, u, s, B) => { B[0] = Math.sin((u + f * 0.5) * 1.5) * 0.4; return u > 23 ? A2 : P2; }; K.fist = (f, u) => u < 3 ? P2 : skin;
    K.thigh = (f, u, s, B) => { folds(u, f, B, 0.7); return u > 15 && u < 19 ? A2 : P; }; K.shin = (f, u, s, B) => { if (u > 11) { B[0] = Math.sin((u + f * 0.4) * 1.3) * 0.4; return u > 37 ? A2 : P2; } folds(u, f, B); return P; }; K.foot = () => P; K.cloth = (f, u, s, B) => { B[0] = Math.sin(u * 0.7) * 0.25; return T; };
  }
  if (id === 'ember') { // stage dress in red and gold, hair of real fire
    const flame = ['#ffe880', '#ffb834', '#ff7a20', '#d83418'].map(flat);
    K.torso = (f, u, s, B) => { if (u < 7) return u > 4 ? M : P; if (u > 49 && f > 2 && Math.abs(s) < 5 + (u - 49) * 1.1) return skin; if (u > 47 && u < 49.5) return M; if (f > 0 && Math.abs(Math.abs(s) - 5 - Math.max(0, 28 - u) * 0.12) < 0.9 && u < 44) return M; if (f > 5 && Math.abs(s) < 1.5 && u > 10 && u < 40) return Math.floor(u / 3) % 2 ? A2 : A; B[1] = Math.sin(s * 0.7) * 0.14; return A; };
    K.upper = (f, u) => u > 13 && u < 16.5 ? M : skin; K.fore = (f, u, s, B) => u > 8 ? u < 10.5 ? M : (B[0] = Math.sin(u * 0.8) * 0.15, A) : skin; K.fist = (f, u) => u < 5 ? A : skin;
    K.thigh = (f, u, s, B) => { folds(u, f, B, 0.9); return s > 5 && Math.abs(f) < 5 ? A2 : P; }; K.shin = (f, u, s, B) => { folds(u, f, B, 1.1); const e = u + Math.sin(f * 0.9 + s) * 3; return e > 34 ? flame[1] : e > 28 ? flame[2] : e > 23 ? P2 : P; }; K.foot = () => A2; K.band = M;
    K.hair = (f, u, s, B) => flame[clamp(3 - Math.floor((u - 3 + Math.sin(f * 0.8 + s * 1.3) * 3) / 7), 0, 3)]; K.cloth = (f, u, s) => flame[Math.abs(s) < 1.2 ? 0 : 2];
  }
  if (id === 'rivet') { // a repair robot: green plates, dark joints, hazard stripes
    const dots = (a, b) => Math.hypot((a % 9 + 9) % 9 - 4.5, (b % 9 + 9) % 9 - 4.5) < 1.1, haz = (a, b) => ((a + b) % 7 + 7) % 7 < 3.5 ? P2 : A2; K.skin = () => A2; K.ear = K.skin;
    K.torso = (f, u, s, B) => { if (u < 6) return M; if (u < 19) { B[0] = Math.sin(u * 1.7) * 0.6; return A2; } const r = Math.hypot(s, u - 41); if (f > 0 && r < 5.4) return r < 3.4 ? glow : glow2; if (f > 0 && r < 7.8) return M; if (u < 23) return haz(s, u); if (f > 0 && Math.abs(Math.abs(s) - 13) < 0.8) return A2; return dots(s + 4, u) ? M : A; };
    K.upper = (f, u, s) => u < 14 ? (u > 11.5 ? P2 : dots(u, s) ? M : A) : Math.abs(f) < 2.4 ? M : A2; K.fore = (f, u, s) => u < 4 ? A2 : u > 19 && u < 26 ? haz(u, f) : Math.abs(f) < 1 && s > 0 ? A2 : A; K.fist = (f, u) => u > 8 ? A2 : M;
    K.thigh = (f, u, s) => u < 9 ? A2 : u > 33 ? M : Math.abs(s) > 9 && Math.abs(f) < 3 ? M : P; K.knee = () => P2; K.shin = (f, u, s) => u < 7 ? A2 : u > 35 ? M : f > 3 && Math.abs(s) < 1 ? A2 : A; K.foot = (f, u) => u < -2 ? A2 : M;
  }
  if (id === 'goh') { // old robe, sash and prayer beads
    K.torso = (f, u, s, B) => { if (u > 4 && u < 14) { B[0] = Math.sin(u * 0.9 + s * 0.15) * 0.3; return A2; } folds(s, f, B, 0.8); if (u <= 4) return P; const d = s - (u - 26) * 0.5; if (f > 0 && u > 46 && Math.abs(s) < (u - 46) * 0.7) return skin; if (f > 0 && Math.abs(d) < 2) return A2; B[0] += Math.sin(u * 0.35 + s * 0.4) * 0.14; return A; };
    K.upper = (f, u, s, B) => { B[0] = Math.sin(u * 0.6 + f * 0.3) * 0.25; return A; }; K.fore = (f, u, s, B) => { const e = u + Math.sin(f * 1.3) * 1.2; if (e < 13) { B[0] = Math.sin(u * 0.7) * 0.25; return e > 11 ? A2 : A; } return u > 25 ? T : skin; }; K.fist = K.skin;
    K.thigh = (f, u, s, B) => { folds(u, f, B, 1.2); return P; }; K.shin = (f, u, s, B) => { if (u > 26) { B[0] = Math.sin((u + f * 0.4) * 1.5) * 0.4; return A; } folds(u, f, B, 1.3); return P; }; K.foot = () => P2; K.bead = () => T;
  }
  if (id === 'ren') { // travelling coat over a light shirt, wide trousers, a katana
    K.torso = (f, u, s, B) => { if (u > 4 && u < 11) { B[0] = u > 9.6 ? 0.5 : u < 5.2 ? -0.5 : 0; return Math.abs(s - 4) < 2.6 && f > 0 ? M : T; } folds(s, f, B, 0.7); if (u <= 4) return P; const c0 = s - 1, hw = 2.4 + Math.max(0, u - 20) * 0.2; if (f > 0 && Math.abs(c0) < hw) { B[1] = c0 * 0.05; return A2; } if (f > 0 && Math.abs(c0) < hw + 1.6) return T; B[0] += Math.sin(u * 0.4 + s * 0.4) * 0.14; return A; };
    K.upper = (f, u, s, B) => { B[0] = Math.sin(u * 0.6 + f * 0.3) * 0.22; return A; }; K.fore = (f, u, s, B) => u < 14 ? u > 12.4 ? T : (B[0] = Math.sin(u * 0.7) * 0.2, A) : (B[0] = Math.sin((u + f * 0.4) * 1.5) * 0.35, P2); K.fist = (f, u) => u < 3 ? P2 : skin;
    K.thigh = (f, u, s, B) => { folds(u, f, B, 1.2); if (Math.abs(f - 5) < 0.8) B[0] = -0.5; return s > 7 && u < 34 && Math.abs(f) < 6 ? A : P; }; K.shin = (f, u, s, B) => { if (u > 37) return P2; folds(u, f, B, 1.3); if (Math.abs(f - 5) < 0.8) B[0] = -0.5; return P; }; K.foot = () => P2;
    const grip = ramp('#2c2440'), steel = ramp(L.metal, 0.75); K.blade = (f, u) => f < -0.2 ? glow : steel; K.grip = (f, u, s, B) => { B[0] = Math.floor(u / 2) % 2 ? 0.5 : -0.3; return grip; }; K.sheath = (f, u) => u < 3 || u > 46 ? M : grip; K.cloth = (f, u, s, B) => { B[0] = Math.sin(s * 3 + f * 2) * 0.25; return hair; };
  }
  if (id === 'sora') { // white sports top, dark trousers with a jade stripe, taped feet
    K.torso = (f, u, s, B) => { if (u > 3 && u < 9) { B[0] = u > 7.8 ? 0.4 : 0; return A2; } if (u <= 3) { folds(s, f, B); return P; } if (u < 24) return skin; if (u < 26.5) return A2; if (f > 3 && u > 48 && Math.abs(s) < (u - 48) * 1.1 + 2) return skin; if (Math.abs(Math.abs(s) - 9 - (u - 40) * 0.2) < 1.3) return A2; if (f > 6 && Math.hypot(s, (u - 38) * 1.1) < 2.6) return T; B[1] = Math.sin(s * 0.7 + u * 0.4) * 0.12; return A; };
    K.upper = (f, u) => u > 20 && u < 23 ? A2 : skin; K.fore = (f, u, s, B) => u > 15 ? (B[0] = Math.sin((u + f * 0.4) * 1.5) * 0.35, A) : skin; K.fist = (f, u) => u < 4 ? A : skin;
    K.thigh = (f, u, s, B) => { folds(u, f, B, 0.9); return s > 5.5 && Math.abs(f) < 4 ? A2 : P; }; K.shin = (f, u, s, B) => { if (u > 31) { B[0] = Math.sin((u + f * 0.4) * 1.5) * 0.4; return u < 32.5 ? A2 : A; } folds(u, f, B, 1.1); return s > 4.5 && Math.abs(f) < 3.4 ? A2 : P; }; K.foot = (f, u, s) => f < 6 ? A : skin; K.cloth = (f, u, s, B) => { B[0] = Math.sin(s * 3 + f * 2) * 0.25; return hair; };
  }
  if (id === 'kaen') { // burnt armour that still glows inside, with a horned mask
    const heat = (a, b) => Math.abs(Math.sin(a * 0.33 + Math.sin(b * 0.5) * 1.7) + Math.sin(b * 0.47 + a * 0.19)), burn = (a, b, X) => { const h = heat(a, b); return h < 0.07 ? glow : h < 0.17 ? glow2 : X; };
    K.torso = (f, u, s, B) => { if (u > 4 && u < 13) { B[0] = Math.sin(u * 1.5 + s * 0.2) * 0.3; return A2; } if (u <= 4) return P; if (f > 0 && Math.abs(s) < 1 && u > 16) { B[0] = -0.5; return A; } if (u > 15 && u < 30 && Math.abs((u % 5) - 2.5) > 2) { B[0] = -0.4; return A; } if (u > 52) return M; B[1] = Math.sin(s * 0.5) * 0.12; return burn(u * 1.1, s * 1.2, A); };
    K.upper = (f, u, s, B) => { if (u < 13) { B[0] = u % 6 < 1 ? -0.6 : 0; return u > 11 ? M : A2; } return burn(u, f * 2, A); }; K.fore = (f, u, s, B) => u < 5 ? A : u < 7 ? M : burn(u * 1.2 + 9, s * 2, A); K.fist = (f, u) => u > 7 ? glow2 : A;
    K.thigh = (f, u, s, B) => { folds(u, f, B, 0.8); return s > 5 && u < 27 ? (B[0] = u % 7 < 1 ? -0.6 : 0, A2) : P; }; K.knee = K.metal; K.shin = (f, u, s, B) => u < 6 ? P : f > 1 ? burn(u * 1.1, s * 2, A) : (B[0] = 0, M); K.foot = (f, u) => u < -2 ? P2 : A;
  }
  if (id === 'morvane') { // a long black coat with a gold edge over old armour
    K.torso = (f, u, s, B) => { if (u > 3 && u < 11) { B[0] = u > 9.6 ? 0.5 : 0; return f > 5 && Math.abs(s) < 5 ? M : T; } if (u <= 3) return P; const c0 = Math.abs(s - 1), hw = 3 + Math.max(0, u - 14) * 0.24; if (f > 0 && c0 < hw) { B[0] = (u % 8) < 1.2 ? -0.6 : 0; return c0 < 1 && u % 8 > 3 && u % 8 < 5 ? M : A2; } if (f > 0 && c0 < hw + 2) return M; B[0] = Math.sin(u * 0.4 + s * 0.4) * 0.14; return A; };
    K.upper = (f, u, s, B) => { if (u < 12) { B[0] = u % 6 < 1 ? -0.7 : 0; return u > 10 ? M : A2; } B[0] = Math.sin(u * 0.6 + f * 0.3) * 0.2; return A; }; K.fore = (f, u, s, B) => u < 9 ? A : u < 11 ? M : (B[0] = u % 6 < 1 ? -0.6 : 0, A2); K.fist = (f, u) => u > 9 ? M : A2;
    K.thigh = (f, u, s, B) => { folds(u, f, B, 1); return s > 3 && Math.abs(f - 1) < 7 ? A : P; }; K.knee = () => M; K.shin = (f, u, s, B) => { if (u < 8) return P; if (u < 10.5) return M; B[0] = u % 9 < 1 ? -0.5 : 0; return A2; }; K.foot = (f, u) => u < -2 ? P2 : A2; K.cloth = (f, u, s, B) => { B[0] = Math.sin(u * 0.7) * 0.25; return T; };
  }
  K.head = (f, u, s, B, r) => {
    const F = f / 14, U = u / 14, Q = s / 14;
    if (id === 'nyx') { // hood, metal plate and a mask over the mouth
      if (F > 0.45 && U > 0.27 && U < 0.52 && Math.abs(Q) < 0.42) return M; if (F > 0.18 && U > -0.14 && U < 0.42 + 0.08 * Math.cos(Q * 4)) return face(F, U, Q, K.mood) || skin; if (U <= -0.14 && F > -0.1) { B[0] = Math.sin(U * 16) * 0.2; return U > -0.2 ? A2 : T; } return A;
    }
    if (id === 'morvane') { if (U > 0.4 + Q * Q * 0.1 || F < 0.02 - U * 0.1 && U > -0.5) return K.hair(f, u, s, B); if (U < -0.62 && F > 0.1 || U < -0.3 && F < 0.3) return K.hair(f, u, s, B); return F > 0.2 && face(F, U, Q, K.mood) || skin; }
    if (id === 'ren' || id === 'sora') { if (U > (id === 'ren' ? 0.46 : 0.4) + Q * Q * 0.12 || F < 0.02 - U * 0.1 && U > -0.45 && !(F > -0.28 && U < 0.1)) return K.hair(f, u, s, B); return F > 0.2 && face(F, U, Q, K.mood) || skin; }
    if (id === 'kaen') { // bone mask: slanted burning eyes and a row of teeth
      const a = Math.abs(Q), ey = U - 0.05 - (a - 0.4) * 0.45; if (F < 0.12 || U > 0.66) return U > 0.1 ? K.hair(f, u, s, B) : A2; if (a > 0.17 && a < 0.62 && Math.abs(ey) < 0.1) return K.mood === 'hurt' && Math.abs(ey) > 0.04 ? flat('#2a0c10') : Math.abs(ey) < 0.05 ? glow : glow2; if (a > 0.1 && a < 0.7 && Math.abs(ey) < 0.17) return flat('#1c0a10');
      if (U < -0.4 && U > -0.74 && a < 0.42) return U > (K.mood === 'yell' ? -0.5 : -0.55) + Math.abs((a * 9) % 1 - 0.5) * 0.12 || U < -0.68 ? K.bone : K.mood === 'yell' ? glow2 : flat('#1c0a10'); if (a < 0.07 && U > 0.2 || a > 0.45 && U < -0.05 && U > -0.34 && Math.abs(a - 0.62 - U * 0.5) < 0.06) return A2; if (a < 0.07 && U < -0.1 && U > -0.26) B[0] = -0.4; return K.bone;
    }
    if (id === 'rivet') { // one glowing visor and a speaker grille
      const a = Math.abs(Q); if (F > 0.1 && U > -0.1 && U < 0.24) return U < -0.05 || U > 0.19 ? A2 : K.mood === 'hurt' ? (Math.floor(U * 40) & 1 ? glow2 : flat('#3a1810')) : a < 0.16 + (K.mood === 'yell' ? 0.5 : 0) || a > 0.3 && a < 0.55 ? glow : flat('#4c6420'); if (F > 0.25 && U < -0.36 && a < 0.44) return Math.floor(Q * 11 + 20) % 2 ? A2 : M; if (a < 0.1 && U > 0.24) return P2; if (U < -0.2 && F < 0.2) return A2; return A;
    }
    if (id === 'goh') { if (F < -0.05 && U > -0.5 && U < 0.22) return K.hair(f, u, s, B); if (F > 0.3 && U > 0.44 && U < 0.72 && Math.abs(Math.sin(U * 24)) < 0.22) B[0] = -0.4; return F > 0.2 && face(F, U, Q, K.mood) || skin; }
    if (id === 'bruno') { // wrestling mask with a flame around the eyes
      const a = Math.abs(Q); if (F > 0.3 && U < -0.36 && U > -0.86 && a < 0.36) { const m = face(F, U, Q, K.mood); return m && U < -0.3 ? m : skin; }
      const ey = U - 0.04, es = (a - 0.42) / 0.25; if (F > 0.3 && es * es + ey * ey / 0.026 < 1) { if (K.mood === 'hurt') return Math.abs(ey + a * 0.1) < 0.045 ? flat('#1c1018') : skin; if (ey > 0.1 - (0.6 - a) * 0.25) return flat('#1c1018'); return Math.abs(a - 0.4) < 0.08 && Math.abs(ey) < 0.09 ? flat('#1c1018') : flat('#ffffff'); }
      if (F > 0.1 && es * es * 0.42 + (ey - 0.03) * (ey - 0.03) / 0.075 < 1) return M; if (Math.abs(Q) < 0.1 + Math.max(0, U - 0.2) * 0.22 && U > 0.12) return M; if (F < 0.1 && F > -0.5 && Math.abs(U - 0.05 - Math.sin(F * 9) * 0.14) < 0.1) return M; if (F < -0.55 && a < 0.12) return Math.floor(U * 7) & 1 ? T : A; return P;
    }
    if (id === 'volt') { if (U > 0.62 - Math.max(0, F) * 0.12) return (F * 7 & 1) && a2(Q) > 0.3 ? A2 : hairShort; if (U > -0.12 && U < 0.12 && F < 0.45) return A2; if (F < 0.05 && U > 0.05) return hairShort; }
    else { const hl = id === 'kaito' ? 0.4 : 0.34; if (U > hl - 0.02 && U < hl + 0.27) { B[0] = (U - hl - 0.12) * 2; return K.band; } if (U >= hl + 0.27 || F < 0.02 - U * 0.1 && U > -0.45 && !(F > -0.28 && U < 0.1)) return K.hair(f, u, s, B); }
    return F > 0.2 && face(F, U, Q, K.mood) || skin;
  };
  const a2 = Math.abs, hairShort = ramp(L.stubble || L.hair); K.ear = K.skin; K.bone = ramp('#ece0c8'); K.horn = (f, u) => u > 9 ? ramp3 : A2; const ramp3 = ramp('#3a2026'); K.L = L; return K;
}
const LOOK = {
  kaito: { skin: '#d9925c', a: '#1d6f88', a2: '#e9ecf4', p: '#d3d9e8', p2: '#8f9bbd', trim: '#e2571c', metal: '#d8a030', hair: '#2b2338', glow: '#7ff4ff', glow2: '#2bb4d8', face: { iris: '#5c3418', lip: '#b8644a', brow: '#1c1420', thick: 0.08 }, alt: { a: '#a3222e', p: '#3d4258', p2: '#272a3c', trim: '#e8e4d8' } },
  zara: { skin: '#94502e', a: '#f0ac1e', a2: '#e0405c', p: '#1f9058', p2: '#f0c838', trim: '#f4ecd8', metal: '#f0bc3c', hair: '#52241e', band: '#e0357c', glow: '#ffe070', glow2: '#ffb020', face: { iris: '#6c3a10', lip: '#c04858', brow: '#241014', calm: 1, thick: 0.05 }, alt: { a: '#27a4d4', a2: '#f4f0ff', p: '#7434b0', p2: '#f08cc0', band: '#f08020' } },
  bruno: { skin: '#dc9c78', a: '#2a2838', a2: '#1c1a28', p: '#c4202c', trim: '#eceaf0', metal: '#eeb02c', p2: '#7c1420', hair: '#c4202c', glow: '#ffd060', glow2: '#ff8030', face: { iris: '#30201c', lip: '#b05c50', brow: '#301820' }, alt: { p: '#5c2ca8', metal: '#c8d4e4', a: '#e8e8f4', trim: '#24202c' } },
  volt: { skin: '#e4a888', a: '#5a2ea0', a2: '#2c2638', p: '#30354c', p2: '#50587c', trim: '#1f86b8', metal: '#aebccc', hair: '#22bce8', stubble: '#5e4a50', glow: '#7cf4ff', glow2: '#e8ff50', face: { iris: '#2090c0', lip: '#b8685c', brow: '#1a80a0' }, alt: { a: '#1c7a4c', trim: '#c0286c', hair: '#ff5ca0', glow: '#ff9ccc', glow2: '#fff27c' } },
  nyx: { skin: '#cf9070', a: '#332a56', a2: '#7a34c8', p: '#28203f', p2: '#51437c', trim: '#a648f4', metal: '#bcc6da', hair: '#181224', glow: '#dcb0ff', glow2: '#9a50f0', face: { iris: '#7a38d8', lip: '#a05848', brow: '#181020', calm: 1, thick: 0.05 }, alt: { a: '#5c1828', a2: '#c8402c', p: '#30161e', p2: '#74404a', trim: '#ece2cc', glow2: '#ff7850' } },
  ember: { skin: '#e2aa88', a: '#a81e30', a2: '#f2a434', p: '#4c1c34', p2: '#c83c20', trim: '#ffb030', metal: '#f2c050', hair: '#ff6a1c', glow: '#ffd870', glow2: '#ff6a20', face: { iris: '#c05010', lip: '#b82c38', brow: '#702010', calm: 1, thick: 0.05 }, alt: { a: '#20408c', a2: '#f4e8c0', p: '#1c2048', p2: '#5c2c80' } },
  rivet: { skin: '#8a949c', a: '#86a83a', a2: '#383c48', p: '#69727e', p2: '#f0ac20', trim: '#e8a820', metal: '#bcc4cc', hair: '#383c48', glow: '#e0ff70', glow2: '#ff8a34', face: { iris: '#000000', lip: '#000000', brow: '#000000' }, alt: { a: '#c05a2c', p: '#5c5450', p2: '#e8e4d8', glow: '#80f0ff' } },
  goh: { skin: '#dca67c', a: '#ece2c8', a2: '#9a5c2a', p: '#76543c', p2: '#46301f', trim: '#c4402c', metal: '#c89038', hair: '#f2f2f6', glow: '#ffe8a0', glow2: '#e8b45c', face: { iris: '#4c3420', lip: '#b87058', brow: '#ffffff', thick: 0.1, calm: 1 }, alt: { a: '#48566e', a2: '#d8b04c', p: '#2c3040', trim: '#48a070' } },
  ren: { skin: '#dfa884', a: '#3f5fa8', a2: '#e6e8f0', p: '#3b3e52', p2: '#2a2c3c', trim: '#c8b468', metal: '#e4eaf6', hair: '#2a2c3e', glow: '#c4ceff', glow2: '#7c8cff', face: { iris: '#5060e0', lip: '#b06c5c', brow: '#1c1c2a', calm: 1, thick: 0.065 }, alt: { a: '#8c2434', a2: '#28242e', p: '#c8c4b8', p2: '#6c6458', hair: '#d8d4d0', trim: '#e8e4d8' } },
  sora: { skin: '#c98e66', a: '#eef2f6', a2: '#16a868', p: '#2c3444', p2: '#1c2230', trim: '#f0c040', metal: '#d8e0e8', hair: '#3a2420', glow: '#a8ffd0', glow2: '#38d890', face: { iris: '#208850', lip: '#b85850', brow: '#2a1814', calm: 1, thick: 0.05 }, alt: { a: '#2c3040', a2: '#f08030', p: '#e8e4dc', p2: '#a89c90', hair: '#c88c40', trim: '#80e0ff' } },
  kaen: { skin: '#3a2c30', a: '#4a3c44', a2: '#a01c34', p: '#30282f', p2: '#1e181e', trim: '#d8203c', metal: '#988c94', hair: '#46181f', glow: '#ffd890', glow2: '#ff5a34', face: { iris: '#ff6030', lip: '#803030', brow: '#200c10' }, alt: { a: '#dcd0bc', a2: '#2c4c8c', p: '#585868', p2: '#30303c', trim: '#3870d8', glow: '#c0f4ff', glow2: '#40a0ff', hair: '#2a3c60' } },
};
LOOK.morvane = { skin: '#b9a7a4', a: '#2b2438', a2: '#4b4f66', p: '#26202e', p2: '#17121c', trim: '#8c1c34', metal: '#e0b040', hair: '#e8e4ea', glow: '#ffe28a', glow2: '#e0a030', face: { iris: '#e0a020', lip: '#7c5a60', brow: '#d8d2dc', thick: 0.09 }, alt: { a: '#e4dfd4', a2: '#6c7084', p: '#4c4654', trim: '#2c5c9c', hair: '#1c1826', metal: '#c0c8d8' } };
const SHAPE = { // proportions: arm, leg, chest, hip and waist thickness, shoulder width
  kaito: { arm: 1, leg: 1, chest: 1, waist: 1, hip: 1, sh: 19.5, s: 1, flare: 1 }, zara: { arm: 0.76, leg: 0.98, chest: 0.8, waist: 0.8, hip: 1.04, sh: 15.5, s: 0.97, flare: 1.12, fem: 1 },
  bruno: { arm: 1.42, leg: 1.22, chest: 1.3, waist: 1.3, hip: 1.22, sh: 26, s: 1.08, bare: 1 }, volt: { arm: 0.94, leg: 0.94, chest: 0.95, waist: 0.94, hip: 0.95, sh: 19, s: 1.02 },
  nyx: { arm: 0.78, leg: 0.92, chest: 0.82, waist: 0.8, hip: 0.98, sh: 15.8, s: 0.96, fem: 1 }, ember: { arm: 0.74, leg: 1, chest: 0.8, waist: 0.76, hip: 1.06, sh: 15.4, s: 0.98, flare: 1.35, fem: 1 },
  rivet: { arm: 1.34, leg: 1.26, chest: 1.26, waist: 1.1, hip: 1.1, sh: 26, s: 1.07 }, goh: { arm: 0.96, leg: 1.04, chest: 0.98, waist: 1.12, hip: 1.08, sh: 18.5, s: 0.97, flare: 1.15 },
  ren: { arm: 0.98, leg: 1.02, chest: 0.98, waist: 0.96, hip: 1.02, sh: 19, s: 1.01, flare: 1.42 }, sora: { arm: 0.76, leg: 1.02, chest: 0.8, waist: 0.78, hip: 1.02, sh: 15.6, s: 0.97, flare: 0.98, fem: 1 }, kaen: { arm: 1.06, leg: 1.02, chest: 1.08, waist: 1, hip: 1, sh: 21.5, s: 1.03 }, morvane: { arm: 1.14, leg: 1.08, chest: 1.16, waist: 1.06, hip: 1.04, sh: 23.5, s: 1.13 },
};

// Works out the body in 3D from a pose. Everything is in game units, facing right, with the hip at (0, 0, 0).
function bones(c, pose, spin, roll, st = 0, far = '') { // st: how much the striking limb is stretched for a moment
  const H = SHAPE[c.head], k = H.s, cy = Math.cos(spin), sy = Math.sin(spin), cr = Math.cos(roll), sr = Math.sin(roll);
  const T = v => { const x = v[0] * cy + v[2] * sy, z = -v[0] * sy + v[2] * cy; return [x * cr + v[1] * sr, -x * sr + v[1] * cr, z]; };
  const frame = (o, lean, yaw) => { const a = lean * RAD, p = [Math.cos(a), -Math.sin(a), 0], C = Math.cos(yaw), S = Math.sin(yaw); return { o, U: T([Math.sin(a), Math.cos(a), 0]), F: T([p[0] * C, p[1] * C, S]), S: T([-p[0] * S, -p[1] * S, C]) }; };
  const at = (f, u, fw, s) => V.add(V.add(V.add(f.o, f.U, u * k), f.F, fw * k), f.S, s * k);
  const tw = clamp((pose[4] - pose[2]) * 0.006, -0.62, 0.62), hw = clamp((pose[8] - pose[6]) * 0.004, -0.42, 0.42);
  const pel = frame([0, 0, 0], pose[0] * 0.45, 0.8 + hw), mid = at(pel, 20, 0, 0), chest = frame([0, 0, 0], pose[0], 0.98 + tw); chest.o = V.add(mid, chest.U, -20 * k);
  const dir = (a, out, side) => { a *= RAD; const c0 = Math.cos(out), s0 = Math.sin(out) * side, q = 0.12; return T([Math.sin(a) * Math.cos(q) * c0 - Math.sin(q) * s0, -Math.cos(a) * c0, Math.sin(a) * Math.sin(q) * c0 + Math.cos(q) * s0]); };
  const limb = (a, d, len) => { const F0 = Math.abs(d[2]) > 0.9 ? [1, 0, 0] : V.norm(V.cross(T([0, 0, 1]), d)), S = V.cross(d, F0); const F = F0; return { a, b: V.add(a, d, len * k), fr: { o: a, U: d, F, S: S[2] < 0 ? S.map(v => -v) : S } }; };
  const B = { H, k, pel, chest, at, T };
  const arm = (i, side) => { const sh = at(chest, 51, 0, side * H.sh), flex = clamp(Math.abs(pose[i + 1] - pose[i]) / 90, 0, 1), z = 1 + (far === 'w' || far === (side > 0 ? 'n' : 'f') ? st : 0), up = limb(sh, dir(pose[i], 0.1 + 0.26 * flex, side), 31 * z), fo = limb(up.b, dir(pose[i + 1], -0.34 * flex, side), 29 * z); return { up, fo, sh }; };
  const leg = (i, side) => { const h = at(pel, 0, 0, side * 9 * H.hip), z = 1 + (far === (side > 0 ? 'N' : 'F') ? st * 0.7 : 0), up = limb(h, dir(pose[i], 0.1, side), 46 * z), lo = limb(up.b, dir(pose[i + 1], 0.02, side), 45 * z); return { up, lo, h, shin: pose[i + 1] }; };
  B.aN = arm(2, 1); B.aF = arm(4, -1); B.lN = leg(6, 1); B.lF = leg(8, -1);
  const neck = at(chest, 57, 1, 0), tilt = pose[1] * 0.75 + pose[0] * 0.25; B.head = frame([0, 0, 0], tilt, 0.78 + tw * 0.25); B.neck = neck; B.head.o = V.add(V.add(neck, B.head.U, 17 * k), B.head.F, 3 * k); B.dir = dir; return B;
}

function drawBody(ra, c, K, B, opt) {
  const { H, k, pel, chest, at, head } = B, id = c.head, E = (g, m, fr, u, f, s, rf, ru, rs, kk) => ra.ell(g, m, at(fr, u, f, s), [fr.F, fr.U, fr.S], [rf * k, ru * k, rs * k], { ...fr, o: fr.o }, kk);
  const ch = H.chest, wa = H.waist, hp = H.hip;
  if (!opt.bust) for (const [g, L, side] of [[1, B.lF, -1], [2, B.lN, 1]]) { // legs
    const q = H.leg, t = L.up, l = L.lo, f = l.fr, fl = H.flare;
    ra.cap(g, K.thigh, t.a, V.add(t.a, t.fr.U, 24 * k), 13.5 * q * k, 12.2 * q * k, t.fr); ra.cap(g, K.thigh, V.add(t.a, t.fr.U, 22 * k), t.b, 12 * q * k, (fl ? 9.8 : 8.6) * q * k, t.fr);
    ra.cap(g, K.thigh, V.add(V.add(t.a, t.fr.U, 12 * k), t.fr.F, 5 * q * k), V.add(V.add(t.a, t.fr.U, 32 * k), t.fr.F, 3 * q * k), 9 * q * k, 7 * q * k, t.fr);
    if (fl) { ra.cap(g, K.shin, l.a, V.add(l.a, f.U, 38 * k), 9 * q * k, 10.6 * q * fl * k, f, 3); ra.cap(g, K.shin, V.add(l.a, f.U, 34 * k), l.b, 5.4 * q * k, 4.6 * q * k, f, 1); }
    else { ra.cap(g, K.shin, l.a, l.b, 8 * q * k, 6 * q * k, f); ra.cap(g, K.shin, V.add(V.add(l.a, f.U, 9 * k), f.F, -4 * q * k), V.add(V.add(l.a, f.U, 24 * k), f.F, -2 * q * k), 7.6 * q * k, 5 * q * k, f); }
    if (K.knee) E(g, K.knee, { ...f, o: V.add(l.a, f.F, 3.5 * q * k) }, 0, 0, 0, 7 * q, 8 * q, 7.4 * q, 2);
    const flatFoot = opt.floor !== undefined && l.b[1] - 8 * k < opt.floor + 6, toe = flatFoot ? 90 : L.shin + 86, d = B.dir(toe, 0.22, side), up = V.norm(V.cross(V.cross(d, f.U.map(v => -v)), d)), boot = id === 'rivet' ? 1.5 : id === 'bruno' || id === 'volt' ? 1.22 : id === 'kaen' || id === 'morvane' ? 1.2 : id === 'goh' || id === 'nyx' || id === 'ember' || id === 'ren' ? 1.06 : 1, fr = { o: V.add(l.b, up, -3 * k), F: d, U: up, S: V.cross(d, up) };
    const heel = V.add(V.add(l.b, d, -3 * k), up, -3 * k), ball = V.add(V.add(l.b, d, 13 * k), up, -4.4 * k); ra.cap(g, K.foot, heel, ball, 5 * boot * k, 4.2 * boot * k, fr, 3); ra.cap(g, K.foot, l.b, ball, 4.8 * boot * k, 3.6 * boot * k, fr, 3);
    if (boot === 1) for (let i = -1; i <= 1; i++) ra.cap(g, K.foot, V.add(ball, fr.S, i * 2.6 * k), V.add(V.add(ball, d, 4.5 * k), fr.S, i * 2.8 * k), 2 * k, 1.6 * k, fr, 0.6); else ra.cap(g, K.foot, ball, V.add(ball, d, 4 * k), 5 * k, 4.4 * k, fr, 2);
  }
  // body
  const g = 3, t = K.torso; E(g, t, pel, 2, -1, 0, 12.5 * hp, 12, 15.5 * hp); ra.cap(g, t, at(pel, 8, 0, 0), at(chest, 30, 0, 0), 11.5 * wa * k, 12.5 * wa * k, chest, 6);
  E(g, t, chest, 23, 0, 0, 10.6 * wa, 14, 13.6 * wa, 5); E(g, t, chest, 42, -1, 0, 13.6 * ch, 18, 18 * ch, 5);
  for (const s of [-1, 1]) {
    if (H.fem) E(g, t, chest, 42.5, 8.6, s * 6.4, 7.6, 7.4, 7, 3); else E(g, t, chest, 45, 7.6 * ch, s * 8 * ch, 6.8 * ch, 7.8, 9 * ch, 2.2);
    E(g, t, chest, 38, -3, s * 12.5 * ch, 8 * ch, 15, 6.6 * ch, 4); ra.cap(g, t, at(chest, 60, -2, s * 2), at(chest, 53, -2, s * H.sh * 0.8), 5.6 * ch * k, 5.4 * ch * k, chest, 4);
    if (H.bare) { for (let i = 0; i < 3; i++) E(g, t, chest, 17 + i * 7.6, 11.4 * wa, s * 4.4, 3.6, 4, 4.4, 0.9); E(g, t, chest, 24, 6, s * 12, 7, 11, 5, 2); }
  }
  ra.cap(4, K.skin, at(chest, 53, 0, 0), V.add(head.o, head.U, -8 * k), 7.2 * Math.sqrt(H.arm) * k, 6.8 * Math.sqrt(H.arm) * k, chest); if (H.bare) ra.cap(4, K.skin, at(chest, 55, -2, 8), at(chest, 66, -1, 3), 5 * k, 5 * k, chest);
  drawHead3(ra, c, K, B, opt);
  if (K.sheath) { const a = at(pel, 11, 9, 15), b = at(pel, -9, -40, 19), U = V.norm(V.sub(b, a)); if (!opt.bust) ra.cap(9, K.sheath, a, b, 2.9 * k, 2.3 * k, { o: a, U, F: [U[1], -U[0], 0], S: [0, 0, 1] }, 1); }
  if (id === 'morvane') for (const s of [-1, 1]) { E(3, K.upper, chest, 55, -1, s * (H.sh + 1), 11, 7.6, 10.5, 2); ra.cap(3, K.metal, at(chest, 60, 3, s * (H.sh - 6)), at(chest, 57, 3, s * (H.sh + 8)), 2.2 * k, 1.6 * k, chest, 1); } if (id === 'morvane') { ra.cap(3, K.cloth, at(chest, 58, -9, -14), at(chest, 58, -9, 14), 6 * k, 6 * k, chest, 3); }
  if (id === 'kaen') for (const s of [-1, 1]) { E(3, K.upper, chest, 54, -1, s * H.sh, 9.5, 7, 9.5, 2); ra.cap(3, K.horn, at(chest, 57, -2, s * (H.sh + 2)), at(chest, 68, -5, s * (H.sh + 7)), 3.2 * k, 0.7 * k, chest, 1); }
  for (const [g, A, side] of [[6, B.aF, -1], [7, B.aN, 1]]) { // arms
    const q = H.arm, u = A.up, f = A.fo, uf = u.fr, ff = f.fr, w = d => V.add(u.a, uf.U, d * k), y = d => V.add(f.a, ff.U, d * k);
    ra.ell(g, K.upper, V.add(w(1), uf.S, side * 0.5 * k), [uf.F, uf.U, uf.S], [9.6 * q * k, 10.5 * q * k, 9 * q * k], uf, 3); ra.cap(g, K.upper, w(4), u.b, 7.6 * q * k, 6.2 * q * k, uf, 3); ra.cap(g, K.upper, V.add(w(12), uf.F, 3 * q * k), V.add(w(21), uf.F, 2.4 * q * k), 6.4 * q * k, 5.4 * q * k, uf, 2); ra.cap(g, K.upper, V.add(w(9), uf.F, -3 * q * k), V.add(w(20), uf.F, -2.4 * q * k), 5.8 * q * k, 4.8 * q * k, uf, 2);
    ra.cap(g, K.fore, f.a, y(12), 6.2 * q * k, 6.9 * q * k, ff, 3); ra.cap(g, K.fore, y(10), f.b, 6.8 * q * k, 4.3 * q * k, ff, 3);
    const z = Math.sqrt(q) * (id === 'volt' ? 1.16 : id === 'rivet' ? 1.2 : 1.04), hf = { o: f.b, U: ff.U, F: ff.F, S: ff.S }, h = (d, fw, s) => V.add(V.add(V.add(f.b, ff.U, d * z * k), ff.F, fw * z * k), ff.S, s * z * k); // fist with fingers
    if (opt.open && opt.open(side)) { ra.ell(g, K.fist, h(4, 0, 0), [ff.F, ff.U, ff.S], [5.6 * z * k, 6 * z * k, 3.6 * z * k], hf, 2); for (let i = 0; i < 4; i++) ra.cap(g, K.fist, h(8, (i - 1.5) * 2.7, 0), h(15 - Math.abs(i - 1.4), (i - 1.5) * 3.6, 1.5), 1.7 * z * k, 1.3 * z * k, hf, 0.5); ra.cap(g, K.fist, h(4, -4, 1), h(9, -8, 2), 1.9 * z * k, 1.5 * z * k, hf, 1); }
    else { ra.ell(g, K.fist, h(5, 0, 0), [ff.F, ff.U, ff.S], [6 * z * k, 6.2 * z * k, 5.4 * z * k], hf, 2); for (let i = 0; i < 4; i++) ra.cap(g, K.fist, h(9.6, (i - 1.5) * 2.9, -2), h(9.2, (i - 1.5) * 2.8, 3.4), 2.1 * z * k, 1.9 * z * k, hf, 0.45); ra.cap(g, K.fist, h(4, -4.4, 4), h(8, -0.6, 5.2), 2 * z * k, 1.8 * z * k, hf, 0.6); }
    if (K.blade && side > 0 && !opt.bust && !opt.bare) { // the katana, in line with the forearm and tipped a little forward
      const o = h(5, 1, 1), U = V.norm(V.add(ff.U, ff.F, -0.2)), S = ff.S, F = V.norm(V.cross(S, U)), fr = { o, U, F, S }; ra.cap(10, K.grip, V.add(o, U, -9 * k), V.add(o, U, 9 * k), 2.3 * k, 2.2 * k, fr, 0.6); ra.ell(10, K.metal, V.add(o, U, 10 * k), [F, U, S], [5 * k, 1.4 * k, 4.4 * k], fr, 0.6); ra.cap(10, K.blade, V.add(o, U, 11 * k), V.add(V.add(o, U, 66 * k), F, 3 * k), 2.4 * k, 1.2 * k, fr, 0.6); B.tip = V.add(o, U, 62 * k);
    }
  }
}

function drawHead3(ra, c, K, B, opt) {
  const { k, head: h, at } = B, id = c.head, g = 5, E = (m, u, f, s, rf, ru, rs, kk = 3) => ra.ell(g, m, at(h, u, f, s), [h.F, h.U, h.S], [rf * k, ru * k, rs * k], h, kk), hd = (f, u, s, X) => K.head(f, u, s, X), C = (m, a, b, r0, r1, kk = 1.5) => ra.cap(g, m, at(h, ...a), at(h, ...b), r0 * k, r1 * k, h, kk), fem = B.H.fem, big = B.H.bare;
  E(hd, 3.5, -1, 0, 13.6, 12.6, 11.6); E(hd, -5, 4, 0, 9.2, 10.4, fem ? 7.8 : big ? 10.2 : 9, 4); E(hd, -12.4, 7.6, 0, fem ? 3.6 : 4.8, 3.6, fem ? 3.4 : 5, 4); // skull, jaw, chin
  if (id === 'rivet') { E(hd, 4, 6, 0, 8, 7, 11, 2); C(K.metal, [10, -2, 10], [21, -4, 11], 1.4, 1, 0.5); E(() => K.glow(), 22, -4, 11, 1.9, 1.9, 1.9, 0.5); for (const s of [-1, 1]) E(K.metal, 0, -1, s * 11, 5, 5, 2.4, 0.6); }
  else if (id !== 'bruno') { C(hd, [3, 11.6, 0], [-2.6, 14.4, 0], 1.5, fem ? 2 : 2.6, 2); E(hd, 5.4, 9.4, 0, 3.6, 2, 8.4, 3); } else { C(hd, [2, 11.8, 0], [-2, 13.6, 0], 2.4, 2.8, 2.5); E(hd, 5.6, 9.6, 0, 3.6, 2.4, 9, 3); }
  if (id !== 'bruno' && id !== 'nyx' && id !== 'rivet' && id !== 'kaen') for (const s of [-1, 1]) E(K.ear, -0.5, -2.4, s * 11, 2.6, 4, 1.8, 0.6);
  if (id === 'kaito') { // swept-back spikes and a topknot
    const tuft = [[11, 7, 0, 17, 13, 3], [13, 2, 5, 21, 3, 10], [13, 4, -5, 20, 9, -8], [14, -2, 2, 23, -4, 4], [13, -5, 7, 19, -13, 11], [12, -8, 0, 20, -17, 1], [9, -10, 6, 13, -20, 9], [5, -11, 7, 5, -20, 10], [0, -10, 7, -4, -17, 9], [9, -10, -6, 13, -20, -7], [11, 0, 9, 17, -2, 14], [3, -12, 0, 1, -21, 2]];
    for (const [a, b, s, a1, b1, s1] of tuft) C(K.hair, [a, b, s], [a1, b1, s1], 5, 0.7, 1.4);
  }
  if (id === 'zara') { // big curly hair held by a headband
    for (let i = 0; i < 38; i++) { const y = 1 - 1.5 * (i + 0.5) / 38, r = Math.sqrt(1 - y * y), a = i * 2.4, f = Math.cos(a) * r, s = Math.sin(a) * r; if (f > 0.42 && y < 0.62) continue; const q = 13.4 + hash(i) * 2.4; E(K.hair, 7 + y * q, -6 + f * q * 0.95, s * q * 0.98, 5.6 + hash(i + 9) * 1.5, 5.4, 5.6, 0.7); }
    for (const s of [-1, 1]) for (let i = 0; i < 16; i++) { const a = i / 16 * 6.283; E(K.metal, -10 + Math.cos(a) * 4.4, -2 + Math.sin(a) * 4.4, s * 10.8, 0.9, 0.9, 0.9, 0.6); }
  }
  if (id === 'volt') { // mohawk and goggles
    for (let i = 0; i < 7; i++) { const a = -0.75 + i * 0.36, f = -1 - Math.sin(a - 0.3) * 12, u = 4 + Math.cos(a - 0.3) * 11.5; C(K.hair, [u, f, 0], [u + Math.cos(a) * (13 - Math.abs(i - 2) * 1.5), f - Math.sin(a) * 13 - 3, 0], 4.6, 1, 1.2); }
    const up = 0.6; for (const s of [-1, 1]) { const m = (f, u, q) => { const d = Math.hypot((q - s * 5.4) / 4.8, (u - up) / 3.4); return d > 0.9 ? K.metal() : u - up > (q - s * 5.4) * 0.5 ? K.glow() : flat(K.L.trim); }; E(m, up, 11.6, s * 5.4, 3, 4.2, 5.2, 0.5); }
  }
  if (id === 'nyx') { E(hd, 6, -4, 0, 13.4, 12, 12.6); C(hd, [15, -6, 0], [11, -17, 0], 6, 1.6, 3); E(K.cloth, -14.5, 0, 0, 12.6, 5.4, 12.4, 3); E(K.cloth, -11, 1.4, 0, 11.4, 3.6, 11, 0.8); }
  if (id === 'ember') { // tongues of fire that never stand still
    const t = performance.now() / 95; for (let i = 0; i < 26; i++) { const a = i * 2.4, q = i / 26, f = -4 - Math.cos(a) * 7 - q * 5, s = Math.sin(a) * 9.6, u = 13 - q * 17, l = 9 + hash(i) * 9 + Math.sin(t + i * 1.9) * 3.4; if (f > 3 && u < 9) continue; C(K.hair, [u, f, s], [u + l * (u > 0 ? 1 : 0.35), f - 5 - q * 11 + Math.sin(t * 0.8 + i) * 1.6, s * 1.12], 5.2, 0.9, 1.3); }
    for (const s of [-1, 1]) E(K.metal, -7.5, -2, s * 11.6, 1.8, 2.8, 1.4, 0.5);
  }
  if (id === 'ren') { // loose fringe and a tied tail
    E(K.hair, 6.5, -4.5, 0, 12.4, 11, 12.8, 2); E(K.hair, 12, 3.5, 0, 9, 5, 9.6, 3); for (const s of [-1, 1]) C(K.hair, [8, -6, s * 9], [-6, -8, s * 9.6], 4.6, 2, 3);
    for (const [a, b, s, a1, b1, s1, r] of [[13, 7, 3, 1.5, 14.4, 8.6, 3], [13.5, 8, 0, 5, 16, 2, 2.8], [13, 7, -4, 2.5, 14, -9, 3], [14, 2, 8, 9, 6, 14, 3.4], [16, -4, 4, 18, -14, 8, 4], [16, -4, -4, 18, -13, -7, 4], [4, 1, 11, -9, 3, 11.6, 2.4]]) C(K.hair, [a, b, s], [a1, b1, s1], r, 0.5, 2.6); E(K.metal, 11.5, -15.6, 0, 3, 2, 3, 0.5); C(K.hair, [12, -16, 0], [16, -21, 0], 3, 2.6, 1);
  }
  if (id === 'sora') { // smooth hair with a side fringe and a high ponytail
    E(K.hair, 6.6, -3.6, 0, 11.6, 10.6, 12.2, 2); E(K.hair, 11.6, 4, 0, 8.6, 4.6, 9.4, 3);
    for (const [a, b, s, a1, b1, s1, r] of [[13, 7.4, -3, 4.6, 12.6, 9.6, 3.2], [13, 7.4, -4, 5, 12.8, -8.6, 3], [5, 4, 10.6, -9, 5, 11, 1.9], [5, 4, -10.6, -9, 5, -11, 1.9]]) C(K.hair, [a, b, s], [a1, b1, s1], r, 0.6, 3); E(() => K.glow(), 13.6, -13.4, 0, 3.4, 2.6, 4, 0.5); C(K.hair, [14.6, -15, 0], [15, -22, 0], 4, 4.2, 1.5); C(K.hair, [15, -21, 0], [4, -27, 1], 4.2, 2.4, 2);
  }
  if (id === 'kaen') { // horns and a mane
    for (const s of [-1, 1]) { C(K.horn, [10, 6, s * 6.5], [19, 9, s * 12], 3.4, 2.4, 1); C(K.horn, [19, 9, s * 12], [30, 5, s * 12.6], 2.4, 0.5, 1); }
    for (let i = 0; i < 14; i++) { const a = i / 14 * 3.4 - 0.2, sd = i % 2 ? 1 : -1, u = 12 - a * 7.4; C(K.hair, [u, -7 - Math.sin(a) * 3, sd * (3 + i % 3 * 3)], [u + 3 - a * 5, -19 - hash(i) * 6, sd * (4 + i % 3 * 3.6)], 5, 0.8, 1.6); }
  }
  if (id === 'morvane') { // a crown of seven points, long white hair and a short beard
    E(K.hair, 6, -5, 0, 12.8, 11.6, 13, 2); for (let i = 0; i < 9; i++) { const a = -1.9 + i * 0.475, f1 = -Math.cos(a) * 9 - 4, s1 = Math.sin(a) * 11; C(K.hair, [4, f1, s1], [-20 - hash(i) * 6, f1 - 6, s1 * 1.2], 4.6, 1.4, 2); }
    for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283, f1 = Math.cos(a) * 12.4 - 1.5, s1 = Math.sin(a) * 12.2; E(K.metal, 9.4, f1, s1, 3.6, 2.6, 3.6, 0.8); if (i % 2 === 0) C(K.metal, [10, f1, s1], [20 + (i === 0 ? 4 : 0), f1 * 1.08, s1 * 1.08], 2.6, 0.5, 0.8); } E(() => K.glow(), 11, 12, 0, 1.8, 2.2, 2.2, 0.4);
    for (const s of [-1, 1]) { C(K.hair, [-4, 5, s * 9], [-14, 8, s * 5], 3, 2.2, 2); C(K.hair, [-4.8, 11.4, s * 1.4], [-9, 9.8, s * 6.4], 1.8, 0.9, 1); } C(K.hair, [-13, 8, 0], [-23, 8, 0], 4.4, 0.8, 2);
  }
  if (id === 'goh') { // long beard, moustache and eyebrows
    const w = Math.sin(performance.now() / 420) * 1.2; for (const [s, l, f] of [[0, 27, 7], [-3, 22, 6], [3, 22, 6], [-6, 14, 4.5], [6, 14, 4.5]]) C(K.hair, [-11, f, s], [-11 - l, f - 1.5 + w, s * 0.55], 4.4, 1, 2); for (const s of [-1, 1]) { C(K.hair, [-4.6, 11, s * 1.4], [-11, 9.6, s * 7], 1.9, 0.9, 1); C(K.hair, [5.4, 10.4, s * 3], [3.6, 9.6, s * 9.4], 1.7, 1.1, 0.8); C(K.hair, [-2, -5, s * 10], [-8, 0, s * 9.6], 3, 2, 1.5); }
    for (let i = 0; i < 15; i++) { const a = i / 15 * 6.283, p = at(B.chest, 48 + Math.cos(a) * 9, 9 - Math.cos(a) * 5, Math.sin(a) * 11); ra.ell(3, K.bead, p, [B.chest.F, B.chest.U, B.chest.S], [2.5 * k, 2.5 * k, 2.5 * k], B.chest, 0.4); }
  }
  if (id === 'kaito') C(K.cloth, [7.5, -13, 0], [7.5, -14.5, 1], 3, 2.6, 1);
}

// ---------- pictures for menus ----------
const portraitCache = {};
function portrait(id, w, h, scale, mood = '', alt = 0, face = 1) {
  const key = [id, w, h, scale, mood, alt, face].join(); if (portraitCache[key]) return portraitCache[key];
  const c = CHARS[id], S = scale * HD, ra = new Raster(w * HD, h * HD), K = outfit(c, alt), pose = c.idle.slice(); K.mood = mood; pose[0] = 4; pose[1] = 0; if (mood === 'yell') { pose[0] = 14; pose[1] = 2; }
  const B = bones(c, pose, 0, 0), hd = B.head.o; ra.view(w * HD * 0.47 - hd[0] * S, h * HD * (id === 'ember' ? 0.53 : (id === 'kaen' || id === 'morvane') && scale > 3 ? 0.5 : 0.42) + hd[1] * S, S); drawBody(ra, c, K, B, { bust: 1 }); return portraitCache[key] = ra.shade(face < 0, { rim: rgb('#ffd9a0'), amb: 0.17, line: pack([16, 9, 20]) }, Math.min(1.9, 0.75 + scale * 0.2));
}

// ---------- a fighter on screen ----------
const mixPose = (a, b, q) => a.map((v, i) => v + (b[i] - v) * q);
const sideOf = m => m.hit ? Math.max(m.hit[7], m.hit[9]) > 70 ? (m.hit[9] > m.hit[7] ? 'F' : 'N') : Math.abs(m.hit[2] - 90) < 25 && Math.abs(m.hit[4] - 90) < 25 ? 'w' : Math.abs(m.hit[2] - 90) < Math.abs(m.hit[4] - 90) ? 'n' : 'f' : '';
// Six drawings make an attack: dip, wind up, smear, hit (that one is the move itself), push and follow through. They are worked out from the two poses in moves.js.
function strikeKeys(m, c) {
  const W0 = m.wind, H0 = m.hit, limb = m.limb || sideOf(m), arm = limb === 'n' ? [2, 3] : limb === 'f' ? [4, 5] : limb === 'w' ? [2, 3, 4, 5] : limb === 'N' ? [6, 7] : limb === 'F' ? [8, 9] : [0, 1], arc = m.tech && m.tech.arc, sw = arm.map(i => H0[i] - W0[i]);
  const dip = mixPose(c.idle, W0, 0.55); dip[0] += 5; dip[6] += 6; dip[7] -= 9; dip[9] -= 8; // knees bend first
  const wind = W0.slice(); arm.forEach((i, n) => { wind[i] -= clamp(sw[n] * 0.1, -16, 16); }); wind[0] -= clamp((H0[0] - W0[0]) * 0.16, -8, 8); // a little further back than the move needs
  const smear = mixPose(W0, H0, arc ? 0.72 : 0.6); smear[0] = H0[0]; smear[1] = H0[1]; for (const i of [6, 7, 8, 9]) if (!arm.includes(i)) smear[i] = H0[i];
  const push = H0.slice(), after = H0.slice(); push[0] += 4; push[1] += 3; arm.forEach((i, n) => { const q = clamp(sw[n], -170, 170); push[i] += arc ? q * 0.07 : 0; after[i] += arc ? clamp(q * 0.3, -46, 46) : (i % 2 ? (limb === 'N' || limb === 'F' ? -48 : 26) : -14); });
  after[0] += arc ? 8 : -4; after[1] += 4; const o = [2, 3, 4, 5].filter(i => !arm.includes(i)); for (const i of o) after[i] += (c.idle[i] - H0[i]) * 0.3;
  return { dip, wind, smear, push, after, settle: mixPose(after, c.idle, 0.45) };
}
const FLURRY = [[-32, -6, 30, 100, -40, -20, 4, -6, 108, 108], [-10, 4, 40, 110, 10, 100, 100, 84, -10, -20], [30, 12, 94, 92, -40, 60, 40, -10, -34, -44], [-34, -8, 20, 90, -50, -20, 2, -6, 122, 118], [26, 12, 10, 100, 94, 92, 46, -10, -40, -40]];
const KICKS = [[-28, -4, 10, 90, -30, 30, 96, 94, -6, -12], [-18, -2, 30, 110, -10, 60, 84, 6, -4, -12], [-34, -8, 10, 90, -40, 20, 122, 118, -2, -10], [-18, -2, 30, 110, -10, 60, 80, -4, -4, -12], [-20, 0, 20, 90, -20, 40, 74, 70, -8, -16], [-18, -2, 30, 110, -10, 60, 84, 0, -4, -12]];
class Tail { // a ribbon that swings: headbands, belts and hair
  constructor(n, len) { this.n = n; this.len = len; this.p = null; }
  step(x, y, face, wind) {
    if (!this.p || Math.abs(this.p[0].x - x) > 120) this.p = Array.from({ length: this.n }, (_, i) => ({ x: x - face * i * this.len * 0.8, y: y - i * this.len * 0.5, ox: x - face * i * this.len * 0.8, oy: y - i * this.len * 0.5 }));
    const p = this.p; for (let i = 1; i < this.n; i++) { const q = p[i], vx = (q.x - q.ox) * 0.9, vy = (q.y - q.oy) * 0.9; q.ox = q.x; q.oy = q.y; q.x += vx - face * wind * (0.7 + 0.3 * Math.sin(i + performance.now() / 160)); q.y += vy - 0.55 + Math.sin(performance.now() / 130 + i * 1.3) * 0.25; }
    p[0].x = x; p[0].y = y; for (let r = 0; r < 3; r++) for (let i = 1; i < this.n; i++) { const a = p[i - 1], b = p[i], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1, e = (d - this.len) / d; if (i === 1) { b.x -= dx * e; b.y -= dy * e; } else { a.x += dx * e * 0.5; a.y += dy * e * 0.5; b.x -= dx * e * 0.5; b.y -= dy * e * 0.5; } }
  }
}
class FighterView {
  constructor(f, light) {
    this.f = f; this.q = FQ.v; this.ra = new Raster(Math.round(BW * this.q), Math.round(BH * this.q)).normals(); this.OX = 150 * this.q; this.OY = 215 * this.q; this.K = outfit(f.c, f.alt); this.light = light || { rim: rgb('#ffd9a0'), line: pack([16, 9, 20]) };
    this.pose = f.c.idle.slice(); this.vel = this.pose.map(() => 0); this.spin = 0; this.roll = 0; this.t = Math.floor(Math.random() * 60); this.flash = 0; this.trail = []; this.ghosts = []; this.lift = 0; this.base = 100;
    this.tails = f.c.head === 'kaito' ? [new Tail(6, 7), new Tail(5, 7), new Tail(4, 6)] : f.c.head === 'zara' ? [new Tail(5, 7), new Tail(5, 6)] : f.c.head === 'nyx' ? [new Tail(8, 7), new Tail(6, 7)] : f.c.head === 'ember' ? [new Tail(5, 6), new Tail(4, 6)] : f.c.head === 'ren' ? [new Tail(6, 6), new Tail(5, 6)] : f.c.head === 'sora' ? [new Tail(7, 6), new Tail(6, 6)] : f.c.head === 'kaen' ? [new Tail(8, 7), new Tail(6, 7)] : f.c.head === 'morvane' ? [new Tail(9, 9), new Tail(8, 9)] : [];
  }
  // The pose to move toward, and how quickly: [pose, speed]
  aim(w) {
    const f = this.f, c = f.c, I = c.idle, T = f.t, b = Math.sin(this.t * 0.095), b2 = Math.sin(this.t * 0.095 - 0.9);
    const idle = [I[0] + b * 1.6, I[1] - b * 1.2, I[2] + b2 * 4, I[3] + b2 * 4, I[4] - b2 * 3, I[5] + b * 4, I[6] + b * 2.4, I[7] - b * 3, I[8] + b * 1.6, I[9] - b * 2.6]; this.mood = ''; this.spinTo = 0; this.lift = 0;
    switch (f.state) {
      case 'walk': { const p = f.walkT * 1.2, s = Math.sin(p), k = Math.cos(p); return [[I[0] + 2, I[1], I[2] - s * 7, I[3] - s * 4, I[4] + s * 7, I[5], 5 + s * 27, 5 + s * 27 - 12 - Math.max(0, k) * 46, 5 - s * 27, 5 - s * 27 - 12 - Math.max(0, -k) * 46], 0.5]; }
      case 'crouch': return [mixPose(POSES.crouch, POSES.crouch.map((v, i) => v + (i > 1 && i < 6 ? 4 : 0)), b), 0.45];
      case 'guard': return [f.held.d ? POSES.blockLow : POSES.blockHigh, 0.6];
      case 'block': { this.mood = 'hurt'; const p = f.held.d ? POSES.blockLow : POSES.blockHigh; return [T < 5 ? p.map((v, i) => v + (i < 2 ? -9 : 0)) : p, 0.7]; }
      case 'dash': return f.dashDir > 0 ? [[34, 6, -30, 60, 60, 120, 74, 10, -34, -62], 0.7] : [[-20, 6, 60, 130, 20, 110, 44, 10, -40, -20], 0.7];
      case 'vault': return [T < 7 ? [20, 6, 150, 170, 140, 160, 96, -30, 10, -40] : POSES.jumpUp, 0.5];
      case 'breaker': this.mood = 'yell'; return [T < 4 ? [30, 24, 40, 130, 40, 130, 60, -30, -10, -60] : [-14, -20, 110, 118, -110, -118, 40, -6, -36, -40], 0.8];
      case 'jump': return [f.vy > 9 ? POSES.jumpUp : f.vy > -6 ? [14, 4, 60, 130, 0, 100, 96, -30, 40, -80] : POSES.jumpDown, 0.3];
      case 'land': return [POSES.land, 0.6];
      case 'hit': this.mood = 'hurt'; return f.stun < 6 ? [idle, 0.3] : [f.lowHit ? POSES.hitLow : POSES.hitHigh, 0.75];
      case 'launch': this.mood = 'hurt'; return f.vy > 3 ? [POSES.fall, 0.4] : [mixPose(POSES.fall, POSES.lie, 0.6), 0.25];
      case 'held': this.mood = 'hurt'; return [f.y > 60 ? POSES.fall : POSES.hitHigh, 0.4];
      case 'ko': this.mood = 'hurt'; return [f.y > 0 ? f.vy > 1 ? POSES.fall : mixPose(POSES.fall, POSES.lie, 0.6) : POSES.lie, f.y > 0 ? 0.35 : 0.6];
      case 'down': this.mood = 'hurt'; return [POSES.lie, 0.6];
      case 'getup': return [T < 12 ? POSES.getup : idle, 0.28];
      case 'win': { this.mood = c.win === 'win1' ? 'yell' : ''; const p = POSES[c.win]; return [c.win === 'win1' ? [p[0] + b * 3, p[1], p[2] + Math.sin(this.t * 0.25) * 14, p[3] + Math.sin(this.t * 0.25) * 8, ...p.slice(4)] : p.map((v, i) => v + (i < 6 ? b * 2 : 0)), 0.16]; }
      case 'attack': {
        const m = f.move, rec = T - m.startup - m.active; this.mood = T > m.startup * 0.5 && rec < 5 && !m.counter ? 'yell' : '';
        if (m.restand) return [T < 3 || !f.grabbing ? idle : f.grabbing.t < 11 ? POSES.hold : m.hit, 0.6];
        if (f.grabbing) return [f.grabbing.t < (m.slam ? 15 : 9) ? POSES.hold : f.grabbing.t > (m.slam ? 38 : 22) ? [50, 30, 50, 40, 40, 36, 60, -10, -30, -50] : POSES.lift, 0.5];
        if (f.rush && c.id === 'sora') return [KICKS[Math.floor(f.rush.t / 4) % KICKS.length], 0.9];
        if (f.rush) return [FLURRY[Math.floor(f.rush.t / 5) % FLURRY.length], 0.85];
        const K = m.keys || (m.keys = strikeKeys(m, c)), S = m.startup, turn = m.tech && m.tech.turn;
        if (turn && T < S + 2) this.spinTo = Math.max(0.001, (T / (S + 1)) ** 1.4 * 6.283 * turn); // the whole body turns into the hit
        if (m.tech && m.tech.flip && T >= S - 1 && rec < 6) this.roll = Math.min(1, (T - S + 1) / (m.active + 6)) * 6.283 * m.tech.flip;
        if (m.tech && (m.tech.flip || m.tech.hop) && !m.air) this.lift = Math.max(0, Math.sin(clamp((T - S + 3) / (m.active + 9), 0, 1) * 3.14)) * (m.tech.hop || 44);
        if (T < S) return T >= S - 1 ? [K.smear, 0.9] : T < Math.max(2, S * 0.3) ? [K.dip, 0.5] : [K.wind, 0.55]; // dip, wind up, then a smear into the hit
        if (rec < 0) {
          const a = T - S; if (m.spin) { this.spinTo = a * 0.62; this.lift = 10; return [[4, 4, 70, 70, -80, -80, 2, -30, 94, 92], 0.6]; }
          if (m.orbit) return [m.hit.map((v, i) => v + (i > 3 && i < 6 ? Math.sin(a * 0.35) * 9 : 0)), 0.6]; if (m.leap) return [f.vy > 2 ? K.wind : m.hit, 0.5]; if (m.heal) return [m.hit.map((v, i) => v + (i === 3 ? Math.sin(a * 0.3) * 6 : 0)), 0.4];
          if (m.wheel) return [[0, 0, 168, 176, 176, 184, 34, 30, -46, -40], 0.7];
          if (m.rapid) return [KICKS[Math.floor(a / 5) % KICKS.length], 0.9]; if (m.breath) return [m.hit.map((v, i) => v + Math.sin(a * 0.9 + i) * 2.5), 0.6]; if (m.field) return [m.hit.map((v, i) => v + (Math.random() - 0.5) * 26), 0.7]; if (m.storm) return [m.hit.map((v, i) => v + (i === 2 ? Math.sin(a) * 5 : 0)), 0.6];
          return a < 2 ? [m.hit, 0.97] : [K.push, 0.4];
        }
        if (m.rise) return f.vy > -4 ? [m.hit, 0.5] : [POSES.jumpDown, 0.25];
        return rec < m.recovery * 0.42 ? [K.after, 0.36] : [f.crouching ? POSES.crouch : m.air ? POSES.jumpDown : rec < m.recovery * 0.66 ? mixPose(K.settle, idle, 0.5) : idle, 0.3];
      }
    }
    return [idle, 0.22];
  }
  step(w) {
    this.t++;  const f = this.f, fresh = this.ft !== f.t || this.fs !== f.state, frozen = w && w.stop > 0 && !fresh; this.ft = f.t; this.fs = f.state;
    if (frozen) return; const [to, k] = this.aim(w), m = f.move;
    for (let i = 0; i < 10; i++) { this.vel[i] = (this.vel[i] + (to[i] - this.pose[i]) * k * 0.62) * (k > 0.8 ? 0.35 : 0.52); this.pose[i] += this.vel[i] + (to[i] - this.pose[i]) * k * 0.3; }
    if (f.state === 'attack' && m && !f.grabbing && !f.rush && !m.spin && !m.rapid && !m.wheel && f.t === m.startup) { this.pose = m.hit.slice(); this.vel.fill(0); } // the hit always lands at full reach
    if (this.spinTo) this.spin = this.spinTo; else if (this.spin) { const full = Math.ceil(this.spin / 6.283 - 0.1) * 6.283; this.spin += Math.min(0.7, full - this.spin); if (full - this.spin < 0.05) this.spin = 0; }
    const wheel = f.state === 'attack' && m.wheel && f.phase !== 'startup', flip = f.state === 'attack' && m.tech && m.tech.flip; this.st = f.state === 'attack' && !f.grabbing && !m.shot && !m.spin && (m.tech || m.dash) ? (f.t === m.startup - 1 ? 0.24 : f.t === m.startup ? 0.2 : f.t === m.startup + 1 ? 0.08 : 0) : 0; if (wheel && f.phase === 'active') this.roll = (f.t - m.startup) / m.active * 6.283; else if (!flip || f.t > m.startup + m.active + 5) this.roll = 0;
    this.dirty = true; const hot = f.state === 'attack' && (f.phase === 'active' || f.t >= m.startup - 2) && !m.shot && !m.field && !m.storm && !m.grab; this.hot = hot; this.build();
    if (hot && this.J) this.trail.unshift({ ...this.strikePoint(), age: 0 }); for (const q of this.trail) q.age++; this.trail = this.trail.filter(q => q.age < 8);
    if (this.tails.length) { const z = this.J, wd = 1 + Math.abs(f.vx) * 0.06, fx = f.x, fc = f.face, W = p => [fx + p[0] * fc, p[1]]; const h = W(z.knot); this.tails[0].step(h[0], h[1], fc, wd); this.tails[1].step(h[0], h[1] - 3, fc, wd * 0.8); if (this.tails[2]) { const b = W(z.belt); this.tails[2].step(b[0], b[1], -fc * 0.3, 0.5); } }
  }
  build() { // bones and height above the floor
    const f = this.f, B = this.B = bones(f.c, this.pose, this.spin, this.roll, this.st || 0, f.move && (f.move.limb || sideOf(f.move))), k = B.k, low = p => p[1], flatBody = Math.abs(this.pose[0]) > 50;
    let floor = Math.min(low(B.lN.lo.b), low(B.lF.lo.b)) - 7.4 * k; if (flatBody || this.roll) floor = Math.min(floor + (flatBody ? 3 : 0), B.head.o[1] - 13 * k, B.aN.fo.b[1] - 7, B.aF.fo.b[1] - 7, -12 * k * B.H.chest, B.chest.o[1] + B.chest.U[1] * 45 - 15 * B.H.chest);
    const air = f.y > 0 && f.state !== 'down', want = air ? Math.min(-floor, 90 * k) : -floor; this.base = air ? this.base + (want - this.base) * 0.4 : want; if (!air && Math.abs(this.base - want) > 0) this.base = want;
    this.floor = -this.base; const y = f.y + this.base + this.lift, G = p => [p[0], p[1] + y]; this.up = y;
    this.J = { haN: G(V.add(B.aN.fo.b, B.aN.fo.fr.U, 8)), haF: G(V.add(B.aF.fo.b, B.aF.fo.fr.U, 8)), ftN: G(B.lN.lo.b), ftF: G(B.lF.lo.b), head: G(B.head.o), hip: G([0, 0, 0]), knot: G(B.at(B.head, { nyx: -13, kaen: -13, ren: 14, sora: 15, morvane: -26 }[f.c.head] || 7, { ren: -19, sora: -20, morvane: -13 }[f.c.head] || -14, 0)), belt: G(B.at(B.pel, 6, 11, 3)), tip: B.tip && f.c.head === 'ren' ? G(B.tip) : null };
  }
  strikePoint() { const f = this.f, m = f.move, J = this.J, l = m.limb || sideOf(m), foot = l === 'N' || l === 'F' || m.spin, p = f.rush ? [J.haN, J.haF, J.ftN, J.ftF].sort((a, b) => b[0] - a[0])[0] : m.spin ? J.ftF : l === 'F' ? J.ftF : l === 'N' ? J.ftN : l === 'H' ? J.head : l === 'f' ? J.haF : J.tip || J.haN; return { x: f.x + p[0] * f.face, y: p[1], foot, cx: f.x + J.hip[0] * f.face, cy: foot ? J.hip[1] : J.hip[1] + 45 }; }
  render() {
    if (!this.dirty && this.last) return this.last; this.dirty = false; const f = this.f, c = f.c, ra = this.ra, K = this.K, B = this.B; if (!B) this.build(); ra.clear(); K.mood = this.mood; ra.view(this.OX, this.OY - this.base * PX * this.q, PX * this.q);
    const m = f.move, open = side => (c.id !== 'ren' || side < 0) && (f.state === 'attack' && (m.shot || m.grab || m.restand || m.pillar || m.counter || m.storm && side > 0) || c.id === 'goh' && f.state !== 'guard' && f.state !== 'block' || f.state === 'launch' || f.state === 'ko' || f.state === 'down' || f.state === 'win' && c.win === 'win1' || c.id === 'bruno' && f.state !== 'attack' && f.state !== 'guard');
    const local = p => [(p.x - f.x) * f.face, p.y - f.y - this.base - this.lift, 0]; // ribbons sit behind the body
    this.tails.forEach((t, n) => { if (!t.p) return; const z = n === 2 ? 20 : -6, mat = K.cloth; for (let i = 1; i < t.n; i++) { const a = local(t.p[i - 1]), b = local(t.p[i]); a[2] = b[2] = z; const d = V.norm(V.sub(b, a)); ra.cap(n === 2 ? 9 : 8, mat, a, b, (3.1 - i * 0.1) * (c.head === 'morvane' ? 2 : 1), (3 - i * 0.1) * (c.head === 'morvane' ? 2 : 1), { o: a, U: d, F: [0, 0, 1], S: [-d[1], d[0], 0] }, 1); } });
    drawBody(ra, c, K, this.B, { floor: f.y > 0 && f.state !== 'down' ? undefined : this.floor, open, bare: f.state === 'attack' && m && m.shot && !m.toss && f.t >= m.startup }); this.last = ra.shade(f.face < 0, this.light, this.q / HD);
    if (this.flash > 0) { const x = ra.cx; x.globalCompositeOperation = 'source-atop'; x.globalAlpha = 0.55; x.fillStyle = '#ffffff'; x.fillRect(0, 0, ra.w, ra.h); x.globalAlpha = 1; x.globalCompositeOperation = 'source-over'; this.dirty = true; }
    return this.last;
  }
}
