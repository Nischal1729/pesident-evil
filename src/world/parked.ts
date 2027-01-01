import * as THREE from 'three';

/**
 * Every ordinary two-wheeler that stands about, read from the instanced props once the world is built (the rows of Props.ts, the
 * ones the set dressers put down, the parking under the blocks). They stay scenery: the register only knows where they
 * are, so that somebody can try one (sim/ride/garage.ts says what is wrong with it). Nothing is drawn or moved for it.
 */
export interface Parked { x: number; y: number; z: number; yaw: number; kind: 'scooter' | 'motorcycle' }
export const PARKED: Parked[] = [];
let grid = new Map<number, number[]>();
const CELL = 4, key = (i: number, j: number): number => (i + 512) * 1024 + j + 512;

interface Rows extends THREE.Object3D { count: number; matrixOf(i: number, out: THREE.Matrix4): THREE.Matrix4 }
/** `skip`: the group with the live ones. */
export function collectParked(root: THREE.Object3D, skip: THREE.Object3D): void {
  PARKED.length = 0; grid = new Map();
  const m = new THREE.Matrix4(), p = new THREE.Vector3(), f = new THREE.Vector3();
  root.updateMatrixWorld();
  const walk = (o: THREE.Object3D): void => {
    if (o === skip) return;
    if (o.name === 'prop:bike' || o.name === 'prop:motorbike') {
      const r = o as Rows;
      for (let i = 0; i < r.count; i++) {
        r.matrixOf(i, m).premultiply(o.matrixWorld);
        p.setFromMatrixPosition(m); f.setFromMatrixColumn(m, 2);
        if (Math.hypot(f.x, f.z) < 0.6) continue; // (one that hangs, or lies on its nose)
        const k = key(Math.floor(p.x / CELL), Math.floor(p.z / CELL)), g = grid.get(k); if (g) g.push(PARKED.length); else grid.set(k, [PARKED.length]);
        PARKED.push({ x: p.x, y: p.y, z: p.z, yaw: Math.atan2(-f.x, -f.z), kind: o.name === 'prop:bike' ? 'scooter' : 'motorcycle' });
      }
      return;
    }
    for (const c of o.children) walk(c);
  };
  walk(root);
}

/** The one somebody at (x, z) stands beside: its number, or -1. */
export function parkedAt(x: number, y: number, z: number, reach: number): number {
  let best = -1, bd = reach;
  const i0 = Math.floor((x - 2) / CELL), i1 = Math.floor((x + 2) / CELL), j0 = Math.floor((z - 2) / CELL), j1 = Math.floor((z + 2) / CELL);
  for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) for (const n of grid.get(key(i, j)) ?? []) {
    const p = PARKED[n]; if (Math.abs(p.y - y) > 1.2) continue;
    const s = Math.sin(p.yaw), c = Math.cos(p.yaw), dx = x - p.x, dz = z - p.z, f = Math.max(-0.6, Math.min(0.6, -dx * s - dz * c)), d = Math.hypot(dx + s * f, dz + c * f);
    if (d < bd) { bd = d; best = n; }
  }
  return best;
}
