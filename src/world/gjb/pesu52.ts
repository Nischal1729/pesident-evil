/**
 * PESU 52: the hackathon room over GJB's admission hall (layout GJB_P52, heights counted from its floor).
 *
 * Where: the owner's words only ("right above you when you walk through the side entrance and go front a bit … between the meeting rooms
 * and the exam halls"; from the meeting rooms a door on the right). No film shows its door or its name: the place is a reading.
 * Look: the room behind the glass beside the lobby's stair (2025 tour 6:20–6:24), taken for this one: cream floor tiles, ribbed pale
 * ceiling with thin lines of light, drum lamps in cream, orange and red on dark stems, pale square columns, black mesh chairs on
 * cantilever frames at long dark tables, tables' ends and partitions of pale wood, high tables with high chairs, a counter of pale wood
 * with a rust-coloured top, dark boxes of loudspeakers and coolers on the walls. Ours: everything of the hackathon.
 */
import * as THREE from 'three';
import { hash2 } from '../geom';
import { col, type WorldKit } from '../kit';
import { GJB_AC, GJB_G, GJB_L1, GJB_LOBBY, GJB_P52, type V2 } from '../layout';
import { raised } from '../raise';
import type { SignUVs } from '../signs';
import { G_COLS } from './admission';
import { darkGlass } from './eastglass';
import { led } from './examhalls';
import { C, ceiling, floor } from './rooms';
import { beanBag, highChair, taskChair } from './seats';
import { handrail, U, V3 } from './undercroft';
import { GroupKit, rect, stairSlope } from './util';

type R4 = readonly [number, number, number, number];
const P = GJB_P52, Y = P.y, [X0, Z0, X1, Z1] = P.room, N = P.nook, B = P.bay, D = P.bridge, [D0, D1] = P.door, [EH, EF] = P.east, W = P.west;
/** underside of the Quad's floor, of the ribs */
const TOP = GJB_L1 - GJB_G.slab - Y, RIB = 2.44;
const CREAM = col('#cdc6b6'), WALL = col('#ebe9e3'), DARKW = col('#4a4745'), PALE = col('#c9bda6'), RUST = col('#7c3a20'), COLM = col('#cfccc4'), TABLE = col('#2c2b2b'), STEEL = col('#3b3f44'), GLASS0 = 0.06;
/** glass: beside the lobby's stair (its line follows the parapet, nelobby.ts), over the granite beside the way to the exam centre */
const PANES: [V2, V2, number, number][] = [[[48.9, -108.34], [53.2, -108.82], Y + GLASS0, GJB_LOBBY.ceil - 0.02], [[25.6, -106.13], [31.0, -106.13], Y + GLASS0, 5.42]];

export function buildPesu52(world: WorldKit, signs: SignUVs): void {
  const g = new GroupKit(world), kit = g.pen();
  raised(Y, () => { shell(kit, g); ways(kit, g, signs); tables(kit, g, signs); fittings(kit, g, signs); });
  for (const [a, b, y0, y1] of PANES) g.pane(a, b, y0, y1);
  for (const [x, z] of [[29.5, -101], [39, -98.6], [45.5, -94.5], [50.5, -105]]) world.lampPoints.push(new THREE.Vector3(x, Y + 2.1, z));
  const inside = (c: THREE.Vector3) => c.y > 2.6 && c.y < GJB_L1 && c.x > 22 && c.x < 64 && c.z > -110 && c.z < -91;
  g.build('interior:gjb_p52', [42, -98], 1e9, darkGlass(world, 'gk:farP52', PANES.map(([a, b, y0, y1]) => [a, b, y0, y1])), (c) => inside(c)
    || (c.y < 5.2 && ((c.x > 57 && c.x < 70 && c.z > -101 && c.z < -88) || (c.x > 46 && c.x < 66 && c.z < -107.5 && c.z > -113.5) || (c.x > 20 && c.x < 36 && c.z < -106 && c.z > -113))));
}

