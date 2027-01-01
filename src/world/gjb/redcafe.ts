import * as THREE from 'three';
import type { GeoBuffer } from '../buildings';
import { pieceAt } from '../dressing/furniture';
import { col, type WorldKit } from '../kit';
import { GJB_HALL, GJB_L1, GJB_LOBBY as N, type V2 } from '../layout';
import { fx } from './eastglass';
import { C, ceiling, floor, oakChair, tube } from './rooms';
import { type GroupKit, rect, underFloor } from './util';

/**
 * The red cafe on GJB's 1st floor between the Quad and the garden (2025 tour 9:09–9:36, gjb_tour 3:20, 6:25). From north to south: the glass
 * screen of the entrance hall, a chest-high partition of reeded walnut with a walnut-clad column at its end, oak tables with oak chairs and a row of
 * pale ones with grey shells, black leather chairs at the garden glass, and the dark red end wall: raised crosses of small squares as on
 * Kasuti embroidery, a black screen on copper rods, a counter in the wall's own red. Coffered walnut ceiling with slats, along the Quad's glass a
 * smooth white one with small round lamps. Ours: the flight on the south wall (eastblock.ts), what stands on the counter.
 */
const L1 = GJB_L1;
const RED = col('#7e3839'), RED_DK = col('#6c2b30'), RELIEF = col('#8b3c40'), RELIEF_SIDE = col('#3f171a'), WALNUT = col('#573a2b'), SLAT = col('#6a4635'), DARK = col('#1a1b1d'), PALE = col('#cfccc3'), INOX = col('#a7acb0');
/** west edge of the coffered ceiling; its grid */
const XC = 63.3, GRID = 1.5;

export interface CafeRoom { x0: number; z1: number; /** soffit of the slab over it */ s2: number; /** the flight on the south wall [x0, z0, x1, z1] */ flight: [number, number, number, number]; /** centre line of the south wall */ south: number }

export function buildRedCafe(kit: WorldKit, g: GroupKit, R: CafeRoom): void {
  shell(kit, g, R);
  landing(kit, g, R);
  endWall(kit, g, R);
  partition(kit);
  seats(kit, g);
  overhead(kit, g, R);
}

/** Floor of brown marble with a dark band round the room. */
function shell(kit: WorldKit, g: GroupKit, R: CafeRoom): void {
  const zN = GJB_HALL.back, xp = N.passage, zl = N.landing, { x0: X0, z1: Z1, flight: FL } = R, under = col('#4a4d50');
  const plan: V2[] = [[X0, zN], [xp, zN], [xp, zl], [fx(zl), zl], [fx(Z1), Z1], [X0, Z1]];
  floor(g, plan, L1 + 0.05, col('#a2968a'), 'marble', 1.6); underFloor(kit, plan, L1 - 0.3, L1 + 0.04, under);
  for (const q of [rect(X0 + 0.3, zN + 0.4, X0 + 0.6, Z1 - 0.5), rect(X0 + 0.3, Z1 - 0.8, FL[0] - 0.3, Z1 - 0.5), rect(X0 + 0.3, zN + 0.4, xp - 0.3, zN + 0.7)]) floor(g, q, L1 + 0.056, col('#3b3c3e'), 'polished', 1);
  const well: V2[] = [[xp, zN], [N.stair[0] - 0.2, zN], [N.stair[0] - 0.2, N.stair[2]], [fx(N.stair[2]), N.stair[2]], [fx(zl), zl], [xp, zl]];
  floor(g, well, L1 + 0.05, col('#a2968a'), 'marble', 1.6); underFloor(kit, well, L1 - 0.3, L1 + 0.04, under);
}

