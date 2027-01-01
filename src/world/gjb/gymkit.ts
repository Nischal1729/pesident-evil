import * as THREE from 'three';
import { col, SignAtlas, type DetailKey, type WorldKit } from '../kit';
import type { V2 } from '../layout';
import { drawSignsGym, type SignsGym } from '../signsGym';
import { segPoly, type GroupKit } from './util';
import { pipe, shell } from './seats';

/**
 * Machines and surfaces of the gym (gjb/gym.ts), after gjb_tour 9:18–10:11: rounded housings, bent tube, turned plates. Colours are measured
 * in those frames; the rubber floor and the perforated sheet are painted here after them.
 */
export type P3 = [number, number, number];
export const Q = {
  RUBBER: col('#4a4d52'), RUBBER_RED: col('#5d4a3c'), TURF: col('#7fb244'), ORANGE: col('#e08c2c'), ORANGE_DK: col('#c9601f'), NAVY: col('#232a3a'), NAVY_LT: col('#1d212b'), TERRA: col('#74462f'), WHITE: col('#e9e7e1'), SLATE: col('#62656f'),
  FRAME: col('#45474d'), BLACK: col('#17181b'), SOFT: col('#26282c'), STEEL: col('#a7acb0'), CHROME: col('#c9cdd0'), SILVER: col('#b9bcbf'), OAK: col('#c08a45'), STONE: col('#b0aca2'), SKIRT: col('#26242a'), LIME: col('#b7c04a'), PAPER: col('#ffffff'),
};
/** Keys of the two surfaces made here; GroupKit takes them like its own. */
export const RUB = 'rubber' as DetailKey, PERF = 'perf' as DetailKey, GRASS = 'gymturf' as DetailKey, GSIGN = 'gymsign' as DetailKey;

/** Rubber tiles 0.5 m in a running bond, each a little lighter or darker, pale bloom in the middle, soft dark joints; 2 m a repeat. */
function rubberTexture(): THREE.CanvasTexture {
  const S = 1024, n = 4, t = S / n, c = document.createElement('canvas'), g = c.getContext('2d')!; c.width = c.height = S;
  let s = 7; const r = (): number => (s = (s * 16807) % 2147483647) / 2147483647;
  g.fillStyle = '#6e6e6e'; g.fillRect(0, 0, S, S);
  for (let j = 0; j < n; j++) for (let i = -1; i <= n; i++) {
    const x = i * t + (j % 2 ? t / 2 : 0), y = j * t, k = (i + n) % n, v = 196 + (((k * 37 + j * 61) % 11) - 5) * 3.4;
    g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(x + 2.5, y + 2.5, t - 5, t - 5);
    for (let b = 0; b < 5; b++) { const q = ((k * 53 + j * 97 + b * 31) % 100) / 100, w = ((k * 29 + j * 71 + b * 47) % 100) / 100, cx = x + 30 + q * (t - 60), cy = y + 30 + w * (t - 60), R = 40 + 60 * q, G = g.createRadialGradient(cx, cy, 0, cx, cy, R), up = (b + k) % 3 > 0; G.addColorStop(0, up ? 'rgba(255,255,255,.16)' : 'rgba(0,0,0,.14)'); G.addColorStop(1, 'rgba(128,128,128,0)'); g.save(); g.beginPath(); g.rect(x + 2, y + 2, t - 4, t - 4); g.clip(); g.fillStyle = G; g.fillRect(x, y, t, t); g.restore(); }
    const e = g.createLinearGradient(x, y, x, y + t); e.addColorStop(0, 'rgba(0,0,0,.22)'); e.addColorStop(0.05, 'rgba(0,0,0,0)'); e.addColorStop(0.95, 'rgba(0,0,0,0)'); e.addColorStop(1, 'rgba(0,0,0,.22)'); g.fillStyle = e; g.fillRect(x + 2.5, y + 2.5, t - 5, t - 5);
  }
  const d = g.getImageData(0, 0, S, S), p = d.data; for (let i = 0; i < p.length; i += 4) { const q = (r() - 0.5) * 26 + (r() > 0.985 ? 34 : 0); p[i] += q; p[i + 1] += q; p[i + 2] += q; } g.putImageData(d, 0, 0);
  const T = new THREE.CanvasTexture(c); T.colorSpace = THREE.SRGBColorSpace; T.wrapS = T.wrapT = THREE.RepeatWrapping; T.anisotropy = 8; return T;
}
/** Perforated steel sheet: rows of slots, a third open; the repeat is set where it is used (gym.ts). */
function perfTexture(): THREE.CanvasTexture {
  const S = 128, c = document.createElement('canvas'), g = c.getContext('2d')!; c.width = c.height = S;
  g.fillStyle = 'rgba(255,255,255,1)'; g.fillRect(0, 0, S, S); g.globalCompositeOperation = 'destination-out';
  for (let j = 0; j < 8; j++) for (let i = -1; i < 5; i++) { const x = i * 32 + (j % 2 ? 16 : 0) + 5, y = j * 16 + 5; g.beginPath(); g.roundRect(x + 2, y + 1, 18, 5, 2.5); g.fill(); }
  const T = new THREE.CanvasTexture(c); T.colorSpace = THREE.SRGBColorSpace; T.wrapS = T.wrapT = THREE.RepeatWrapping; T.anisotropy = 8; return T;
}
/** Short artificial turf: blades in all tones, 1 m a repeat. */
function turfTexture(): THREE.CanvasTexture {
  const S = 512, c = document.createElement('canvas'), g = c.getContext('2d')!; c.width = c.height = S; g.fillStyle = '#8f8f8f'; g.fillRect(0, 0, S, S);
  let q = 11; const r = (): number => (q = (q * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 15000; i++) { const x = r() * S, y = r() * S, v = 105 + r() * 125, a = r() * 6.28, l = 4 + r() * 6; g.strokeStyle = `rgb(${v},${v},${v * 0.92})`; g.lineWidth = 1.3; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); }
  const T = new THREE.CanvasTexture(c); T.colorSpace = THREE.SRGBColorSpace; T.wrapS = T.wrapT = THREE.RepeatWrapping; T.anisotropy = 8; return T;
}
export function gymMaterials(kit: WorldKit): void {
  if (kit.mats.has(RUB)) return;
  const bump = rubberTexture(); kit.mats.set(RUB, new THREE.MeshStandardMaterial({ map: bump, bumpMap: bump, bumpScale: 1.4, vertexColors: true, color: new THREE.Color(1.35, 1.35, 1.35), roughness: 0.86 }));
  kit.mats.set(GRASS, new THREE.MeshStandardMaterial({ map: turfTexture(), vertexColors: true, color: new THREE.Color(1.5, 1.5, 1.5), roughness: 0.95 }));
  kit.mats.set(PERF, new THREE.MeshStandardMaterial({ map: perfTexture(), vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, roughness: 0.55, metalness: 0.3 }));
}