// ------------------------------------------------------------------------------------------------ shell
function shell(kit: WorldKit, g: GroupKit): void {
  const c = kit.collision, parts: R4[] = [P.room, N, B, D];
  for (const r of parts) { floor(g, rect(...r), 0.01, CREAM, 'polished', 1.2); c.addPolygon(rect(...r), 0.14, 'concrete', 'floor', -0.14); ceiling(kit, rect(...r), TOP - 0.02, col('#8d8b87'), g); }
  // ribs along the room, lines of light between them, every second one over the tables
  const ribs = g.b('white'), rib = col('#d6d3cb');
  const run = (x0: number, x1: number, z0: number, z1: number) => { for (let z = z0 + 0.1; z < z1; z += 0.19) ribs.box((x0 + x1) / 2, (RIB + TOP) / 2, z, x1 - x0, TOP - RIB, 0.06, 0, rib, 0.5); };
  run(X0, D[2], D[1], Z1); run(X0, X1, Z0, D[1]); run(N[0], N[2], N[1], N[3]); run(B[0], B[2], B[1], B[3]);
  for (const [x, z, l] of [[28.6, -104.8, 5], [28.4, -101.2, 6], [28.4, -97.2, 6], [28.4, -93.6, 6], [37.4, -101.0, 5], [43.4, -101.0, 5], [37.4, -96.6, 5], [43.4, -96.6, 5], [38.2, -93.0, 5], [45.5, -93.0, 5], [51.5, -101.2, 3.6], [51.8, -95.2, 3.4], [50.5, -106.2, 4.4], [56.4, -94.5, 3.4]]) led(g, x, RIB + 0.02, z, l, true);
  // walls: white, a dark band of skirting; towards the vestibule and the stairs the granite is theirs
  const wall = (a: V2, b: V2, side: number, k = WALL, y0 = 0, y1 = TOP) => { kit.segBox('white', a, b, y0, y1, 0.05, k, 0, 0, 0.5); if (!y0) kit.segBox('polished', a, b, 0, 0.12, 0.02, STEEL, side * 0.03, 0, 0.5); };
  wall([X0, Z1 + 0.03], [D[2], Z1 + 0.03], 1); c.addPolygon(rect(22.7, Z1 + 0.05, D[2], Z1 + 0.2), TOP, 'concrete', 'wall');
  wall([X0 - 0.02, W.z[1]], [X0 - 0.02, Z1], 1);
  wall([N[0] - 0.03, N[1]], [N[0] - 0.03, N[3]], 1); wall([N[2] + 0.03, N[1]], [N[2] + 0.03, N[3]], -1); wall([N[2], Z0 - 0.03], [B[0], Z0 - 0.03], -1);
  wall([N[0], N[1] - 0.03], [N[2], N[1] - 0.03], -1, WALL, 0, GLASS0); wall([31.0, N[1] - 0.03], [N[2], N[1] - 0.03], -1, WALL, 0.001);
  wall([B[0] - 0.03, B[1]], [B[0] - 0.03, B[3]], 1, DARKW); wall([B[2] + 0.03, B[1]], [B[2] + 0.03, Z0], -1, DARKW); wall([X1 - 0.03, Z0], [X1 - 0.03, D[1]], -1, DARKW);
  wall([X1, D[1] + 0.03], [D[2], D[1] + 0.03], -1);
  // (what is solid behind them where nothing else stands: the vestibule's upper half, the edge of the bay)
  c.addPolygon(rect(N[2], Z0 - 0.3, B[0], Z0), TOP, 'concrete', 'wall'); c.addPolygon(rect(N[2], N[1] - 0.3, 34.2, Z0), TOP, 'concrete', 'wall'); c.addPolygon(rect(47, B[1], B[0], Z0), TOP, 'concrete', 'wall');
  c.addPolygon(rect(N[0], N[1] - 0.3, N[2], N[1]), TOP, 'concrete', 'wall'); c.addPolygon(rect(X1, D[1], D[2], D[1] + 0.06), TOP, 'concrete', 'wall'); c.addPolygon(rect(B[2], -109.2, 54.1, D[1]), TOP, 'concrete', 'wall');
  // columns over those of the hall, pale with a joint
  for (const [x, z] of G_COLS) { kit.box('white', x, TOP / 2, z, 1.1, TOP, 1.1, 0, COLM, 0.5); for (const y of [0.9, 1.8]) kit.box('dark', x, y, z, 1.108, 0.012, 1.108, 0, col('#8e8b84')); }
  // partition with two openings: pale wood below, glass in dark frames above
  const xs = P.split, runs: V2[] = [[Z0, P.gaps[0][0]], [P.gaps[0][1], P.gaps[1][0]], [P.gaps[1][1], Z1]];
  for (const [a, b] of runs) {
    c.addPolygon(rect(xs - 0.06, a, xs + 0.06, b), TOP, 'metal', 'glazing');
    g.box('wood', xs, 0.5, (a + b) / 2, 0.09, 1.0, b - a, 0, PALE, 0.5); g.pane([xs, a], [xs, b], 1.0, RIB);
    for (const y of [1.02, RIB - 0.03]) g.box('metal', xs, y, (a + b) / 2, 0.1, 0.06, b - a, 0, STEEL);
    const n = Math.max(1, Math.round((b - a) / 1.3)); for (let k = 0; k <= n; k++) g.box('metal', xs, (1 + RIB) / 2, a + 0.03 + ((b - a - 0.06) * k) / n, 0.1, RIB - 1, 0.06, 0, STEEL);
  }
}

