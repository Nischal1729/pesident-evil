/** Seats with real curves for GJB's rooms: bent tube, curved shells. Sizes in metres; `a` turns the sitter's forward axis from +x (counter-clockwise seen from above). */
import * as THREE from 'three';
import type { GeoBuffer } from '../buildings';
import { col, type WorldKit } from '../kit';
import type { GroupKit } from './util';

type P3 = [number, number, number];
const sub = (a: P3, b: P3): P3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cross = (a: P3, b: P3): P3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a: P3, b: P3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const unit = (a: P3): P3 => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

/** Round tube of radius `r` along points (corners: give two or three points). */
export function pipe(M: GeoBuffer, pts: P3[], r: number, c: THREE.Color, n = 6): void {
  let side: P3 | null = null, prev = -1, run = 0;
  pts.forEach((p, i) => {
    const t = unit(sub(pts[Math.min(i + 1, pts.length - 1)], pts[Math.max(i - 1, 0)]));
    let s: P3 = side ?? (Math.abs(t[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0]); const d = dot(s, t); s = unit([s[0] - t[0] * d, s[1] - t[1] * d, s[2] - t[2] * d]); side = s; const b = cross(t, s);
    if (i) run += Math.hypot(...sub(p, pts[i - 1]));
    let first = -1;
    for (let k = 0; k <= n; k++) { const q = (k / n) * Math.PI * 2, x = Math.cos(q), y = Math.sin(q), m: P3 = [s[0] * x + b[0] * y, s[1] * x + b[1] * y, s[2] * x + b[2] * y], v = M.vert(p[0] + m[0] * r, p[1] + m[1] * r, p[2] + m[2] * r, ...m, k / n, run, c); if (!k) first = v; }
    if (prev >= 0) for (let k = 0; k < n; k++) M.quad(prev + k, prev + k + 1, first + k + 1, first + k);
    if (!i || i === pts.length - 1) { const e = i ? 1 : -1, at = M.vert(...p, t[0] * e, t[1] * e, t[2] * e, 0, 0, c); for (let k = 0; k < n; k++) { if (i) M.tri(at, first + k, first + k + 1); else M.tri(at, first + k + 1, first + k); } }
    prev = first;
  });
}

/** Curved surface f(u, v), u and v in 0…1, drawn on the side of `up` and, when `t` > 0, as a plate `t` thick with closed edges. */
export function shell(M: GeoBuffer, f: (u: number, v: number) => P3, nu: number, nv: number, t: number, up: P3 | 'out', c: THREE.Color, uv = 2): void {
  const e = 1e-3, N: P3[][] = [], Q: P3[][] = [];
  for (let j = 0; j <= nv; j++) { N.push([]); Q.push([]); for (let i = 0; i <= nu; i++) { const u = i / nu, v = j / nv, du = sub(f(Math.min(1, u + e), v), f(Math.max(0, u - e), v)), dv = sub(f(u, Math.min(1, v + e)), f(u, Math.max(0, v - e))); N[j].push(unit(cross(du, dv))); Q[j].push(f(u, v)); } }
  const mid = N[nv >> 1][nu >> 1], flip = dot(mid, up === 'out' ? sub(Q[nv >> 1][nu >> 1], Q[nv >> 1][0]) : up) < 0 ? -1 : 1;
  const grid = (o: number, s: number) => {
    const id = Q.map((row, j) => row.map((p, i) => { const m = N[j][i], k = flip * o; return M.vert(p[0] + m[0] * k, p[1] + m[1] * k, p[2] + m[2] * k, m[0] * flip * s, m[1] * flip * s, m[2] * flip * s, (i / nu) * uv, (j / nv) * uv, c); }));
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const q = [id[j][i], id[j][i + 1], id[j + 1][i + 1], id[j + 1][i]] as const; if (flip * s > 0) M.quad(...q); else M.quad(q[3], q[2], q[1], q[0]); }
  };
  if (t <= 0) { grid(0, 1); return; }
  grid(t / 2, 1); grid(-t / 2, -1);
  const edge = (list: [number, number][]) => { for (let k = 0; k + 1 < list.length; k++) {
    const [j0, i0] = list[k], [j1, i1] = list[k + 1], a = Q[j0][i0], b = Q[j1][i1], m0 = N[j0][i0], m1 = N[j1][i1], o = unit(cross(sub(b, a), m0)), h = t / 2;
    const q = ([[a, m0, h], [b, m1, h], [b, m1, -h], [a, m0, -h]] as [P3, P3, number][]).map(([p, m, d]) => M.vert(p[0] + m[0] * d, p[1] + m[1] * d, p[2] + m[2] * d, ...o, 0, 0, c)); M.quad(q[3], q[2], q[1], q[0]);
  } };
  const R = (n: number) => Array.from({ length: n + 1 }, (_, i) => i);
  edge(R(nu).map((i) => [0, i])); edge(R(nv).map((j) => [j, nu])); edge(R(nu).reverse().map((i) => [nv, i])); edge(R(nv).reverse().map((j) => [j, 0]));
}

