/**
 * The hall behind PEOPLES EDUCATION SOCIETY on the 1st floor, entered from the porch over the drive-through through sliding doors that stand
 * open: polished brown marble, a deep coffered ceiling of dark wood with a carved round field and bands of knots in its middle, the elephant
 * relief beside the doors between granite pylons, rows of oak chairs before it, a glazed front to the garden. Opposite, a wall of rough
 * granite slabs with copper strips; right of it a gallery spans the hall, under it a low way with a slatted ceiling from the lift and the
 * stair of the entrance lobby (gjb/nelobby.ts) past the red cafe's glass (redcafe.ts) to a blue-grey wall with two cake cases. Along the
 * plaza side a free-standing stair between high bronze cheeks goes up to the gallery in two flights.
 * Sources: 2025 tour gjbx_uxqjCJBCP_g 9:20–9:56 (inside; 9:24–9:31 the low way and under the stair), 10:16–10:24 (through the doors);
 * gjb_tour 2:53–3:39 (3:26–3:38 ceiling, granite wall, stair and gallery).
 * Ours: the stair core of the block stands behind the stair (dark panes before it, the film has clear glass there); the gallery ends at a
 * wall, in the film it goes on as an unfinished lounge.
 */
import * as THREE from 'three';
import { pieceAt } from '../dressing/furniture';
import { oakChair } from './rooms';
import { col, type DetailKey, type WorldKit } from '../kit';
import { driveFootpathZ, GJB_EAST, GJB_HALL, GJB_L1, GJB_L2, GJB_LOBBY, type V2 } from '../layout';
import { GeoBuffer } from '../buildings';
import { clearGlazing, fx } from './eastglass';
import { FACE } from './faceKit';
import { ceilingBits, cladding } from './lobbykit';
import { buildRelief } from './relief';
import { PORCH_DOORS } from './roaddeck';
import { gridCover, GroupKit, rect, underFloor } from './util';

const S = driveFootpathZ, L1 = GJB_L1, H = GJB_HALL, Y = L1 + H.step, TOP = H.top, L2 = GJB_L2;
const MARBLE = col('#4e4b48'), BLACKSQ = col('#1d1e20'), GRANITE = col('#bdbbb4'), BASE = col('#434b56'), SLATE = col('#76808c'), WOOD = col('#55463a'), PANEL = col('#3b312a'), BRONZE = col('#5b4a43'), SOFFIT = col('#2e2522'), COPPER = col('#a4623c'), STEEL = col('#b6b9bb');
/** where the relief's wall ends and the south-east part of the hall begins */
const ZB = -106.07;
/** the relief's wall stands between the pylon beside the doors and the one at its other end, turned about 110° to the doors (2025 tour 9:38, 9:54) */
const RELIEF: [V2, V2] = [[67.0, S(67.0) + 0.3], [H.relief - 0.2, ZB - 1.0]];
/** gallery: z of its edge, underside of the slats below it */
const EDGE = -99.5, LOW = L1 + 3.42;
/** the granite wall before the lobby stair's well: its west end, its north and south face */
const BLOCK = { x0: 71.0, zn: -100.75, zs: GJB_LOBBY.voidZ - 0.2 };
/** stair: two flights of 13 steps with a landing between them */
const STAIR = { x0: 59.8, x1: 62.9, n: 13, tread: 0.3, rest: 1.3, foot: EDGE - 8.5 }, RISE = (L2 - Y) / (2 * STAIR.n);

export function buildEntranceHall(kit: WorldKit): void {
  const g = new GroupKit(kit);
  shell(kit, g);
  ceiling(kit, g);
  clearGlazing(kit, g, H.front.s0, H.front.s1, L1, TOP, [L1 + 2.6, L1 + 4.2, L1 + 5.8]);
  stair(kit, g);
  gallery(kit, g);
  granite(kit, g);
  south(kit, g);
  things(kit, g);
  buildRelief(g, RELIEF[0], RELIEF[1], Y, TOP);
  const far = new THREE.Group(); far.add(standIn(kit));
  // (from the lobby right below only the stairwell shows, not the hall)
  g.build('interior:gjb_hall', [66, -107], 58, far, (cam) => Math.hypot(cam.x - 66, cam.z + 107) < 58 && !(cam.y < L1 - 0.5 && cam.x < fx(cam.z) && cam.z < -101 && cam.z > S(Math.min(cam.x, 80))));
  gridCover(kit, [[H.x0, S(H.x0)], [80, S(80)], [fx(H.back), H.back], [H.x0, H.back]], TOP + 0.9);
}

