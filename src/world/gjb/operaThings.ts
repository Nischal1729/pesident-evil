import type * as THREE from 'three';
import { col } from '../kit';
import { OC, type OperaKit, shade } from './operaKit';
import { pipe, shell } from './seats';

/** What stands on the Opera House's stage and in its corridors: pieces with real curves (gjb/seats.ts pipe, shell). */
type P3 = [number, number, number];
type At = (f: number, s: number, h: number) => P3;
/** Local frame of a piece at (s, t): f forward, s to its left, h up. `yaw` 0: it looks at the seats (+t); turned counter-clockwise. */
const frame = (k: OperaKit, s: number, t: number, h: number, yaw: number): At => { const c = Math.cos(yaw), n = Math.sin(yaw); return (f, l, y) => k.p(s + f * n + l * c, t + f * c - l * n, h + y); };
const way = (p: At, f: number, l: number, h: number): P3 => { const a = p(0, 0, 0), b = p(f, l, h); return [b[0] - a[0], b[1] - a[1], b[2] - a[2]]; };
const GOLD = col('#a58a55'), CLOTH = col('#22305e');

/** A speaker's chair: bent tube in old gold, a padded seat and back. `down`: it lies on its back. */
export function stageChair(k: OperaKit, s: number, t: number, h: number, yaw: number, down = false): void {
  let p = frame(k, s, t, h, yaw); if (down) { const q = p; p = (f, l, y) => q(0.45 - y, l, f + 0.316); } // (turned over backwards)
  const M = k.b('metal'), S = k.b('plaster'), up = way(p, 0, 0, 1), fwd = way(p, 1, 0, 0), back = way(p, -1, 0, 0), c = shade(CLOTH, 1);
  for (const e of [-1, 1]) {
    pipe(M, [p(-0.262, e * 0.2, 0.012), p(-0.215, e * 0.205, 0.44), p(-0.235, e * 0.205, 0.62), p(-0.285, e * 0.195, 0.86), p(-0.3, e * 0.16, 0.9), p(-0.303, 0, 0.915)], 0.0125, GOLD, 7);
    pipe(M, [p(0.235, e * 0.215, 0.012), p(0.2, e * 0.215, 0.41), p(0.17, e * 0.212, 0.43), p(-0.21, e * 0.205, 0.425)], 0.0125, GOLD, 7);
    pipe(M, [p(0.217, e * 0.215, 0.2), p(-0.238, e * 0.203, 0.2)], 0.007, GOLD, 5);
  }
  pipe(M, [p(0.205, -0.212, 0.36), p(0.205, 0.212, 0.36)], 0.008, GOLD, 5); pipe(M, [p(-0.222, -0.204, 0.36), p(-0.222, 0.204, 0.36)], 0.008, GOLD, 5);
  const pad = (q: number) => 1 - Math.pow(Math.abs(q * 2 - 1), 4);
  // seat: domed cushion with a rolled front edge, its board below
  shell(S, (u, v) => p(-0.2 + 0.43 * v, (u - 0.5) * (0.42 + 0.03 * v), 0.44 + 0.05 * pad(u) * pad(Math.min(1, v * 0.96 + 0.02)) - 0.02 * Math.max(0, v - 0.85) / 0.15), 8, 8, 0, up, c, 2);
  shell(S, (u, v) => p(-0.2 + 0.43 * v, (u - 0.5) * (0.42 + 0.03 * v), 0.438 - 0.02 * v * v), 2, 2, 0.022, up, OC.rail, 2);
  // back: cushion bent round the sitter, a shell behind it
  const B = (u: number, v: number, o: number): P3 => { const q = u * 2 - 1, y = 0.53 + 0.33 * v; return p(-0.222 - 0.06 * v + 0.03 * q * q + o, q * (0.2 - 0.012 * v), y + 0.02 * (1 - q * q) * v); };
  shell(S, (u, v) => B(u, v, 0.006 + 0.032 * pad(u) * pad(v)), 8, 7, 0, fwd, c, 2); shell(S, (u, v) => B(u, v, -0.008), 8, 4, 0, back, shade(CLOTH, 0.7), 2);
  const rim: P3[] = []; for (let i = 0; i <= 8; i++) rim.push(B(i / 8, 0, 0)); for (let i = 1; i <= 6; i++) rim.push(B(1, i / 6, 0)); for (let i = 7; i >= 0; i--) rim.push(B(i / 8, 1, 0)); for (let i = 5; i >= 0; i--) rim.push(B(0, i / 6, 0)); pipe(S, rim, 0.011, shade(CLOTH, 0.55), 5);
}

