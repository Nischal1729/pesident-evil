/**
 * Small things of GJB's lobbies, after the 2025 tour 5:59–6:17 and the 2026 walk 6:51–6:57: joints of the granite cladding with
 * its carved squares and copper strips, the gold compass, black ceiling slots, white discs and pins on the ceiling, cameras.
 */
import * as THREE from 'three';
import type { GeoBuffer } from '../buildings';
import type { V2 } from '../layout';
import type { GroupKit } from './util';

const col = (c: string) => new THREE.Color(c);
type V3 = [number, number, number];
const JOINT = col('#77756e'), COPPER = col('#9a5a34'), BRASS = col('#c79a45');

/** Flat face through `p` (a fan from its first point), turned towards `n`. */
function face(B: GeoBuffer, p: V3[], n: V3, c: THREE.Color): void {
  const u = [0, 1, 2].map((i) => p[1][i] - p[0][i]), v = [0, 1, 2].map((i) => p[2][i] - p[0][i]);
  const k = (u[1] * v[2] - u[2] * v[1]) * n[0] + (u[2] * v[0] - u[0] * v[2]) * n[1] + (u[0] * v[1] - u[1] * v[0]) * n[2];
  const q = k < 0 ? [...p].reverse() : p, id = q.map((a) => B.vert(a[0], a[1], a[2], n[0], n[1], n[2], a[0] + a[2], a[1], c));
  for (let i = 1; i < id.length - 1; i++) B.tri(id[0], id[i], id[i + 1]);
}

/**
 * Cladding on the face a → b (its outside on the side of `n`): lying joints at the heights `ys[1…]`, upright ones every `w`, shifted from
 * course to course; copper strips at `strips` (metres from a) in the tall course between ys[1] and ys[2], a carved square over and under each.
 */
export function cladding(g: GroupKit, a: V2, b: V2, n: V2, ys: number[], o: { w?: number; strips?: number[]; plates?: number[] } = {}): void {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L, w = o.w ?? 1.28, S = o.strips ?? [], rot = Math.atan2(-uz, ux);
  const at = (s: number, d: number): V2 => [a[0] + ux * s + n[0] * d, a[1] + uz * s + n[1] * d];
  const bar = (k: 'dark' | 'metal' | 'flamed' | 'paint', s: number, y: number, ws: number, h: number, d: number, c: THREE.Color) => { const p = at(s, d / 2); g.box(k, p[0], y, p[1], ws, h, d, rot, c, 0.9); };
  for (let i = 1; i < ys.length - 1; i++) bar('dark', L / 2, ys[i], L, 0.013, 0.008, JOINT);
  const m = Math.max(1, Math.round(L / w));
  for (let i = 0; i + 1 < ys.length; i++) for (let k = i % 2 ? 1 : 0.5; k < m; k++) { const s = (k * L) / m; if (S.some((q) => Math.abs(q - s) < 0.34)) continue; bar('dark', s, (ys[i] + ys[i + 1]) / 2, 0.013, ys[i + 1] - ys[i], 0.008, JOINT); }
  for (const s of S) {
    bar('metal', s, (ys[1] + ys[2]) / 2, 0.085, ys[2] - ys[1] - 0.03, 0.014, COPPER);
    for (const y of [ys[1] - 0.24, ys[2] + 0.24]) carved(bar, s, y, 0.4);
  }
  for (const s of o.plates ?? []) { bar('paint', s, ys[0] + 1.5, 0.15, 0.085, 0.014, col('#e6e4de')); for (const q of [-0.035, 0.035]) bar('paint', s + q, ys[0] + 1.5, 0.045, 0.05, 0.02, col('#cfcdc6')); }
}

/** A carved square of the cladding: ridges that run like a maze in a shallow field. */
const RIDGES = [[0, 0, 0.7, 7], [1.35, 0, 2.05, 2.7], [1.35, 4.1, 2.05, 7], [2.05, 2.0, 3.0, 2.7], [2.05, 4.1, 3.0, 4.8], [2.7, 0, 3.4, 1.35], [2.7, 5.5, 3.4, 7], [4.05, 0, 4.75, 7], [4.75, 6.3, 7, 7], [6.3, 1.3, 7, 6.3], [5.3, 0, 7, 0.7], [5.3, 1.3, 5.8, 5.6]];
function carved(bar: (k: 'flamed' | 'dark', s: number, y: number, w: number, h: number, d: number, c: THREE.Color) => void, s: number, y: number, size: number): void {
  const k = size / 7, PALE = col('#c9c7bf');
  bar('flamed', s, y, size + 0.03, size + 0.03, 0.006, col('#8f8d86'));
  for (const [x0, y0, x1, y1] of RIDGES) bar('flamed', s + ((x0 + x1) / 2 - 3.5) * k, y + ((y0 + y1) / 2 - 3.5) * k, (x1 - x0) * k, (y1 - y0) * k, 0.024, PALE);
}