// ------------------------------------------------------------------------------------------------ the two ways up
function steps(kit: WorldKit, alongX: boolean, a: number, b: number, m: number, w: number, y0: number, y1: number, n: number, base: (u: number, top: number) => number): void {
  const run = (b - a) / n, r = (y1 - y0) / n;
  for (let i = 0; i < n; i++) {
    const u = a + (i + 0.5) * run, top = y0 + r * (i + 1), lo = base(u, top), k = i % 4 < 2 ? col('#77756f') : col('#a9a69e'), d = Math.abs(run) + 0.004;
    if (alongX) { kit.box('granite', u, (lo + top) / 2, m, d, top - lo, w, 0, k, 0.5); kit.box('dark', u - run / 2 - Math.sign(run) * 0.003, top - r / 2 - 0.02, m, 0.006, r - 0.05, w, 0, col('#3a3936')); }
    else { kit.box('granite', m, (lo + top) / 2, u, w, top - lo, d, 0, k, 0.5); kit.box('dark', m, top - r / 2 - 0.02, u - run / 2 - Math.sign(run) * 0.003, w, r - 0.05, 0.006, 0, col('#3a3936')); }
  }
}
function ways(kit: WorldKit, g: GroupKit, signs: SignUVs): void {
  const c = kit.collision, F = GJB_LOBBY.floor - Y, zm = (D0 + D1) / 2, w = D1 - D0, slab = 0.32, XL = 59.2;
  // from the meeting rooms: through the aisle's west front and up over the corner of the sports hall's gallery
  const at = (x: number) => F + (-F * (EF - x)) / (EF - EH);
  steps(kit, true, EF, EH, zm, w - 0.02, F, 0, P.steps, (x, top) => (x > XL ? F : top - slab - 0.15));
  stairSlope(c, rect(XL, D0, EF, D1), [EF, zm], [EH, zm], F, 0, P.steps, 3); const half = (EF - EH) / P.steps / 2; c.addRamp(rect(EH, D0, XL, D1), [XL, zm], [EH + half, zm], at(XL) - F / P.steps / 2, 0, 'concrete', 'stair', slab);
  const fr = GJB_LOBBY.lounge, H = fr.ceil - Y, hd = F + 2.6, px = P.front;
  for (const [z, s] of [[D0, 1], [D1, -1]]) { kit.box('white', (EH + px) / 2, (F + TOP) / 2, z + s * 0.02, px - EH, TOP - F, 0.04, 0, WALL, 0.5); handrail(kit, V3(EF + 0.1, F + 0.92, z + s * 0.09), V3(EH, 0.92, z + s * 0.09)); }
  kit.box('polished', (EF + px) / 2, F + 0.006, zm, px - EF, 0.012, w, 0, col('#8f8f8c'), 0.5);
  kit.box('white', px, (hd + H) / 2, zm, 0.1, H - hd, w, 0, WALL, 0.5); kit.box('white', px - 0.1, (hd + TOP) / 2, zm, 0.1, TOP - hd, w, 0, WALL, 0.5); c.addPolygon(rect(px - 0.16, D0, px + 0.06, D1), TOP - hd, 'concrete', 'wall', hd);
  for (const z of [D0 + 0.05, D1 - 0.05]) g.box('wood', px - 0.04, F + 1.3, z, 0.3, 2.6, 0.1, 0, PALE, 0.5); g.box('wood', px - 0.04, hd - 0.04, zm, 0.3, 0.1, w, 0, PALE, 0.5);
  // (from x 59 on the floor of the hall on the Quad's level hangs lower)
  const lc = 5.24 - Y; ceiling(kit, rect(59, D0, px - 0.1, D1), lc, C.ceiling, g); kit.box('white', 58.98, (lc + TOP) / 2, zm, 0.06, TOP - lc, w, 0, WALL, 0.5); ceiling(kit, rect(EH, D0, 59, D1), TOP - 0.03, C.ceiling, g); for (const x of [60.2, 61.9]) led(g, x, lc, zm, 1.2, true);
  kit.signQuad(signs.s52.plate, px + 0.066, hd + 0.34, zm, 2.2, 0.39, 1, 0, true);
  // the stretch of the bridge's edge left and right of the stair's head, up to the lounge's wall
  for (const [a, b] of [[D[1], D0], [D1, Z1]]) { kit.box('white', D[2] + 0.03, TOP / 2, (a + b) / 2, 0.06, TOP, b - a, 0, WALL, 0.5); c.addPolygon(rect(D[2], a, D[2] + 0.1, b), TOP, 'concrete', 'wall'); }
  for (const [z, s] of [[D0, -1], [D1, 1]]) c.addPolygon(rect(EH, Math.min(z, z + s * 0.08), px, Math.max(z, z + s * 0.08)), TOP - F, 'concrete', 'wall', F);

  // from the way to the exam centre, south of its stair's head
  const A = GJB_AC.y - Y, [x0, x1] = W.x, [f, h] = W.z, xm = (x0 + x1) / 2;
  steps(kit, false, f, h, xm, x1 - x0, A, 0, W.steps, () => A - 0.05);
  stairSlope(c, rect(x0 - 0.1, f, x1 + 0.1, h), [xm, f], [xm, h], A, 0, W.steps, 3);
  for (const [x, s] of [[x0 - 0.02, 1], [x1 + 0.06, -1]]) { kit.box('white', x, (A + TOP) / 2, (f + h) / 2, 0.08, TOP - A, h - f, 0, WALL, 0.5); handrail(kit, V3(x + s * 0.1, A + 0.92, f + 0.1), V3(x + s * 0.1, 0.92, h)); }
  ceiling(kit, rect(x0, f, x1, h), TOP - 0.03, C.ceiling, g); led(g, xm, TOP - 0.03, -104.7, 1.6, false);
  kit.signQuad(signs.s52.plate, xm, 1.02, f - 0.02, 2.0, 0.35, 0, -1, true);
}