/** Floor and walls. */
function shell(kit: WorldKit, g: GroupKit): void {
  const C = kit.collision, xW = H.x0, xR = H.relief;
  const V = GJB_LOBBY, xv = V.stair[0] - 0.2, zv = V.voidZ - 0.2;
  const plan: V2[] = [[xW, S(xW) - 0.9], [xR, S(xR) - 0.05], [xR, ZB], [fx(ZB), ZB], [fx(zv), zv], [xv, zv], [xv, H.back], [59, H.back], [59, -107.5], [xW, -107.5]];
  g.fb('marble').flatPoly(plan, Y + 0.012, MARBLE, 1.6);
  underFloor(kit, plan, GJB_LOBBY.ceil + 0.02, Y, col('#4a4d50'));
  C.addPolygon(plan, H.step, 'concrete', 'floor', L1);
  // black squares in three rows along the relief
  const l = Math.hypot(RELIEF[1][0] - RELIEF[0][0], RELIEF[1][1] - RELIEF[0][1]), u: V2 = [(RELIEF[1][0] - RELIEF[0][0]) / l, (RELIEF[1][1] - RELIEF[0][1]) / l];
  const sq = (s: number, o: number): V2 => [RELIEF[0][0] + u[0] * s - u[1] * o, RELIEF[0][1] + u[1] * s + u[0] * o];
  for (let r = 0; r < 3; r++) for (let k = 0; k < 8; k++) { const a = 0.15 + k * 0.96, o = 2.5 + r * 0.96; g.fb('polished').flatPoly([sq(a, o), sq(a + 0.66, o), sq(a + 0.66, o + 0.66), sq(a, o + 0.66)], Y + 0.018, BLACKSQ, 1); }
  // north side: over the doors, and from the doors to the relief
  const nw = (x0: number, x1: number, y0: number, y1: number) => kit.segBox('white', [x0, S(x0)], [x1, S(x1)], y0, y1, 0.3, SLATE, 0.17, 0, 0.5);
  nw(56.6, 72.2, L1 + 5.4, GJB_EAST.beam1); nw(56.6, 72.2, L1 - 0.4, L1 + 0.04); nw(65.5, 72.2, L1, L1 + 5.4);
  { // the sliding doors' clear panes (frames: roaddeck.ts porchWalls)
    const xa = 58.4, xb = 65.6, L = Math.hypot(xb - xa, S(xb) - S(xa)), ux = (xb - xa) / L, uz = (S(xb) - S(xa)) / L, at = (s: number, o: number): V2 => [xa + ux * s + uz * o, S(xa) + uz * s - ux * o];
    for (const [s0, s1, o] of PORCH_DOORS.panes) g.pane(at(s0, o), at(s1, o), Y, L1 + 2.94);
    g.pane(at(0, 0.88), at(L, 0.88), L1 + 3.76, L1 + 5.4);
  }
  C.addPolygon([[65.5, S(65.5)], [xR, S(xR)], [xR, S(xR) + 0.32], [65.5, S(65.5) + 0.32]], TOP - L1, 'concrete', 'wall', L1);
  // granite pylons on dark bases: beside the doors and at the relief's other end
  for (const [y0, y1, m, c, t] of [[Y + 1.1, TOP, 'flamed', GRANITE, 0.3], [Y, Y + 1.1, 'stone', BASE, 0.34]] as [number, number, 'flamed' | 'stone', THREE.Color, number][]) kit.segBox(m, [65.45, S(65.45)], [67.3, S(67.3)], y0, y1, t, c, 0.27, 0, 0.9);
  pylon(kit, g, 65.45, S(65.6) - 0.35, 67.1, S(65.6) + 0.95); pylon(kit, g, xR - 0.55, ZB - 1.2, xR + 0.7, ZB + 0.06);
  // (the relief's wall: relief.ts) the blue-grey wall between the relief and the garden front, its dark base
  kit.segBox('white', [xR, ZB - 0.15], [fx(ZB) + 0.1, ZB - 0.15], L1, TOP, 0.3, SLATE, 0, 0, 0.5);
  kit.segBox('stone', [xR + 0.7, ZB + 0.02], [fx(ZB) - 0.1, ZB + 0.02], Y, Y + 1.1, 0.05, BASE, 0, 0, 0.5);
  C.addPolygon([RELIEF[0], [80, S(80)], [fx(ZB), ZB], [xR, ZB], RELIEF[1]], TOP - L1, 'concrete', 'wall', L1);
  plazaSide(kit, g);
}