/** The compass of the slat wall, on a face that looks east (+x): ring with a round edge, disc, star of eight points in two tones (2026 walk 6:57). */
export function compass(g: GroupKit, x: number, y: number, z: number, R: number): void {
  const B = g.b('metal'), N = 56, P = (u: number, v: number, d: number): V3 => [x + d, y + v, z - u], dir = (a: number): V2 => [Math.sin(a), Math.cos(a)];
  const ringOf = (prof: [number, number][]) => { // profile of radius and height over the wall, from the inner edge round to the outer one
    for (let i = 0; i < N; i++) {
      const a0 = (i / N) * Math.PI * 2, a1 = ((i + 1) / N) * Math.PI * 2, A = dir(a0), C = dir(a1);
      for (let j = 0; j + 1 < prof.length; j++) {
        const [r0, d0] = prof[j], [r1, d1] = prof[j + 1], l = Math.hypot(r1 - r0, d1 - d0) || 1, nr = -(d1 - d0) / l, nd = (r1 - r0) / l;
        const V = (q: V2, r: number, d: number) => { const p = P(q[0] * r, q[1] * r, d); return B.vert(p[0], p[1], p[2], nd, q[1] * nr, -q[0] * nr, r, d, BRASS); };
        const i0 = V(A, r0, d0), i1 = V(A, r1, d1), i2 = V(C, r1, d1), i3 = V(C, r0, d0); B.tri(i0, i2, i1); B.tri(i0, i3, i2);
      }
    }
  };
  ringOf([[R * 0.81, 0], [R * 0.81, 0.045], [R * 0.835, 0.06], [R * 0.975, 0.06], [R, 0.045], [R, 0]]);
  ringOf([[0, 0.035], [R * 0.6, 0.035], [R * 0.62, 0.02], [R * 0.62, 0]]);
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2, r = R * (k % 4 === 0 ? 0.96 : k % 2 === 0 ? 0.62 : 0.5), D = dir(a), low = Math.cos(a) < 0.1; // (the lower points are copper red)
    for (const s of [-1, 1]) {
      const E = dir(a + (s * Math.PI) / 8), e = R * 0.17, tip = P(D[0] * r, D[1] * r, 0.066), mid = P(0, 0, 0.13), edge = P(E[0] * e, E[1] * e, 0.062);
      const t = dir(a + (s * Math.PI) / 2), n = new THREE.Vector3(1, t[1] * 0.75, -t[0] * 0.75).normalize();
      face(B, [mid, tip, edge], [n.x, n.y, n.z], low ? col(s > 0 ? '#a4473c' : '#6d2a26') : col(s > 0 ? '#e2b95e' : '#8f6a2c'));
    }
  }
}

/** White camera on a bracket, looking along `yaw`. */
export function camera(g: GroupKit, x: number, y: number, z: number, yaw: number): void {
  const s = Math.sin(yaw), k = Math.cos(yaw), W = col('#e9e9e6');
  g.b('paint').softBox(x - s * 0.02, y, z - k * 0.02, 0.1, 0.1, 0.05, yaw, W, 1, 'z', 0.012); g.b('paint').softBox(x + s * 0.13, y - 0.05, z + k * 0.13, 0.085, 0.085, 0.2, yaw, W, 1, 'z', 0.02);
  g.box('dark', x + s * 0.232, y - 0.05, z + k * 0.232, 0.055, 0.055, 0.008, yaw, col('#101214'));
}

/** What sits on a white ceiling at height `y`: flat white discs (lamps with a pale rim), detectors, the pins of the sprinklers. */
export function ceilingBits(g: GroupKit, y: number, lamps: V2[], smoke: V2[], pins: V2[]): void {
  const W = col('#eceae5'), B = g.b('paint');
  for (const [x, z] of lamps) { B.cylinder(x, y - 0.025, z, 0.115, 0.025, 20, W, true, 0.125); g.light(x, y - 0.027, z, 0.12, 0.008, 0.12, 0.4); }
  for (const [x, z] of smoke) { B.cylinder(x, y - 0.02, z, 0.06, 0.02, 16, W, true); B.cylinder(x, y - 0.055, z, 0.035, 0.035, 14, W, true, 0.05); }
  for (const [x, z] of pins) { g.b('metal').cylinder(x, y - 0.055, z, 0.012, 0.055, 8, col('#b9b9b6')); g.b('metal').cylinder(x, y - 0.06, z, 0.022, 0.006, 10, col('#b9b9b6')); }
}

/** A black groove in the ceiling from xa to xb at z, `n` channels of `w` with pale ribs between them, small lamps deep in it. */
export function slot(g: GroupKit, xa: number, xb: number, z: number, y: number, n: number, w: number): void {
  const pitch = w + 0.035, K = col('#0e0f10');
  for (let i = 0; i < n; i++) g.box('dark', (xa + xb) / 2, y - 0.016, z + (i - (n - 1) / 2) * pitch, xb - xa, 0.012, w, 0, K);
  const W = n * pitch + 0.03, R = col('#d9d7d1');
  for (const s of [-1, 1]) g.box('white', (xa + xb) / 2, y - 0.014, z + (s * W) / 2, xb - xa + 0.03, 0.02, 0.022, 0, R); // its edge
  for (let x = xa + 0.9; x < xb - 0.5; x += 1.9) g.light(x, y - 0.024, z, 0.085, 0.008, Math.min(0.085, w * 0.7));
}
