import * as THREE from 'three';
import { rng } from '../geom';
import { orrPoint, type V2 } from '../layout';
import type { Ribbons } from '../powerline';
import { terrainY } from '../terrain';

/** Concrete poles along the shops across the Ring Road (offset 27) and one row on the campus side past the old wall. */
const ROWS: V2[][] = [Array.from({ length: 15 }, (_, i) => orrPoint(-96 + i * 28.5, 27.2)), Array.from({ length: 6 }, (_, i) => orrPoint(163 + i * 27, -27.4))];
/** Lattice masts with antennas on the skyline: x, z, height of the foot (roof), height. Plausible, not surveyed. */
const MASTS: [number, number, number, number][] = [[214, -262, 0, 32], [312, -28, 9.3, 18], [-96, -292, 0, 34], [70, 236, 9.3, 19], [-262, 180, 0, 32], [420, -190, 0, 34], [196, 158, 12.4, 16]];

const nearPole = (x: number): boolean => x > 110 && x < 310;
/** Poles close enough to be looked at are real cylinders (pocket.ts). */
export const nearPoles = (): V2[] => ROWS.flat().filter(([x]) => nearPole(x));

export function streetWires(R: Ribbons): void {
  const r = rng(977), v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
  const span = (a: THREE.Vector3, b: THREE.Vector3, sag: number, rad: number, n = 7, tone = 0.4) => { const at = (f: number) => a.clone().lerp(b, f).setY(a.y + (b.y - a.y) * f - 4 * sag * f * (1 - f)); for (let k = 0; k < n; k++) R.seg(at(k / n), at((k + 1) / n), rad, tone); };
  ROWS.forEach((row, ri) => row.forEach(([x, z], i) => {
    const y = terrainY(x, z), q = row[i + 1], P = row[i ? i - 1 : 1], l = Math.hypot(P[0] - x, P[1] - z), ux = (P[0] - x) / l, uz = (P[1] - z) / l, across = (o: number, h: number, p: V2 = [x, z], g = y) => v(p[0] - uz * o, g + h, p[1] + ux * o);
    if (!nearPole(x)) R.seg(v(x, y, z), v(x, y + 8.8, z), 0.1, 0.95); R.seg(across(-0.85, 8.3), across(0.85, 8.3), 0.045, 0.7);
    if (q) { const g = terrainY(q[0], q[1]); for (const o of [-0.75, -0.25, 0.3, 0.75]) span(across(o, 8.38), across(o, 8.38, q, g), 0.5 + r() * 0.25, 0.011); span(across(0.08, 6.9), across(0.08, 6.7, q, g), 0.8, 0.028, 7, 0.25); span(across(0.12, 6.6), across(0.1, 6.5, q, g), 1.0 + r() * 0.4, 0.016, 7, 0.25); }
    // service wires to the houses behind, now and then one across the road
    for (let k = 0; k < 2; k++) { const s = ri ? -1 : 1, d = orrDir(s), w = (r() - 0.5) * 16; span(across(0, 8.0), v(x + d[0] * 4.5 + ux * w, y + 6.2 + r() * 3, z + d[1] * 4.5 + uz * w), 0.35, 0.009, 4); }
  }));
  for (const [x, z, y0, h] of MASTS) {
    const g = terrainY(x, z) + y0, c = (f: number, i: number) => { const w = 1.5 - 1.1 * f; return v(x + (i === 0 || i === 3 ? -w : w), g + h * f, z + (i < 2 ? -w : w)); }, n = Math.round(h / 2.6), T = 0.95;
    for (let k = 0; k < n; k++) for (let i = 0; i < 4; i++) { const a = k / n, b = (k + 1) / n, j = (i + 1) % 4; R.seg(c(a, i), c(b, i), 0.07, T); R.seg(c(a, i), c(b, j), 0.035, T); R.seg(c(b, i), c(b, j), 0.035, T); }
    for (let k = 0; k < 6; k++) { const t = (k / 6) * Math.PI * 2, o = 0.95, e = h - (k % 2 ? 1.4 : 3.6); R.seg(v(x + Math.cos(t) * o, g + e - 1, z + Math.sin(t) * o), v(x + Math.cos(t) * o, g + e + 1, z + Math.sin(t) * o), 0.16, 1.5); R.seg(v(x, g + e, z), v(x + Math.cos(t) * o, g + e, z + Math.sin(t) * o), 0.04, T); }
    R.seg(v(x, g + h, z), v(x, g + h + 2.4, z), 0.03, T);
  }
}
const orrDir = (s: number): V2 => { const a = orrPoint(0, 0), b = orrPoint(0, s); return [b[0] - a[0], b[1] - a[1]]; };