/** Pier of granite slabs on a dark base, its joints staggered. */
function pylon(kit: WorldKit, g: GroupKit, x0: number, z0: number, x1: number, z1: number, solid = true): void {
  const xm = (x0 + x1) / 2, zm = (z0 + z1) / 2, w = x1 - x0, d = z1 - z0;
  kit.box('flamed', xm, (Y + 1.1 + TOP) / 2, zm, w, TOP - Y - 1.1, d, 0, GRANITE, 0.9); kit.box('stone', xm, Y + 0.55, zm, w + 0.05, 1.1, d + 0.05, 0, BASE, 0.5);
  const joint = (jx: number, jy: number, jz: number, sx: number, sy: number, sz: number) => g.box('dark', jx, jy, jz, sx, sy, sz, 0, col('#85837c'));
  for (let r = 0, y = Y + 1.1; y < TOP - 0.1; r++, y += 0.94) {
    const h = Math.min(0.94, TOP - y), q = r % 2 ? 0.34 : 0.72;
    if (r) joint(xm, y, zm, w + 0.008, 0.01, d + 0.008);
    joint(x0 + w * q, y + h / 2, zm, 0.01, h, d + 0.008); joint(xm, y + h / 2, z0 + d * (1 - q), w + 0.008, h, 0.01);
  }
  if (solid) kit.collision.addPolygon(rect(x0, z0, x1, z1), TOP - L1, 'concrete', 'wall', L1);
}

/** West side: clear glass to the plaza as far as the stair core, before the core dark panes in the same rhythm, granite piers between them; a blue-grey wall at the end of the low way. */
function plazaSide(kit: WorldKit, g: GroupKit): void {
  const C = kit.collision, xW = H.x0, zw = S(xW) + 0.1, n = 4, z1 = -107.55, bar = (x: number, y: number, za: number, zb: number, h: number) => kit.box('metal', x, y, (za + zb) / 2, 0.12, h, Math.abs(zb - za), 0, FACE.FRAME);
  g.pane([xW, zw], [xW, z1], Y + 0.3, TOP);
  for (let k = 0; k <= n; k++) kit.box('metal', xW, (TOP + Y) / 2, zw + ((z1 - zw) * k) / n, 0.12, TOP - Y, 0.07, 0, FACE.FRAME);
  for (const y of [Y + 0.35, L1 + 3.0, L1 + 5.4, TOP - 0.06]) bar(xW, y, zw, z1, 0.1);
  kit.box('marble', xW, Y + 0.15, (zw + z1) / 2, 0.3, 0.3, z1 - zw, 0, MARBLE);
  C.addPolygon(rect(xW - 0.15, zw - 0.2, xW + 0.15, -107.5), TOP - L1, 'metal', 'glazing', L1);
  // the core's wall: behind the panes, bare at the end of the low way
  kit.box('white', 59.1, (L1 + TOP) / 2, (-107.6 + H.back) / 2, 0.2, TOP - L1, H.back + 107.6, 0, SLATE, 0.5);
  kit.box('white', (xW + 59.2) / 2, (L1 + TOP) / 2, -107.58, 59.2 - xW, TOP - L1, 0.1, 0, SLATE, 0.5);
  C.addPolygon(rect(59, -107.6, 59.2, H.back), TOP - L1, 'concrete', 'wall', L1);
  const zp = [-107.2, -103.55, EDGE - 0.4], x = 59.23;
  for (const z of zp) pylon(kit, g, 59.18, z - 0.42, 59.58, z + 0.42);
  for (let i = 0; i < 2; i++) {
    const a = zp[i] + 0.42, b = zp[i + 1] - 0.42; g.box('glass', x, (Y + 0.3 + TOP) / 2, (a + b) / 2, 0.02, TOP - Y - 0.3, b - a, 0, col('#39424a'));
    for (let k = 1; k < 3; k++) kit.box('metal', x, (TOP + Y) / 2, a + ((b - a) * k) / 3, 0.1, TOP - Y, 0.06, 0, FACE.FRAME);
    for (const y of [Y + 0.35, L1 + 3.0, L1 + 5.4, TOP - 0.06]) bar(x, y, a, b, 0.1); kit.box('marble', x + 0.02, Y + 0.15, (a + b) / 2, 0.2, 0.3, b - a, 0, MARBLE);
  }
  kit.box('marble', 59.215, Y + 0.15, (EDGE + H.back) / 2, 0.03, 0.3, H.back - EDGE, 0, MARBLE);
}