/** The head of the lobby's stair: lift and service door in its west wall, the glass with the double door to the cafe. */
function landing(kit: WorldKit, g: GroupKit, R: CafeRoom): void {
  const c = kit.collision, zN = GJB_HALL.back, xp = N.passage, zl = N.landing, S2 = R.s2;
  kit.box('white', xp - 0.02, (L1 + S2) / 2, (zN + zl) / 2, 0.16, S2 - L1, zl - zN, 0, RED, 0.5); kit.box('granite', xp + 0.1, (L1 + S2) / 2, (zN + zl) / 2, 0.08, S2 - L1, zl - zN, 0, PALE, 0.5);
  c.addPolygon(rect(xp - 0.1, zN, xp + 0.14, zl), S2 - L1, 'concrete', 'wall', L1);
  // lift: dark stone surround, steel leaves
  const x = xp + 0.14, zc = -93.4, EAST = Math.PI / 2, stone = col('#55585c'), box = (key: 'polished' | 'white' | 'metal' | 'dark', o: number, y: number, z: number, d: number, h: number, w: number, k: THREE.Color) => g.box(key, x + o + d / 2, L1 + y, z, d, h, w, 0, k, 0.5);
  for (const d of [-0.68, 0.68]) box('polished', 0, 1.15, zc + d, 0.06, 2.3, 0.18, stone); box('polished', 0, 2.38, zc, 0.06, 0.18, 1.54, stone);
  pieceAt('lift_front~1.01~2.2~1~0', x + 0.001, L1 + 0.05, zc, EAST, undefined, false);
  // service door: a white leaf in a steel frame, a lever and a cylinder
  const zd = -90.0; for (const d of [-0.5, 0.5]) box('metal', 0, 1.09, zd + d, 0.045, 2.18, 0.05, col('#8e9498')); box('metal', 0, 2.155, zd, 0.045, 0.05, 0.95, col('#8e9498'));
  box('white', 0, 1.09, zd, 0.022, 2.08, 0.944, col('#e8e6e0')); box('metal', 0.02, 0.2, zd, 0.004, 0.24, 0.84, INOX); pieceAt('door_lever~1', x + 0.022, L1 + 1.05, zd + 0.4, EAST);
  // glass between the landing and the cafe, double door in it, its leaves standing open (jambs where the walk grid's half steps clear them:
  // LayeredNav.descend; 0.45 m further west people stood pressed against the pane's end)
  const xe = fx(zl), dm = 76.525, dw = 0.925, lw = dw - 0.05;
  for (const [a, b] of [[xp + 0.14, dm - dw], [dm + dw, xe]]) {
    g.pane([a, zl], [b, zl], L1 + 0.05, S2); c.addPolygon(rect(a, zl - 0.07, b, zl + 0.07), S2 - L1, 'metal', 'glazing', L1);
    const n = Math.max(1, Math.round((b - a) / 1.3)); for (let k = 0; k <= n; k++) kit.box('metal', a + ((b - a) * k) / n, (L1 + S2) / 2, zl, 0.06, S2 - L1, 0.1, 0, C.steel);
    kit.box('metal', (a + b) / 2, L1 + 0.1, zl, b - a, 0.1, 0.07, 0, C.steel);
  }
  g.pane([dm - dw, zl], [dm + dw, zl], L1 + 2.7, S2); kit.box('metal', (xp + xe) / 2, L1 + 2.66, zl, xe - xp, 0.07, 0.1, 0, C.steel); c.addPolygon(rect(dm - dw, zl - 0.07, dm + dw, zl + 0.07), S2 - L1 - 2.7, 'metal', 'glazing', L1 + 2.7);
  for (const s of [-1, 1]) { const e = dm + s * (dw - 0.06); g.pane([e, zl + 0.05], [e, zl + 0.05 + lw], L1 + 0.14, L1 + 2.56); for (const y of [0.1, 2.58]) g.box('metal', e, L1 + y, zl + 0.05 + lw / 2, 0.035, 0.08, lw, 0, C.steel); for (const o of [-1, 1]) g.b('metal').beam([e + o * 0.045, L1 + 0.75, zl + lw - 0.07], [e + o * 0.045, L1 + 1.75, zl + lw - 0.07], 0.028, 0.028, C.steelLight); }
}

/** One raised square, standing on its corner, on the wall plane z (looking to −z). */
function stud(B: GeoBuffer, x: number, y: number, z: number, h: number, t: number, c: THREE.Color): void {
  const P: V2[] = [[h, 0], [0, h], [-h, 0], [0, -h]], f = P.map(([a, b]) => B.vert(x + a, y + b, z - t, 0, 0, -1, (x + a) * 0.5, (y + b) * 0.5, c)); B.quad(f[3], f[2], f[1], f[0]);
  for (let i = 0; i < 4; i++) { const a = P[i], b = P[(i + 1) % 4], nx = (a[0] + b[0]) / h / 1.414, ny = (a[1] + b[1]) / h / 1.414, v = [[a, 0], [b, 0], [b, t], [a, t]].map((q) => { const [p, d] = q as [V2, number]; return B.vert(x + p[0], y + p[1], z - d, nx, ny, 0, p[0] * 0.5, d * 0.5, RELIEF_SIDE); }); B.quad(v[3], v[2], v[1], v[0]); }
}
/** Crosses of the relief, one letter a square: big ones and their fragments. */
const CROSS = ['..#.#..', '.##.##.', '##...##', '...#...', '##...##', '.##.##.', '..#.#..'], HALF = ['..#.#..', '.##.##.', '##...##', '...#...'], BITS = ['#..', '.#.', '..#'];