// ------------------------------------------------------------------------------------------------ tables and seats
function top(g: GroupKit, c: WorldKit['collision'], x: number, z: number, lx: number, lz: number, h: number, k: THREE.Color, solid = true): void {
  g.box('wood', x, h - 0.02, z, lx, 0.045, lz, 0, k, 0.5); if (solid) c.addPolygon(rect(x - lx / 2, z - lz / 2, x + lx / 2, z + lz / 2), h, 'wood', 'desk');
}
const yaw = (d: number): number => (d > 0 ? -Math.PI / 2 : Math.PI / 2);
function tables(kit: WorldKit, g: GroupKit, signs: SignUVs): void {
  const c = kit.collision;
  for (const [x, z, n, k] of [[37.9, -101.2, -1, 0], [42.4, -101.2, -1, 1], [40.3, -100.8, 1, 1], [40.2, -96.8, -1, 0], [36.95, -96.4, 1, 1]]) screen(kit, g, x, z, n, signs.s52.code[k]);
  // two long ones with the screens back to back down the middle; a rail of sockets, ends of pale wood
  for (const [x0, x1, z] of [[36, 43.2, -101], [36, 43.2, -96.6]]) {
    const L = x1 - x0, xm = (x0 + x1) / 2; top(g, c, xm, z, L - 0.08, 1.3, 0.75, TABLE);
    for (const x of [x0 + 0.03, x1 - 0.03, xm]) g.box('wood', x, x === xm ? 0.37 : 0.5, z, 0.05, x === xm ? 0.7 : 1.0, 1.34, 0, PALE, 0.5);
    g.box('metal', xm, 0.78, z, L - 0.5, 0.05, 0.08, 0, STEEL);
    for (let i = 0; i < 6; i++) for (const s of [-1, 1]) { const u = hash2(i + z, s + 2), x = x0 + 0.75 + i * 1.14 + (u - 0.5) * 0.2; if (u < 0.16) continue; taskChair(g, x, z + s * (0.98 + u * 0.35), 1, yaw(-s) + (u - 0.5) * 1.1, 0.014); }
  }
  // high tables on the way to the meeting rooms
  for (const [x, z] of [[46.2, -94.6], [46.2, -102.0]]) { top(g, c, x, z, 2.4, 0.8, 1.06, TABLE); for (const e of [-1.15, 1.15]) g.box('wood', x + e, 0.52, z, 0.06, 1.04, 0.8, 0, col('#454545'), 0.5); for (const [o, s] of [[-0.6, -1], [0.55, -1], [-0.45, 1], [0.7, 1]]) highChair(g, x + o, z + s * 0.72, yaw(-s) + (hash2(x + o, z) - 0.5)); }
  // counter of pale wood with the rust-coloured top at the head of the west stair
  const qx = 27.4, qz = -101.5; top(g, c, qx, qz, 1.0, 2.6, 1.02, RUST); g.box('wood', qx, 0.5, qz, 0.92, 1.0, 2.5, 0, PALE, 0.5); g.box('dark', qx, 1.03, qz + 0.5, 0.5, 0.006, 0.7, 0, col('#5b564e')); taskChair(g, qx + 1.0, qz + 0.3, -1, 0.5);
  // soft corner in the nook, one more in the bay
  const S = ['#c4562a', '#3d5a80', '#6d7a46', '#8a8d90', '#a83a32'].map((k) => col(k));
  for (const [x, z, a, k] of [[29.2, -104.9, 2.2, 0], [30.6, -105.1, 1.2, 1], [32.3, -104.7, 0.5, 2], [30.0, -103.2, 4.6, 3], [49.0, -105.5, 0.9, 4], [50.3, -104.4, 2.6, 1], [52.4, -104.9, 3.5, 0]]) beanBag(g, c, x, z, a, S[k]);
  top(g, c, 51.4, -106.0, 0.9, 0.9, 0.36, PALE);
  // long shelf along the glass of the bay: what the teams built with
  g.box('wood', 51.0, 0.78, -107.85, 5.2, 0.05, 0.72, 0, PALE, 0.5); g.box('white', 51.0, 0.38, -107.9, 5.1, 0.74, 0.6, 0, col('#d9d5ca'), 0.5); c.addPolygon([[48.0, -108.4], [B[2], -109], [B[2], -107.48], [48.0, -107.48]], 0.81, 'wood', 'desk');
  for (const x of [49.3, 52.2]) printer(g, x, 0.81, -107.86);
  // lockers and a shelf of boxes against the south wall, west half
  for (let i = 0; i < 7; i++) { const x = 27.3 + i * 0.62; g.box('metal', x, 0.95, Z1 - 0.26, 0.6, 1.9, 0.46, 0, i % 3 ? col('#7d8a92') : col('#c4562a'), 0.5); g.box('dark', x, 1.4, Z1 - 0.494, 0.3, 0.012, 0.006, 0, U.BLACK); g.box('dark', x + 0.22, 1.0, Z1 - 0.496, 0.03, 0.1, 0.012, 0, U.BLACK); }
  c.addPolygon(rect(26.98, Z1 - 0.5, 31.35, Z1), 1.9, 'metal', 'prop');
}
/** Flat screen on its foot, a page of code on it; `n`: the way it looks along z. */
function screen(kit: WorldKit, g: GroupKit, x: number, z: number, n: number, uv: [number, number, number, number]): void {
  const y = 0.775, blk = col('#17181a'); g.box('metal', x, y + 0.006, z - n * 0.04, 0.22, 0.012, 0.16, 0, blk); g.box('metal', x, y + 0.12, z - n * 0.05, 0.04, 0.24, 0.02, 0, blk);
  g.box('dark', x, y + 0.3, z, 0.56, 0.335, 0.026, 0, blk); g.box('dark', x, y + 0.3, z - n * 0.022, 0.34, 0.2, 0.03, 0, blk); kit.signQuad(uv, x, y + 0.303, z + n * 0.0145, 0.54, 0.304, 0, n, true);
  g.box('dark', x + 0.03, y + 0.008, z + n * 0.27, 0.4, 0.014, 0.13, 0, blk); g.box('dark', x + 0.3, y + 0.011, z + n * 0.26, 0.055, 0.02, 0.095, 0.2, blk);
}
/** Frame printer with a half-made skull on its bed. */
function printer(g: GroupKit, x: number, y: number, z: number): void {
  const k = col('#232529'), M = g.b('metal'), p = (a: number, b: number, d: number): [number, number, number] => [x + a, y + b, z + d];
  for (const a of [-0.22, 0.22]) { M.beam(p(a, 0, 0), p(a, 0.48, 0), 0.03, 0.03, k); M.beam(p(a, 0.02, -0.24), p(a, 0.02, 0.24), 0.03, 0.04, k); }
  M.beam(p(-0.22, 0.48, 0), p(0.22, 0.48, 0), 0.03, 0.03, k); M.beam(p(-0.22, 0.27, 0.02), p(0.22, 0.27, 0.02), 0.02, 0.03, col('#c4562a')); g.box('metal', x + 0.04, y + 0.25, z + 0.03, 0.07, 0.09, 0.06, 0, col('#c4562a')); g.box('metal', x, y + 0.07, z, 0.3, 0.014, 0.3, 0, col('#8b9093'));
  const B2 = g.b('white'); B2.cylinder(x - 0.02, y + 0.077, z, 0.055, 0.05, 9, col('#e8e4d6')); B2.cylinder(x - 0.02, y + 0.127, z, 0.07, 0.05, 9, col('#e8e4d6')); g.box('metal', x + 0.2, y + 0.58, z - 0.02, 0.07, 0.2, 0.2, 0, col('#3d5a80'));
}

