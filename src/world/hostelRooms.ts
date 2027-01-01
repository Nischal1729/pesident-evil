import type * as THREE from 'three';
import { col, type DetailKey, type WorldKit } from './kit';
import { BUILDINGS, HOSTEL, hostelArc, type V2 } from './layout';
import { pointInPoly } from './geom';
import type { SignUVs } from './signs';
import { collideWallWith, wallWith, type Opening } from './openings';
import { GroupKit, gridCover, stairSlope } from './gjb/util';
import { darkGlass } from './gjb/eastglass';
import type { Lines } from './gjb/mirror';
import { chairAt, pieceAt } from './dressing/furniture';
import { RoomLine } from './roomLine';
import { hostelSigns } from './signsHostel';

type Signs = ReturnType<typeof hostelSigns>;

/**
 * The ground floor of the boys' hostel as rooms: entrance hall behind the porch, inner hall round the corner, mess No. 1 in the quarter circle.
 * After the hostel film of 2021 (web_1OVI1TlGEho): glazed front and flap gates 0:48–0:56, entrance hall 0:57–1:05, inner hall with the way to
 * the blocks behind, the round stair and the lift 1:06–1:10, mess 1:11–1:20. The outside (hostel.ts) is measured, so the rooms had to fit it: the
 * halls lie 1.5 m over the yard like the porch, the mess on the height of its own door to the yard; the film does not show how one gets from one
 * to the other, here seven steps lead down behind the mess door. Two ways out at the back (the film's walkway to the other blocks, its bright
 * yard door) have steps down to the yard. Upper floors, offices, lift and the round stair stay closed.
 *
 * Walls, ceilings and what the sun must not pass are in the kit's shared buffers; floors, fittings and lamps in two groups that are drawn only
 * from where one can see into them.
 */
const F1 = 1.5, FM = 0.3, TOP = 4.9, /** ceiling of the mess */ TM = 4.5, T = 0.25, UP = 0.012, R = HOSTEL.wallR, C = HOSTEL.c;
const K = {
  white: col('#ecebe6'), ceil: col('#f1f0ec'), beam: col('#e6e5e1'), red: col('#7b4b42'), board: col('#5f322b'), skirt: col('#3a2a26'), messRed: col('#834a3d'), pillar: col('#9c5646'), wood: col('#4a2817'), leaf: col('#5f331d'),
  black: col('#17191b'), rail: col('#2a2d30'), inox: col('#b4b8ba'), floor: col('#7f8a83'), messFloor: col('#858c85'), step: col('#6c736e'), nose: col('#4d524f'), dark: col('#1a1e21'), pane: col('#2a3238'), cream: col('#d8cfb4'), steel: col('#7c8488'), marble: col('#4c6355'), lit: col('#c9c28e'), navy: col('#565e64'), mat: col('#26282a'),
};
/** Points of the porch: u metres west of the north bar's corner, d into the building (hostel.ts). */
const [A, AW, BW] = HOSTEL.north, [, , EW] = HOSTEL.east, UX = (AW[0] - A[0]) / Math.hypot(AW[0] - A[0], AW[1] - A[1]), UZ = (AW[1] - A[1]) / Math.hypot(AW[0] - A[0], AW[1] - A[1]);
const P = (u: number, d: number): V2 => [A[0] + UX * u + UZ * d, A[1] + UZ * u - UX * d];
/** The glazed front: u of its edges, of the double door, depth; the two doors of the diagonal back wall, metres from its west end. */
export const HOSTEL_IN = { f1: F1, fm: FM, front: [1.8, 6.4] as V2, door: [2.95, 5.25] as V2, d: 7.2, head: 4.0, back: [[5.1, 7.3], [20.35, 22.75]] as V2[], backHead: 3.75, gate: [8.3, 11] as V2, messDoor: [49.85, 55.55] as V2, messHead: 2.9 };
const H = HOSTEL_IN;

const CS: V2 = [36.71, 74.6], CE: V2 = [46.45, 85.77], J2: V2 = [52.3, 85.57], E0 = P(0.125, H.d), WN = P(6.5, H.d), WS: V2 = [30.38, 79.96], XS: V2 = [52.3, 95.13], T2 = T / 2;
/** back wall of the building's line, its middle 0.135 m inside */
const DG = new RoomLine(EW, BW, 0), DL = DG.len, dIn = (p: V2): V2 => [p[0] + DG.n[0] * 0.135, p[1] + DG.n[1] * 0.135];
const L = {
  east: new RoomLine(E0, CS, T2), west: new RoomLine(WS, WN, T2), cham: new RoomLine(CS, CE, T2), back: new RoomLine(dIn(EW), dIn(BW), T2), north: new RoomLine(CE, J2, T2), end: new RoomLine(J2, XS, T2), south: new RoomLine(XS, EW, T2),
  mWest: new RoomLine(CS, E0, T2), mCham: new RoomLine(CE, CS, T2), mSouth: new RoomLine([62.05, 85.24], CE, T2),
};
const HALL: V2[] = [E0, CS, CE, J2, XS, EW, WS, WN], ring = (r: number, a: number): V2 => hostelArc(r, a, a, 0)[0];
const MESS: V2[] = [...hostelArc(R - 0.18, -1.2, 89.3, 28), CE, CS, [E0[0], E0[1] + 1.4]];
export const inHostelHall = (x: number, y: number, z: number): boolean => y > F1 - 0.3 && y < TOP + 0.3 && pointInPoly(x, z, HALL);
export const inMess = (x: number, y: number, z: number): boolean => y > -0.2 && y < TOP + 0.3 && pointInPoly(x, z, MESS);
const sAt = (d: number): number => 28.2 - d; // along the west wall: d counts from the porch's edge as everywhere at the front
const rad = Math.PI / 180;

export function buildHostelRooms(kit: WorldKit, signs: SignUVs): void {
  const hall = new GroupKit(kit), mess = new GroupKit(kit), sh = hostelSigns(kit), sm = hostelSigns(kit);
  solids(kit);
  front(kit, hall);
  entranceHall(kit, hall, sh);
  innerHall(kit, hall, sh, signs);
  backDoors(kit);
  messShell(kit, mess);
  messDoor(kit, hall, mess, sh);
  messFittings(kit, mess, sm);
  messTables(kit, mess);
  const near = (x: number, z: number, p: V2, r: number) => (x - p[0]) ** 2 + (z - p[1]) ** 2 < r * r, side = (x: number, z: number) => (x - CS[0]) * L.cham.n[0] + (z - CS[1]) * L.cham.n[1], behind = (x: number, z: number) => (x - BW[0]) * DG.n[0] + (z - BW[1]) * DG.n[1];
  const [f0, f1] = H.front, bd = H.back.map(([a, b]): [V2, V2, number, number] => [DG.at(DL - a, 0.06), DG.at(DL - b, 0.06), F1, H.backHead]);
  const withSigns = (lod: THREE.LOD, sg: Signs) => (lod.levels[0].object as THREE.Group).add(...sg.meshes());
  withSigns(hall.build('interior:hostel_hall', [37, 78], 1e9, darkGlass(kit, 'gk:farHostel', [[P(f0, H.d + 0.05), P(f1, H.d + 0.05), F1, H.head], ...bd]), (cam) => {
    const { x, y, z } = cam; if (y > 12 || y < -1) return false;
    if (pointInPoly(x, z, HALL)) return y < TOP + 0.2; if (pointInPoly(x, z, MESS)) return y < TOP + 0.2 && near(x, z, CS, 22);
    return z < A[1] + 8 ? near(x, z, [32, 58], 42) && y < 7 : behind(x, z) < 0.3 && near(x, z, [38, 87], 26);
  }), sh);
  const win = BAYS.map(([a, b]): [V2, V2, number, number] => [ring(R - 0.14, b), ring(R - 0.14, a), 1.28, 3.5]); win.push([ring(R - 0.14, H.messDoor[1]), ring(R - 0.14, H.messDoor[0]), FM, H.messHead]);
  withSigns(mess.build('interior:hostel_mess', [48, 74], 1e9, darkGlass(kit, 'gk:farMess', win), (cam) => {
    const { x, y, z } = cam; if (y > 9 || y < -1) return false;
    if (pointInPoly(x, z, MESS)) return y < TOP + 0.2; if (pointInPoly(x, z, HALL)) return y < TOP + 0.2 && side(x, z) > -0.3 && near(x, z, CS, 24);
    const dx = x - C[0], dz = z - C[1], r = Math.hypot(dx, dz); return r > R - 0.5 && r < R + 40 && dx > -4 && dz < 2;
  }), sm);
  gridCover(kit, HALL, 6.3); gridCover(kit, MESS, 5.95); // (the grid has its cells at whole metres: the one at 5 m must not see the sky)
}