/** Coffers of dark wood: beams in two depths, a carved round field in the middle, bands of three knots round it and along the edges, small lamps. */
function ceiling(kit: WorldKit, g: GroupKit): void {
  const xW = H.x0, xR = H.relief, P = 1.62, X0 = 59.3, Z0 = -113.4, lid: V2[] = [[xW, S(xW)], [xR + 0.4, S(xR + 0.4)], [xR + 0.4, ZB], [fx(ZB), ZB], [fx(H.back), H.back], [xW, H.back]];
  kit.buf('wood', 66, -106).flatPoly(lid, TOP, PANEL, 0.7, true);
  const east = (z: number) => (z < ZB ? xR + 0.2 : fx(z)), north = (x: number) => (x > xR ? ZB : S(x) + 0.1), deep = (i: number) => (((i % 4) + 4) % 4) === 1;
  const beam = (x0: number, z0: number, x1: number, z1: number, big: boolean, k: number) => { // a beam with a step on either side
    const alongX = x1 - x0 > z1 - z0, w = big ? 0.3 : 0.12, h = (big ? 0.36 : 0.22) + k, l = alongX ? x1 - x0 : z1 - z0, B = (ww: number, hh: number) => g.b('wood').softBox((x0 + x1) / 2, TOP - hh / 2, (z0 + z1) / 2, alongX ? l : ww, hh, alongX ? ww : l, 0, WOOD, 0.8, alongX ? 'x' : 'z', 0.012);
    B(w, h); B(w + 0.12, 0.07 + k);
  };
  for (let i = 0, x = X0; x < 80; i++, x += P) { const a = north(x); if (x < fx(H.back) - 0.2) beam(x, a, x, H.back, deep(i), 0); }
  for (let j = 0, z = Z0; z < H.back; j++, z += P) { const a = z < S(xW) + 0.3 ? 62 : z < -107.5 ? xW : 59.2; beam(a, z, east(z), z, deep(j), 0.004); }
  const y = TOP - 0.1, C = col('#7a6350'), bar = (x: number, z: number, l: number, rot: number, w = 0.045, h = 0.05) => g.b('wood').box(x, y, z, l, h, w, rot, C, 1);
  const ring = (cx: number, cz: number, r: number, n: number, w: number) => { for (let i = 0; i < n; i++) { const a = ((i + 0.5) / n) * Math.PI * 2; bar(cx + Math.cos(a) * r, cz + Math.sin(a) * r, 2 * (r + w / 2) * Math.tan(Math.PI / n), -a - Math.PI / 2, w); } };
  // the round field: rings and a rosette of eight crossing circles on a raised disc
  const cell = (i: number, j: number): V2 => [X0 + (i + 0.5) * P, Z0 + (j + 0.5) * P], [mx, mz] = [cell(3, 5)[0] + P / 2, cell(3, 5)[1] + P / 2];
  g.b('wood').cylinder(mx, TOP - 0.36, mz, 1.5, 0.05, 40, PANEL, true); g.b('wood').cylinder(mx, TOP - 0.31, mz, 1.5, 0.31, 40, WOOD, false);
  g.fb('wood').flatPoly(Array.from({ length: 40 }, (_, i): V2 => [mx + Math.cos((i / 40) * Math.PI * 2) * 1.5, mz + Math.sin((i / 40) * Math.PI * 2) * 1.5]), TOP - 0.362, col('#2c241f'), 0.7, true);
  const disc = (r: number, n: number, w: number, cx = mx, cz = mz) => { for (let i = 0; i < n; i++) { const a = ((i + 0.5) / n) * Math.PI * 2; g.b('wood').box(cx + Math.cos(a) * r, TOP - 0.38, cz + Math.sin(a) * r, 2 * (r + w / 2) * Math.tan(Math.PI / n), 0.045, w, -a - Math.PI / 2, C, 1); } };
  disc(1.43, 40, 0.13); disc(1.24, 36, 0.05); disc(0.28, 16, 0.07); for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2; disc(0.44, 18, 0.055, mx + Math.cos(a) * 0.72, mz + Math.sin(a) * 0.72); }
  // three knots in a row, on two rails
  const knots = (i: number, j: number, alongX: boolean) => {
    const [x, z] = cell(i, j); for (const s of [-1, 1]) bar(x + (alongX ? 0 : s * 0.27), z + (alongX ? s * 0.27 : 0), 1.38, alongX ? 0 : Math.PI / 2, 0.06);
    for (const k of [-1, 0, 1]) { const cx = x + (alongX ? k * 0.44 : 0), cz = z + (alongX ? 0 : k * 0.44); for (const e of [0.34, 0.15]) for (let q = 0; q < 4; q++) { const a = Math.PI / 4 + (q * Math.PI) / 2; bar(cx + (Math.cos(a) * e) / 2, cz + (Math.sin(a) * e) / 2, e + 0.045, -a + Math.PI / 2); } }
  };
  for (const [i, j, d] of [[2, 4, 1], [5, 4, 1], [2, 7, 1], [5, 7, 1], [1, 5, 0], [1, 6, 0], [6, 5, 0], [6, 6, 0], [3, 3, 1], [4, 3, 1], [3, 8, 1], [4, 8, 1], [1, 1, 1], [4, 0, 1], [6, 1, 1], [9, 5, 0], [11, 5, 1], [11, 7, 1], [9, 7, 0], [0, 9, 0], [7, 9, 1]]) knots(i, j, !!d);
  const lamps: V2[] = [], open = (x: number, z: number) => x < east(z) - 0.5 && z > north(x) + 0.5 && Math.hypot(x - mx, z - mz) > 2.2; let q = 0;
  for (let j = 0; j < 9; j++) for (let i = 0; i < 13; i++) { const [x, z] = cell(i, j); if (open(x, z) && (i + j * 2) % 3 === 0) lamps.push([x + 0.25, z - 0.2]); }
  ceilingBits(g, TOP, lamps, lamps.filter(() => q++ % 5 === 2).map(([x, z]): V2 => [x - 0.5, z + 0.45]), []);
  for (const p of [[63.5, -111.2], [67.6, -106.4], [75.8, -103.6], [64.8, -102.6]]) kit.lampPoints.push(new THREE.Vector3(p[0], TOP - 0.7, p[1]));
}