const BLACK = col('#1a1b1e'), TUBE = col('#33363a');
const frame = (x: number, y: number, z: number, a: number) => { const ux = Math.cos(a), uz = -Math.sin(a); return (f: number, s: number, h: number): P3 => [x + ux * f - uz * s, y + h, z + uz * f + ux * s]; };

/** Black mesh chair on a bent cantilever frame (2025 tour 6:21, 9:12): back flared to the top, arms of the same tube. The sitter faces `dir` along x, turned a little by `turn`. */
export function taskChair(g: GroupKit, x: number, z: number, dir: number, turn: number, y = 0.03): void {
  const a = (dir > 0 ? 0 : Math.PI) + turn, p = frame(x, y, z, a), M = g.b('metal'), S = g.b('paint'), up: P3 = [0, 1, 0], back = sub(p(1, 0, 0), p(0, 0, 0));
  shell(S, (u, v) => { const s = u * 2 - 1; return p(-0.2 - 0.075 * v + 0.045 * s * s, s * (0.195 + 0.04 * v * v), 0.5 + 0.44 * v + 0.014 * s * s * v); }, 6, 5, 0.014, back, BLACK, 4);
  shell(S, (u, v) => { const s = u * 2 - 1, r = Math.max(0, (v - 0.7) / 0.3); return p(-0.2 + 0.45 * v, s * (0.215 - 0.02 * r * r), 0.455 + 0.012 * s * s - 0.035 * r * r); }, 5, 6, 0.036, up, BLACK, 4);
  const half = (s: number): P3[] => [p(-0.235, s, 0.7), p(-0.19, s, 0.705), p(0.12, s, 0.69), p(0.19, s, 0.66), p(0.215, s, 0.59), p(0.235, s, 0.08), p(0.215, s, 0.03), p(0.16, s, 0.013), p(-0.2, s, 0.013), p(-0.235, s * 0.95, 0.013)];
  pipe(M, [...half(0.245), ...half(-0.245).reverse()], 0.0125, TUBE);
  for (const s of [-0.245, 0.245]) { pipe(M, [p(0.222, s, 0.43), p(0.1, s * 0.86, 0.432), p(-0.18, s * 0.86, 0.436)], 0.011, TUBE, 5); shell(S, (u, v) => p(-0.18 + 0.27 * v, s + (u - 0.5) * 0.05, 0.722 - 0.012 * v), 1, 3, 0.02, up, BLACK); }
}
/** High chair of the same family on four splayed legs with a foot ring. */
export function highChair(g: GroupKit, x: number, z: number, a: number): void {
  const p = frame(x, 0.02, z, a), M = g.b('metal'), S = g.b('paint'), q = (k: number, h: number) => 0.165 + k * (0.74 - h) * 0.12;
  for (const f of [-1, 1]) for (const s of [-1, 1]) pipe(M, [p(f * q(1, 0), s * q(1, 0), 0), p(f * 0.165, s * 0.165, 0.735)], 0.013, TUBE, 5);
  const r = q(1, 0.27); pipe(M, [p(r, -r, 0.27), p(r, r, 0.27), p(-r, r, 0.27), p(-r, -r, 0.27), p(r, -r, 0.27)], 0.009, TUBE, 5);
  shell(S, (u, v) => { const s = u * 2 - 1, b = Math.min(1, v / 0.55), t = Math.max(0, (v - 0.55) / 0.45), k = Math.max(0, 1 - b) ** 2; return p(0.21 - 0.39 * b - 0.05 * t * t, s * (0.2 + 0.015 * t), 0.752 - 0.025 * k + 0.015 * s * s + 0.33 * t * t * (1.25 - 0.25 * t)); }, 5, 10, 0.026, [0, 1, 0], BLACK, 3);
}
/** Bean bag: a soft drop that leans back, dented where one sits. */
export function beanBag(g: GroupKit, c: WorldKit['collision'], x: number, z: number, a: number, k: THREE.Color): void {
  const p = frame(x, 0.01, z, a);
  shell(g.b('white'), (u, v) => {
    const q = u * Math.PI * 2, w = Math.sin(Math.min(1, v * 1.02) * Math.PI), r = 0.03 + 0.47 * Math.pow(w, 0.55) * (1 - 0.34 * v * v) * (v > 0.97 ? 1 - (v - 0.97) * 12 : 1), h = 0.68 * (1 - Math.cos(v * Math.PI)) / 2, front = Math.max(0, Math.cos(q)) ** 1.5, hi = Math.max(0, h - 0.24);
    const fold = 1 + 0.018 * Math.sin(q * 6 + x * 3) * v + 0.012 * Math.sin(q * 11 + z + v * 5) * v; return p(Math.cos(q) * r * fold - 0.3 * hi * hi * 2.2 - front * hi * 0.42, Math.sin(q) * r * fold, h * (1 - front * hi * 0.55));
  }, 22, 12, 0, 'out', k, 3);
  c.addCircle(x, z, 0.4, 0.42, 'wood', 'prop');
}