/** The lectern: a tapered body of oak with a dark kick, the slanted top with its ledge, two microphones on goosenecks. Front towards the seats. */
export function lectern(k: OperaKit, s: number, t: number, h: number): void {
  const p = frame(k, s, t, h, 0), W = k.b('wood'), M = k.b('metal'), D = k.b('dark'), box = (w: [number, number], d: [number, number], y0: number, y1: number, r: number, c: THREE.Color, g = W) => { // tapered block with rounded upright edges
    const m = 5, ring = (wi: number, di: number): [number, number][] => { const o: [number, number][] = []; for (const [cx, cz, a0] of [[1, 1, 0], [-1, 1, 1], [-1, -1, 2], [1, -1, 3]]) for (let i = 0; i <= m; i++) { const a = ((a0 + i / m) * Math.PI) / 2; o.push([cz * (di / 2 - r) + Math.sin(a) * r, cx * (wi / 2 - r) + Math.cos(a) * r]); } return o; };
    const lo = ring(w[0], d[0]), hi = ring(w[1], d[1]), n = lo.length; let run = 0;
    for (let i = 0; i < n; i++) { const a = lo[i], b = lo[(i + 1) % n], e = hi[i], f = hi[(i + 1) % n], l = Math.hypot(a[0] - b[0], a[1] - b[1]), q = [p(a[0], a[1], y0), p(b[0], b[1], y0), p(f[0], f[1], y1), p(e[0], e[1], y1)], N = (z: [number, number]): P3 => { const cz = Math.sign(z[0]) * (d[0] / 2 - r), cx = Math.sign(z[1]) * (w[0] / 2 - r), v = way(p, (z[0] - cz) / r, (z[1] - cx) / r, 0); return v; }, na = N(a), nb = N(b), id = [g.vert(...q[0], ...na, run * 2, y0 * 2, c), g.vert(...q[1], ...nb, (run + l) * 2, y0 * 2, c), g.vert(...q[2], ...nb, (run + l) * 2, y1 * 2, c), g.vert(...q[3], ...na, run * 2, y1 * 2, c)], e1 = [q[1][0] - q[0][0], q[1][2] - q[0][2]], m = way(p, a[0] + b[0], a[1] + b[1], 0), out = e1[0] * m[2] - e1[1] * m[0] > 0; out ? g.quad(id[0], id[1], id[2], id[3]) : g.quad(id[3], id[2], id[1], id[0]); run += l; }
    const top = hi.map(([f, l]) => g.vert(...p(f, l, y1), 0, 1, 0, f, l, c)); for (let i = 1; i + 1 < n; i++) { g.tri(top[0], top[i + 1], top[i]); }
  };
  box([0.8, 0.8], [0.56, 0.56], 0, 0.07, 0.05, OC.rail, D); box([0.74, 0.74], [0.5, 0.5], 0.07, 0.13, 0.045, OC.oakDk); box([0.56, 0.66], [0.36, 0.42], 0.13, 1.02, 0.05, OC.oakWall);
  // a raised panel on the front, three grooves down each side
  shell(W, (u, v) => { const y = 0.24 + 0.66 * v, g = (y - 0.13) / 0.89; return p(0.182 + 0.03 * g, (u - 0.5) * (0.4 + 0.08 * g), y); }, 1, 1, 0.012, way(p, 1, 0, 0), OC.oak, 1);
  for (const e of [-1, 1]) for (const f of [-0.08, 0, 0.08]) shell(D, (u, v) => { const g = v * 0.9; return p(f + (u - 0.5) * 0.012, e * (0.2812 + 0.05 * g), 0.18 + 0.78 * v); }, 1, 1, 0, way(p, 0, e, 0), OC.seam);
  // the top leans towards the speaker, who stands behind it
  const T = (f: number, l: number, o = 0): P3 => p(f, l, 1.1 + f * 0.3 + o); shell(W, (u, v) => T(-0.3 + 0.58 * v, (u - 0.5) * 0.82), 2, 2, 0.03, way(p, 0, 0, 1), OC.oak, 1); shell(W, (u, v) => T(-0.295 + 0.016 * v, (u - 0.5) * 0.8, 0.032), 1, 1, 0.034, way(p, 0, 0, 1), OC.oakDk, 1);
  shell(W, (u, v) => p(0.2 - 0.03 * u, (v - 0.5) * 0.66, 1.0 + 0.12 * u), 1, 1, 0.02, way(p, 1, 0, 0), OC.oakWall, 1);
  for (const e of [-1, 1]) { const q = (f: number, y: number, l = 0): P3 => T(f, e * 0.17 + l, y); pipe(D, [q(0.2, 0.01), q(0.2, 0.05)], 0.02, OC.black, 9); pipe(M, [q(0.2, 0.04), q(0.205, 0.2), q(0.17, 0.3), q(0.1, 0.345), q(0.05, 0.345)], 0.0055, OC.rail, 6); pipe(D, [q(0.06, 0.345), q(0.045, 0.345), q(-0.015, 0.338), q(-0.022, 0.337)], 0.014, OC.black, 9); }
  shell(k.b('plaster'), (u, v) => T(-0.2 + 0.3 * v, (u - 0.5) * 0.21, 0.018 + 0.004 * Math.sin(v * 3)), 2, 3, 0, way(p, 0, 0, 1), OC.white, 1); // (somebody's speech)
}