/** The free-standing stair up to the gallery. It is barricaded (dressing/gjb.ts): nobody gets up there. */
function stair(kit: WorldKit, g: GroupKit): void {
  const { x0, x1, n, tread, rest, foot } = STAIR, xm = (x0 + x1) / 2, run = (n - 1) * tread, zl = foot + run, zu = zl + rest, half = Y + RISE * n, K = 0.52;
  const step = (y: number, za: number, zb: number, i: number) => kit.box('marble', xm, y - 0.16, (za + zb) / 2, x1 - x0, 0.32, zb - za, 0, i % 2 ? col('#8a8278') : col('#7e766c'), 1.2);
  for (let i = 0; i < n - 1; i++) { step(Y + RISE * (i + 1), foot + i * tread, foot + (i + 1) * tread, i); step(half + RISE * (i + 1), zu + i * tread, zu + (i + 1) * tread, i); }
  step(half, zl, zu, 1);
  // cheeks: bronze sheet from under the steps to a metre over them, the joints of the sheets, a thin cap
  const cheek = (x: number, t: number, a: [number, number, number], b: [number, number, number], m: THREE.Color) => kit.buf('metal', x, a[0]).rakedBox([x, a[0]], [x, b[0]], t, [a[1], b[1]], [a[2], b[2]], m, 0.5);
  const A0: [number, number, number] = [foot - 0.12, Y, Y + 1.02], A1: [number, number, number] = [zl, half - K, half + 0.98], B0: [number, number, number] = [zu, half - K, half + 0.98], B1: [number, number, number] = [zu + run + 0.1, L2 - K, L2 + 1.02];
  for (const x of [x0 - 0.07, x1 + 0.07]) for (const [p, q] of [[A0, A1], [A1, B0], [B0, B1]]) cheek(x, 0.14, p, q, BRONZE);
  const A2: [number, number, number] = [foot + 0.75, Y, 0];
  for (const [p, q] of [[A2, A1], [A1, B0], [B0, B1]]) kit.buf('white', xm, p[0]).rakedBox([xm, p[0]], [xm, q[0]], x1 - x0, [p[1] + 0.03, q[1] + 0.03], [p[1] + 0.13, q[1] + 0.13], SOFFIT, 0.5);
  // under it, as far as nobody could stand upright there, a dark recess is closed
  const zc = zu + 0.7, yc = half - K + 0.03 + (0.7 * RISE) / tread, px = 0.22;
  for (const x of [x0 + px, x1 - px]) { const B = (za: number, ya: number, zb: number, yb: number) => kit.buf('white', x, za).rakedBox([x, za], [x, zb], 0.04, [Y, Y], [ya, yb], SOFFIT, 0.5); B(foot + 0.7, Y + 0.06, zl, half - K + 0.05); B(zl, half - K + 0.05, zu, half - K + 0.05); B(zu, half - K + 0.05, zc, yc + 0.05); }
  kit.box('white', xm, (Y + yc + 0.05) / 2, zc, x1 - x0 - 2 * px + 0.04, yc + 0.05 - Y, 0.04, 0, SOFFIT, 0.5);
  const c = kit.collision, R = (a: number, b: number) => rect(x0 - 0.15, a, x1 + 0.15, b);
  c.addPolygon(R(foot - 0.1, zc), TOP - L1, 'concrete', 'wall', L1); // (up to the ceiling: the barricade is not to be climbed)
  for (let z = zc; z < EDGE - 0.01; z += 0.72) { const b = half - K + ((z - zu) * RISE) / tread; c.addPolygon(R(z, Math.min(z + 0.72, EDGE)), TOP - b, 'concrete', 'wall', b); }
}