// ------------------------------------------------------------------------------------------------ helpers
/** Closed wall along a line with openings, drawn and solid. */
function wall(kit: WorldKit, l: RoomLine, y0: number, ops: Opening[], o: { s0?: number; s1?: number; top?: number; c?: THREE.Color } = {}): void {
  const s0 = o.s0 ?? 0, s1 = o.s1 ?? l.len, top = o.top ?? TOP, k = ops.map((p) => ({ ...p, s0: p.s0 - s0, s1: p.s1 - s0 })), q = (s: number): V2 => l.at(s, -l.t);
  wallWith(kit, 'white', q(s0), q(s1), y0, top, T, k, o.c ?? K.white); collideWallWith(kit, q(s0), q(s1), 0, top, T, k.map((p) => ({ ...p, y0: p.y0 <= F1 ? 0 : p.y0 })), 'concrete', 'wall');
}
/** Red oil paint up to 2.1 m with a darker board at the height of the chair backs and a stone skirting, on the stretches `runs` of a wall. */
function dado(g: GroupKit, l: RoomLine, F: number, runs: V2[], c = K.red, h = 2.1, board = true): void {
  for (const [a, b] of runs) { g.seg('paint', l.at(a), l.at(b), F, F + h, 0.012, c, 0.006); if (board) g.seg('wood', l.at(a), l.at(b), F + 0.84, F + 1.0, 0.026, K.board, 0.013); g.seg('granite', l.at(a), l.at(b), F, F + 0.1, 0.022, K.skirt, 0.011); }
}
/** The stretches of 0 … len that are left over when the openings are taken out. */
const rest = (len: number, ops: V2[], s0 = 0): V2[] => { const out: V2[] = []; let s = s0; for (const [a, b] of ops.slice().sort((p, q) => p[0] - q[0])) { if (a - s > 0.02) out.push([s, a]); s = b; } if (len - s > 0.02) out.push([s, len]); return out; };
const tubeAt = (g: GroupKit, x: number, y: number, z: number, top: number, w = 0.034): void => { // batten with a bare tube on two rods, along x
  g.box('metal', x, y + 0.045, z, 1.26, 0.05, 0.075, 0, K.white); g.box('metal', x, y + 0.017, z, 1.26, 0.008, 0.13, 0, K.white); g.light(x, y - 0.008, z, 1.19, 0.03, w); if (top - y > 0.1) for (const s of [-0.45, 0.45]) g.b('metal').cylinder(x + s, y + 0.07, z, 0.007, top - y - 0.07, 5, K.white);
};
const solid = (kit: WorldKit, poly: V2[], h: number, F: number, surface: 'wood' | 'metal' | 'concrete' = 'wood', tag = 'prop'): void => { kit.collision.addPolygon(poly, h, surface, tag, F); };
/** Rail of a flight or landing: posts, two rails; solid. */
function railing(kit: WorldKit, pts: [V2, number][], posts = 1, c = K.rail): void {
  const m = kit.buf('metal', pts[0][0][0], pts[0][0][1]);
  pts.slice(1).forEach(([b, yb], i) => { const [a, ya] = pts[i], n = Math.max(1, Math.round((Math.hypot(b[0] - a[0], b[1] - a[1]) / 1.1) * posts)), at = (k: number, h: number): [number, number, number] => [a[0] + ((b[0] - a[0]) * k) / n, ya + ((yb - ya) * k) / n + h, a[1] + ((b[1] - a[1]) * k) / n];
    for (let k = i ? 1 : 0; k <= n; k++) m.beam(at(k, 0), at(k, 0.95), 0.04, 0.04, c); for (const h of [0.35, 0.65, 0.95]) m.beam(at(0, h), at(n, h), h > 0.9 ? 0.05 : 0.025, h > 0.9 ? 0.05 : 0.025, c);
    if (Math.abs(ya - yb) < 0.1) kit.collision.addSegment(a, b, 0.08, 1.0, 'metal', 'railing', Math.min(ya, yb)); else for (let k = 0; k < 4; k++) { const p = at((n * k) / 4, 0), q = at((n * (k + 1)) / 4, 0); kit.collision.addSegment([p[0], p[2]], [q[0], q[2]], 0.08, 1.0 + Math.abs(p[1] - q[1]), 'metal', 'railing', Math.min(p[1], q[1])); }
  });
}
/** `n` steps down from `y1` at o0 to `y0` along the normal of a wall line, between s0 and s1. */
function steps(kit: WorldKit, B: (k: DetailKey, x: number, y: number, z: number, sx: number, sy: number, sz: number, rot: number, c: THREE.Color) => void, l: RoomLine, s0: number, s1: number, o0: number, tread: number, n: number, y1: number, y0: number, body = K.white): void {
  const m = (s0 + s1) / 2, h = (y1 - y0) / n; for (let i = 1; i < n; i++) { const y = y1 - i * h, p = l.at(m, o0 + (i - 0.5) * tread), e = l.at(m, o0 + i * tread - 0.02); B('white', p[0], (y + y0) / 2 - 0.02, p[1], s1 - s0 - 0.03 - i * 0.004, y - y0 - 0.04, tread + 0.02, l.rot, body); B('polished', p[0], y - 0.022, p[1], s1 - s0 - i * 0.004, 0.044, tread + 0.02, l.rot, K.step); B('granite', e[0], y - 0.012, e[1], s1 - s0 - i * 0.004 + 0.006, 0.034, 0.05, l.rot, K.nose); }
  stairSlope(kit.collision, l.rect(s0, s1, o0, o0 + tread * n), l.at(m, o0 + tread * n), l.at(m, o0), y0, y1, n);
}

// ------------------------------------------------------------------------------------------------ what is closed
function solids(kit: WorldKit): void {
  const c = kit.collision, full = (poly: V2[], top = TOP, tag = 'wall') => c.addPolygon(poly, top, 'concrete', tag), t = HOSTEL.tower, r = HOSTEL.towerR, tw = (a: number, q = r): V2 => [t[0] + Math.sin(a * rad) * q, t[1] - Math.cos(a * rad) * q];
  // over the rooms the building is what it was (the entries hostel1 and hostel_mess of BUILDINGS keep the plan, without collision)
  for (const id of ['hostel1', 'hostel_mess']) { const b = BUILDINGS.find((q) => q.id === id)!; c.addPolygon(b.poly, (b.top ?? 5) + (b.roof?.parapet ?? 1) - TOP, 'concrete', `bld:${id}`, TOP); }
  c.addPolygon(MESS, TOP - TM, 'concrete', 'bld:hostel_mess', TM);
  c.addPolygon(Array.from({ length: 14 }, (_, i) => tw((i * 360) / 14)), 21.2 - TOP, 'concrete', 'bld:hostel1', TOP);
  full([P(6.4, H.d), P(9, H.d), BW, DG.at(DL - 3.45, 0.05), WS]); // offices along the lane
  full([P(0.2, H.d - 0.05), P(-3.3, H.d - 0.05), [39.47, 60.4], [36.3, 60.62], [36.1, 60.0]]); // dead corner between porch and mess
  full([[52.85, 85.69], [61.9, 85.37], HOSTEL.east[0], HOSTEL.east[1], [52.85, 95.1]]); full([[52.25, 91.6], [52.9, 91.6], [52.9, 95.2], [52.25, 95.2]]); full([[52.25, 85.5], [52.9, 85.5], [52.9, 88.6], [52.25, 88.6]]); // kitchen and the rooms of the east bar
  full([...Array.from({ length: 9 }, (_, i) => tw(132 + i * 22)), DG.at(DL - 19.86), DG.at(DL - 7.92)]); // the round stair outside the back wall
  // floors
  c.addPolygon([...HALL.slice(0, 5), DG.at(0, -0.01), DG.at(DL - 3.3, -0.01), WN], F1, 'concrete', 'hostel:floor'); c.addPolygon([...hostelArc(R + 0.02, -1.2, 90, 28), [61.9, 85.3], CE, CS, [36.2, 60.4]], FM, 'concrete', 'hostel:floor');
}

