import type { Model } from './mesh';

/** Small parts that many pieces of furniture share. */
/** Rubber foot under a tube. */
export const glide = (m: Model, x: number, z: number, r = 0.0145, h = 0.028): void => { if (!m.lod) m.mat('rubber', '#1a1a1a').at([x, 0, z], () => m.lathe([[r * 1.1, 0], [r * 1.02, h], [r * 0.75, h]], 8)); };
/** Head of a screw or rivet on a face that looks along y (turn with at()). */
export const screw = (m: Model, x: number, y: number, z: number, r = 0.006): void => { if (!m.lod) m.at([x, y, z], () => m.lathe([[r, 0], [r * 0.85, r * 0.35], [0, r * 0.5]], 8)); };
/** Closed wall round a rounded rectangle, `f(t)` = [half width, half depth, height, corner radius] from bottom to top. */
export function loft(m: Model, f: (v: number) => [number, number, number, number], nv: number, n = 28, touch?: (v: number) => number): void {
  m.sheet((u, v) => { // (u runs so that the outside is the front)
    const [a, b, y, r] = f(v), t = -u * Math.PI * 2, c = Math.cos(t), s = Math.sin(t), k = 2 / Math.max(0.12, Math.min(1, (r * 2.2) / Math.min(a, b))), p = (q: number): number => Math.sign(q) * Math.abs(q) ** (2 / k);
    return [a * p(c), y, b * p(s)];
  }, n, nv, 0.004, { su: 1.4, sv: 0.8, touch: touch && ((_u, v) => touch(v)) });
}