/** The end wall in dark red with its crosses, the counter, the screen on copper rods, pale piers at the wall's ends. */
function endWall(kit: WorldKit, g: GroupKit, R: CafeRoom): void {
  const { x0: X0, z1: Z1, s2: S2, south, flight: FL } = R, c = kit.collision, zw = south - 0.125, W = g.b('white');
  kit.box('white', (X0 + fx(Z1)) / 2, (L1 + S2) / 2, south - 0.105, fx(Z1) - X0 - 0.1, S2 - L1, 0.04, 0, RED, 0.5);
  for (const x of [X0 + 0.32, FL[0] - 0.42]) { g.box('granite', x, (L1 + S2) / 2 + 0.45, zw - 0.045, 0.5, S2 - L1 - 0.9, 0.09, 0, PALE, 0.5); g.box('granite', x, L1 + 0.45, zw - 0.05, 0.54, 0.9, 0.1, 0, col('#50565d'), 0.5); }
  g.box('white', 60.95, (L1 + S2) / 2, zw - 0.012, 0.62, S2 - L1, 0.024, 0, RED_DK, 0.5); // a darker strip from floor to ceiling
  const S = 0.115, motif = (x: number, y: number, rows: string[], k = 1): void => rows.forEach((r, j) => [...r].forEach((e, i) => { if (e !== '#') return; const u = (i - (r.length - 1) / 2) * S * k, v = ((rows.length - 1) / 2 - j) * S * k; stud(W, x + (u - v) * 0.707 * 1.06, y + (u + v) * 0.707 * 1.06, zw, S * k * 0.66, 0.05, (i + j) % 3 ? RELIEF : RED); }));
  for (const [x, y, m, k] of [[62.55, L1 + 3.2, CROSS, 1], [63.75, L1 + 2.95, HALF, 1], [62.35, L1 + 1.95, CROSS, 1], [63.5, L1 + 1.85, BITS, 1.1], [64.2, L1 + 3.35, BITS, 1], [64.35, L1 + 1.8, HALF, 0.9], [66.35, L1 + 3.25, HALF, 1],
    [67.15, L1 + 2.45, CROSS, 1], [66.3, L1 + 1.75, BITS, 1], [68.35, L1 + 3.15, CROSS, 1], [68.2, L1 + 1.75, CROSS, 0.9], [69.35, L1 + 2.35, HALF, 0.9], [69.4, L1 + 1.5, BITS, 1]] as [number, number, string[], number][]) motif(x, y, m, k);
  for (let k = 0; k < 16; k++) stud(W, 61.9 + ((k * 0.618) % 1) * 7.8, L1 + 1.4 + ((k * 0.377) % 1) * 2.2, zw, 0.08, 0.04, k % 2 ? RELIEF : RED);
  // the counter: as high and where it always was; its top stands 2 cm over what bullets hit
  pieceAt('counter_red~7.56~0.68~1.09', 64.3, L1 + 0.05, -77.35, Math.PI, 0x7e3839); c.addPolygon(rect(60.5, -77.7, 68.1, -77.0), 1.1, 'wood', 'desk', L1);
  const top = L1 + 1.14, put = (n: string, x: number, z: number, yaw = 0, hex?: number) => pieceAt(n, x, top, z, yaw, hex);
  put('espresso', 66.5, -77.3); put('grinder', 65.85, -77.28, 0.1); put('till', 61.3, -77.32, 0.1); put('jar', 62.25, -77.5, 0.4); put('jar', 62.5, -77.52, 1.9, 0xc9b27a); put('kettle', 67.45, -77.25, 2.2);
  for (let i = 0; i < 6; i++) put(`cup_paper~${[9, 14, 1, 7, 12, 3][i]}`, 63.0 + i * 0.105, -77.5 + (i % 2) * 0.02, i); for (let i = 0; i < 5; i++) put('bottle_small~1', 64.6 + i * 0.1, -77.2, i, [0xe9e4d8, 0x8a5a2a, 0x3a2118, 0xc9a24a, 0xe9e4d8][i]);
  // screens: a long one on rods over the counter, a small one on the wall
  const y = L1 + 2.55; pieceAt(`screen_rods~2.5~0.42~${(S2 - 0.1 - y).toFixed(2)}~4`, 62.75, y, -77.1, Math.PI, undefined, false);
  pieceAt('screen_rods~1.15~0.6~0.31~0', 65.3, L1 + 2.35, zw - 0.045, Math.PI, undefined, false);
  // sockets and a dark ledge behind the worktop
  g.box('wood', 64.3, L1 + 1.24, zw - 0.02, 6.2, 0.16, 0.04, 0, col('#33201a'), 0.5); for (let x = 61.9; x < 67.6; x += 0.95) g.box('paint', x, L1 + 1.24, zw - 0.043, 0.14, 0.08, 0.008, 0, col('#1b1c1e'));
}