const SHEET = new WeakMap<object, SignsGym>();
/** The sheet with the words and pictures of the gym and the banners of the courts (key GSIGN), drawn once. */
export function gymSigns(kit: WorldKit): SignsGym {
  const had = SHEET.get(kit.mats); if (had) return had;
  const atlas = new SignAtlas(2048, 1536), S = drawSignsGym(atlas); atlas.pack();
  const tex = new THREE.CanvasTexture(atlas.canvas); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8; kit.mats.set(GSIGN, new THREE.MeshStandardMaterial({ map: tex, vertexColors: true, transparent: true, depthWrite: false, roughness: 0.55, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
  SHEET.set(kit.mats, S); return S;
}

const sub = (a: P3, b: P3): P3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], unit = (a: P3): P3 => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, cross = (a: P3, b: P3): P3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

/** A machine's own frame: f = the way its user faces, s = to the right of it, h = up. `a` turns f from +x (counter-clockwise seen from above). */
export class Rig {
  private ux: number; private uz: number;
  constructor(readonly g: GroupKit, readonly x: number, readonly z: number, readonly y: number, readonly a: number) { this.ux = Math.cos(a); this.uz = -Math.sin(a); }
  p = (f: number, s: number, h: number): P3 => [this.x + this.ux * f - this.uz * s, this.y + h, this.z + this.uz * f + this.ux * s];
  d = (f: number, s: number, h: number): P3 => [this.ux * f - this.uz * s, h, this.uz * f + this.ux * s];
  box(key: DetailKey, f: number, s: number, h: number, lf: number, ls: number, lh: number, c: THREE.Color): void { const q = this.p(f, s, h); this.g.box(key, q[0], q[1], q[2], lf, lh, ls, this.a, c); }
  /** Round tube through the points; with `k` > 0 a smooth bend with k pieces between two points. */
  tube(pts: P3[], r: number, c: THREE.Color, k = 0, n = 7, key: DetailKey = 'metal'): void {
    if (this.g.coarse) { k = k > 1 ? 1 : k; n = r < 0.006 ? 2 : 4; if (r < 0.006) return; }
    let q = pts; if (k) { q = []; const m = pts.length - 1; for (let i = 0; i < m; i++) { const A = pts[Math.max(0, i - 1)], B = pts[i], C = pts[i + 1], D = pts[Math.min(m, i + 2)]; for (let j = 0; j < k; j++) { const t = j / k, t2 = t * t, t3 = t2 * t; q.push([0, 1, 2].map((e) => 0.5 * (2 * B[e] + (C[e] - A[e]) * t + (2 * A[e] - 5 * B[e] + 4 * C[e] - D[e]) * t2 + (3 * B[e] - A[e] - 3 * C[e] + D[e]) * t3)) as P3); } } q.push(pts[m]); }
    pipe(this.g.b(key), q.map((v) => this.p(...v)), r, c, n);
  }
  /** Turned piece: profile [radius, along] round an axis through `o`. Edges between two rings are hard, so give a chamfer. */
  turn(key: DetailKey, o: P3, axis: 'f' | 's' | 'h', prof: [number, number][], c: THREE.Color, n = 16): void {
    if (this.g.coarse) n = Math.max(5, Math.round(n * 0.4));
    const B = this.g.b(key), A = axis === 'f' ? this.d(1, 0, 0) : axis === 's' ? this.d(0, 1, 0) : this.d(0, 0, 1), U = axis === 'h' ? this.d(1, 0, 0) : this.d(0, 0, 1), W = cross(A, U), O = this.p(...o);
    for (let j = 0; j + 1 < prof.length; j++) {
      const [r0, t0] = prof[j], [r1, t1] = prof[j + 1], l = Math.hypot(r1 - r0, t1 - t0) || 1, nr = (t1 - t0) / l, na = -(r1 - r0) / l, id: number[] = [];
      for (let i = 0; i <= n; i++) { const q = (i / n) * Math.PI * 2, x = Math.cos(q), y = Math.sin(q), D = [0, 1, 2].map((e) => U[e] * x + W[e] * y), N = [0, 1, 2].map((e) => D[e] * nr + A[e] * na); for (const [r, t] of [[r0, t0], [r1, t1]]) id.push(B.vert(O[0] + D[0] * r + A[0] * t, O[1] + D[1] * r + A[1] * t, O[2] + D[2] * r + A[2] * t, N[0], N[1], N[2], i / n, t, c)); }
      for (let i = 0; i < n; i++) { const k = i * 2; if (r0 > 1e-4) B.tri(id[k], id[k + 2], id[k + 3]); if (r1 > 1e-4) B.tri(id[k], id[k + 3], id[k + 1]); }
    }
  }
  /** Weight plate / disc with a rim and a hub, `t` thick, in the plane across `axis`. */
  plate(o: P3, axis: 'f' | 's', r: number, t: number, c: THREE.Color, hub = Q.STEEL, n = r > 0.2 ? 20 : 15): void {
    const h = t / 2, b = Math.min(0.008, t / 4), m = r * 0.8, k = t * 0.18; if (r < 0.19) this.turn('paint', o, axis, [[0.03, -h], [r - b, -h], [r, -h + b], [r, h - b], [r - b, h], [0.03, h]], c, n); else this.turn('paint', o, axis, [[0.03, -h + k], [m, -h + k], [m + 0.01, -h], [r - b, -h], [r, -h + b], [r, h - b], [r - b, h], [m + 0.01, h], [m, h - k], [0.03, h - k]], c, n); this.turn('metal', o, axis, [[0, -h - 0.004], [0.045, -h - 0.004], [0.045, h + 0.004], [0, h + 0.004]], hub, 10);
  }
  /** Side view [f, h] drawn out from s0 to s1 (with `plan`: a ground plan [f, left] from height s0 to s1), its edges broken by `b`; corners flatter than about 40° are shaded round. */
  cut(key: DetailKey, prof: V2[], s0: number, s1: number, c: THREE.Color, b = 0.012, plan = false): void {
    const at = plan ? (x: number, y: number, e: number): P3 => this.p(x, -y, e) : (x: number, y: number, e: number): P3 => this.p(x, e, y), dir = plan ? (x: number, y: number, e: number): P3 => this.d(x, -y, e) : (x: number, y: number, e: number): P3 => this.d(x, e, y);
    const B = this.g.b(key), n = prof.length, area = prof.reduce((t, p, i) => t + p[0] * prof[(i + 1) % n][1] - prof[(i + 1) % n][0] * p[1], 0), P = area > 0 ? prof : prof.slice().reverse();
    const E = P.map((p, i) => { const q = P[(i + 1) % n], l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1; return [(q[1] - p[1]) / l, -(q[0] - p[0]) / l] as V2; }); // outward normals of the edges
    const inn = P.map((p, i) => { const a = E[(i + n - 1) % n], e = E[i], d = 1 + a[0] * e[0] + a[1] * e[1]; return [p[0] - (b * (a[0] + e[0])) / Math.max(0.5, d), p[1] - (b * (a[1] + e[1])) / Math.max(0.5, d)] as V2; });
    const NV = (i: number, e: number): V2 => { const a = E[(i + n - 1) % n], q = E[i]; if (a[0] * q[0] + a[1] * q[1] < 0.76) return E[e]; const l = Math.hypot(a[0] + q[0], a[1] + q[1]) || 1; return [(a[0] + q[0]) / l, (a[1] + q[1]) / l]; };
    const v = (p: V2, s: number, N: V2, ns: number): number => { const q = at(p[0], p[1], s), k = Math.hypot(N[0], N[1], ns) || 1, m = dir(N[0] / k, N[1] / k, ns / k); return B.vert(q[0], q[1], q[2], m[0], m[1], m[2], p[0], p[1], c); };
    if (this.g.coarse) for (let i = 0; i < n; i++) { const j = (i + 1) % n, a = E[i]; B.quad(v(P[i], s0, a, 0), v(P[j], s0, a, 0), v(P[j], s1, a, 0), v(P[i], s1, a, 0)); }
    else for (let i = 0; i < n; i++) {
      const j = (i + 1) % n, a = NV(i, i), e = NV(j, i), ring = ([[inn, s0, -1], [P, s0 + b, -0.35], [P, s1 - b, 0.35], [inn, s1, 1]] as [V2[], number, number][]).map(([L, s, k]) => [v(L[i], s, a, k), v(L[j], s, e, k)]);
      for (let k = 0; k < 3; k++) B.quad(ring[k][0], ring[k][1], ring[k + 1][1], ring[k + 1][0]);
    }
    const T = THREE.ShapeUtils.triangulateShape(inn.map(([x, y]) => new THREE.Vector2(x, y)), []);
    for (const [s, k] of [[s0, -1], [s1, 1]]) { const id = (this.g.coarse ? P : inn).map((p) => v(p, s, [0, 0], k)); for (const [i, j, l] of T) if (k > 0) B.tri(id[i], id[j], id[l]); else B.tri(id[i], id[l], id[j]); }
  }
  /** Upholstered pad between two points, `w` wide, `t` thick, with soft edges; `side` = the direction of its width. */
  pad(a: P3, b: P3, w: number, t: number, c: THREE.Color, side: P3 = [0, 1, 0]): void {
    const L = sub(b, a), up = unit(cross(side, L)), sg = up[2] < 0 ? -1 : 1, cs = (q: number, e: number): number => Math.sign(Math.cos(q)) * Math.abs(Math.cos(q)) ** e, sn = (q: number, e: number): number => Math.sign(Math.sin(q)) * Math.abs(Math.sin(q)) ** e;
    const E = Math.min(0.3, (t * 0.55) / (Math.hypot(...L) || 1)); // rounded off over about half its thickness at either end
    shell(this.g.b('paint'), (u, v) => {
      const q = u * Math.PI * 2, e = Math.min(v, 1 - v) / 0.35, k = e >= 1 ? 1 : Math.sin((e * Math.PI) / 2), m = e >= 1 ? E + ((v - 0.35) / 0.3) * (1 - 2 * E) : v < 0.5 ? E * (1 - Math.cos((e * Math.PI) / 2)) : 1 - E * (1 - Math.cos((e * Math.PI) / 2));
      const x = cs(q, 0.45) * (w * 0.5 - t * 0.4 * (1 - k)), y = sn(q, 0.45) * t * 0.5 * k * sg; return this.p(a[0] + L[0] * m + side[0] * x + up[0] * y, a[1] + L[1] * m + side[1] * x + up[1] * y, a[2] + L[2] * m + side[2] * x + up[2] * y);
    }, 12, 9, 0, 'out', c);
  }
  ball(f: number, s: number, h: number, r: number, c: THREE.Color, n = 14): void {
    const O = this.p(f, s, h), B = this.g.b('paint'), m = n >> 1, id: number[][] = []; for (let j = 0; j <= m; j++) { id.push([]); for (let i = 0; i <= n; i++) { const q = (i / n) * Math.PI * 2, t = (j / m) * Math.PI, d: P3 = [Math.cos(q) * Math.sin(t), -Math.cos(t), Math.sin(q) * Math.sin(t)]; id[j].push(B.vert(O[0] + d[0] * r, O[1] + d[1] * r, O[2] + d[2] * r, ...d, (i / n) * r * 6, t * r, c)); } }
    for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) B.quad(id[j][i], id[j + 1][i], id[j + 1][i + 1], id[j][i + 1]);
  }
  /** Footprint of the machine for walking and shooting. */
  solid(f0: number, f1: number, w: number, h: number, tag = 'machine'): void { const a = this.p(f0, 0, 0), b = this.p(f1, 0, 0); this.g.kit.collision.addPolygon(segPoly([a[0], a[2]], [b[0], b[2]], w), h, 'metal', tag, this.y); }
}

/** Treadmill: deck 1.9 m, motor hood, leaning uprights, a wing-shaped console with a dark screen, bent hand rails. */
export function treadmill(g: GroupKit, x: number, z: number, y: number, a: number, lit = false): void {
  const R = new Rig(g, x, z, y, a), D = Q.SOFT;
  R.cut('paint', [[-0.95, 0.06], [-0.9, 0.17], [0.62, 0.2], [0.62, 0.05]], -0.4, 0.4, Q.BLACK, 0.015); R.box('dark', -0.16, 0, 0.196, 1.5, 0.52, 0.018, col('#222326'));
  for (const s of [-1, 1]) { R.cut('metal', [[-0.9, 0.17], [-0.9, 0.215], [0.6, 0.235], [0.6, 0.19]], s * 0.33 - 0.055, s * 0.33 + 0.055, col('#6d5c4c'), 0.01); R.turn('dark', [-0.93, s * 0.3, 0.1], 's', [[0.02, -0.05], [0.055, -0.045], [0.055, 0.045], [0.02, 0.05]], Q.BLACK, 10); }
  R.cut('paint', [[0.5, 0.06], [0.52, 0.24], [0.6, 0.31], [0.74, 0.34], [0.88, 0.3], [0.96, 0.2], [0.97, 0.06]], -0.39, 0.39, D, 0.02);
  for (const s of [-1, 1]) {
    R.cut('metal', [[0.66, 0.2], [0.8, 0.2], [0.44, 1.22], [0.32, 1.2]], s * 0.37 - 0.03, s * 0.37 + 0.03, col('#8b8e92'), 0.012);
    R.tube([[0.42, s * 0.37, 1.13], [0.24, s * 0.37, 1.08], [-0.02, s * 0.37, 1.02], [-0.16, s * 0.36, 0.96]], 0.021, D, 3);
  }
  R.cut('paint', [[0.28, 1.1], [0.2, 1.16], [0.34, 1.5], [0.4, 1.53], [0.46, 1.48], [0.44, 1.2], [0.4, 1.12]], -0.28, 0.28, Q.BLACK, 0.03); R.cut('paint', [[0.2, 1.06], [0.16, 1.12], [0.44, 1.2], [0.5, 1.12]], -0.44, 0.44, D, 0.02);
  { const q = ([[-0.2, 1.24], [0.2, 1.24], [0.2, 1.45], [-0.2, 1.45]] as V2[]).map(([s, h]) => R.p(0.2 + (h - 1.16) * 0.412 - 0.006, s, h + 0.004)), n = R.d(-0.92, 0, 0.38), B = lit ? g.lights : g.b('dark'), c = col('#0e1a24'), id = q.map((v) => B.vert(...v, ...n, 0, 0, lit ? undefined : c)); B.quad(id[0], id[1], id[2], id[3]); B.quad(id[3], id[2], id[1], id[0]); }
  R.tube([[0.3, -0.3, 1.02], [0.2, -0.16, 1.0], [0.2, 0.16, 1.0], [0.3, 0.3, 1.02]], 0.016, Q.SILVER, 3, 6);
  R.solid(-0.95, 0.97, 0.84, 1.15);
}

/** Cross-trainer: dark rounded flywheel housing with silver louvres at the back, long links with footplates, two pairs of arms. */
export function crossTrainer(g: GroupKit, x: number, z: number, y: number, a: number): void {
  const R = new Rig(g, x, z, y, a), S = Q.SILVER, K = Q.BLACK;
  R.cut('paint', [[-1.02, 0.12], [-1.06, 0.3], [-1.0, 0.55], [-0.86, 0.72], [-0.66, 0.76], [-0.42, 0.66], [-0.28, 0.48], [-0.26, 0.28], [-0.36, 0.12]], -0.15, 0.15, K, 0.035); R.cut('metal', [[-1.0, 0.57], [-0.85, 0.745], [-0.65, 0.785], [-0.4, 0.68], [-0.42, 0.655], [-0.66, 0.755], [-0.84, 0.715], [-0.97, 0.55]], -0.17, 0.17, S, 0.006);
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) R.cut('metal', [[-0.9 + i * 0.02, 0.26 + i * 0.075], [-0.46 - i * 0.02, 0.3 + i * 0.075], [-0.47 - i * 0.02, 0.33 + i * 0.075], [-0.9 + i * 0.02, 0.295 + i * 0.075]], s > 0 ? 0.148 : -0.158, s > 0 ? 0.158 : -0.148, S, 0.002);
  R.cut('paint', [[-1.05, 0.05], [-1.05, 0.12], [0.86, 0.12], [0.86, 0.05]], -0.05, 0.05, K, 0.01); for (const f of [-0.98, 0.84]) { R.tube([[f, -0.3, 0.06], [f, 0.3, 0.06]], 0.035, K, 0, 9); for (const s of [-1, 1]) R.turn('dark', [f, s * 0.32, 0.055], 's', [[0, -0.03], [0.05, -0.025], [0.055, 0], [0.05, 0.025], [0, 0.03]], col('#8b8e92'), 10); }
  R.cut('metal', [[0.62, 0.1], [0.84, 0.1], [0.72, 1.36], [0.62, 1.36]], -0.045, 0.045, S, 0.015); R.cut('paint', [[0.56, 0.1], [0.58, 0.42], [0.72, 0.52], [0.86, 0.36], [0.9, 0.1]], -0.1, 0.1, K, 0.03);
  for (const s of [-1, 1]) {
    const up = s * 0.1; R.tube([[-0.5, s * 0.2, 0.42 + up], [0.66, s * 0.22, 0.34 - up]], 0.022, S, 0, 8); R.turn('metal', [-0.6, s * 0.18, 0.44], 's', [[0, -0.02], [0.09, -0.02], [0.1, -0.01], [0.1, 0.01], [0.09, 0.02], [0, 0.02]], Q.STEEL, 14); R.cut('metal', [[-0.62, 0.41], [-0.62, 0.47], [-0.46, 0.47 + up], [-0.46, 0.4 + up]], s * 0.2 - 0.012, s * 0.2 + 0.012, Q.STEEL, 0.004);
    R.cut('paint', [[-0.22, 0.425 + up * 0.5], [-0.24, 0.5 + up * 0.5], [-0.2, 0.44 + up * 0.5], [0.14, 0.42 + up * 0.2], [0.2, 0.5 + up * 0.2], [0.18, 0.4 + up * 0.2]], s * 0.22 - 0.09, s * 0.22 + 0.09, Q.SOFT, 0.012);
    R.tube([[0.66, s * 0.26, 0.3 - up], [0.7, s * 0.27, 0.8], [0.66 - up, s * 0.28, 1.2], [0.5 - up, s * 0.28, 1.5], [0.44 - up, s * 0.24, 1.66]], 0.019, S, 3); R.tube([[0.53 - up, s * 0.285, 1.42], [0.48 - up, s * 0.27, 1.56], [0.44 - up, s * 0.24, 1.665]], 0.026, K, 2, 8, 'paint'); R.turn('dark', [0.69, s * 0.27, 0.78], 's', [[0, -0.045], [0.04, -0.04], [0.04, 0.04], [0, 0.045]], K, 10);
    R.tube([[0.64, s * 0.05, 1.18], [0.52, s * 0.15, 1.2], [0.4, s * 0.17, 1.24]], 0.016, K, 2);
  }
  R.cut('paint', [[0.56, 1.28], [0.62, 1.58], [0.69, 1.6], [0.76, 1.52], [0.74, 1.3]], -0.18, 0.18, K, 0.025); R.box('dark', 0.58, 0, 1.44, 0.012, 0.24, 0.18, col('#0f1b26'));
  R.solid(-1.08, 0.92, 0.62, 1.2);
}