/** A long upholstered bench seat with a back: cushions side by side on short steel legs. */
export function sofa(k: OperaKit, s: number, t: number, yaw: number, c: THREE.Color, n = 3, h = 0): void {
  const p = frame(k, s, t, h, yaw), S = k.b('plaster'), M = k.b('metal'), L = n * 0.66, up = way(p, 0, 0, 1), fwd = way(p, 1, 0, 0), pad = (q: number, e = 6) => 1 - Math.pow(Math.abs(q * 2 - 1), e);
  const block = (f0: number, f1: number, l0: number, l1: number, y0: number, y1: number, r: number, cc: THREE.Color, tilt = 0) => { // soft box: five bulged sides
    const P = (f: number, l: number, y: number): P3 => p(f - tilt * (y - y0), l, y), mid = (a: number, b: number, q: number) => a + (b - a) * q;
    shell(S, (u, v) => P(mid(f0, f1, v), mid(l0, l1, u), y1 - r + r * pad(u) * pad(v)), 8, 8, 0, up, cc, 1);
    shell(S, (u, v) => P(f1 - r + r * pad(u) * pad(v), mid(l0, l1, u), mid(y0, y1 - r * 0.9, v)), 8, 4, 0, fwd, cc, 1); shell(S, (u, v) => P(f0 + r - r * pad(u) * pad(v), mid(l0, l1, u), mid(y0, y1 - r * 0.9, v)), 8, 4, 0, way(p, -1, 0, 0), cc, 1);
    for (const [l, e] of [[l0, -1], [l1, 1]]) shell(S, (u, v) => P(mid(f0 + r * 0.5, f1 - r * 0.5, u), l - e * r * 0.5 * (1 - pad(u) * pad(v)), mid(y0, y1 - r * 0.9, v)), 5, 4, 0, way(p, 0, e, 0), cc, 1);
  };
  for (let i = 0; i < n; i++) { const a = -L / 2 + i * 0.66, q = shade(c, 0.96 + 0.06 * ((i * 7) % 3)); block(-0.3, 0.34, a + 0.005, a + 0.655, 0.25, 0.45, 0.035, q); block(-0.4, -0.19, a + 0.005, a + 0.655, 0.44, 0.86, 0.04, q, 0.16); }
  for (const e of [-1, 1]) block(-0.4, 0.35, e * (L / 2 + 0.09) - 0.08, e * (L / 2 + 0.09) + 0.08, 0.14, 0.62, 0.03, shade(c, 0.85));
  block(-0.38, 0.32, -L / 2, L / 2, 0.14, 0.26, 0.01, shade(c, 0.6));
  for (const f of [-0.33, 0.28]) for (const e of [-1, 1]) pipe(M, [p(f, e * (L / 2 + 0.06), 0), p(f, e * (L / 2 + 0.06), 0.15)], 0.018, OC.steel, 8);
}
