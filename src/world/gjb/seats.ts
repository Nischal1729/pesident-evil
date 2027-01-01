/** Seats with real curves for GJB's rooms: bent tube, curved shells. Sizes in metres; `a` turns the sitter's forward axis from +x (counter-clockwise seen from above). */
import type * as THREE from 'three';
import type { GeoBuffer } from '../buildings';
import { pieceAt } from '../dressing/furniture';
import type { WorldKit } from '../kit';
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

/** Black mesh chair on a bent cantilever frame (2025 tour 6:21, 9:12). The sitter faces `dir` along x, turned a little by `turn`. */
export function taskChair(_g: GroupKit, x: number, z: number, dir: number, turn: number, y = 0.03): void { pieceAt('chair_task', x, y, z, (dir > 0 ? 0 : Math.PI) + turn + Math.PI / 2); }
/** High chair of the same family on four splayed legs with a foot ring. */
export function highChair(_g: GroupKit, x: number, z: number, a: number): void { pieceAt('chair_high', x, 0.02, z, a + Math.PI / 2); }
/** Bean bag: a soft drop that leans back, dented where one sits. */
export function beanBag(_g: GroupKit, c: WorldKit['collision'], x: number, z: number, a: number, k: THREE.Color): void { pieceAt('beanbag', x, 0.01, z, a + Math.PI / 2, k.getHex()); c.addCircle(x, z, 0.4, 0.42, 'wood', 'prop'); }