/** Spin bike: flywheel in front, raked frame, saddle and bars with red marks. */
export function spinBike(g: GroupKit, x: number, z: number, y: number, a: number): void {
  const R = new Rig(g, x, z, y, a), K = Q.BLACK, F = col('#3b3d42'), RD = col('#b3262b');
  for (const f of [-0.5, 0.56]) { R.tube([[f, -0.25, 0.045], [f, 0.25, 0.045]], 0.03, K, 0, 8); for (const s of [-1, 1]) R.turn('dark', [f, s * 0.25, 0.04], 's', [[0, -0.02], [0.04, -0.015], [0.04, 0.015], [0, 0.02]], Q.STEEL, 8); }
  R.cut('metal', [[-0.5, 0.05], [-0.5, 0.11], [0.56, 0.11], [0.56, 0.05]], -0.03, 0.03, F, 0.008);
  R.plate([0.44, 0, 0.34], 's', 0.24, 0.05, K, Q.CHROME, 26); R.turn('metal', [0.44, 0, 0.34], 's', [[0.225, -0.028], [0.242, -0.022], [0.242, 0.022], [0.225, 0.028]], Q.CHROME, 26);
  R.cut('metal', [[-0.06, 0.1], [0.02, 0.1], [-0.16, 0.72], [-0.25, 0.7]], -0.032, 0.032, F, 0.01); R.cut('metal', [[-0.14, 0.52], [-0.12, 0.6], [0.42, 0.74], [0.46, 0.66]], -0.03, 0.03, F, 0.01); for (const s of [-1, 1]) R.cut('metal', [[0.42, 0.32], [0.5, 0.34], [0.44, 0.78], [0.35, 0.76]], s * 0.055 - 0.01, s * 0.055 + 0.01, F, 0.004);
  R.cut('paint', [[-0.16, 0.24], [-0.14, 0.38], [0.02, 0.44], [0.3, 0.42], [0.44, 0.4], [0.44, 0.3], [0.1, 0.22]], 0.05, 0.085, K, 0.012); R.cut('paint', [[0.24, 0.6], [0.26, 0.68], [0.44, 0.72], [0.45, 0.64]], -0.045, 0.045, RD, 0.01);
  R.tube([[-0.21, 0, 0.66], [-0.28, 0, 0.94]], 0.022, Q.CHROME, 0, 8); R.pad([-0.43, 0, 0.965], [-0.14, 0, 0.985], 0.15, 0.06, K); R.pad([-0.43, 0, 0.955], [-0.33, 0, 0.965], 0.22, 0.06, K); R.box('paint', -0.44, 0, 0.965, 0.012, 0.1, 0.02, RD);
  R.tube([[0.4, 0, 0.72], [0.34, 0, 1.06]], 0.022, Q.CHROME, 0, 8); for (const s of [-1, 1]) R.tube([[0.34, 0, 1.06], [0.36, s * 0.12, 1.07], [0.46, s * 0.19, 1.1], [0.52, s * 0.17, 1.17]], 0.016, K, 3); R.box('dark', 0.36, 0, 1.1, 0.07, 0.11, 0.03, K);
  for (const s of [-1, 1]) { R.cut('metal', [[0.02, 0.315], [0.02, 0.345], [0.02 + s * 0.17, 0.345 + 0.02], [0.02 + s * 0.17, 0.325]], s * 0.1 - 0.008, s * 0.1 + 0.008, Q.CHROME, 0.003); R.box('dark', 0.02 + s * 0.17, s * 0.16, 0.335, 0.1, 0.09, 0.025, K); }
  R.solid(-0.52, 0.68, 0.46, 1.0);
}