// ------------------------------------------------------------------------------------------------ front
function front(kit: WorldKit, g: GroupKit): void {
  const [f0, f1] = H.front, [d0, d1] = H.door, d = H.d, l = new RoomLine(P(6.62, d + 0.13), P(0, d + 0.13), 0), s = (u: number) => 6.62 - u, q = (u: number, o = 0) => P(u, d + o);
  wallWith(kit, 'white', l.a, l.b, F1 - 0.02, TOP, 0.24, [{ s0: s(f1), s1: s(f0), y0: F1 - 0.02, y1: H.head }], K.white);
  const c = kit.collision; c.addSegment(q(f0, 0.12), q(0, 0.12), 0.26, TOP, 'concrete', 'wall'); c.addSegment(q(f1, 0.12), q(6.6, 0.12), 0.26, TOP, 'concrete', 'wall'); c.addSegment(q(f0, 0.06), q(f1, 0.06), 0.14, TOP - F1 - 2.25, 'concrete', 'wall', F1 + 2.25);
  for (const [a, b] of [[f0, d0], [d1, f1]]) c.addSegment(q(a, 0.06), q(b, 0.06), 0.12, 2.3, 'metal', 'glazing', F1);
  // black steel: four bays, rails at the sill, over the door and under the lintel
  const M = (a: V2, b: V2, y0: number, y1: number, t = 0.07) => kit.segBox('metal', a, b, y0, y1, t, K.black), up = (u: number, y0: number, y1: number, w = 0.07) => M(q(u - w / 2, 0.05), q(u + w / 2, 0.05), y0, y1, 0.09);
  for (const u of [f0 + 0.035, d0, d1, f1 - 0.035]) up(u, F1, H.head); up((d0 + d1) / 2, F1 + 2.25, H.head); M(q(f0, 0.05), q(f1, 0.05), F1 + 2.18, F1 + 2.28, 0.09); M(q(f0, 0.05), q(f1, 0.05), H.head - 0.07, H.head, 0.09);
  for (const [a, b] of [[f0, d0], [d1, f1]]) { for (const y of [0.02, 0.95]) M(q(a, 0.05), q(b, 0.05), F1 + y, F1 + y + 0.06); g.pane(q(a, 0.05), q(b, 0.05), F1 + 0.06, F1 + 2.2); for (let k = 1; k < 9; k++) M(q(a, 0.02), q(b, 0.02), F1 + 0.95 + k * 0.14, F1 + 0.962 + k * 0.14, 0.012); }
  g.pane(q(f0, 0.05), q(f1, 0.05), F1 + 2.26, H.head - 0.05); for (let k = 1; k < 4; k++) M(q(f0, 0.02), q(f1, 0.02), F1 + 2.28 + k * 0.14, F1 + 2.292 + k * 0.14, 0.012);
  for (const [u, e] of [[d0 + 0.05, 1], [d1 - 0.05, -1]]) { // the leaves, pushed open into the hall
    const a = q(u, 0.1), b = q(u, 1.2); for (const [y, h] of [[0.02, 0.1], [0.95, 0.06], [2.1, 0.06]]) M(a, b, F1 + y, F1 + y + h, 0.045); for (const o of [0.12, 1.18]) M(q(u, o - 0.025), q(u, o + 0.025), F1 + 0.02, F1 + 2.16, 0.045); g.pane(a, b, F1 + 0.1, F1 + 2.1);
    const o = e * 0.035; for (let k = 1; k < 9; k++) M(q(u + o, 0.12), q(u + o, 1.18), F1 + 0.98 + k * 0.125, F1 + 0.992 + k * 0.125, 0.012); g.b('metal').beam([...xyz(q(u + o * 2, 1.05), F1 + 0.9)], [...xyz(q(u + o * 2, 1.05), F1 + 1.4)], 0.025, 0.025, K.inox); c.addSegment(a, b, 0.07, 2.15, 'metal', 'door', F1);
  }
  // flap gates across the hall, one way through between them; a doormat
  const y = F1 + UP, D = 9.65, yaw = Math.atan2(UZ, -UX);
  for (const [u, f] of [[0.46, 1], [1.22, 3], [1.98, 3], [2.74, 2], [5.0, 1], [5.76, 2]]) { const p = P(u, D); pieceAt(`gate_flap~${f}`, p[0], y, p[1], yaw); }
  const box = (a: number, b: number) => [P(a, D - 0.6), P(b, D - 0.6), P(b, D + 0.6), P(a, D + 0.6)]; solid(kit, box(0.25, 2.87), 1.0, F1, 'metal'); solid(kit, box(4.87, 6.38), 1.0, F1, 'metal');
  for (const u of [0.345, 6.12]) { const w = u < 1 ? 0.19 : 0.5, a = P(u, D); g.box('metal', a[0], y + 0.86, a[1], w, 0.035, 0.035, -yaw, K.inox); } { const m = P((d0 + d1) / 2, d + 0.95); g.box('dark', m[0], F1 + UP + 0.006, m[1], 1.9, 0.012, 1.1, -yaw, K.mat); }
}
const xyz = (p: V2, y: number): [number, number, number] => [p[0], y, p[1]];

// ------------------------------------------------------------------------------------------------ entrance hall
function entranceHall(kit: WorldKit, g: GroupKit, sg: Signs): void {
  const S = sg.S, W = L.west, E = L.east, y = F1 + UP, [md0, md1] = MD;
  const fl: V2[] = [...HALL.slice(0, 5), DG.at(0, 0.02), DG.at(DL - 3.3, 0.02), WN]; g.fb('polished|hall').flatPoly(fl, y, K.floor, 2); g.fb('polished|hall').flatPoly([P(H.front[0], H.d - 0.02), P(H.front[1], H.d - 0.02), P(H.front[1], H.d + 0.3), P(H.front[0], H.d + 0.3)], y - 0.002, K.floor, 2);
  kit.buf('white', 33, 70).flatPoly(HALL, TOP, K.white, 2, true); g.ceil.flatPoly(HALL, TOP - 0.01, K.ceil, 2, true); kit.buf('concrete', 40, 84).flatPoly(HALL, TOP + 0.14, K.navy, 0.5);
  wall(kit, W, F1 - 0.02, [], { s0: 0.25 }); wall(kit, E, 0, [], { s1: E.len + 0.045 }); wall(kit, L.cham, 0, [{ s0: md0, s1: md1, y0: F1 - 0.03, y1: F1 + 2.35 }], { s0: -0.045, s1: L.cham.len + 0.06 }); // (corners: as long as the far face needs)
  dado(g, W, F1, [[0, W.len]]); dado(g, E, F1, [[0, E.len + 0.045]]);
  // deep beams across, a tube in every bay
  for (let k = 0; k < 6; k++) { const d = 10.4 + k * 3.2, a = E.at(d - 7.2), b = W.at(sAt(d)); if (k < 5) g.seg('white', a, b, TOP - 0.45, TOP - 0.008, 0.32, K.beam); else g.seg('white', CS, W.at(sAt(d - 2.0)), TOP - 0.45, TOP - 0.008, 0.32, K.beam); }
  for (let k = 0; k < 6; k++) tubeAt(g, TX, TOP - 0.3, TZ + k * 3.2, TOP);
  // west side from the gates to the corner: board, doors, notices behind glass over a bench, doors, chairs, the sick room, chairs (0:57–1:01)
  W.piece('board_rest~1.2~1.1~0.8', sAt(11.5), y, 0.36); solid(kit, W.rect(sAt(12.15), sAt(10.85), 0.05, 0.62), 2.0, F1);
  const door = (d: number, name: string) => W.piece(name, sAt(d), y, 0, 0, undefined, false);
  door(13.1, 'door_panel~0.95~2.1~-1~1'); W.sign(sg.k, S.rooms[1], sAt(13.1), F1 + 2.32, 0.62, 0.17, 0.02);
  W.piece('board_glass~1.3~0.9', sAt(15.1), F1 + 1.28, 0, 0, undefined, false); W.piece('bench_back~1.5', sAt(15.1), y, 0.3); W.piece('table_long~1.5~0.5', sAt(15.1), y, 0.86); solid(kit, W.rect(sAt(15.9), sAt(14.3), 0.03, 1.14), 0.76, F1);
  for (const [d, s, k] of [[16.9, -1, 0], [18.1, 1, 3]]) { door(d, `door_panel~0.95~2.1~${s}~1`); W.sign(sg.k, S.rooms[k], sAt(d), F1 + 2.32, 0.62, 0.17); W.sign(sg.k, S.doors[k], sAt(d), F1 + 1.9, 0.19, 0.08, 0.053); }
  W.piece('linked~6', sAt(20.85), y, 0.36); solid(kit, W.rect(sAt(22.72), sAt(18.98), 0.03, 0.66), 0.84, F1, 'metal');
  door(23.45, 'door_panel~1~2.1~-1~1'); W.sign(sg.k, S.rooms[2], sAt(23.45), F1 + 2.34, 0.62, 0.17); W.sign(sg.k, S.doors[4], sAt(23.45), F1 + 1.9, 0.19, 0.08, 0.053); W.sign(sg.k, S.medic, sAt(22.68), F1 + 1.82, 0.27, 0.6);
  W.piece('switch_panel', sAt(24.22), F1 + 1.35, 0.013, 0, undefined, false); W.piece('linked~3', sAt(25.4), y, 0.36); solid(kit, W.rect(sAt(26.35), sAt(24.45), 0.03, 0.66), 0.84, F1, 'metal'); W.piece('cab_wall~0.55~0.62~0.12', sAt(25.1), F1 + 1.72, 0.012, 0, undefined, false);
  for (const d of [19.6, 14.2]) W.piece('vent_dark~1.05~0.46', sAt(d), F1 + 2.85, 0, 0, undefined, false);
  // east side: the long tables of the admissions with their benches, notices, the banner, lists on two boards (1:01–1:05)
  const e = (d: number) => d - 7.2; for (const [i, d] of [12.4, 14.25, 16.1, 17.95].entries()) { E.piece('bench_back~1.72', e(d), y, 0.3); E.piece('table_long~1.82~0.62', e(d), y, 0.92); if (i % 2) chairAt('chair', ...c3(E.at(e(d + 0.3), 1.65), y), E.yaw + Math.PI, 0.8); }
  solid(kit, E.rect(e(11.46), e(18.88), 0.03, 1.25), 0.76, F1); E.piece('board_glass~1.5~0.95', e(13.3), F1 + 1.3, 0, 0, undefined, false); E.sign(sg.k, S.banner, e(16.3), F1 + 2.0, 0.99, 2.6, 0.045); for (const q of [3.31, 0.69]) { const p = E.at(e(16.3), 0.045); g.box('metal', p[0], F1 + q, p[1], 1.06, 0.03, 0.03, E.rot, K.inox); }
  E.sign(sg.k, S.exit, e(18.9), F1 + 2.28, 0.42, 0.2); for (const [d, k] of [[20.15, 0], [22.02, 1]]) { E.piece('board_rest~1.78~1.25~0.78', e(d), y, 0.42); E.sign(sg.k, S.lists[k], e(d), F1 + 0.79 + 0.625, 1.74, 1.21, 0.432); } solid(kit, E.rect(e(19.2), e(22.97), 0.1, 0.72), 2.1, F1);
}
/** middle of the hall's tubes: the first one's z, their common x (the floor mirrors them in rows) */
const TX = 33.05, TZ = 60.45;
/** the mess door in the chamfer, metres from its west end; the one to the yard seen from the mess */
const MD: V2 = [1.2, 3.8];
const c3 = (p: V2, y: number): [number, number, number] => [p[0], y, p[1]];