// ------------------------------------------------------------------------------------------------ lamps, boards, screens
function drum(g: GroupKit, x: number, z: number, k: THREE.Color): void {
  const S = g.b('paint'), r = 0.27, y = 2.02, h = 0.2, n = 18; g.b('metal').beam([x, y + h, z], [x, TOP, z], 0.016, 0.016, U.BLACK);
  S.cylinder(x, y, z, r, h, n, k); const q: V2[] = Array.from({ length: n }, (_, i) => [x + Math.cos((i / n) * 6.2832) * (r - 0.01), z + Math.sin((i / n) * 6.2832) * (r - 0.01)]); g.b('white').flatPoly(q, y + 0.004, col('#f3ead6'), 1, true); g.light(x, y - 0.004, z, 0.16, 0.012, 0.16);
}
function fittings(kit: WorldKit, g: GroupKit, signs: SignUVs): void {
  const S = signs.s52, K = [col('#e4dac2'), col('#c4562a'), col('#a83a32')];
  [[37.2, -101, 1], [39.6, -101, 0], [42, -101, 2], [37.2, -96.6, 0], [39.6, -96.6, 2], [42, -96.6, 0], [46.2, -94.6, 1], [46.2, -102, 0], [51.4, -106, 1], [27.4, -101.5, 2], [30.6, -104.5, 0]].forEach(([x, z, k]) => drum(g, x, z, K[k]));
  // white boards full of plans between the columns of the south wall, the name over the lockers' end
  const zs = Z1 - 0.005, board = (x: number, w: number, k: number) => { g.box('metal', x, 1.45, zs - 0.012, w + 0.08, w * 0.4167 + 0.08, 0.03, 0, col('#a9adb0')); kit.signQuad(S.boards[k], x, 1.45, zs - 0.032, w, w * 0.4167, 0, -1, false); g.box('metal', x, 1.45 - w * 0.2083 - 0.06, zs - 0.05, w * 0.5, 0.02, 0.08, 0, col('#a9adb0')); };
  board(36.2, 2.7, 1); board(39.5, 2.7, 0); board(44.9, 2.7, 2);
  kit.signQuad(S.name, 48.4, 1.62, zs - 0.022, 2.1, 0.45, 0, -1, true); g.box('white', 48.4, 1.62, zs - 0.008, 2.2, 0.55, 0.02, 0, col('#e9e7e1'));
  // names of the teams where one comes up from the exam centre, the clock on the dark wall at the far end
  kit.signQuad(S.teams, X0 + 0.022, 1.5, -97.6, 2.5, 1.34, 1, 0, false); g.box('metal', X0 + 0.01, 1.5, -97.6, 0.014, 1.4, 2.56, 0, STEEL);
  g.box('dark', X1 - 0.09, 1.55, -100.6, 0.08, 1.16, 2.5, 0, U.BLACK); kit.signQuad(S.clock, X1 - 0.135, 1.55, -100.6, 2.36, 1.07, -1, 0, true);
  g.box('white', X0 + 0.05, 1.72, -93.6, 0.06, 0.5, 2.0, 0, col('#e9e7e1')); kit.signQuad(S.name, X0 + 0.085, 1.72, -93.6, 1.9, 0.41, 1, 0, true);
  // loudspeakers, room coolers
  for (const [x, z, d] of [[B[0] + 0.14, -106.6, 1], [B[2] - 0.14, -103.9, -1]]) { g.box('dark', x, 1.95, z, 0.24, 0.66, 0.36, 0, col('#17181a')); g.box('metal', x + d * 0.125, 1.95, z, 0.006, 0.58, 0.3, 0, col('#2a2c30')); }
  for (const [x, z] of [[40.9, Z0 + 0.14], [30.2, Z1 - 0.14]]) g.box('white', x, 2.2, z, 1.0, 0.3, 0.24, 0, col('#eceae6'), 0.5);
  // cables from the tables to the columns, taped down
  const T = g.fb('dark'); for (const [x0, z0, x1, z1] of [[43.3, -101, 48.3, -99.1], [43.3, -96.6, 48.3, -98.7], [39.6, -95.9, 39.6, Z1 - 0.1]]) { const l = Math.hypot(x1 - x0, z1 - z0), nx = (-(z1 - z0) / l) * 0.05, nz = ((x1 - x0) / l) * 0.05; T.flatPoly([[x0 + nx, z0 + nz], [x1 + nx, z1 + nz], [x1 - nx, z1 - nz], [x0 - nx, z0 - nz]], 0.016, col('#2b2c2e'), 1); }
}