/** Dumbbell with turned heads, the ring with its weight in olive (film: 10:07). Lies along s. */
export function dumbbell(R: Rig, f: number, s: number, h: number, r: number, ring = Q.LIME, along: 'f' | 's' = 'f'): void {
  const w = r * 1.05, at = (k: number): P3 => (along === 'f' ? [f + k, s, h] : [f, s + k, h]);
  R.turn('metal', at(0), along, [[0.016, -0.07], [0.019, 0], [0.016, 0.07]], Q.CHROME, 7);
  for (const k of [-1, 1]) { R.turn('paint', at(k * (0.065 + w / 2)), along, [[0, -w / 2], [r - 0.01, -w / 2], [r, -w / 2 + 0.01], [r, w / 2 - 0.01], [r - 0.01, w / 2], [0, w / 2]], Q.BLACK, 9); R.turn('paint', at(k * (0.066 + w)), along, k > 0 ? [[r * 0.74, 0], [r * 0.4, 0.002]] : [[r * 0.4, -0.002], [r * 0.74, 0]], ring, 9); }
}
/** Rack of dumbbells against a wall, three sloping tiers, 2.5 m; the user stands at +f. `gone` of them are missing. */
export function dumbbellRack(g: GroupKit, x: number, z: number, y: number, a: number, gone = 0.15): void {
  const R = new Rig(g, x, z, y, a), L = 2.5;
  for (const s of [-1, 1]) { R.cut('metal', [[-0.24, 0], [-0.24, 0.06], [-0.2, 1.06], [-0.14, 1.06], [-0.1, 0.06], [0.34, 0.06], [0.34, 0]], s * (L / 2 - 0.03) - 0.03, s * (L / 2 - 0.03) + 0.03, Q.FRAME, 0.01); }
  for (let t = 0; t < 3; t++) {
    const h = 0.3 + t * 0.33, f = 0.14 - t * 0.13; for (const k of [-0.1, 0.1]) R.cut('metal', [[f + k - 0.03, h + k * -0.32 - 0.03], [f + k - 0.03, h - k * 0.32 + 0.02], [f + k + 0.03, h - k * 0.32], [f + k + 0.03, h - k * 0.32 - 0.05]], -L / 2, L / 2, col('#55575c'), 0.006);
    const r = 0.085 - t * 0.014, n = Math.floor((L - 0.2) / (r * 2 + 0.045)); for (let i = 0; i < n; i++) { const q = ((i * 7 + t * 5 + Math.round(x * 3)) % 17) / 17; if (q < gone) continue; dumbbell(R, f, -L / 2 + 0.14 + ((i + 0.5) * (L - 0.28)) / n, h + r + 0.01, r); }
  }
  R.solid(-0.26, 0.36, L + 0.05, 1.1);
}
/** Kettlebell. */
export function kettlebell(g: GroupKit, x: number, z: number, y: number, a: number, c: THREE.Color, r = 0.1): void {
  const R = new Rig(g, x, z, y, a); R.ball(0, 0, r * 0.96, r, c, 14); R.turn('metal', [0, 0, 0], 'h', [[0, 0.001], [r * 0.62, 0.001], [r * 0.7, 0.02]], Q.STEEL, 12); R.tube([[0, -r * 0.55, r * 1.6], [0, -r * 0.72, r * 2.3], [0, -r * 0.4, r * 2.75], [0, r * 0.4, r * 2.75], [0, r * 0.72, r * 2.3], [0, r * 0.55, r * 1.6]], 0.014, Q.STEEL, 2);
}
/** Flat bench: pad on a T-frame; `up` raises its back. */
export function bench(g: GroupKit, x: number, z: number, y: number, a: number, up = 0): void {
  const R = new Rig(g, x, z, y, a), K = Q.SOFT, F = Q.FRAME, c = Math.cos(up), s = Math.sin(up);
  if (up) { R.pad([0.12, 0, 0.47], [0.54, 0, 0.47], 0.28, 0.075, K); R.pad([0.07, 0, 0.47], [0.07 - 0.82 * c, 0, 0.47 + 0.82 * s], 0.28, 0.075, K); R.tube([[-0.45, 0, 0.1], [-0.42 * c, 0, 0.45 + 0.42 * s]], 0.022, Q.STEEL, 0, 7); }
  else R.pad([-0.6, 0, 0.44], [0.6, 0, 0.44], 0.29, 0.08, K);
  R.cut('metal', [[-0.5, 0.05], [-0.5, 0.11], [-0.3, 0.13], [0.3, 0.37], [0.5, 0.39], [0.52, 0.33], [0.3, 0.3], [-0.28, 0.06]], -0.035, 0.035, F, 0.01); R.cut('metal', [[0.44, 0.05], [0.52, 0.05], [0.5, 0.38], [0.43, 0.38]], -0.035, 0.035, F, 0.01); R.cut('metal', [[-0.48, 0.1], [-0.4, 0.1], [-0.36, 0.42], [-0.44, 0.42]], -0.035, 0.035, F, 0.01);
  for (const [f, w] of [[0.48, 0.25], [-0.46, 0.3]]) { R.cut('metal', [[f - 0.035, 0.01], [f - 0.035, 0.06], [f + 0.035, 0.06], [f + 0.035, 0.01]], -w, w, Q.STEEL, 0.008); for (const e of [-1, 1]) R.turn('dark', [f, e * w, 0.035], 's', [[0, -0.02], [0.04, -0.015], [0.04, 0.015], [0, 0.02]], Q.BLACK, 8); }
  R.solid(-0.62, 0.62, 0.34, 0.5);
}
/** Barbell along s with the given plates on either end (radius, thickness, colour), from the collar outwards. */
export function barbell(R: Rig, f: number, h: number, plates: [number, number, THREE.Color][], half = 1.1): void {
  R.tube([[f, -half, h], [f, half, h]], 0.0145, Q.CHROME, 0, 8); for (const e of [-1, 1]) { R.turn('metal', [f, e * (half - 0.2), h], 's', [[0, -0.2], [0.025, -0.2], [0.025, 0.2], [0, 0.2]], Q.CHROME, 10); let s = half - 0.36; for (const [r, t, c] of plates) { R.plate([f, e * (s + t / 2), h], 's', r, t, c); s += t + 0.004; } }
}
/** Power rack: four posts with rows of holes, safety arms, an orange chin-up bar, a loaded bar on its hooks; the user looks at −f. */
export function powerRack(g: GroupKit, x: number, z: number, y: number, a: number, load: [number, number, THREE.Color][]): void {
  const R = new Rig(g, x, z, y, a), H = 2.28, W = 0.56, F = Q.FRAME;
  for (const f of [-0.55, 0.45]) for (const s of [-1, 1]) { R.cut('metal', [[f - 0.035, 0], [f - 0.035, H], [f + 0.035, H], [f + 0.035, 0]], s * W - 0.035, s * W + 0.035, F, 0.007); for (let h = 0.5; h < 2; h += 0.1) R.box('dark', f + 0.036, s * W, h, 0.003, 0.022, 0.022, Q.BLACK); }
  for (const s of [-1, 1]) { for (const h of [0.035, H - 0.035]) R.cut('metal', [[-0.6, h - 0.035], [-0.6, h + 0.035], [0.5, h + 0.035], [0.5, h - 0.035]], s * W - 0.036, s * W + 0.036, F, 0.007); R.cut('metal', [[-0.5, 0.62], [-0.5, 0.67], [0.44, 0.67], [0.44, 0.62]], s * W - 0.045, s * W - 0.005 + 0.05, Q.ORANGE, 0.006); R.cut('metal', [[0.48, 1.24], [0.48, 1.4], [0.5, 1.4], [0.5, 1.28], [0.56, 1.28], [0.56, 1.34], [0.58, 1.34], [0.58, 1.24]], s * W - 0.03, s * W + 0.03, Q.ORANGE, 0.004); for (const h of [0.5, 0.85]) R.turn('metal', [-0.55, s * (W + 0.14), h], 's', [[0, -0.12], [0.025, -0.12], [0.025, 0.12], [0, 0.12]], Q.CHROME, 9); }
  R.cut('metal', [[-0.6, 0.0], [-0.6, 0.07], [-0.53, 0.07], [-0.53, 0]], -W, W, F, 0.007); R.cut('metal', [[-0.58, H - 0.1], [-0.58, H - 0.02], [-0.52, H - 0.02], [-0.52, H - 0.1]], -W, W, F, 0.007); R.tube([[0.45, -W, H - 0.04], [0.5, -0.3, H + 0.02], [0.5, 0.3, H + 0.02], [0.45, W, H - 0.04]], 0.02, Q.ORANGE, 3, 8);
  for (const s of [-1, 1]) for (const [h, r] of [[0.5, 0.2], [0.85, 0.16]]) R.plate([-0.55, s * (W + 0.12), h], 's', r, 0.045, Q.BLACK);
  barbell(R, 0.53, 1.3, load); R.solid(-0.62, 0.6, 1.3, 2.2);
}
/** A-frame tree with plates on its pegs. */
export function plateTree(g: GroupKit, x: number, z: number, y: number, a: number): void {
  const R = new Rig(g, x, z, y, a), F = Q.FRAME; for (const e of [-1, 1]) { R.cut('metal', [[e * 0.34, 0], [e * 0.28, 0], [e * 0.02, 1.22], [e * 0.08, 1.24]], -0.03, 0.03, F, 0.008); R.cut('metal', [[e * 0.34, 0.0], [e * 0.27, 0.0], [e * 0.27, 0.05], [e * 0.34, 0.05]], -0.3, 0.3, F, 0.008); }
  R.cut('metal', [[-0.3, 0.02], [-0.3, 0.07], [0.3, 0.07], [0.3, 0.02]], -0.03, 0.03, F, 0.006); R.cut('metal', [[-0.1, 1.2], [-0.1, 1.26], [0.1, 1.26], [0.1, 1.2]], -0.035, 0.035, F, 0.006);
  for (const [h, r, n] of [[0.3, 0.225, 2], [0.72, 0.17, 2], [1.04, 0.11, 1]]) for (const e of [-1, 1]) for (const s of [-1, 1]) { const f = e * (0.31 - h * 0.23); R.turn('metal', [f, s * 0.14, h], 's', [[0, -0.12], [0.022, -0.12], [0.022, 0.12], [0, 0.12]], Q.CHROME, 8); for (let i = 0; i < n; i++) if ((i * 3 + h * 10 + e + s) % 5 > 0.6) R.plate([f, s * (0.07 + i * 0.05), h], 's', r, 0.042, i ? Q.BLACK : col('#2c2e33'), Q.STEEL, 18); }
  R.solid(-0.4, 0.4, 0.62, 1.25);
}
/** Plate-loaded press: orange arms over a raked seat (film 10:07, left and behind the racks). */
export function pressMachine(g: GroupKit, x: number, z: number, y: number, a: number): void {
  const R = new Rig(g, x, z, y, a), F = col('#54575d'), O = Q.ORANGE;
  for (const s of [-1, 1]) { R.cut('metal', [[-0.72, 0], [-0.72, 0.07], [0.7, 0.07], [0.7, 0]], s * 0.42 - 0.035, s * 0.42 + 0.035, F, 0.008); R.cut('metal', [[-0.62, 0.05], [-0.54, 0.05], [-0.36, 1.66], [-0.44, 1.68]], s * 0.42 - 0.035, s * 0.42 + 0.035, F, 0.008); }
  for (const [f, h] of [[-0.68, 0.035], [0.62, 0.035], [-0.41, 1.64]]) R.cut('metal', [[f - 0.035, h - 0.035], [f - 0.035, h + 0.035], [f + 0.035, h + 0.035], [f + 0.035, h - 0.035]], -0.42, 0.42, F, 0.007);
  R.cut('metal', [[-0.2, 0.05], [-0.1, 0.05], [-0.02, 0.46], [-0.12, 0.46]], -0.04, 0.04, F, 0.008); R.pad([-0.2, 0, 0.5], [0.24, 0, 0.47], 0.34, 0.08, Q.SOFT); R.pad([-0.22, 0, 0.54], [-0.4, 0, 1.24], 0.32, 0.09, Q.SOFT);
  for (const s of [-1, 1]) { R.tube([[-0.4, s * 0.5, 1.6], [-0.1, s * 0.52, 1.5], [0.16, s * 0.5, 1.28], [0.28, s * 0.42, 1.04], [0.3, s * 0.28, 0.98]], 0.03, O, 3, 8); R.tube([[0.3, s * 0.34, 0.98], [0.3, s * 0.2, 0.98]], 0.021, Q.BLACK, 0, 8, 'paint'); R.turn('metal', [-0.02, s * 0.62, 1.46], 's', [[0, -0.14], [0.024, -0.14], [0.024, 0.14], [0, 0.14]], Q.CHROME, 9); R.plate([-0.02, s * 0.62, 1.46], 's', 0.2, 0.045, Q.BLACK); R.plate([-0.02, s * 0.67, 1.46], 's', 0.2, 0.045, col('#2c2e33')); R.turn('dark', [-0.4, s * 0.5, 1.6], 's', [[0, -0.05], [0.05, -0.045], [0.05, 0.045], [0, 0.05]], Q.BLACK, 12); }
  R.solid(-0.74, 0.72, 1.1, 1.3);
}
/** Cable tower: slotted steel shrouds over the weight stacks, pulleys, a rope and a handle on a cable (film 9:34). */
export function cableTower(g: GroupKit, x: number, z: number, y: number, a: number): void {
  const R = new Rig(g, x, z, y, a), S = col('#8d9198'), K = Q.BLACK;
  for (const s of [-1, 1]) {
    R.cut('metal', [[-0.2, 0.03], [-0.24, 0.1], [-0.24, 2.05], [-0.16, 2.14], [0.1, 2.14], [0.16, 2.05], [0.16, 0.1], [0.12, 0.03]], s * 0.95 - 0.14, s * 0.95 + 0.14, S, 0.03);
    for (const h0 of [0.45, 1.25]) for (let i = 0; i < 6; i++) R.tube([[0.163, s * 0.95 - 0.06, h0 + i * 0.055 + 0.07], [0.163, s * 0.95 + 0.06, h0 + i * 0.055]], 0.006, K, 0, 4, 'dark');
    R.cut('metal', [[-0.5, 0], [-0.5, 0.05], [0.5, 0.05], [0.5, 0]], s * 0.95 - 0.05, s * 0.95 + 0.05, Q.FRAME, 0.01); R.tube([[0.28, s * 0.95, 0.08], [0.28, s * 0.95, 2.02]], 0.022, Q.CHROME, 0, 8); for (const h of [0.08, 2.02]) R.tube([[0.1, s * 0.95, h], [0.28, s * 0.95, h]], 0.022, Q.FRAME, 0, 8);
    const h = s > 0 ? 1.72 : 0.62; R.cut('paint', [[0.24, h - 0.08], [0.24, h + 0.08], [0.33, h + 0.08], [0.33, h - 0.08]], s * 0.95 - 0.05, s * 0.95 + 0.05, K, 0.012); R.turn('paint', [0.38, s * 0.95, h], 's', [[0.01, -0.018], [0.05, -0.018], [0.042, 0], [0.05, 0.018], [0.01, 0.018]], Q.ORANGE, 14);
    if (s > 0) for (const e of [-1, 1]) { R.tube([[0.43, 0.95, h - 0.02], [0.43, 0.95 + e * 0.03, h - 0.2], [0.44, 0.95 + e * 0.07, h - 0.48]], 0.013, K, 3, 7, 'paint'); R.ball(0.44, 0.95 + e * 0.072, h - 0.5, 0.024, K, 8); } else { R.tube([[0.43, -0.95, h], [0.46, -0.95, h - 0.3]], 0.004, K, 0, 4); R.tube([[0.46, -1.01, h - 0.34], [0.46, -0.89, h - 0.34]], 0.016, Q.ORANGE_DK, 0, 8, 'paint'); for (const e of [-1, 1]) R.tube([[0.46, -0.95, h - 0.22], [0.46, -0.95 + e * 0.06, h - 0.34]], 0.005, K, 0, 4); }
  }
  R.cut('metal', [[-0.14, 2.08], [-0.14, 2.17], [0.08, 2.17], [0.08, 2.08]], -0.95, 0.95, Q.FRAME, 0.015); for (const s of [-0.3, 0.3]) R.tube([[0.02, s, 2.1], [0.14, s * 1.05, 2.0], [0.26, s * 1.2, 1.94]], 0.016, K, 2);
  R.solid(-0.26, 0.4, 2.2, 2.15);
}
/** Rowing machine. */
export function rower(g: GroupKit, x: number, z: number, y: number, a: number): void {
  const R = new Rig(g, x, z, y, a), K = Q.BLACK; R.cut('metal', [[-1.2, 0.3], [-1.2, 0.36], [0.5, 0.44], [0.5, 0.36]], -0.035, 0.035, Q.SILVER, 0.008); R.cut('metal', [[-1.16, 0.02], [-1.08, 0.02], [-1.08, 0.32], [-1.16, 0.32]], -0.03, 0.03, Q.FRAME, 0.008); R.tube([[-1.12, -0.25, 0.03], [-1.12, 0.25, 0.03]], 0.025, K, 0, 8);
  R.turn('paint', [0.78, 0, 0.36], 's', [[0, -0.09], [0.24, -0.09], [0.29, -0.05], [0.29, 0.05], [0.24, 0.09], [0, 0.09]], K, 22); for (const s of [-1, 1]) for (const r of [0.09, 0.14, 0.19]) R.turn('metal', [0.78, 0, 0.36], 's', s > 0 ? [[r + 0.012, 0.0915], [r, 0.0915]] : [[r, -0.0915], [r + 0.012, -0.0915]], Q.STEEL, 20);
  R.tube([[0.8, -0.3, 0.03], [0.8, 0.3, 0.03]], 0.025, K, 0, 8); for (const s of [-1, 1]) { R.cut('metal', [[0.72, 0.02], [0.8, 0.02], [0.82, 0.34], [0.76, 0.34]], s * 0.11 - 0.012, s * 0.11 + 0.012, Q.FRAME, 0.004); R.cut('paint', [[0.3, 0.2], [0.34, 0.18], [0.5, 0.42], [0.46, 0.44]], s * 0.14 - 0.06, s * 0.14 + 0.06, Q.SOFT, 0.01); }
  R.tube([[0.62, 0, 0.44], [0.66, 0, 0.74], [0.56, 0, 0.92]], 0.018, K, 3); R.cut('paint', [[0.5, 0.86], [0.56, 1.02], [0.6, 1.0], [0.55, 0.84]], -0.1, 0.1, K, 0.012); R.tube([[0.36, -0.22, 0.56], [0.33, 0, 0.56], [0.36, 0.22, 0.56]], 0.014, K, 3);
  R.pad([-0.62, 0, 0.45], [-0.36, 0, 0.46], 0.3, 0.06, K); R.solid(-1.2, 1.06, 0.5, 0.7);
}
/** Push sled on the turf, one plate on its post (film 9:39). */
export function sled(g: GroupKit, x: number, z: number, y: number, a: number): void {
  const R = new Rig(g, x, z, y, a), S = Q.SILVER, K = Q.BLACK;
  for (const s of [-1, 1]) { R.cut('metal', [[-0.56, 0.06], [-0.5, 0.02], [0.46, 0.02], [0.56, 0.08], [0.55, 0.11], [0.45, 0.07], [-0.5, 0.07]], s * 0.34 - 0.04, s * 0.34 + 0.04, K, 0.008); R.tube([[0.4, s * 0.34, 0.06], [0.4, s * 0.34, 1.05]], 0.02, K, 0, 9); R.turn('metal', [0.4, s * 0.34, 0.07], 'h', [[0.032, 0], [0.032, 0.16], [0.02, 0.17]], Q.FRAME, 10); R.tube([[-0.42, s * 0.34, 0.06], [-0.42, s * 0.34, 0.2]], 0.024, K, 0, 9); R.cut('metal', [[-0.3, 0.05], [-0.12, 0.17], [0.14, 0.17], [0.3, 0.05]], s > 0 ? 0.06 : -0.33, s > 0 ? 0.33 : -0.06, S, 0.008); }
  R.cut('metal', [[-0.18, 0.15], [-0.16, 0.18], [0.16, 0.18], [0.18, 0.15]], -0.12, 0.12, S, 0.006); R.tube([[0, 0, 0.17], [0, 0, 0.6]], 0.024, Q.CHROME, 0, 10); R.turn('paint', [0, 0, 0.205], 'h', [[0.215, -0.02], [0.224, -0.012], [0.224, 0.016], [0.215, 0.026], [0.18, 0.026], [0.17, 0.02], [0.03, 0.02]], K, 24);
  R.solid(-0.58, 0.58, 0.8, 1.0);
}