/** Reeded walnut just inside the glass to the entrance hall, the clad column at its west end. */
function partition(kit: WorldKit): void {
  pieceAt('bar_reeded~6.1~0.8~1.13', 69.6, L1 + 0.05, -91.33, Math.PI); kit.collision.addPolygon(rect(66.5, -91.75, 72.7, -90.9), 1.15, 'wood', 'desk', L1);
  const top = L1 + 1.18; pieceAt('till', 71.2, top, -91.2, 0.25); pieceAt('plates_pile', 68.0, top, -91.3, 0); for (let i = 0; i < 3; i++) pieceAt(`cup_paper~${[11, 6, 1][i]}`, 68.6 + i * 0.11, top, -91.2 - i * 0.03, i);
  pieceAt('column_clad~0.62~3.43~1.13', 66.17, L1 + 0.05, -91.33, 0); kit.collision.addPolygon(rect(65.84, -91.66, 66.5, -91.0), 3.4, 'wood', 'prop', L1);
}

/** Tables in rows, leather chairs at the garden glass; the lanes between them lead from door to door. */
function seats(kit: WorldKit, g: GroupKit): void {
  const c = kit.collision, y = L1 + 0.05;
  // (2025 tour 9:13: the settee with its plank back to the door, two chairs facing it over a low table)
  const sx = 79.75, solid = (x: number, z: number, w: number, d: number, h: number) => c.addPolygon(rect(x - w / 2, z - d / 2, x + w / 2, z + d / 2), h, 'wood', 'prop', L1);
  pieceAt('settee_plank~2', sx, y, -87.3, 0); solid(sx, -87.3, 1.58, 0.82, 0.75); pieceAt('table_low~1.1~0.5~0.38', sx, y, -86.38, 0.03); solid(sx, -86.38, 1.1, 0.5, 0.42); pieceAt('cup_paper~1', sx + 0.3, y + 0.38, -86.3, 1); pieceAt('files~3~4', sx - 0.28, y + 0.38, -86.42, 1.7);
  for (const s of [-1, 1]) { pieceAt('lounger', sx + s * 0.46, y, -85.5, Math.PI + s * 0.09); solid(sx + s * 0.46, -85.48, 0.8, 0.8, 0.8); }
  const table = (x: number, z: number, turned: boolean, pale: boolean) => {
    pieceAt(pale ? 'table_pale~1.2~0.75' : 'table_oak~1.2~0.75', x, L1 + 0.04, z, turned ? Math.PI / 2 : 0);
    for (const a of [-1, 1]) for (const s of [-1, 1]) if (((x * 7.3 + z * 3.1 + a * 2 + s * 5) % 9 + 9) % 9 > 0.8) {
      const px = turned ? x + s * 0.68 : x + a * 0.32, pz = turned ? z + a * 0.32 : z + s * 0.68, yaw = (turned ? (s > 0 ? -Math.PI / 2 : Math.PI / 2) : (s > 0 ? Math.PI : 0)) + Math.sin(x * 5 + z * 9 + a * 3 + s) * 0.35;
      if (pale) pieceAt('chair_tub', px, y, pz + (s > 0 ? 0.06 : -0.06), yaw, 0x868f95); else oakChair(g, px, y, pz, yaw);
    }
    const w = turned ? 0.75 : 1.2, d = turned ? 1.2 : 0.75; solid(x, z, w, d, 0.78);
  };
  for (const [x, z] of [[61.0, -94.0], [63.6, -93.6], [61.6, -90.4], [61.5, -87.0], [64.5, -87.0], [67.5, -87.0], [70.5, -87.0], [64.5, -83.5], [67.5, -83.5], [70.5, -83.5], [73.5, -84.3], [79.6, -83.6], [62.4, -84.6], [73.5, -81.0], [76.5, -81.0], [79.6, -81.0], [61.4, -80.4], [67.5, -80.6], [70.5, -80.6]] as V2[]) table(x, z, x > 79, z === -87 && x > 63);
}