// ------------------------------------------------------------------------------------------------ inner hall
function innerHall(kit: WorldKit, g: GroupKit, sg: Signs, signs: SignUVs): void {
  const S = sg.S, y = F1 + UP, B = L.back, N = L.north, X = L.end, c = L.cham, sb = (s: number) => DL - s, [g0, g1] = H.gate, [[a0, a1], [b0, b1]] = H.back, GH = 4.22;
  const ops: Opening[] = [{ s0: sb(a1), s1: sb(a0), y0: F1 - 0.02, y1: H.backHead }, { s0: sb(b1), s1: sb(b0), y0: F1 - 0.02, y1: H.backHead }, { s0: sb(g1), s1: sb(g0), y0: F1 - 0.02, y1: GH }];
  wall(kit, B, F1 - 0.02, ops, { s1: sb(3.1) }); wall(kit, N, F1 - 0.02, [], { s0: -0.06 }); wall(kit, X, F1 - 0.02, [{ s0: 3.05, s1: 6.05, y0: F1 - 0.02, y1: F1 + 2.75 }]); wall(kit, L.south, F1 - 0.02, []);
  dado(g, B, F1, rest(sb(3.05), ops.map((o): V2 => [o.s0, o.s1]))); dado(g, N, F1, [[-0.06, 2.1]]); dado(g, X, F1, [[0, 3.05], [6.05, X.len]]); dado(g, L.south, F1, [[0, L.south.len]]); dado(g, c, F1, rest(c.len + 0.06, [[MD[0] - 0.1, MD[1] + 0.1]], -0.045));
  { const m = g.mirror, line = (x: number, z: number, n = 1, pitch = 3.2): Lines => ({ along: 'x', a0: x - 0.6, a1: x + 0.6, at: z, pitch, n, half: 0.016, h: TOP - 0.31 - F1 }); m.set('polished|hall', [line(TX, TZ, 6), line(35.2, 80.6), line(39.6, 83.4), line(44.2, 88.2), line(49.4, 91.6)]); }
  for (const [x, z] of [[35.2, 80.6], [39.6, 83.4], [44.2, 88.2], [49.4, 91.6]]) tubeAt(g, x, TOP - 0.3, z, TOP);
  // chamfer after the mess door: bench and table, a store, chairs, notices (1:06)
  c.piece('bench_back~1.4', 5.25, y, 0.3); c.piece('table_long~1.4~0.55', 5.25, y, 0.9); solid(kit, c.rect(4.5, 6.0, 0.03, 1.2), 0.76, F1); c.piece('door_panel~0.95~2.1~1~1', 7.4, y, 0, 0, undefined, false); c.sign(sg.k, S.rooms[4], 7.4, F1 + 2.32, 0.62, 0.17); c.sign(sg.k, S.doors[5], 7.4, F1 + 1.9, 0.19, 0.08, 0.053);
  c.piece('linked~4', 10.4, y, 0.36); solid(kit, c.rect(9.14, 11.66, 0.03, 0.66), 0.84, F1, 'metal'); c.piece('board_glass~1.5~0.95', 10.4, F1 + 1.3, 0, 0, undefined, false); c.piece('switch_panel', 12.2, F1 + 1.35, 0.012, 0, undefined, false); c.piece('vent_dark~1.05~0.46', 12.9, F1 + 2.85, 0, 0, undefined, false); c.piece('palm_pot', 14.0, y, 0.5);
  // the stall at the end of it: cream panels in black frames, a counter behind bars
  { const s0 = 2.1, s1 = 5.7, o = 1.9, h = 2.95; N.piece(`kiosk~3.6~${h}`, (s0 + s1) / 2, y, o, 0, undefined, false); g.seg('paint', N.at(s0 + 0.02, 0), N.at(s0 + 0.02, o + 0.06), F1, F1 + h, 0.04, K.cream); for (const k of [0.02, 0.98, 1.92]) g.seg('metal', N.at(s0 - 0.004, k), N.at(s0 - 0.004, k + 0.05), F1, F1 + h, 0.03, K.black); for (const q of [0.03, 1.02, 2.06, h - 0.02]) g.seg('metal', N.at(s0 - 0.006, 0), N.at(s0 - 0.006, o), F1 + q - 0.025, F1 + q + 0.025, 0.03, K.black);
    const m = N.at((s0 + s1) / 2, (o + 0.06) / 2); g.box('paint', m[0], F1 + h + 0.02, m[1], s1 - s0, 0.04, o + 0.1, N.rot, K.cream); solid(kit, N.rect(s0, s1 + 0.15, 0, o + 0.1), TOP - F1, F1, 'concrete', 'wall'); }
  // dark recess in the end wall with a double door, a board beside it
  { const r0 = 3.05, r1 = 6.05, m = (r0 + r1) / 2, q = X.at(m, -0.58), h = 2.75, dark = K.white.clone().multiplyScalar(0.85); kit.box('white', q[0], F1 + h / 2, q[1], 0.1, h, r1 - r0 + 0.2, 0, dark); for (const s of [r0 - 0.05, r1 + 0.05]) { const p = X.at(s, -0.42); kit.box('white', p[0], F1 + h / 2, p[1], 0.36, h, 0.1, 0, dark); } { const p = X.at(m, -0.42); kit.box('white', p[0], F1 + h + 0.05, p[1], 0.36, 0.1, r1 - r0 + 0.2, 0, dark); g.fb('polished|hall').flatPoly(X.rect(r0, r1, -0.56, 0.01), y - 0.002, K.floor, 2); }
    X.piece('door_pair~1.9~2.2~1', m, y, -0.53, 0, undefined, false); X.sign(sg.k, S.rooms[3], m, F1 + 2.47, 0.62, 0.17, -0.51); dado(g, new RoomLine([X.a[0] + 0.655 - T2, X.a[1]], [X.b[0] + 0.655 - T2, X.b[1]], T2), F1, [[r0, m - 1.02], [m + 1.02, r1]]); X.piece('pin_board~1.1~0.8', 7.3, F1 + 1.75, 0.03, 0, undefined, false); X.piece('palm_pot', 8.8, y, 0.55); }
  // back wall: yard door, narrow dark window, lift, two boards on stands before tall black windows, the stair, the way to the other blocks (1:07–1:09)
  const dark = (s: number, w: number, y0: number, y1: number, l = B) => { g.seg('glass', l.at(s - w / 2), l.at(s + w / 2), y0, y1, 0.02, K.pane, 0.02); for (const q of [-w / 2, 0, w / 2]) g.seg('metal', l.at(s + q - 0.03), l.at(s + q + 0.03), y0, y1, 0.07, K.black, 0.035); for (const q of [y0, y1]) g.seg('metal', l.at(s - w / 2 - 0.03), l.at(s + w / 2 + 0.03), q - 0.03, q + 0.03, 0.07, K.black, 0.035); };
  dark(sb(18.6), 0.7, F1 + 0.95, F1 + 3.0); B.piece('lift_front~1.1~2.1~-1~1', sb(16.35), y, 0, 0, undefined, false); for (const s of [12.35, 14.3]) { dark(sb(s), 1.3, F1 + 0.95, F1 + 3.0); B.piece('board_rest~1.78~1.25~0.78', sb(s), y, 0.42); } B.sign(sg.k, S.lists[2], sb(12.35), F1 + 0.79 + 0.625, 1.74, 1.21, 0.432); solid(kit, B.rect(sb(15.25), sb(11.4), 0.1, 0.72), 2.1, F1);
  B.sign(sg.k, S.stair, sb((g0 + g1) / 2), 4.53, 1.95, 0.48); B.sign(sg.k, S.blocks, sb((a0 + a1) / 2), 4.3, 1.42, 0.81); B.sign(sg.k, S.exit, sb(19.6), F1 + 2.35, 0.42, 0.2); dark(1.9, 1.1, F1 + 0.95, F1 + 2.5, L.south);
  B.piece('bin_swing', sb(19.35), y, 0.3); B.piece('palm_pot', sb(23.6), y, 0.5); B.piece('linked~3', sb(25.3), y, 0.36); solid(kit, B.rect(sb(26.25), sb(24.35), 0.03, 0.66), 0.84, F1, 'metal');
  // the round stair behind its gate: green marble steps between white walls, red grilles in the outer one (1:08, 1:23)
  B.piece(`gate_fold~${(g1 - g0 - 0.06).toFixed(2)}~2.62`, sb((g0 + g1) / 2), y, -0.13, 0, undefined, false); kit.collision.addSegment(B.at(sb(g1), -T2), B.at(sb(g0), -T2), 0.2, TOP - F1, 'metal', 'glazing', F1);
  const tw = (a: number, r: number): V2 => [HOSTEL.tower[0] + Math.sin(a * rad) * r, HOSTEL.tower[1] - Math.cos(a * rad) * r], r0 = 2.9, r1 = 5.72, n = 20, as = 301, da = 4.9, M = g.b('marble'), Wh = g.b('white'), up = (TOP + 0.1 - F1) / n;
  g.fb('polished|stair').flatPoly([tw(as, r0), tw(as, r1), tw(as + 4, r1), B.at(sb(g0), -T), B.at(sb(g1), -T)], F1 - 0.004, K.marble, 2); g.fb('polished|stair').flatPoly(B.rect(sb(g1), sb(g0), -T, 0), F1 - 0.006, K.marble, 2);
  for (let k = 0; k < n; k++) { const a = as - k * da, b = a - da, h = F1 + (k + 1) * up; M.flatPoly([tw(a + 0.3, r0), tw(a + 0.3, r1), tw(b, r1), tw(b, r0)], h, K.marble, 1); M.wallQuad(tw(a, r0), tw(a, r1), h - up, h, K.marble.clone().multiplyScalar(0.7), 1, true); }
  // (the ring's walls begin where they come out of the back wall)
  for (const [r, a1, f] of [[r1, 304.3, 1], [r0, 298.8, -1]]) { const k = Math.ceil((a1 - 202) / 7), d = (a1 - 202) / k; for (let i = 0; i < k; i++) { const p = tw(a1 - i * d, r), q = tw(a1 - (i + 1) * d, r); Wh.wallQuad(f > 0 ? p : q, f > 0 ? q : p, F1 - 0.05, TOP + 0.1, K.white, 0.5, true); } }
  for (let a = as + 1; a > as - n * da - 1; a -= 7) Wh.flatPoly([tw(a, r0), tw(a, r1), tw(a - 7, r1), tw(a - 7, r0)], TOP + 0.08, K.white, 0.5, true);
  { const U = signs.west.jali, J = kit.signMatte; for (let a = 292; a > 236; a -= 7) { const p = tw(a, r1 - 0.02), q = tw(a - 6.6, r1 - 0.02), y0 = F1 + ((as - a) / da) * up + 1.0, y1 = Math.min(TOP - 0.2, y0 + 1.7); if (y1 - y0 < 0.3) continue; const nx = -Math.sin((a - 3.3) * rad), nz = Math.cos((a - 3.3) * rad), v = (w: V2, h: number, u: number, t: number) => J.vert(w[0], h, w[1], nx, 0, nz, u, t), du = (U[2] - U[0]) * 0.42, dv = ((U[3] - U[1]) * (y1 - y0)) / 2.4; J.quad(v(q, y0, U[0], U[1]), v(p, y0, U[0] + du, U[1]), v(p, y1, U[0] + du, U[1] + dv), v(q, y1, U[0], U[1] + dv)); } }
  { const p = tw(282, 4.3); g.box('metal', p[0], TOP + 0.03, p[1], 0.3, 0.05, 0.3, 0.5, K.white); g.light(p[0], TOP - 0.01, p[1], 0.24, 0.03, 0.24, 0.5); }
}