/** The gallery over the south end: slate-blue front, brown beam and a line of light under it, slats over the low way. */
function gallery(kit: WorldKit, g: GroupKit): void {
  const x0 = 59.2, xs = STAIR.x1 + 0.14, x1 = GJB_LOBBY.stair[0] - 0.2, xb = BLOCK.x0, z1 = H.back - 0.15, top = L2 + 1.02, FRONT = col('#3c444f'), BEAM = col('#40302a');
  kit.box('concrete', (x0 + x1) / 2, (LOW + 0.2 + L2) / 2, (EDGE + z1) / 2, x1 - x0, L2 - LOW - 0.2, z1 - EDGE, 0, col('#2b2624'), 0.5);
  kit.box('marble', (x0 + x1) / 2, L2 + 0.01, (EDGE + z1) / 2, x1 - x0, 0.03, z1 - EDGE, 0, MARBLE, 1.6);
  g.b('white').softBox((xs + xb) / 2, (LOW + 0.34 + top) / 2, EDGE - 0.02, xb - xs, top - LOW - 0.34, 0.2, 0, FRONT, 0.5, 'x', 0.012);
  g.b('wood').softBox((x0 + xb) / 2, LOW + 0.15, EDGE + 0.1, xb - x0, 0.4, 0.3, 0, BEAM, 0.8, 'x', 0.012); g.light((xs + xb) / 2, LOW + 0.3, EDGE - 0.085, xb - xs - 0.1, 0.045, 0.05);
  // slats, every seventh gap with a line of light
  for (let i = 0, z = EDGE + 0.42; z < z1 - 0.05; i++, z += 0.2) { g.box('wood', (x0 + x1) / 2, LOW + 0.08, z, x1 - x0 - 0.02, 0.16, 0.075, 0, WOOD, 0.8); if (i % 7 === 3) g.light((x0 + x1) / 2, LOW + 0.16, z + 0.1, x1 - x0 - 1.2, 0.02, 0.05); }
  for (const x of [62.4, 68.2, 74.2]) kit.lampPoints.push(new THREE.Vector3(x, LOW - 0.25, -97.4));
  // its wall: slate blue, a glazed double door and a window beside it
  kit.box('white', (x0 + fx(H.back)) / 2, (L1 + 3.95 + TOP) / 2, H.back, fx(H.back) - x0, TOP - L1 - 3.95, 0.3, 0, SLATE, 0.5);
  for (const [a, b] of [[64.2, 66.4], [67.2, 73.2]]) {
    g.box('glass', (a + b) / 2, L2 + 1.25, z1 - 0.03, b - a, 2.4, 0.03, 0, col('#2b333a')); const n = Math.round((b - a) / 1.1);
    for (let k = 0; k <= n; k++) g.box('metal', a + ((b - a) * k) / n, L2 + 1.25, z1 - 0.05, 0.06, 2.5, 0.07, 0, FACE.FRAME); g.box('metal', (a + b) / 2, L2 + 2.48, z1 - 0.05, b - a + 0.06, 0.07, 0.07, 0, FACE.FRAME);
  }
  kit.collision.addPolygon(rect(59, EDGE - 0.1, fx(H.back), H.back + 0.15), TOP - LOW, 'concrete', 'wall', LOW);
}

/** The wall of rough granite slabs before the well of the lobby's stair: copper strips in several courses, a copper skirting. */
function granite(kit: WorldKit, g: GroupKit): void {
  const { x0, zn, zs } = BLOCK, xe = fx(zn) - 0.02, ys = [Y + 0.12, Y + 1.15, Y + 2.55, Y + 3.85, Y + 5.2, TOP], W = col('#b4b2ab');
  kit.box('flamed', (x0 + xe) / 2, (Y + TOP) / 2, (zn + zs) / 2, xe - x0, TOP - Y, zs - zn, 0, W, 0.9);
  kit.collision.addPolygon(rect(x0, zn, xe, zs), TOP - L1, 'concrete', 'wall', L1);
  cladding(g, [x0, zn], [xe, zn], [0, -1], ys, { w: 1.5, strips: [1.05, 7.4] }); cladding(g, [x0, zs], [x0, zn], [-1, 0], ys, { w: 1.5 }); cladding(g, [x0, zs], [GJB_LOBBY.stair[0] - 0.2, zs], [0, 1], [Y + 0.12, Y + 1.15, Y + 2.55, LOW], { w: 1.5, strips: [4.6] });
  const strip = (x: number, y0: number, y1: number) => g.box('metal', x, (y0 + y1) / 2, zn - 0.007, 0.07, y1 - y0, 0.014, 0, COPPER);
  for (const [s, i, h] of [[0.42, 3, 1.3], [1.9, 2, 1.25], [3.1, 4, 1.7], [3.55, 4, 1.7], [4.6, 3, 1.3], [6.2, 2, 1.25], [7.9, 4, 1.2], [8.9, 3, 1.3]] as const) strip(x0 + s, ys[i] + 0.02, ys[i] + 0.02 + h);
  for (const [cx, cz, lx, lz] of [[(x0 + xe) / 2, zn - 0.008, xe - x0 + 0.03, 0.016], [x0 - 0.008, (zn + zs) / 2, 0.016, zs - zn], [(x0 + 76.9) / 2, zs + 0.008, 76.9 - x0, 0.016]]) g.box('metal', cx, Y + 0.06, cz, lx, 0.12, lz, 0, COPPER);
}

