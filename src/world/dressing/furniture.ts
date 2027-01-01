import { RAISE } from '../raise';
/**
 * Loose furniture of the interiors. The room builders run long before the prop kits are loaded, so they only note where a
 * chair or a computer stands; dressCampus() places the kit models and empties the list.
 */
export interface Furniture { name: string; x: number; y: number; z: number; yaw: number; pitch: number; roll: number; shadow: boolean; color?: number; station?: boolean }
export const FURNITURE: Furniture[] = [];
/** Heights count from the floor of the storey that is being built (raise.ts). */
const put = (f: Furniture): void => { f.y += RAISE.y; FURNITURE.push(f); };
/** Supply stations of Props.ts: big, seen from afar, casting shadows. */
export function stationAt(name: string, x: number, y: number, z: number, yaw: number, color?: number): void {
  put({ name, x, y, z, yaw, pitch: 0, roll: 0, shadow: true, color, station: true });
}
const hash = (x: number, z: number, k: number) => { const s = Math.sin(x * 91.7 + z * 47.3 + k * 13.1) * 43758.5453; return s - Math.floor(s); };

/**
 * A chair (or stool) on the floor at (x, y, z), sitter facing `yaw`. Nobody left politely: most are pushed back or turned,
 * some lie on the floor, a few are gone (`mess` 0…1).
 */
export function chairAt(name: 'chair' | 'chair_orange' | 'chair_lab' | 'chair_task' | 'stool', x: number, y: number, z: number, yaw: number, mess = 0.5): void {
  const a = hash(x, z, 1), b = hash(x, z, 2), c = hash(x, z, 3);
  if (a < mess * 0.14) return;
  if (a < mess * 0.42) { // knocked over backwards or sideways
    const back = 0.18 + b * 0.25, side = (c - 0.5) * 0.3;
    const px = x - Math.sin(yaw) * back + Math.cos(yaw) * side, pz = z - Math.cos(yaw) * back - Math.sin(yaw) * side;
    const flip = b < 0.5;
    put({ name, x: px, y: y + (name === 'stool' ? 0.17 : name === 'chair_lab' ? (flip ? 0.315 : 0.302) : name === 'chair_task' ? (flip ? 0.29 : 0.272) : flip ? 0.22 : 0.215), z: pz, yaw: yaw + (c - 0.5) * 1.6, pitch: flip ? -Math.PI / 2 - (name === 'stool' ? 0 : 0.1) : 0, roll: flip ? 0 : Math.PI / 2, shadow: false });
    return;
  }
  const push = mess * 0.22 * b;
  put({ name, x: x - Math.sin(yaw) * push, y, z: z - Math.cos(yaw) * push, yaw: yaw + (c - 0.5) * (b < 0.25 ? 1.9 : 0.4) * mess * 2, pitch: 0, roll: 0, shadow: true });
}
/** A piece of furniture (furniture/models.ts) just so: whoever sits on it, reads from it or stands at it looks along `yaw`. */
export function pieceAt(name: string, x: number, y: number, z: number, yaw: number, color?: number, shadow = true): void {
  put({ name, x, y, z, yaw, pitch: 0, roll: 0, shadow, color });
}
/**
 * Hinges, handle, bolt and the beads of the pane on a door leaf: (x, y, z) the foot of its hinge edge on the face that looks
 * along `n`; `u` points to the lock edge, `w` away. `has` adds up what it has (furniture/doors.ts GEAR, 15: a class room's leaf).
 */
export function leafGear(x: number, y: number, z: number, n: readonly [number, number], u: readonly [number, number], w = 0.96, has = 15, h = 2.35): void {
  pieceAt(`leaf_gear~${u[0] * n[1] - u[1] * n[0] > 0 ? 1 : -1}~${+w.toFixed(2)}~${has}~${+h.toFixed(2)}`, x, y, z, Math.atan2(n[0], n[1]), undefined, false);
}
/** The same lying on the floor: on its back (or, `side`, on its side); `reach` = how far the lowest edge then is from its middle. */
export function pieceDown(name: string, x: number, y: number, z: number, yaw: number, reach = 0.22, side = false, color?: number): void {
  put({ name, x, y: y + reach, z, yaw, pitch: side ? 0 : -Math.PI / 2 - 0.06, roll: side ? Math.PI / 2 : 0, shadow: false, color });
}
/** Thrown over or tipped: turned by `pitch` (about its own x) and `roll` (its z) round its origin at (x, y, z). */
export function pieceTurned(name: string, x: number, y: number, z: number, yaw: number, pitch: number, roll = 0, color?: number): void { put({ name, x, y, z, yaw, pitch, roll, shadow: false, color }); }
/** Something flat that leans with its back against a wall, `lean` rad out of the upright; (x, y, z) is the middle of its lower edge. */
export function pieceLean(name: string, x: number, y: number, z: number, yaw: number, lean: number): void { put({ name, x, y, z, yaw, pitch: -lean, roll: 0, shadow: false }); }
/** Something on a table or shelf at height y, turned a little. */
export function itemAt(name: string, x: number, y: number, z: number, yaw: number, jitter = 0.12): void {
  put({ name, x, y, z, yaw: yaw + (hash(x, z, 4) - 0.5) * 2 * jitter, pitch: 0, roll: 0, shadow: false });
}
/** Answer sheets left on a desk top: some seats still have one. Reading direction `yaw`. */
export function paperAt(x: number, y: number, z: number, yaw: number, chance = 0.5): void {
  const a = hash(x, z, 5);
  if (a > chance) return;
  put({ name: a < chance * 0.4 ? '#sheet_a' : a < chance * 0.8 ? '#sheet_b' : '#sheet_c', x, y: y + 0.004 + a * 0.003, z, yaw: yaw + (hash(x, z, 6) - 0.5) * 0.9, pitch: -Math.PI / 2, roll: 0, shadow: false });
}