/** The two doors of the back wall with their landings and steps down to the yard. */
function backDoors(kit: WorldKit): void {
  const out = new RoomLine(BW, EW, 0); // outside is on its left
  for (const [s0, s1] of H.back) {
    const a = s0 - 0.2, b = s1 + 0.2, D = 1.5, n = 9, tr = 0.28, p = out.at((a + b) / 2, D / 2 - 0.1);
    kit.box('white', p[0], F1 / 2 - 0.03, p[1], b - a, F1 - 0.06, D + 0.2, out.rot, K.white); kit.box('polished', p[0], F1 - 0.03, p[1], b - a + 0.04, 0.06, D + 0.24, out.rot, K.step);
    kit.collision.addPolygon(out.rect(a, b, -0.05, D), F1, 'concrete', 'hostel:floor'); steps(kit, (k, ...q) => kit.box(k, ...q), out, a, b, D, tr, n, F1, 0);
    for (const s of [a + 0.04, b - 0.04]) railing(kit, [[out.at(s, 0.08), F1], [out.at(s, D), F1], [out.at(s, D + tr * n - 0.1), 0.06]]);
    // steel frame, both leaves open outwards
    for (const s of [s0 + 0.03, s1 - 0.03]) kit.segBox('metal', out.at(s - 0.03, -0.13), out.at(s + 0.03, -0.13), F1, H.backHead, 0.3, K.steel); kit.segBox('metal', out.at(s0, -0.13), out.at(s1, -0.13), H.backHead - 0.06, H.backHead, 0.3, K.steel);
    for (const [s, e] of [[s0 + 0.05, 1], [s1 - 0.05, -1]]) { const q0 = out.at(s, 0.04), q1 = out.at(s, 1.04); kit.segBox('metal', q0, q1, F1 + 0.02, H.backHead - 0.08, 0.045, K.steel); for (const [y0, y1] of [[0.18, 1.0], [1.15, 2.0]]) kit.segBox('metal', out.at(s + e * 0.026, 0.16), out.at(s + e * 0.026, 0.92), F1 + y0, F1 + y1, 0.012, K.steel.clone().multiplyScalar(0.88)); kit.segBox('metal', out.at(s + e * 0.05, 0.86), out.at(s + e * 0.05, 0.89), F1 + 0.95, F1 + 1.15, 0.03, K.inox); kit.collision.addSegment(q0, q1, 0.06, 2.15, 'metal', 'door', F1); }
    { const q = out.at((s0 + s1) / 2, 0.3); kit.box('white', q[0], H.backHead + 0.32, q[1], s1 - s0 + 0.9, 0.1, 0.9, out.rot, K.white); }
  }
}