/** South end: the clear screen to the red cafe with its double door, the wide way to the stair landing beside it. */
function south(kit: WorldKit, g: GroupKit): void {
  const z = H.back, xa = 59.25, xb = GJB_LOBBY.passage, h = 3.95, C = kit.collision, dm = 67.0, dw = 1.2;
  C.addPolygon([[59, z - 0.15], [fx(z), z - 0.15], [fx(z), z + 0.15], [59, z + 0.15]], TOP - L1 - h, 'concrete', 'wall', L1 + h);
  for (const [a, b] of [[xa, dm - dw], [dm + dw, xb]]) {
    g.pane([a, z], [b, z], Y, L1 + h); C.addPolygon(rect(a, z - 0.07, b, z + 0.07), h, 'metal', 'glazing', L1);
    const n = Math.round((b - a) / 1.5); for (let k = 0; k <= n; k++) kit.box('metal', a + ((b - a) * k) / n, L1 + h / 2, z, 0.05, h, 0.1, 0, FACE.FRAME);
    kit.box('metal', (a + b) / 2, L1 + 0.1, z, b - a, 0.2, 0.1, 0, FACE.FRAME);
  }
  g.pane([dm - dw, z], [dm + dw, z], L1 + 2.7, L1 + h); kit.box('metal', (xa + xb) / 2, L1 + 2.68, z, xb - xa, 0.07, 0.1, 0, FACE.FRAME);
  for (const s of [-1, 1]) g.pane([dm + s * dw, z + 0.05], [dm + s * dw, z + 1.2], L1 + 0.05, L1 + 2.6); // leaves, open to the cafe
  // granite pier between the screen and the way to the landing
  kit.box('flamed', xb + 0.1, L1 + h / 2, z + 0.05, 0.5, h, 0.5, 0, GRANITE, 0.9); C.addPolygon(rect(xb - 0.15, z - 0.2, xb + 0.35, z + 0.3), h, 'concrete', 'wall', L1);
}

/** What stands in it: the chairs before the relief, tables under white cloths, boards leaning on the granite, lockers, two cake cases in the low way. */
function things(kit: WorldKit, g: GroupKit): void {
  const C = kit.collision, N = 9, R = 5, cx = 65.5, cz = -105.3, dx = 0.58, dz = 0.92;
  for (let r = 0; r < R; r++) for (let k = 0; k < N; k++) if ((r * 7 + k * 5) % 17 && !(r === 4 && k > 6)) oakChair(g, cx + k * dx, Y, cz + r * dz, Math.PI - 0.1 + Math.sin(k * 7 + r * 3) * 0.06);
  C.addPolygon(rect(cx - 0.28, cz - 0.3, cx + (N - 1) * dx + 0.28, cz + (R - 1) * dz + 0.35), 0.82, 'wood', 'prop', Y);
  const T = (x: number, z: number, yaw: number) => { pieceAt('table_cloth~1.6~0.7~0.78', x, Y, z, yaw); const w = Math.abs(Math.cos(yaw)) > 0.7 ? [0.8, 0.35] : [0.35, 0.8]; C.addPolygon(rect(x - w[0], z - w[1], x + w[0], z + w[1]), 0.78, 'wood', 'prop', Y); };
  T(79.6, -103.6, Math.PI / 2 + 0.03); T(79.55, -105.1, Math.PI / 2 - 0.05);
  pieceAt('lockers~4', 77.3, Y, BLOCK.zn - 0.27, Math.PI, 0x90919c); C.addPolygon(rect(76.1, BLOCK.zn - 0.5, 78.5, BLOCK.zn), 1.9, 'metal', 'prop', Y);
  // white boards in orange frames, leaning on the granite and on the wall beside the relief
  const board = (x: number, z: number, n: number, w: number, h: number) => {
    const k: DetailKey = 'paint', e = 0.36, a = (q: number, o: number, u = 0): [number, number, number] => [x + u, Y + 0.02 + q * h, z + n * (0.05 + e * (1 - q)) + n * o], B = g.b(k), FR = col('#c8572a');
    B.beam(a(0, 0), a(1, 0), 0.018, w, col('#e9e7e1')); for (const s of [-1, 1]) B.beam(a(0, 0.006, (s * w) / 2), a(1, 0.006, (s * w) / 2), 0.035, 0.045, FR);
    for (const q of [0.01, 0.99]) { const p = a(q, 0.006); g.box(k, p[0], p[1], p[2], w + 0.045, 0.045, 0.036, 0, FR); }
    C.addPolygon(rect(x - w / 2, Math.min(z, z + n * (e + 0.06)), x + w / 2, Math.max(z, z + n * (e + 0.06))), h, 'wood', 'prop', Y);
  };
  board(72.1, BLOCK.zn, -1, 1.2, 2.1); board(73.5, BLOCK.zn, -1, 1.2, 2.1); board(73.9, ZB + 0.05, 1, 1.25, 2.0);
  // cake cases: steel below, glass above, at the blue-grey wall
  for (const [z, w] of [[-96.6, 1.5], [-98.3, 0.95]]) cakeCase(kit, g, 59.72, z, w);
}

