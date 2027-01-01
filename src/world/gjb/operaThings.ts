import type * as THREE from 'three';
import { pieceAt, pieceDown } from '../dressing/furniture';
import { OC, type OperaKit } from './operaKit';
import { pipe, shell } from './seats';

/** What stands on the Opera House's stage and in its corridors: pieces with real curves (gjb/seats.ts pipe, shell). */
type P3 = [number, number, number];
type At = (f: number, s: number, h: number) => P3;
/** Local frame of a piece at (s, t): f forward, s to its left, h up. `yaw` 0: it looks at the seats (+t); turned counter-clockwise. */
const frame = (k: OperaKit, s: number, t: number, h: number, yaw: number): At => { const c = Math.cos(yaw), n = Math.sin(yaw); return (f, l, y) => k.p(s + f * n + l * c, t + f * c - l * n, h + y); };
const way = (p: At, f: number, l: number, h: number): P3 => { const a = p(0, 0, 0), b = p(f, l, h); return [b[0] - a[0], b[1] - a[1], b[2] - a[2]]; };

/** Which way a piece at (s, t) turned by `yaw` looks, as the furniture kit counts it. */
const look = (p: At): number => { const d = way(p, 1, 0, 0); return Math.atan2(d[0], d[2]); };
/** A piece of the furniture kit at (s, t): yaw 0 looks at the seats (+t). */
export function kitAt(k: OperaKit, name: string, s: number, t: number, h: number, yaw = 0, color?: number, shadow = true): void { const p = frame(k, s, t, h, yaw), q = p(0, 0, 0); pieceAt(name, q[0], q[1], q[2], look(p), color, shadow); }
/** A speaker's chair: bent tube in old gold, a padded seat and back. `down`: it lies on its back. */
export function stageChair(k: OperaKit, s: number, t: number, h: number, yaw: number, down = false): void {
  const p = frame(k, s, t, h, yaw), q = p(down ? -0.1 : 0, 0, 0); if (down) pieceDown('chair_gold', q[0], q[1], q[2], look(p), 0.29); else pieceAt('chair_gold', q[0], q[1], q[2], look(p));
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

/** A long upholstered seat with a back: cushions side by side on short legs. */
export function sofa(k: OperaKit, s: number, t: number, yaw: number, c: THREE.Color, n = 3, h = 0): void { const p = frame(k, s, t, h, yaw), q = p(0, 0, 0); pieceAt(`sofa~${n}`, q[0], q[1], q[2], look(p), c.getHex()); }