/** Coffers of walnut with slats in them under a dark slab; along the Quad's glass a smooth white soffit with small lamps. */
function overhead(kit: WorldKit, g: GroupKit, R: CafeRoom): void {
  const { x0: X0, z1: Z1, s2: S2, flight: FL } = R, zN = GJB_HALL.back, xp = N.passage, zl = N.landing, zE = Z1 - 0.2;
  // extents of the timber: east edge at z, north and south edge at x
  const east = (z: number): number => (z > FL[1] - 0.2 ? FL[0] - 0.1 : z < zl ? xp - 0.1 : fx(z) - 0.15), north = (x: number): number => (x > xp - 0.1 ? zl : zN) + 0.1, south = (x: number): number => (x > FL[0] - 0.2 ? FL[1] : Z1) - 0.2;
  const dark = [[XC, zN], [xp, zN], [xp, zl], [fx(zl), zl], [fx(FL[1]), FL[1]], [FL[0], FL[1]], [FL[0], Z1], [XC, Z1]] as V2[]; ceiling(kit, dark, S2 - 0.02, DARK);
  ceiling(kit, rect(X0, zN, XC, Z1), S2 - 0.3, C.ceiling, g); ceiling(kit, [[FL[2], FL[1]], [fx(FL[1]), FL[1]], [fx(Z1), Z1], [FL[2], Z1]], S2 - 0.02, C.ceiling, g);
  g.box('wood', XC, S2 - 0.27, (zN + zE) / 2, 0.06, 0.52, zE - zN - 0.1, 0, WALNUT, 0.5);
  for (let z = zN + 0.25; z < zE; z += 0.19) { const e = east(z); g.box('wood', (XC + e) / 2, S2 - 0.3, z, e - XC - 0.06, 0.09, 0.05, 0, SLAT, 0.5); }
  const nx: number[] = [], nz: number[] = []; for (let x = XC + GRID; x < 80.9; x += GRID) nx.push(x); for (let z = zN + 0.35; z < zE; z += GRID) nz.push(z);
  for (const x of nx) { const a = north(x), b = south(x); g.box('wood', x, S2 - 0.43, (a + b) / 2, 0.09, 0.18, b - a, 0, WALNUT, 0.5); }
  for (const z of nz) { const e = east(z); g.box('wood', (XC + e) / 2, S2 - 0.425, z, e - XC - 0.06, 0.17, 0.09, 0, WALNUT, 0.5); }
  // lamps: round ones between the slats in every other coffer, smaller ones in the white soffit
  const spot = (x: number, y: number, z: number, r: number) => { g.box('metal', x, y + 0.012, z, r * 2 + 0.05, 0.05, r * 2 + 0.05, 0, col('#c9cccd')); g.light(x, y - 0.016, z, r * 1.6, 0.014, r * 1.6); };
  nx.forEach((x, i) => nz.forEach((z, j) => { const px = x - GRID / 2, pz = z + GRID / 2; if ((i + j) % 2 || px > east(pz) - 0.4 || pz > south(px) - 0.2 || pz < north(px)) return; spot(px, S2 - 0.37, pz, 0.075); }));
  for (let z = zN + 1.1; z < Z1 - 0.5; z += 2.2) for (const x of [X0 + 1.1, XC - 1.1]) spot(x, S2 - 0.325, z, 0.055);
  for (const p of [[64, -90], [65, -81], [77, -84]]) kit.lampPoints.push(new THREE.Vector3(p[0], S2 - 0.8, p[1]));
  ceiling(kit, [[xp, zN], [fx(zN), zN], [fx(zl), zl], [xp, zl]], S2 - 0.4, C.ceiling, g);
  for (const z of [-93.5, -89.6]) tube(g, 75.3, S2 - 0.4, z, 1.2, true);
}