/** Steel cabinet on feet with a glass case on it, its front to the east. */
function cakeCase(kit: WorldKit, g: GroupKit, x: number, z: number, w: number): void {
  const d = 0.72, y0 = Y + 0.09, y1 = Y + 0.86, y2 = Y + 1.34, F = x + d / 2, INOX = col('#74787a');
  for (const s of [-1, 1]) for (const t of [-1, 1]) g.b('metal').cylinder(x + s * (d / 2 - 0.08), Y, z + t * (w / 2 - 0.08), 0.022, 0.1, 10, col('#3a3c3e'));
  g.b('metal').softBox(x, (y0 + y1) / 2, z, d, y1 - y0, w, 0, INOX, 1, 'y', 0.014); g.b('metal').softBox(x, y1 + 0.015, z, d + 0.03, 0.03, w + 0.03, 0, STEEL, 1, 'y', 0.006);
  for (const q of [-0.5, 0.5]) g.box('metal', F + 0.002, (y0 + y1) / 2 + 0.02, z + (q * w) / 2, 0.006, y1 - y0 - 0.14, w / 2 - 0.05, 0, col('#83878a')); g.box('dark', F + 0.002, y0 + 0.05, z, 0.006, 0.07, w - 0.12, 0, col('#26282a'));
  for (const q of [-0.5, 0.5]) g.box('metal', F + 0.02, y1 - 0.1, z + (q * w) / 2, 0.03, 0.02, w / 2 - 0.2, 0, STEEL);
  // the case: back and top of steel, glass at the front and the ends, a shelf, a lamp under the top, trays with what is left
  const gx = F - 0.05; g.pane([gx, z - w / 2 + 0.02], [gx, z + w / 2 - 0.02], y1 + 0.03, y2); for (const s of [-1, 1]) g.pane([x - d / 2 + 0.06, z + s * (w / 2 - 0.02)], [gx, z + s * (w / 2 - 0.02)], y1 + 0.03, y2);
  g.box('metal', x - d / 2 + 0.05, (y1 + y2) / 2, z, 0.02, y2 - y1, w - 0.04, 0, STEEL); g.b('metal').softBox(x - 0.02, y2 + 0.012, z, d - 0.06, 0.024, w, 0, STEEL, 1, 'y', 0.005); g.box('metal', x - 0.06, y1 + 0.26, z, d - 0.24, 0.012, w - 0.08, 0, STEEL);
  for (const s of [-1, 1]) g.box('metal', gx, (y1 + y2) / 2, z + s * (w / 2 - 0.02), 0.016, y2 - y1, 0.016, 0, STEEL); g.light(x + 0.2, y2 - 0.01, z, 0.03, 0.012, w - 0.16);
  for (let i = 0; i < Math.round(w / 0.34); i++) { const q = z - w / 2 + 0.2 + i * 0.34; g.box('paint', x - 0.02, y1 + 0.045, q, 0.42, 0.018, 0.28, 0, col('#2b2c2e')); if (i % 2 === 0) pieceAt('cakes~0', x - 0.02, y1 + 0.055, q, 0.3 + i); }
  kit.collision.addPolygon(rect(x - d / 2, z - w / 2, F, z + w / 2), y2 - Y, 'metal', 'prop', Y);
}

/** Dark glass in the hall's openings while its inside is culled. */
function standIn(kit: WorldKit): THREE.Mesh {
  const g = new GeoBuffer({ color: true }), c = FACE.GLASS_DK, q = (a: V2, b: V2, y0: number, y1: number) => g.wallQuad(a, b, y0, y1, c, 1, true);
  q([58.4, S(58.4) - 0.5], [65.6, S(65.6) - 0.5], L1 + 0.15, L1 + 5.4);
  q([H.x0, S(H.x0)], [H.x0, -107.55], Y, TOP);
  q([fx(ZB) - 0.12, ZB], [fx(H.back) - 0.12, H.back], L1, TOP);
  const m = new THREE.Mesh(g.toGeometry(), kit.material('glass'));
  m.name = 'gk:farHall'; m.matrixAutoUpdate = false; m.updateMatrix();
  return m;
}