// ------------------------------------------------------------------------------------------------ mess: shell
/** windows between the pilasters, degrees east of north; the door stands in the fourth bay, the last one is a wall (behind it the east wing) */
const BAYS: V2[] = [[11.5, 23.25], [24.25, 36], [37, 48.75], [62.5, 74.25]];
const arcs = (a: number, b: number): number[] => { const n = Math.max(1, Math.round((b - a) / 3.3)); return Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n); };
function messShell(kit: WorldKit, g: GroupKit): void {
  const c = kit.collision, [d0, d1] = H.messDoor, r = R - 0.23, at = ring, W = (a: number, b: number, y0: number, y1: number, q = r, t = 0.22, col1 = K.white, key: DetailKey = 'white') => { const k = arcs(a, b); for (let i = 1; i < k.length; i++) kit.segBox(key, at(q, k[i - 1]), at(q, k[i]), y0, y1, t, col1, 0, 0.012, 0.5); };
  const S = (a: number, b: number, y0: number, y1: number, tag = 'wall') => { const k = arcs(a, b); for (let i = 1; i < k.length; i++) c.addSegment(at(R - 0.17, k[i - 1]), at(R - 0.17, k[i]), 0.34, y1 - y0, tag === 'glazing' ? 'metal' : 'concrete', tag, y0); };
  // the curve: closed wall behind the outer face, sills and heads of the windows, the door
  const gaps: V2[] = [...BAYS, [d0, d1] as V2].sort((p, q) => p[0] - q[0]); for (const [a, b] of rest(90, gaps, -1.3)) { W(a, b, 0, TOP + 0.15); S(a, b, 0, TOP); }
  for (const [a, b] of BAYS) { W(a, b, 0, 1.28); W(a, b, 3.5, TOP + 0.15); W(a, b, 1.26, 1.3, R - 0.07, 0.13, K.navy, 'paint'); S(a, b, 0, 1.3); S(a, b, 1.3, TOP, 'glazing'); } W(d0, d1, H.messHead, TOP + 0.15); S(d0, d1, H.messHead, TOP);
  g.fb('polished|mess').flatPoly([...hostelArc(R - 0.02, -1.2, 89.4, 28), CE, CS, [36.05, 60.0]], FM + UP, K.messFloor, 2); kit.buf('white', 50, 74).flatPoly(MESS, TM, K.white, 2, true); g.ceil.flatPoly(MESS, TM - 0.01, K.ceil, 2, true); kit.buf('concrete', 50, 74).flatPoly(MESS, TOP + 0.14, K.navy, 0.5);
  // south wall towards the kitchen: hatch over the counters, 2.2 m of kitchen behind it
  const M = L.mSouth, h0 = 2.3, h1 = 9.5; wallWith(kit, 'white', M.at(0, -T2), M.at(M.len, -T2), 0, TOP, T, [{ s0: h0, s1: h1, y0: FM, y1: FM + 1.47 }], K.white); c.addSegment(M.at(0, -T2), M.at(M.len, -T2), T, TOP, 'concrete', 'wall');
  { const q = (s: number, o: number) => M.at(s, -T - o), y = FM, top = 3.1, far = 2.3; for (const s of [h0 - 0.1, h1 + 0.1]) kit.segBox('white', q(s, 0), q(s, far), y, top, 0.12, K.white); kit.segBox('white', q(h0 - 0.1, far), q(h1 + 0.1, far), y, top, 0.12, K.white); kit.buf('white', 56, 87).flatPoly([q(h0 - 0.1, 0), q(h1 + 0.1, 0), q(h1 + 0.1, far), q(h0 - 0.1, far)], top, K.white, 0.5, true); g.fb('terrazzo').flatPoly([q(h0 - 0.05, -0.3), q(h1 + 0.05, -0.3), q(h1 + 0.05, far), q(h0 - 0.05, far)], y + UP, K.step, 1);
    g.seg('finestone', q(h0, far - 0.065), q(h1, far - 0.065), y, y + 1.5, 0.012, col('#cfd6d4'));
    const kl = new RoomLine(M.at(h0, -T - far), M.at(h1, -T - far), 0.07), yy = y + UP; for (const [s, n] of [[1.1, 'shelf_steel~1.6~2~4~0.45'], [6.1, 'shelf_steel~1.4~2~4~0.45']] as const) kl.piece(n, s, yy, 0.26); for (const s of [2.75, 3.6, 4.45]) { kl.piece('stove_gas', s, yy, 0.45); } for (const [s, r1, h, kk] of [[2.6, 0.19, 0.28, 0], [3.45, 0.24, 0.34, 1], [3.95, 0.16, 0.22, 0], [4.5, 0.22, 0.3, 0]] as const) kl.piece(`pot_stock~${r1}~${h}~${kk}`, s, yy + 0.9, 0.45);
    for (const [s, yk, r1, h] of [[0.7, 0.55, 0.2, 0.26], [1.3, 0.55, 0.17, 0.22], [0.8, 1.07, 0.22, 0.24], [1.45, 1.07, 0.14, 0.2], [5.8, 1.07, 0.2, 0.24], [6.4, 0.55, 0.22, 0.26]]) kl.piece(`pot_stock~${r1}~${h}~0`, s, yy + yk, 0.27); for (const s of [1.8, 5.2]) { const p = kl.at(s, 1.0); tubeAt(g, p[0], top - 0.12, p[1], top); } }
  // columns, the ring beam over them, deep beams inwards to the corners, close ribs outwards
  const B = g.b('white'), by = TM - 0.45, CO = [12, 38, 64], RB = 15, pts = [-1, 6, 12, 18.5, 25, 31.5, 38, 44.5, 51, 57.5, 64, 70.5, 77, 83.5, 90.5];
  for (const a of CO) { const p = at(RB, a); g.b('paint').cylinder(p[0], FM, p[1], 0.35, TM - FM - 0.45, 24, K.pillar, false); g.b('granite').cylinder(p[0], FM, p[1], 0.365, 0.12, 24, K.skirt); c.addCircle(p[0], p[1], 0.36, TOP, 'concrete', 'wall'); }
  for (const p of [[L.mWest.at(CS[1] - 70.5, 0)[0], 70.5], [51.7, L.mSouth.at(10.35, 0)[1]]] as V2[]) { g.b('paint').cylinder(p[0], FM, p[1], 0.35, TM - FM - 0.45, 20, K.pillar, false); g.b('granite').cylinder(p[0], FM, p[1], 0.365, 0.12, 20, K.skirt); c.addCircle(p[0], p[1], 0.36, TOP, 'concrete', 'wall'); }
  for (let i = 1; i < pts.length; i++) B.segBox(at(RB, pts[i - 1]), at(RB, pts[i]), by, TM - 0.008, 0.36, K.beam, 0, 0.02, 0.5);
  for (const [a, q] of [[12, CS], [38, L.mCham.at(7.4)], [64, CE]] as [number, V2][]) B.segBox(at(RB - 0.1, a), q, by + 0.02, TM - 0.006, 0.3, K.beam, 0, 0, 0.5);
  for (let a = 1.6; a < 89; a += 3.19) B.segBox(at(RB + 0.15, a), at(R - 0.34, a), TM - 0.27, TM - 0.006, 0.13, K.beam, 0, 0, 0.5);
  const rows: [number, number, number][] = [[40.6, 65, 2], [46.5, 65, 4], [52.5, 70, 3], [57.9, 75.5, 2]]; g.mirror.set('polished|mess', rows.map(([x, z, n]): Lines => ({ along: 'x', a0: x - 0.6, a1: x + 0.6, at: z, pitch: 5, n, half: 0.016, h: 4.08 - FM })));
  for (const [x, z, n] of rows) for (let k = 0; k < n; k++) tubeAt(g, x, 4.08, z + k * 5, TM, 0.06);
  for (const [x, z] of [[55.2, 83.6], [59.6, 83.4], [50.2, 83.6], [38.6, 69.4], [43.4, 77.4], [47.4, 81.9], [40.6, 75.0]]) tubeAt(g, x, 4.02, z, TM, 0.06);
  for (const [r1, a] of [[20, 15], [20, 29], [20, 44], [20, 58], [20, 72], [11.3, 24], [11.3, 48], [11.3, 73]]) { const p = at(r1, a); pieceAt('fan_ceiling', p[0], TM - 0.02, p[1], a, undefined, false); }
  // red paint along the walls, up to the sills under the windows; black frames with bars, panes that are a little open
  const P2 = (a: number, b: number, y0: number, y1: number, q: number, t: number, key: DetailKey, c1: THREE.Color) => { const k = arcs(a, b); for (let i = 1; i < k.length; i++) g.seg(key, at(q, k[i]), at(q, k[i - 1]), y0, y1, t, c1); };
  for (const [a, b] of rest(89, [[d0, d1]], -1)) { P2(a, b, FM, 1.24, R - 0.348, 0.012, 'paint', K.messRed); P2(a, b, FM, FM + 0.1, R - 0.354, 0.022, 'granite', K.skirt); } for (const [a, b] of rest(89, gaps, -1)) P2(a, b, 1.24, FM + 2.1, R - 0.348, 0.012, 'paint', K.messRed);
  for (const [a, b] of BAYS) { const k = Array.from({ length: 5 }, (_, i) => a + ((b - a) * i) / 4), q = R - 0.15; for (let i = 0; i < 5; i++) { const p = at(q, k[i]); g.box('metal', p[0], 2.39, p[1], 0.06, 2.2, 0.08, -k[i] * rad, K.black); }
    for (let i = 1; i < 5; i++) { g.pane(at(q, k[i]), at(q, k[i - 1]), 1.3, 3.5); for (const y of [1.3, 2.55, 3.48]) g.seg('metal', at(q, k[i - 1]), at(q, k[i]), y - 0.03, y + 0.03, 0.07, K.black); for (let j = 1; j < 9; j++) g.seg('metal', at(q - 0.06, k[i - 1]), at(q - 0.06, k[i]), 1.3 + j * 0.235, 1.312 + j * 0.235, 0.012, K.black); const m = (k[i] + k[i - 1]) / 2, p = at(q - 0.05, m); g.box('metal', p[0], 2.39, p[1], 0.03, 2.2, 0.03, -m * rad, K.black); } }
  // glazed double door to the yard, its leaves open outwards over the step
  const e0 = at(R - 0.16, d0), e1 = at(R - 0.16, d1), am = (d0 + d1) / 2, un: V2 = [Math.sin(am * rad), -Math.cos(am * rad)], dl = new RoomLine(e0, e1, 0), F = (a: V2, b: V2, y0: number, y1: number, t = 0.08) => kit.segBox('metal', a, b, y0, y1, t, K.black);
  for (const s of [0.035, dl.len - 0.035]) F(dl.at(s - 0.035), dl.at(s + 0.035), FM, H.messHead, 0.3); F(dl.at(0), dl.at(dl.len), H.messHead - 0.4, H.messHead - 0.32); F(dl.at(0), dl.at(dl.len), H.messHead - 0.07, H.messHead, 0.3); g.pane(dl.at(0.05), dl.at(dl.len - 0.05), H.messHead - 0.32, H.messHead - 0.07);
  for (const s of [0.1, dl.len - 0.1]) { const q = dl.at(s), a = (k: number): V2 => [q[0] + un[0] * k, q[1] + un[1] * k]; F(a(0.1), a(0.15), FM + 0.02, H.messHead - 0.42, 0.045); F(a(1.2), a(1.25), FM + 0.02, H.messHead - 0.42, 0.045); for (const y of [0.02, 0.95, 2.1]) F(a(0.1), a(1.25), FM + y, FM + y + (y < 0.1 ? 0.14 : 0.07), 0.045); g.pane(a(0.12), a(1.22), FM + 0.15, FM + 2.1); c.addSegment(a(0.1), a(1.25), 0.07, 2.2, 'metal', 'door', FM); }
  c.addPolygon([at(R - 0.02, am - 3.6), at(R + 1.5, am - 3.45), at(R + 1.5, am + 3.45), at(R - 0.02, am + 3.6)], FM, 'concrete', 'hostel:floor'); { const q = at(R - 1.0, am); g.box('dark', q[0], FM + UP + 0.006, q[1], 1.9, 0.012, 1.0, -am * rad, K.mat); }
}

