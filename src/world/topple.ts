import type { StaticCollision } from '../sim/Collision';
import type { Weight } from './loose';

/**
 * Solid things that are too light to stop a vehicle: folding barricades, dustbins, chairs and crates that stand in the way.
 * Filled in while the world is built (the same order on every machine). Whoever walks is held up by them; what comes fast
 * enough knocks them over (sim/ride/rides.ts takes their collision away, render/phys lets them fly).
 */
export interface Topple {
  x: number; z: number; r: number; kg: number;
  /** its shapes in StaticCollision */
  prisms: number[]; cyls: number[];
  down: boolean;
  /** an instance of a prop (Props.ts): name of the set and number; or a thing of the set dresser (loose.ts) */
  set: string; i: number;
}
export const TOPPLE: Topple[] = [];
let grid: Map<number, Topple[]> | null = null;
const CELL = 6, key = (i: number, j: number): number => (i + 512) * 1024 + j + 512;

/** Of props that are always solid; for the rest the weight in loose.ts counts. */
export const KNOCK: Record<string, Weight> = {
  barricade: { kg: 16, f: 0.5, e: 0.2 }, bin: { kg: 7, f: 0.5, e: 0.25 }, bin_wet: { kg: 9, f: 0.5, e: 0.25 },
  police_barrier: { kg: 15, f: 0.5, e: 0.2, open: true }, trashcan: { kg: 3.5, f: 0.5, e: 0.3 }, tyre: { kg: 8, f: 0.8, e: 0.4 }, barrel_blue: { kg: 11, f: 0.5, e: 0.3 }, barrel_red: { kg: 14, f: 0.5, e: 0.2 },
};
export const HEAVY = 20;

/** Remember what was just made solid (the shapes added since there were p0 prisms and c0 cylinders). */
export function addTopple(col: StaticCollision, p0: number, c0: number, kg: number, set: string, i: number): Topple | null {
  const t: Topple = { x: 0, z: 0, r: 0, kg, prisms: [], cyls: [], down: false, set, i };
  let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
  for (let k = p0; k < col.prisms.length; k++) { const p = col.prisms[k]; t.prisms.push(k); x0 = Math.min(x0, p.minX); x1 = Math.max(x1, p.maxX); z0 = Math.min(z0, p.minZ); z1 = Math.max(z1, p.maxZ); }
  for (let k = c0; k < col.cyls.length; k++) { const c = col.cyls[k]; t.cyls.push(k); x0 = Math.min(x0, c.x - c.r); x1 = Math.max(x1, c.x + c.r); z0 = Math.min(z0, c.z - c.r); z1 = Math.max(z1, c.z + c.r); }
  if (x1 < x0) return null;
  t.x = (x0 + x1) / 2; t.z = (z0 + z1) / 2; t.r = Math.hypot(x1 - x0, z1 - z0) / 2;
  TOPPLE.push(t); grid = null;
  return t;
}

/** A new game: everything stands again. */
export function resetTopple(col: StaticCollision): void { for (let i = 0; i < TOPPLE.length; i++) if (TOPPLE[i].down) fell(col, i, false); }
export function fell(col: StaticCollision, i: number, down = true): void {
  const t = TOPPLE[i]; if (!t) return;
  t.down = down; for (const k of t.prisms) col.prisms[k].enabled = !down; for (const k of t.cyls) col.cyls[k].enabled = !down;
}

/** Each one within reach of the line from (x, z) to (x2, z2), r wide, that stands on the floor at height y. */
export function inTheWay(col: StaticCollision, x: number, z: number, x2: number, z2: number, r: number, y: number, f: (i: number, t: Topple) => void): void {
  if (!TOPPLE.length) return;
  if (!grid) { grid = new Map(); TOPPLE.forEach((t) => { const k = key(Math.floor(t.x / CELL), Math.floor(t.z / CELL)), g = grid!.get(k); if (g) g.push(t); else grid!.set(k, [t]); }); }
  const ax = Math.min(x, x2) - 3, bx = Math.max(x, x2) + 3, az = Math.min(z, z2) - 3, bz = Math.max(z, z2) + 3, L = Math.hypot(x2 - x, z2 - z), n = Math.max(1, Math.ceil(L / 0.2));
  for (let i = Math.floor(ax / CELL); i <= Math.floor(bx / CELL); i++) for (let j = Math.floor(az / CELL); j <= Math.floor(bz / CELL); j++) {
    const g = grid.get(key(i, j)); if (!g) continue;
    for (const t of g) {
      if (t.down) continue;
      let hit = false;
      for (let q = 0; q <= n && !hit; q++) {
        const px = x + ((x2 - x) * q) / n, pz = z + ((z2 - z) * q) / n;
        if (Math.hypot(px - t.x, pz - t.z) > t.r + r) continue;
        for (const k of t.cyls) { const c = col.cyls[k]; if (c.base < y + 1.2 && c.base + c.height > y && Math.hypot(px - c.x, pz - c.z) < c.r + r) hit = true; }
        for (const k of t.prisms) { const p = col.prisms[k]; if (p.base < y + 1.2 && p.base + p.height > y && apart(p.pts, p.n, px, pz) < r) hit = true; }
      }
      if (hit) f(TOPPLE.indexOf(t), t);
    }
  }
}
/** Distance from a point to an outline (0 inside). */
function apart(p: Float64Array, n: number, x: number, z: number): number {
  let best = 1e9, inside = false;
  for (let i = 0, j = n - 1; i < n; j = i++) {
    const ax = p[j * 2], az = p[j * 2 + 1], bx = p[i * 2], bz = p[i * 2 + 1], dx = bx - ax, dz = bz - az;
    if (az > z !== bz > z && x < ((bx - ax) * (z - az)) / (bz - az) + ax) inside = !inside;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
    best = Math.min(best, Math.hypot(ax + dx * t - x, az + dz * t - z));
  }
  return inside ? 0 : best;
}