/** Machine with a shrouded weight stack, as they stand in a row along the lower floor's north wall: pale rounded tower behind the seat. kind 0 chest press, 1 pull-down, 2 leg extension. */
export function stackMachine(g: GroupKit, x: number, z: number, y: number, a: number, kind: number): void {
  const R = new Rig(g, x, z, y, a), S = col('#b4b6b2'), F = Q.FRAME, K = Q.BLACK, H = kind === 1 ? 2.05 : 1.62;
  R.cut('paint', [[-0.72, 0.26], [-0.78, 0.2], [-0.78, -0.2], [-0.72, -0.26], [-0.56, -0.28], [-0.5, -0.22], [-0.5, 0.22], [-0.56, 0.28]], 0.06, H, S, 0.02, true); R.cut('dark', [[-0.495, 0.3], [-0.495, H - 0.16], [-0.49, H - 0.16], [-0.49, 0.3]], -0.13, 0.13, K, 0.002); for (let i = 0; i < 12; i++) R.box('metal', -0.488, 0, 0.36 + i * 0.055, 0.006, 0.2, 0.04, col('#4a4c52')); R.tube([[-0.487, -0.05, 0.6], [-0.44, -0.05, 0.6]], 0.01, Q.ORANGE, 0, 6);
  for (const s of [-0.24, 0.24]) R.cut('metal', [[-0.8, 0], [-0.8, 0.07], [0.62, 0.07], [0.62, 0]], s - 0.035, s + 0.035, F, 0.008); R.cut('metal', [[0.56, 0], [0.56, 0.07], [0.64, 0.07], [0.64, 0]], -0.36, 0.36, F, 0.008);
  R.cut('metal', [[-0.02, 0.05], [0.08, 0.05], [0.1, 0.44], [0.0, 0.44]], -0.04, 0.04, F, 0.008); R.pad([-0.16, 0, 0.49], [0.3, 0, 0.47], 0.36, 0.09, Q.SOFT);
  if (kind !== 1) { R.pad([-0.2, 0, 0.55], [-0.34, 0, 1.24], 0.34, 0.09, Q.SOFT); R.cut('metal', [[-0.5, 0.95], [-0.5, 1.03], [-0.36, 1.03], [-0.35, 0.95]], -0.05, 0.05, F, 0.01); }
  if (kind === 0) for (const s of [-1, 1]) { R.tube([[-0.44, s * 0.3, 1.5], [-0.2, s * 0.44, 1.42], [0.02, s * 0.46, 1.16], [0.1, s * 0.42, 0.94], [0.12, s * 0.28, 0.9]], 0.027, F, 3, 8); R.tube([[0.12, s * 0.36, 0.9], [0.12, s * 0.22, 0.9]], 0.02, K, 0, 8, 'paint'); R.turn('paint', [-0.44, s * 0.32, 1.5], 's', [[0, -0.05], [0.06, -0.045], [0.06, 0.045], [0, 0.05]], Q.ORANGE, 14); }
  if (kind === 1) { R.cut('metal', [[-0.56, 1.98], [-0.56, 2.08], [0.2, 2.16], [0.24, 2.1], [-0.4, 2.02]], -0.04, 0.04, F, 0.01); R.turn('paint', [0.16, 0, 2.06], 's', [[0.01, -0.02], [0.07, -0.02], [0.06, 0], [0.07, 0.02], [0.01, 0.02]], Q.ORANGE, 16); R.tube([[0.21, 0, 2.05], [0.21, 0, 1.72]], 0.004, K, 0, 4); R.tube([[0.25, -0.56, 1.56], [0.22, -0.4, 1.68], [0.21, 0, 1.71], [0.22, 0.4, 1.68], [0.25, 0.56, 1.56]], 0.015, Q.CHROME, 3, 8); for (const s of [-1, 1]) { R.tube([[0.34, s * 0.06, 0.62], [0.34, s * 0.24, 0.62]], 0.055, Q.SOFT, 0, 10, 'paint'); } R.tube([[0.34, 0, 0.1], [0.34, 0, 0.62]], 0.022, F, 0, 8); }
  if (kind === 2) { for (const s of [-1, 1]) { R.turn('paint', [0.3, s * 0.24, 0.47], 's', [[0, -0.03], [0.09, -0.03], [0.1, -0.02], [0.1, 0.02], [0.09, 0.03], [0, 0.03]], Q.ORANGE, 18); R.tube([[-0.02, s * 0.26, 0.5], [-0.02, s * 0.28, 0.72]], 0.016, K, 0, 7, 'paint'); } R.cut('metal', [[0.27, 0.46], [0.34, 0.48], [0.52, 0.16], [0.46, 0.12]], 0.2, 0.25, F, 0.008); for (const s of [-1, 1]) R.turn('paint', [0.52, s * 0.14, 0.15], 's', [[0, -0.12], [0.05, -0.12], [0.06, -0.1], [0.06, 0.1], [0.05, 0.12], [0, 0.12]], Q.SOFT, 14); R.tube([[0.52, -0.26, 0.15], [0.52, 0.24, 0.15]], 0.014, Q.CHROME, 0, 7); }
  R.solid(-0.8, 0.64, 0.78, H > 1.9 ? 1.6 : 1.3);
}
/** Coloured bumper plates on edge in a low cradle, along s. */
export function bumperRow(g: GroupKit, x: number, z: number, y: number, a: number): void {
  const R = new Rig(g, x, z, y, a), C = ['#c9ab2e', '#c9ab2e', '#c5702c', '#c5702c', '#3f8f56', '#3f8f56', '#2c2e33', '#2c2e33']; for (const f of [-0.14, 0.14]) R.cut('metal', [[f - 0.025, 0.04], [f - 0.025, 0.1], [f + 0.025, 0.1], [f + 0.025, 0.04]], -0.62, 0.62, Q.FRAME, 0.006); for (const s of [-0.58, 0.58]) R.cut('metal', [[-0.26, 0], [-0.26, 0.05], [0.26, 0.05], [0.26, 0]], s - 0.03, s + 0.03, Q.FRAME, 0.006);
  C.forEach((k, i) => R.plate([((i * 7) % 3) * 0.012 - 0.01, -0.48 + i * 0.135, 0.285], 's', 0.225, 0.08, col(k), Q.STEEL, 24)); R.solid(-0.26, 0.26, 1.3, 0.5);
}
/** Tower of chromed dumbbells on a leaning frame, one pair a step (film 10:03, 10:07). */
export function dumbbellTower(g: GroupKit, x: number, z: number, y: number, a: number): void {
  const R = new Rig(g, x, z, y, a), F = Q.FRAME; for (const s of [-1, 1]) R.cut('metal', [[s * 0.3, 0], [s * 0.22, 0], [s * 0.07, 1.46], [s * 0.12, 1.47]], -0.03, 0.03, F, 0.006);
  R.cut('metal', [[-0.3, 0], [-0.3, 0.05], [0.3, 0.05], [0.3, 0]], -0.24, -0.18, F, 0.006); R.cut('metal', [[-0.3, 0], [-0.3, 0.05], [0.3, 0.05], [0.3, 0]], 0.18, 0.24, F, 0.006); R.cut('metal', [[-0.1, 1.44], [-0.1, 1.5], [0.1, 1.5], [0.1, 1.44]], -0.035, 0.035, F, 0.008);
  for (let i = 0; i < 9; i++) { const h = 0.2 + i * 0.145, f = 0.245 - h * 0.115, r = 0.062 - i * 0.0036; for (const e of [-1, 1]) { R.tube([[e * (f - 0.02), -0.07, h + 0.02], [e * (f + 0.07), -0.07, h - 0.02], [e * (f + 0.1), -0.07, h + 0.02]], 0.007, Q.CHROME, 0, 5); R.tube([[e * (f - 0.02), 0.07, h + 0.02], [e * (f + 0.07), 0.07, h - 0.02], [e * (f + 0.1), 0.07, h + 0.02]], 0.007, Q.CHROME, 0, 5); R.tube([[e * (f + 0.055), -0.1, h + 0.02], [e * (f + 0.055), 0.1, h + 0.02]], 0.013, Q.CHROME, 0, 6); for (const s of [-1, 1]) R.turn('metal', [e * (f + 0.055), s * 0.14, h + 0.02], 's', [[0, -0.045], [r, -0.032], [r, 0.032], [0, 0.045]], Q.CHROME, 8); } }
  R.solid(-0.36, 0.36, 0.52, 1.35);
}
/** Lying row: lime frame with a raised black pad (film 10:03 before the orange column). */
export function rowBench(g: GroupKit, x: number, z: number, y: number, a: number): void {
  const R = new Rig(g, x, z, y, a), L = col('#b3ae4c'); for (const s of [-1, 1]) { R.tube([[-0.9, s * 0.3, 0.05], [0.62, s * 0.3, 0.05]], 0.03, L, 0, 9); R.tube([[0.56, s * 0.3, 0.05], [0.56, s * 0.3, 0.62], [0.5, s * 0.26, 0.7]], 0.028, L, 2, 9); R.tube([[-0.82, s * 0.3, 0.05], [-0.7, s * 0.2, 0.22], [0.2, s * 0.1, 0.72]], 0.026, L, 3, 9); R.turn('dark', [-0.9, s * 0.3, 0.05], 'f', [[0, -0.02], [0.04, -0.02], [0.04, 0.02], [0, 0.02]], Q.BLACK, 10); R.box('metal', -0.62, s * 0.34, 0.14, 0.2, 0.2, 0.014, Q.STEEL); }
  for (const f of [-0.82, 0.56]) R.tube([[f, -0.3, 0.05], [f, 0.3, 0.05]], 0.028, L, 0, 9); R.tube([[0.52, -0.28, 0.5], [0.52, 0.28, 0.5]], 0.026, L, 0, 9); R.pad([-0.12, 0, 0.66], [0.52, 0, 1.0], 0.3, 0.09, Q.SOFT); R.tube([[0.5, 0, 0.5], [0.36, 0, 0.86]], 0.026, L, 0, 9); R.tube([[-0.34, 0, 0.1], [0.84, 0, 0.16]], 0.022, Q.CHROME, 0, 9); R.plate([0.76, 0, 0.19], 'f', 0.17, 0.05, Q.BLACK);
  R.solid(-0.94, 0.86, 0.72, 0.9);
}
/** Sit-up bench with two pairs of foam rollers (film 10:07, in front on the left). */
export function rollerBench(g: GroupKit, x: number, z: number, y: number, a: number): void {
  const R = new Rig(g, x, z, y, a), F = Q.FRAME; R.pad([-0.78, 0, 0.34], [0.22, 0, 0.58], 0.32, 0.08, Q.SOFT); R.cut('metal', [[-0.82, 0.22], [-0.82, 0.28], [0.56, 0.62], [0.6, 0.56]], -0.035, 0.035, F, 0.008); for (const [f, h, w] of [[-0.7, 0.24, 0.26], [0.46, 0.55, 0.32]]) { R.cut('metal', [[f - 0.035, 0.03], [f - 0.035, h], [f + 0.035, h + 0.02], [f + 0.035, 0.03]], -0.035, 0.035, F, 0.008); R.cut('metal', [[f - 0.035, 0], [f - 0.035, 0.05], [f + 0.035, 0.05], [f + 0.035, 0]], -w, w, F, 0.008); }
  R.tube([[0.5, 0, 0.56], [0.58, 0, 0.84]], 0.022, Q.CHROME, 0, 8); for (const [f, h] of [[0.4, 0.68], [0.6, 0.86]]) { R.tube([[f, -0.26, h], [f, 0.26, h]], 0.012, Q.CHROME, 0, 7); for (const s of [-1, 1]) R.turn('paint', [f, s * 0.15, h], 's', [[0.012, -0.1], [0.05, -0.1], [0.062, -0.085], [0.062, 0.085], [0.05, 0.1], [0.012, 0.1]], Q.SOFT, 14); }
  R.solid(-0.84, 0.66, 0.5, 0.7);
}
/** Bench press: pad between two posts that carry the bar. */
export function benchPress(g: GroupKit, x: number, z: number, y: number, a: number, load: [number, number, THREE.Color][]): void {
  const R = new Rig(g, x, z, y, a), F = Q.FRAME; R.pad([-0.86, 0, 0.44], [0.34, 0, 0.44], 0.3, 0.085, Q.SOFT); R.cut('metal', [[-0.78, 0.32], [-0.78, 0.39], [0.5, 0.39], [0.5, 0.32]], -0.035, 0.035, F, 0.008); R.cut('metal', [[-0.76, 0], [-0.76, 0.33], [-0.69, 0.33], [-0.69, 0]], -0.035, 0.035, F, 0.008); R.cut('metal', [[-0.76, 0], [-0.76, 0.05], [-0.69, 0.05], [-0.69, 0]], -0.28, 0.28, F, 0.008);
  for (const s of [-1, 1]) { R.cut('metal', [[0.42, 0], [0.42, 1.18], [0.47, 1.22], [0.5, 1.18], [0.5, 0]], s * 0.5 - 0.035, s * 0.5 + 0.035, F, 0.008); R.cut('metal', [[0.1, 0], [0.1, 0.05], [0.72, 0.05], [0.72, 0]], s * 0.5 - 0.035, s * 0.5 + 0.035, F, 0.008); R.cut('metal', [[0.3, 0.94], [0.3, 1.04], [0.32, 1.04], [0.34, 0.98], [0.43, 0.98], [0.43, 0.92]], s * 0.5 - 0.03, s * 0.5 + 0.03, Q.ORANGE, 0.005); }
  R.cut('metal', [[0.43, 0.3], [0.43, 0.38], [0.49, 0.38], [0.49, 0.3]], -0.5, 0.5, F, 0.008); barbell(R, 0.37, 1.0, load); R.solid(-0.9, 0.74, 1.15, 1.05);
}
/** 45° leg press: sled plate on two chromed rails, plates on its horns, reclined seat. */
export function legPress(g: GroupKit, x: number, z: number, y: number, a: number): void {
  const R = new Rig(g, x, z, y, a), F = Q.FRAME, O = Q.ORANGE; for (const s of [-1, 1]) { R.cut('metal', [[-1.05, 0], [-1.05, 0.07], [1.05, 0.07], [1.05, 0]], s * 0.4 - 0.035, s * 0.4 + 0.035, F, 0.008); R.tube([[-0.42, s * 0.34, 0.3], [0.98, s * 0.34, 1.5]], 0.026, Q.CHROME, 0, 10); R.cut('metal', [[0.94, 0.05], [1.02, 0.05], [1.02, 1.56], [0.94, 1.56]], s * 0.4 - 0.035, s * 0.4 + 0.035, F, 0.008); R.cut('metal', [[-0.5, 0.05], [-0.42, 0.05], [-0.38, 0.36], [-0.46, 0.36]], s * 0.4 - 0.035, s * 0.4 + 0.035, F, 0.008); R.tube([[-0.36, s * 0.46, 0.46], [-0.3, s * 0.5, 0.74], [-0.16, s * 0.5, 0.78]], 0.018, O, 3, 8); }
  R.cut('metal', [[0.94, 1.48], [0.94, 1.56], [1.02, 1.56], [1.02, 1.48]], -0.4, 0.4, F, 0.008); R.pad([-0.5, 0, 0.34], [-0.16, 0, 0.2], 0.42, 0.1, Q.SOFT); R.pad([-0.54, 0, 0.38], [-1.05, 0, 0.98], 0.42, 0.1, Q.SOFT); R.tube([[-0.9, 0, 0.05], [-0.86, 0, 0.72]], 0.03, F, 0, 8);
  R.cut('paint', [[0.22, 1.12], [0.25, 1.15], [0.66, 0.66], [0.62, 0.63]], -0.38, 0.38, col('#3a3c42'), 0.01); R.cut('metal', [[0.3, 0.86], [0.34, 1.0], [0.62, 1.22], [0.66, 1.14]], -0.3, 0.3, O, 0.012); for (const s of [-1, 1]) { R.turn('metal', [0.5, s * 0.5, 1.08], 's', [[0, -0.2], [0.025, -0.2], [0.025, 0.2], [0, 0.2]], Q.CHROME, 9); for (let i = 0; i < 2; i++) R.plate([0.5, s * (0.44 + i * 0.056), 1.08], 's', 0.225, 0.05, i ? col('#2c2e33') : Q.BLACK, Q.STEEL, 20); }
  R.solid(-1.08, 1.05, 1.1, 1.3);
}