// ------------------------------------------------------------------------------------------------ mess: the door from the hall, landing and steps
function messDoor(kit: WorldKit, hall: GroupKit, g: GroupKit, sg: Signs): void {
  const [a, b] = MD, c = L.cham, S = sg.S, HD = F1 + 2.35, m = new RoomLine(CE, CS, T2), s = (q: number) => c.len - q, y = F1 + UP; // m: the same wall from the mess
  // brown timber frame round glass: fixed lights over the transom, two leaves parked open against the landing's rails
  const wd = (p: V2, q: V2, y0: number, y1: number, t: number, off = 0) => hall.seg('wood', p, q, y0, y1, t, K.wood, off); for (const q of [a + 0.05, b - 0.05]) wd(c.at(q - 0.05, -T2), c.at(q + 0.05, -T2), F1, HD, T + 0.05); wd(c.at(a, -T2), c.at(b, -T2), HD - 0.08, HD, T + 0.05);
  for (const q of [a + 0.13, b - 0.13]) { const k = q < 2 ? 1 : -1, p0 = m.at(s(q), 0.04), p1 = m.at(s(q), 1.16), f = (o0: number, o1: number, y0: number, y1: number) => g.seg('wood', m.at(s(q), o0), m.at(s(q), o1), y0, y1, 0.045, K.leaf); f(0.04, 0.15, y, HD - 0.1); f(1.05, 1.16, y, HD - 0.1); f(0.15, 1.05, y, y + 0.3); f(0.15, 1.05, y + 1.0, y + 1.1); f(0.15, 1.05, HD - 0.2, HD - 0.1); g.pane(p0, p1, y + 0.3, HD - 0.2); g.b('metal').beam(xyz(m.at(s(q + k * 0.05), 1.0), y + 0.85), xyz(m.at(s(q + k * 0.05), 1.0), y + 1.25), 0.025, 0.025, K.inox); kit.collision.addSegment(p0, p1, 0.07, 2.2, 'wood', 'door', F1); }
  c.sign(sg.k, S.mess, (a + b) / 2, HD + 0.42, 2.75, 0.55, 0.05); { const p = c.at((a + b) / 2, 0.02); hall.box('metal', p[0], HD + 0.42, p[1], 2.8, 0.6, 0.04, c.rot, K.black); } c.piece('stand_rub', b + 0.35, y, 0.35); { const p = c.at((a + b) / 2, 0.75); hall.box('dark', p[0], y + 0.006, p[1], 1.9, 0.012, 1.0, c.rot, K.mat); }
  // landing in the corner of the mess, seven steps down; rails in the film's black steel
  const LS = 4.15, o1 = 1.55, land: V2[] = [m.at(s(LS), 0), m.at(s(LS), o1), m.at(s(0.85), o1), [L.mWest.at(1.4)[0], CS[1] - 1.4], [L.mWest.at(0)[0], CS[1]]]; kit.collision.addPolygon([m.at(s(LS), -T2 - 0.05), ...land.slice(1, 4), [land[4][0] - 0.05, land[4][1]]], F1, 'concrete', 'hostel:floor'); // (to the hall's floor in the middle of the wall: a cell of the nav grid lies in the doorway)
  g.fb('polished|land').flatPoly([m.at(s(LS), -T - 0.01), ...land.slice(1), CS], y, K.messFloor, 2); const side = (p: V2, q: V2) => { g.b('paint').wallQuad(p, q, FM, F1 - 0.05, K.messRed, 0.5, true); g.seg('granite', p, q, F1 - 0.06, F1 + UP, 0.05, K.nose); }; for (let i = 1; i < 4; i++) side(land[i - 1], land[i]);
  steps(kit, (k, ...q) => g.box(k, ...q), m, s(3.95), s(1.05), o1, 0.3, 7, F1, FM + UP, K.messRed); const e = o1 + 2.1, rl = (q: number): [V2, number][] => [[m.at(s(q), o1), F1], [m.at(s(q), e - 0.05), FM + 0.1]];
  const pen = g.pen(); pen.group = kit.group; railing(pen, [[m.at(s(LS - 0.03), 0.08), F1], [m.at(s(LS - 0.03), o1 - 0.03), F1], [m.at(s(3.95), o1 - 0.03), F1]]); railing(pen, rl(3.98)); railing(pen, rl(1.02)); railing(pen, [[m.at(s(1.02), o1 - 0.03), F1], [m.at(s(0.85), o1 - 0.03), F1], [[land[3][0] + 0.03, land[3][1] + 0.02], F1]]);
}

// ------------------------------------------------------------------------------------------------ mess: along the walls
function messFittings(kit: WorldKit, g: GroupKit, sg: Signs): void {
  const S = sg.S, y = FM + UP, W = L.mWest, D = L.mCham, M = L.mSouth;
  // west wall: cooler, basins behind a closed door, glass screen, television
  dado(g, W, FM, [[1.38, 13.8]], K.messRed, 2.1, false); W.piece('fountain_wall', 2.35, y, 0.02); solid(kit, W.rect(1.85, 2.85, 0, 0.5), 1.25, FM, 'metal'); W.sign(sg.k, S.water, 2.35, FM + 2.25, 0.8, 0.18); W.piece('door_panel~0.95~2.1~1~1', 5.5, y, 0, 0, undefined, false); W.sign(sg.k, S.hand, 5.5, FM + 2.33, 0.7, 0.16);
  { const a = 6.6, b = 9.4; g.seg('glass', W.at(a), W.at(b), FM + 0.95, FM + 2.5, 0.02, K.pane, 0.02); for (let k = 0; k <= 4; k++) { const s = a + ((b - a) * k) / 4; g.seg('wood', W.at(s - 0.035), W.at(s + 0.035), FM + 0.9, FM + 2.56, 0.07, K.wood, 0.035); } for (const q of [0.92, 1.9, 2.52]) g.seg('wood', W.at(a), W.at(b), FM + q - 0.035, FM + q + 0.035, 0.075, K.wood, 0.036); }
  W.piece('screen_wall~1.1~0.62', 11.2, FM + 2.14, 0.01, 0, undefined, false); W.sign(sg.k, S.tv, 11.2, FM + 2.45, 1.06, 0.59, 0.118, true); W.piece('bin_wheels', 12.6, y, 0.42); W.piece('bin_wheels', 13.25, y, 0.42, 0.1); solid(kit, W.rect(12.25, 13.6, 0.05, 0.75), 1.05, FM, 'metal');
  // the chamfer behind the landing: a closed door between two lit windows, clock; screen; basins with mirrors (1:16–1:17)
  const s = (q: number) => D.len - q; dado(g, D, FM, [[0, s(4.2)]], K.messRed, 2.1, false); D.piece('door_pair~1.5~2.1', s(6.6), y, 0, 0, 0x6a3a22, false); D.sign(sg.k, S.clock, s(6.6), FM + 3.0, 0.38, 0.38, 0.035); { const p = D.at(s(6.6), 0.015); g.box('wood', p[0], FM + 3.0, p[1], 0.4, 0.4, 0.03, D.rot, K.wood); }
  for (const q of [5.25, 7.95]) { g.seg('paint', D.at(s(q) - 0.4), D.at(s(q) + 0.4), FM + 1.0, FM + 2.1, 0.02, K.lit, 0.014); for (const k of [-0.42, 0, 0.42]) g.seg('wood', D.at(s(q) + k - 0.03), D.at(s(q) + k + 0.03), FM + 0.96, FM + 2.14, 0.06, K.wood, 0.03); for (const k of [0.98, 1.55, 2.12]) g.seg('wood', D.at(s(q) - 0.45), D.at(s(q) + 0.45), FM + k - 0.03, FM + k + 0.03, 0.062, K.wood, 0.031); }
  D.piece('wash_row~3.6~4', s(12.1), y, 0.014); D.piece('mirror_wall~3.6~0.75', s(12.1), FM + 1.15, 0.014, 0, undefined, false); solid(kit, D.rect(s(13.95), s(10.25), 0, 0.58), 0.88, FM, 'concrete'); for (const q of [10.9, 13.3]) D.sign(sg.k, S.hand, s(q), FM + 2.3, 0.7, 0.16); D.piece('ac_indoor~1.05', s(9.3), FM + 3.0, 0, 0, undefined, false);
  // south: kitchen door at the outer end, the counters under their glass, clock, rack for the trays (1:13–1:15)
  dado(g, M, FM, [[0.45, 2.3], [9.5, M.len]], K.messRed, 2.1, false); M.piece('door_panel~0.95~2.1~1~1', 1.5, y, 0, 0, undefined, false); { const p = ring(R - 0.37, 83), nx = -Math.sin(83 * rad), nz = Math.cos(83 * rad); sg.k.signQuad(S.meal, p[0], FM + 1.35, p[1], 1.05, 1.38, nx, nz, false); }
  for (const [q, l] of [[3.9, 3.2], [7.5, 4]]) M.piece(`counter_serve~${l}`, q, y, -T2 - 0.27); for (let k = 0; k < 6; k++) { const a = 2.33 + (k * 7.14) / 6, b = a + 7.14 / 6; g.pane(M.at(a + 0.02, -T2), M.at(b - 0.02, -T2), FM + 1.01, FM + 1.37); } solid(kit, M.rect(2.3, 9.5, 0, 0.3), 0.9, FM, 'concrete');
  M.sign(sg.k, S.clock, 6.2, FM + 2.75, 0.38, 0.38, 0.035); { const p = M.at(6.2, 0.015); g.box('wood', p[0], FM + 2.75, p[1], 0.4, 0.4, 0.03, M.rot, K.wood); } M.piece('ac_indoor~1.05', 3.6, FM + 2.75, 0, 0, undefined, false); M.sign(sg.k, S.self, 7.9, FM + 1.75, 1.15, 0.24);
  M.piece('trolley_trays', 13.2, y, 0.6, 0.15); solid(kit, M.rect(12.75, 13.65, 0.15, 1.05), 1.2, FM, 'metal'); M.piece('bin_swing', 11.4, y, 0.35); for (const q of [4.0, 7.2]) M.piece('plates_pile~14', q, FM + 0.91, -0.1);
  // plates on the pillars
  for (const a of [12, 38, 64]) for (const t of [a + 180, a + 90]) { const p = ring(15, a), n: V2 = [Math.sin(t * rad), -Math.cos(t * rad)]; sg.k.signQuad(S.waste, p[0] + n[0] * 0.376, FM + 2.05, p[1] + n[1] * 0.376, 0.46, 0.19, n[0], n[1], false); g.box('metal', p[0] + n[0] * 0.358, FM + 2.05, p[1] + n[1] * 0.358, 0.48, 0.21, 0.02, Math.atan2(n[0], n[1]), K.black); }
  // narrow steel tables under the windows
  for (const [a, l] of [[17.5, 2.4], [30.1, 2.4], [42.8, 2.4], [66.8, 1.9]]) { const p = ring(R - 0.38, a), n: V2 = [-Math.sin(a * rad), Math.cos(a * rad)], yaw = Math.atan2(n[0], n[1]), t: V2 = [n[1], -n[0]], q = (u: number, o: number): V2 => [p[0] + t[0] * u + n[0] * o, p[1] + t[1] * u + n[1] * o]; pieceAt(`table_wall~${l}`, p[0], y, p[1], yaw); pieceAt(`posts_clear~${l - 0.2}~3~0.5`, q(0, 0.34)[0], y + 0.806, q(0, 0.34)[1], yaw, undefined, false); g.pane(q(-l / 2 + 0.1, 0.34), q(l / 2 - 0.1, 0.34), y + 0.83, y + 1.28); solid(kit, [q(-l / 2, 0), q(l / 2, 0), q(l / 2, 0.44), q(-l / 2, 0.44)], 0.81, FM, 'metal'); }
}

/** Rows of steel tables with their hung stools towards the counters, red shells in the north-west (1:14–1:20). */
function messTables(kit: WorldKit, g: GroupKit): void {
  const y = FM + UP;
  for (const [x, zs] of [[57.3, [79.3, 81.8]], [53.75, [75.65, 78.15, 80.65]], [50.2, [72.15, 74.65, 77.15, 80.7]], [46.65, [77.75, 80.25]]] as [number, number[]][]) for (const z of zs) {
    pieceAt('table_mess~2.5~4', x, y, z, Math.PI / 2); g.pane([x, z - 1.1], [x, z + 1.1], y + 0.79, y + 1.28); kit.collision.addPolygon([[x - 0.72, z - 1.25], [x + 0.72, z - 1.25], [x + 0.72, z + 1.25], [x - 0.72, z + 1.25]], 0.76, 'metal', 'prop', FM);
  }
  for (const [x, zs] of [[40.3, [64.9, 67.5]], [43.9, [65.1, 67.7]], [47.5, [67.9, 70.5]]] as [number, number[]][]) for (const z of zs) {
    pieceAt('seat_unit', x, y, z, 0); pieceAt('posts_clear~1.6~3~0.5', x, y + 0.745, z, Math.PI / 2, undefined, false); g.pane([x, z - 0.8], [x, z + 0.8], y + 0.77, y + 1.23); kit.collision.addPolygon([[x - 0.75, z - 0.95], [x + 0.75, z - 0.95], [x + 0.75, z + 0.95], [x - 0.75, z + 0.95]], 0.76, 'wood', 'prop', FM);
  }
}
