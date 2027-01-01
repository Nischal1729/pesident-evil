/**
 * The ground floor behind the porch in the north-east corner of the Golden Jubilee Block, and the rooms south of it:
 *  - the ENTRANCE LOBBY: you come in from the east and face the walnut slat wall with the gold compass, the reception of pale
 *    granite in front of it; on the left a granite wall with copper strips and, along the garden front, the granite stair that
 *    rises south to the 1st floor; on the right the lobby runs on west past the glass front of the admissions office, black
 *    chairs between granite columns along the windows to the drive-through, to a granite portal; behind it a level way past a glazed office
 *    and a stair of a full storey lead down to the side entrance (gjb/admission.ts);
 *  - the ADMISSIONS LOUNGE behind that glass front (white squares in a jagged band): an aisle with linked black chairs down its
 *    middle between white walls with dark-framed windows and doors, a big screen on the end wall, a glass door to the food hall.
 * Sources: 2025 tour gjbx_uxqjCJBCP_g 5:46-6:30, March 2026 walk cFQAKKwyeWY 6:38-7:02, 2024 walk ZyeLAVjgiYk 26:04-26:48;
 * plans: reference/GJB_PLAN.md. Ours: the rooms behind the doors are shut.
 */
import * as THREE from 'three';
import { chairAt, itemAt } from '../dressing/furniture';
import { col, type WorldKit } from '../kit';
import { driveFootpathZ, GJB_EAST, GJB_G, GJB_HALL, GJB_L1, GJB_L2, GJB_LOBBY as N, GJB_P52, type V2 } from '../layout';
import type { SignUVs } from '../signs';
import { clearGlazing, darkGlass, fx, glassAt } from './eastglass';
import { dist, FACE, slopedWall } from './faceKit';
import { mixedBed } from '../landscape';
import { camera, ceilingBits, cladding, compass, slot } from './lobbykit';
import { ROAD_WINDOWS, roadWallAt } from './roadwall';
import { graniteSteps, lattice, stairSolid, stairY, vestibuleWallZ } from './admission';
import { C, ceiling, doorFrame, tube, wall } from './rooms';
import { handrail } from './undercroft';
import { GroupKit, rect, underFloor } from './util';

const S = (x: number) => driveFootpathZ(x) + 0.35, L1 = GJB_L1, F = N.floor, SOFFIT = L1 - 0.4;
const GRANITE = col('#cfccc3'), SPECK = col('#b9b8b4'), DARK = col('#3e4143'), WALNUT = col('#5b3a26'), SLATW = col('#8a6748'), STEEL = col('#1e2124'), GOLD = col('#c9a24a');
const WALLG = col('#b3b1aa');
const [SX, SZ0, SZ1] = N.stair, [PZ0, PZ1] = N.portal, LX = 59, [SL, SN] = N.slat, LO = N.lounge;

export function buildNeLobby(kit: WorldKit, signs: SignUVs): void {
  slabs(kit);
  const g = new GroupKit(kit);
  lobby(kit, g, signs);
  stair(kit, g);
  ramp(kit, g);
  windows(kit, g);
  const fr = GJB_HALL.front, sW = ROAD_WINDOWS, far = new THREE.Group();
  const W = (s: number): V2 => roadWallAt(s, -0.2);
  far.add(darkGlass(kit, 'gk:farLobby', [
    [glassAt(fr.stair), glassAt(fr.porch), F, L1], [[fx(-103.2) + 0.3, -103.2], [fx(-112.8) + 0.3, -112.8], F, 5.05],
    [W(sW.band.s0), W(sW.band.s1), sW.band.y0, sW.band.y1], ...sW.slots.map((q): [V2, V2, number, number] => [W(q.s0), W(q.s1), q.y0, q.y1]),
  ]));
  g.build('interior:gjb_lobby', [72, -107], 70, far);
  const o = new GroupKit(kit);
  lounge(kit, o, signs);
  o.build('interior:gjb_offices', [71, -88], 1e9, undefined, (cam) => cam.y < SOFFIT && cam.y > -1 && cam.x > 42 && cam.x < fx(cam.z) + 9 && cam.z > -117 && (cam.z < -62 || (cam.z < 8 && cam.x > 59 && cam.x < 80))); // (from the whole length of the food hall's aisle through its glass door)
}

/** The 1st floor's slab over the whole north end (open over the stair), the solid plinths under the floors. */
function slabs(kit: WorldKit): void {
  const c = kit.collision, D = driveFootpathZ;
  c.addPolygon([[LX, D(LX)], [80, D(80)], [fx(GJB_EAST.pierS), GJB_EAST.pierS], [fx(N.voidZ), N.voidZ], [SX, N.voidZ], [SX, SZ1], [fx(SZ1), SZ1], [fx(-84), -84], [LX, -84]], L1 - SOFFIT, 'concrete', 'slab', SOFFIT);
  c.addPolygon([[N.x0, D(N.x0)], [80, D(80)], [fx(GJB_EAST.pierS), GJB_EAST.pierS], [fx(N.z1), N.z1], [N.x0, N.z1]], F, 'concrete', 'floor');
}

/** A row of `n` linked black waiting chairs, the sitters looking towards `yaw`. */
const waiting = (x: number, z: number, n: number, yaw: number): void => itemAt(`waiting~${n}`, x, F + 0.012, z, yaw, 0.02);

// ------------------------------------------------------------------------------------------------ lobby
/** Distance of the line of columns, and of the dark wall's inner face, from the road wall. */
const COLS = 2.1, LINING = 0.3, PAINT = col('#43474a'), FLOORG = col('#8f8d88');
function lobby(kit: WorldKit, g: GroupKit, signs: SignUVs): void {
  const c = kit.collision, x0 = N.x0, z1 = N.z1, H = N.ceil, pn = GJB_EAST.pierS;
  const floorP: V2[] = [[x0, S(x0)], [79.9, S(79.9)], [fx(pn) + 0.32, pn], [fx(z1) + 0.32, z1], [SL, z1], [SL, SN], [x0, SN]];
  g.fb('speckle').flatPoly(floorP, F + 0.012, FLOORG, 2); underFloor(kit, floorP, 0, F, col('#8d8c87'), 'granite', false);
  // black squares let into the floor along the windows
  for (let x = x0 + 0.5; x < 78.9; x += 0.64) for (let j = 0; j < 3; j++) { const z = S(x) + LINING + 0.14 + j * 0.64; g.fb('polished').flatPoly(rect(x, z, x + 0.44, z + 0.44), F + 0.018, col('#1d1f21'), 1); }
  // white ceiling: one groove of three channels from the portal to the doors, three single ones before the slat wall; discs, detectors, sprinklers
  ceiling(kit, floorP, H, C.ceiling, g);
  slot(g, 63.2, 77.4, -108.5, H, 3, 0.085); for (const z of [-105.4, -103.5, -101.6]) slot(g, SL + 1.1, 78.6, z, H, 1, 0.17);
  ceilingBits(g, H, [[74.6, -107.2], [77.6, -106.3], [72.6, -109.9], [67.6, -107.6], [63.8, -107.4], [68.4, -110.6]], [[76.2, -104.4], [70.2, -109.6], [65.4, -109.5], [78.6, -109.8]], [[74.2, -109.7], [77.6, -102.6], [71.8, -107.3], [66.6, -109.9], [62.8, -109.0], [75.2, -102.6], [79.0, -107.9]]);
  for (const p of [[66, -109.5], [71.5, -110], [77, -106.5]] as V2[]) kit.lampPoints.push(new THREE.Vector3(p[0], H - 0.5, p[1]));
  // granite walls with dark bases; `box` walls run along x or z from a to b
  const gran = (xa: number, za: number, xb: number, zb: number, y0: number, y1: number) => { kit.box('flamed', (xa + xb) / 2, (y0 + y1) / 2, (za + zb) / 2, xb - xa, y1 - y0, zb - za, 0, WALLG, 0.9); c.addPolygon(rect(xa, za, xb, zb), y1 - y0, 'concrete', 'wall', y0); };
  const skirt = (xa: number, za: number, xb: number, zb: number) => kit.segBox('stone', [xa, za], [xb, zb], F, F + 0.34, 0.05, DARK, 0, 0, 0.5);
  const YS = [F + 0.34, F + 1.02, F + 3.0, H];
  // west: the portal to the ramp, its head of dark steel; the pier north of it stands out like a column
  const zr = (PZ0 + PZ1) / 2, HEAD = GJB_G.lid - 0.06;
  gran(x0 - 0.3, S(x0) - 0.1, x0 + 0.15, PZ0, 0, SOFFIT); gran(x0 - 0.3, PZ1, x0 + 0.15, SN, 0, SOFFIT); gran(x0 - 0.15, PZ0, x0 + 0.15, PZ1, HEAD, SOFFIT);
  kit.box('metal', x0 - 0.06, HEAD + 0.02, zr, 0.5, 0.36, PZ1 - PZ0, 0, col('#3c454d')); skirt(x0 + 0.17, S(x0), x0 + 0.17, PZ0);
  cladding(g, [x0 + 0.15, PZ1], [x0 + 0.15, SN], [1, 0], YS, { strips: [2.45] }); cladding(g, [x0 + 0.15, S(x0) + LINING], [x0 + 0.15, PZ0], [1, 0], YS, { w: 3 }); skirt(x0 + 0.17, SN, x0 + 0.17, PZ1);
  camera(g, x0 + 0.17, H - 0.28, PZ1 + 0.45, Math.PI / 2 + 0.3);
  // the block behind the slat wall, granite to the north with a copper strip; the wall beside the stair likewise
  const [ga, gb] = [63.0, 68.3], GH = F + 3.3;
  gran(LO.aisle[1], SN, SL - 0.2, z1 + 0.12, 0, SOFFIT); gran(x0 + 0.15, SN, ga, SN + 0.3, 0, SOFFIT); gran(gb, SN, LO.aisle[1], SN + 0.3, 0, SOFFIT); gran(ga, SN, gb, SN + 0.3, GH, SOFFIT);
  cladding(g, [gb, SN], [SL, SN], [0, -1], YS, { strips: [0.75], plates: [1.5, 1.75] }); cladding(g, [x0 + 0.15, SN], [ga, SN], [0, -1], YS, { w: 1.4 }); skirt(gb, SN - 0.02, SL, SN - 0.02); skirt(x0 + 0.2, SN - 0.02, ga, SN - 0.02);
  gran(SL - 0.2, z1 - 0.12, SX, z1 + 0.12, 0, SOFFIT); cladding(g, [SX, z1 - 0.12], [SL, z1 - 0.12], [0, -1], YS, { strips: [0.95, 5.2], plates: [2.0, 2.9, 3.8, 4.5] }); skirt(SL, z1 - 0.14, SX - 0.05, z1 - 0.14);
  // the slat wall: narrow staves of walnut with dark gaps, the compass and the name in gold
  const zm = (SN + z1) / 2, cz = SN + 3.9, cy = F + 2.42, WOOD = ['#80492a', '#8b5431', '#744024', '#945c35', '#7c472a'].map(col);
  c.addPolygon(rect(SL - 0.25, SN, SL, z1), SOFFIT, 'concrete', 'wall'); kit.box('flamed', SL - 0.13, (F + H) / 2, SN + 0.06, 0.34, H - F, 0.12, 0, WALLG, 0.9);
  g.box('dark', SL - 0.1, (F + H) / 2, zm, 0.06, H - F, z1 - SN - 0.24, 0, col('#150d09'), 0.5);
  for (let i = 0, z = SN + 0.16; z < z1 - 0.14; i++, z += 0.09) g.box('wood', SL - 0.035, (F + 0.36 + H) / 2, z, 0.075, H - F - 0.37, 0.05, 0, WOOD[(i * 7 + (i >> 2)) % 5], 0.5);
  kit.box('stone', SL - 0.05, F + 0.18, zm, 0.13, 0.36, z1 - SN - 0.14, 0, DARK, 0.5);
  compass(g, SL + 0.004, cy, cz, 0.76); for (const k of [0.03, 0.022, 0.012]) kit.signQuad(signs.lobbyName, SL + k, cy, cz - 2.12, 2.45, 1.13, 1, 0, false);
  camera(g, SL + 0.02, H - 0.22, z1 - 0.36, Math.PI / 2 - 0.5);
  // reception: a block of pale granite with a return, a ledge of orange wood let into its front and round its north end, a desk behind it
  const rx = SL + 2.5, rz0 = SN + 0.9, rz1 = z1 - 1.3, LEDGE = col('#8f5230'), rm = (rz0 + rz1) / 2;
  kit.box('flamed', rx, F + 0.56, rm, 0.42, 1.04, rz1 - rz0, 0, GRANITE, 0.9); kit.box('dark', rx - 0.02, F + 0.04, rm, 0.38, 0.1, rz1 - rz0 - 0.06, 0, DARK, 0.5);
  kit.box('flamed', rx - 0.75, F + 0.56, rz1 - 0.21, 1.1, 1.04, 0.42, 0, GRANITE, 0.9);
  kit.box('wood', rx + 0.27, F + 0.76, rz0 + 1.4, 0.3, 0.2, 3.1, 0, LEDGE, 0.5); kit.box('wood', rx + 0.06, F + 0.76, rz0 - 0.1, 0.72, 0.2, 0.22, 0, LEDGE, 0.5);
  g.b('speckle').softBox(rx, F + 1.095, rm, 0.47, 0.035, rz1 - rz0 + 0.05, 0, col('#b5b2aa'), 0.9, 'z', 0.008); g.b('speckle').softBox(rx - 0.77, F + 1.095, rz1 - 0.21, 1.1, 0.035, 0.47, 0, col('#b5b2aa'), 0.9, 'x', 0.008);
  g.box('wood', rx - 0.55, F + 0.74, rm - 0.2, 0.62, 0.04, rz1 - rz0 - 0.5, 0, LEDGE, 0.5);
  for (const z of [rm - 1.0, rm + 0.8]) { g.box('dark', rx - 0.45, F + 1.0, z, 0.03, 0.32, 0.5, 0, col('#15171a')); g.box('metal', rx - 0.47, F + 0.8, z, 0.06, 0.12, 0.06, 0, STEEL); chairAt('chair', rx - 1.2, F, z, Math.PI / 2, 0.2); }
  c.addPolygon(rect(rx - 0.85, rz0 - 0.15, rx + 0.42, rz1 + 0.02), 1.12, 'concrete', 'desk', F); c.addPolygon(rect(rx - 1.3, rz1 - 0.42, rx - 0.85, rz1), 1.12, 'concrete', 'desk', F);
  // the wall to the road from inside: dark paint with one big window to a bay (tour 5:59, 2024 walk 26:18, 2026 walk 6:51), under a dark beam that runs over the columns
  const W = (s: number, o: number): V2 => roadWallAt(s, -0.35 - o), lin = (s0: number, s1: number, y0: number, y1: number) => kit.segBox('white', W(s0, LINING / 2), W(s1, LINING / 2), y0, y1, LINING, PAINT, 0, 0, 0.5);
  const se = 17.05, [w0, w1] = ROAD_WINDOWS.panes;
  lin(-1.4, se, 0, w0); lin(-1.4, se, w1, SOFFIT); { let s = -1.4; for (const [a, b] of [...ROAD_WINDOWS.bays, [se, se]]) { if (a > s) lin(s, a, w0, w1); s = b; } }
  for (const [a, b] of ROAD_WINDOWS.bays) { for (const s of [a, b]) kit.segBox('white', W(s - 0.03, LINING / 2 + 0.02), W(s + 0.03, LINING / 2 + 0.02), w0 - 0.03, w1 + 0.03, LINING + 0.05, col('#5a6269'), 0, 0, 0.5); for (const y of [w0, w1]) kit.segBox('white', W(a, LINING / 2 + 0.02), W(b, LINING / 2 + 0.02), y - 0.03, y + 0.03, LINING + 0.05, col('#5a6269'), 0, 0, 0.5); }
  c.addPolygon([W(-1.4, -0.2), W(se, -0.2), W(se, LINING), W(-1.4, LINING)], SOFFIT, 'concrete', 'wall'); kit.segBox('stone', W(-1.4, LINING + 0.02), W(se, LINING + 0.02), F, F + 0.34, 0.05, DARK, 0, 0, 0.5);
  // granite columns on dark feet, in the line of the beam and at the doors
  const zc = (x: number) => S(x) + COLS, dz0 = pn + 0.2, cols: V2[] = [[65.0, zc(65.0)], [72.2, zc(72.2)], [fx(dz0) - 0.62, dz0], [fx(-102.75) - 0.62, -102.75]];
  for (const [x, z] of cols) {
    const q = 0.49; kit.box('flamed', x, (F + H) / 2, z, q * 2, H - F, q * 2, 0, GRANITE, 0.9); kit.box('stone', x, F + 0.2, z, q * 2 + 0.05, 0.4, q * 2 + 0.05, 0, DARK, 0.5); kit.box('white', x, H - 0.17, z, q * 2 + 0.1, 0.34, q * 2 + 0.1, 0, PAINT, 0.5);
    for (const y of [F + 1.35, F + 2.4]) g.box('dark', x, y, z, q * 2 + 0.014, 0.013, q * 2 + 0.014, 0, col('#77756e'));
    c.addPolygon(rect(x - q - 0.02, z - q - 0.02, x + q + 0.02, z + q + 0.02), H - F, 'concrete', 'column', F);
  }
  kit.segBox('white', [x0 + 0.15, zc(x0)], [cols[2][0], zc(cols[2][0])], H - 0.3, H + 0.05, 0.46, PAINT, 0, 0, 0.5); kit.segBox('white', [cols[2][0], dz0], [cols[2][0], zc(cols[2][0])], H - 0.3, H + 0.05, 0.46, PAINT, 0, 0, 0.5);
  for (const [x, z] of cols.slice(0, 2)) kit.segBox('white', [x, z], [x, S(x) + 0.1], H - 0.3, H + 0.05, 0.46, PAINT, 0, 0, 0.5);
  camera(g, cols[3][0] - 0.5, H - 0.5, -102.75, -Math.PI / 2);
  // black linked chairs in the bays between the columns, their backs to the windows
  const tilt = Math.atan2(-(S(72) - S(70)), 2);
  for (const [x, n] of [[68.5, 5], [75.6, 5]]) { waiting(x, zc(x), n, tilt); c.addPolygon(rect(x - n * 0.3 - 0.05, zc(x) - 0.65, x + n * 0.3 + 0.05, zc(x) + 0.5), 0.95, 'metal', 'prop', F); }
  // the glass front of the admissions office: a jagged band of white squares, its name, a mat; two leaves stand open
  const [d0, d1] = LO.front, zg = SN + 0.08, px = g.b('paint'), SQ = col('#dfe6e4');
  for (const [a, b] of [[ga, d0], [d1, gb]]) { g.pane([a, zg], [b, zg], F, GH); c.addPolygon(rect(a, SN, b, SN + 0.16), GH - F, 'metal', 'glazing', F); }
  g.pane([d0, zg], [d1, zg], F + 2.5, GH); kit.box('metal', (ga + gb) / 2, GH - 0.03, zg, gb - ga, 0.07, 0.1, 0, FACE.FRAME); kit.box('metal', (d0 + d1) / 2, F + 2.48, zg, d1 - d0, 0.04, 0.05, 0, col('#8e9598'));
  for (const x of [ga + 0.02, gb - 0.02]) kit.box('metal', x, (F + GH) / 2, zg, 0.05, GH - F, 0.1, 0, FACE.FRAME); for (const x of [d0, d1]) kit.box('metal', x, (F + GH) / 2, zg, 0.028, GH - F, 0.045, 0, col('#8e9598'));
  for (const [x, s] of [[d0, 1], [d1, -1]]) { g.pane([x + s * 0.03, zg + 0.05], [x + s * 0.03, zg + 1.2], F + 0.03, F + 2.44); g.box('metal', x + s * 0.08, F + 1.1, zg + 1.05, 0.03, 0.5, 0.03, 0, col('#c8cbce')); }
  for (let i = 0, x = ga + 0.12; x < gb - 0.12; i++, x += 0.1) {
    if (x > d0 - 0.1 && x < d1 + 0.02) continue;
    const r = (i * 73) % 97, lo = 0.95 + ((i * 31) % 7) * -0.1 + (r > 80 ? -0.3 : 0), hi = 1.75 + ((i * 17) % 5) * 0.1 + (r < 14 ? 0.4 : 0);
    for (let y = lo; y < hi; y += 0.1) px.wallQuad([x, zg - 0.012], [x + 0.078, zg - 0.012], F + y, F + y + 0.078, SQ, 1, true);
  }
  kit.signQuad(signs.officeName, d1 + 0.68, F + 1.5, zg - 0.02, 1.15, 0.145, 0, -1, false);
  g.b('dark').softBox((d0 + d1) / 2 + 0.3, F + 0.022, SN - 0.85, 3.2, 0.02, 1.5, 0, col('#4a433d'), 1, 'x', 0.006);
}

/** Granite flight along the garden front, from the lobby south to the landing on the 1st floor. */
function stair(kit: WorldKit, g: GroupKit): void {
  const c = kit.collision, n = 32, run = (SZ1 - SZ0) / n, rise = (L1 - F) / n, xe = (z: number) => fx(z) - 0.12;
  for (let k = 0; k < n; k++) {
    const z = SZ0 + (k + 0.5) * run, top = F + (k + 1) * rise, w = xe(z) - SX;
    kit.box('flamed', SX + w / 2, (F + top) / 2, z, w, top - F, run + 0.004, 0, k % 2 ? SPECK : col('#b3b2ae'), 0.9);
    kit.box('flamed', SX + w / 2, top - 0.013, z - run / 2 + 0.012, w, 0.03, 0.04, 0, col('#a3a29c'), 0.9);
  }
  c.addRamp([[SX, SZ0], [xe(SZ0), SZ0], [xe(SZ1), SZ1], [SX, SZ1]], [79, SZ0], [79, SZ1], F, L1, 'concrete', 'stair');
  // granite wall with copper strips on the west side, from the lobby to the ceiling of the storey above; a wall of the same slabs towards the
  // garden, over which the light of the hall above falls in (2026 walk 6:54–6:56: no glass, no handrail beside the steps); the well is closed off from the entrance hall, its landing opens west past the lift and south to the cafe
  const TOP = GJB_HALL.top, zh = GJB_HALL.back, S2 = GJB_L2 - 0.35;
  const gw = (za: number, zb: number, y0: number, y1: number) => { kit.box('flamed', SX - 0.1, (y0 + y1) / 2, (za + zb) / 2, 0.2, y1 - y0, zb - za, 0, WALLG, 0.9); };
  gw(N.z1, N.landing, F, SOFFIT); gw(N.voidZ - 0.2, zh, SOFFIT, TOP); gw(zh, SZ1, SOFFIT, S2);
  c.addPolygon(rect(SX - 0.2, N.z1, SX, SZ1), SOFFIT, 'concrete', 'wall');
  c.addPolygon(rect(SX - 0.2, N.voidZ - 0.2, SX, SZ1), TOP - SOFFIT, 'concrete', 'wall', SOFFIT);
  const ve = fx(N.voidZ);
  kit.box('flamed', (SX - 0.2 + ve) / 2, (N.ceil - 0.01 + TOP) / 2, N.voidZ - 0.1, ve - SX + 0.2, TOP - N.ceil + 0.01, 0.2, 0, WALLG, 0.9); c.addPolygon(rect(SX - 0.2, N.voidZ - 0.2, ve, N.voidZ), TOP - SOFFIT, 'concrete', 'wall', SOFFIT);
  kit.box('white', (SX + ve) / 2, S2 + 0.04, (N.voidZ + zh) / 2, ve - SX + 0.2, 0.08, zh - N.voidZ + 0.1, 0, C.white);
  for (const [z, y0, y1] of [[-98.0, 3.6, 7.2], [-95.6, 4.9, 8.5], [-93.2, 6.1, 9.3]]) kit.box('metal', SX + 0.008, (y0 + y1) / 2, z, 0.014, y1 - y0, 0.09, 0, col('#8f5634'));
  kit.box('white', (SX + fx(SZ1)) / 2, (F + SOFFIT) / 2, SZ1 + 0.06, fx(SZ1) - SX, SOFFIT - F, 0.12, 0, C.wall, 0.5);
  const pe = (z: number, o = 0.26): V2 => [fx(z) - o, z], za = SZ0 - 1.3, up = L1 + 1.36; // (higher than anyone climbs from the landing)
  kit.segBox('flamed', pe(za), pe(SZ1), F, up, 0.22, GRANITE, 0, 0, 0.9); for (const z of [-98.5, -93.5]) kit.lampPoints.push(new THREE.Vector3(79.4, L1 + 2.6, z)); kit.segBox('dark', pe(za, 0.14), pe(SZ1, 0.14), F, L1, 0.02, col('#1c2023')); kit.segBox('polished', pe(za), pe(SZ1), up, up + 0.05, 0.28, col('#8f8e8a'));
  c.addPolygon([pe(za, 0.4), pe(za, 0), pe(SZ1, 0), pe(SZ1, 0.4)], up + 0.05 - F, 'concrete', 'wall', F);
  cladding(g, pe(za, 0.37), pe(SZ1, 0.37), [-1, 0.075], [F, F + 1.02, F + 2.3, F + 3.6, F + 4.9, up]);
  clearGlazing(kit, g, GJB_HALL.front.stair, GJB_HALL.front.porch, F, L1, [3.3]);
  kit.segBox('stone', glassAt(GJB_HALL.front.stair), glassAt(GJB_HALL.front.porch), SOFFIT - 0.05, L1 + 0.02, 0.3, col('#44484e'));
}

// ------------------------------------------------------------------------------------------------ way and stair down to the vestibule, glazed office
/**
 * From the portal a level way runs west under a lattice of dark slats and lines of light, between granite parapets with copper strips, to
 * the stair of twenty dark and pale granite steps down to the vestibule of the side entrance, a full storey (2025 tour 6:16–6:35: glass over
 * the southern parapet, tall windows to the road, planters under them that step down with the stair).
 */
function ramp(kit: WorldKit, g: GroupKit): void {
  const T = GJB_G.toLobby, LOW = GJB_G.y, c = kit.collision, [x0, xh] = T.x, xr = N.x0, x1 = xr - 0.15, H = GJB_G.lid, W = vestibuleWallZ, [fn, fs] = T.z, xo = 55.3, zb = -107.62, WARM = col('#cdc4b6');
  const k = (x: number) => Math.max(0, (x - xh) / (xr - xh)), zN = (x: number) => fn + (PZ0 - fn) * k(x), zS = (x: number) => fs + (PZ1 - fs) * k(x), y = (x: number) => LOW + (F - LOW) * Math.min(1, Math.max(0, (x - x0) / (xh - x0)));
  g.fb('speckle').flatPoly([[xh, fn], [xr, PZ0], [xr, PZ1], [xh, fs]], F + 0.014, col('#a9a398'), 1);
  graniteSteps(kit, [x0, (fn + fs) / 2], [xh, (fn + fs) / 2], fs - fn, LOW, F, T.n);
  // (under the way the storey of the side entrance is solid)
  c.addPolygon([[xh, W(xh)], [59, W(59)], [59, zS(59)], [xh, fs]], F - LOW, 'concrete', 'floor', LOW); c.addPolygon([[59, W(59)], [xr, W(xr)], [xr, PZ1], [59, zS(59)]], F, 'concrete', 'floor');
  stairSolid(kit, x0, xh, fn, fs, LOW, F);
  // granite parapets on both sides, over the southern one glass; between the northern one and the windows planters
  const COP = col('#8f5634'), up = 1.02, xf = x0 - 0.2, yS = stairY(x0, xh, LOW, F);
  for (const [zo, z] of [[0.1, zS], [-0.1, zN]] as [number, (x: number) => number][]) {
    slopedWall(kit, 'granite', [xf, z(x0) + zo], [xh, z(xh) + zo], [LOW, LOW + up], [LOW, F + up], 0.2, WARM); slopedWall(kit, 'granite', [xh, z(xh) + zo], [x1, z(x1) + zo], [0, F + up], [0, F + up], 0.2, WARM);
    slopedWall(kit, 'granite', [xf - 0.02, z(x0) + zo], [xh, z(xh) + zo], [LOW + up, LOW + up + 0.05], [F + up, F + up + 0.05], 0.26, col('#b9b1a3')); slopedWall(kit, 'granite', [xh, z(xh) + zo], [x1, z(x1) + zo], [F + up, F + up + 0.05], [F + up, F + up + 0.05], 0.26, col('#b9b1a3'));
    for (const x of [50.2, 54.6, 59.2]) kit.box('metal', x, (yS(x) + y(x) + up) / 2 + 0.02, z(x) - Math.sign(zo) * 0.004, 0.08, up - 0.1, 0.014, 0.09, COP);
  }
  const xs = [xf, 49.6, 51.6, 53.4, xh, 57, 59, x1];
  for (let i = 1; i < xs.length; i++) {
    const a = xs[i - 1], b = xs[i], top = y(a) + up - 0.1, q: V2[] = [[a, W(a)], [b, W(b)], [b, zN(b) - 0.2], [a, zN(a) - 0.2]];
    c.addPolygon([[a, W(a) - 0.05], [b, W(b) - 0.05], [b, zN(b)], [a, zN(a)]], y(b) + up + 0.02 - LOW, 'concrete', 'parapet', LOW);
    kit.buf('dark', a, W(a)).flatPoly(q, top, col('#3a2f25'), 1); mixedBed(kit, q, top, 41 + i, 0.55, 0.3);
    if (a < xh) kit.segBox('granite', [a, W(a)], [a, zN(a) - 0.1], LOW, top + 0.06, 0.08, WARM, 0, 0, 0.9);
  }
  // ceiling (tour 6:20–6:33): goes on over the vestibule and the stair at its far end (admission.ts)
  lattice(kit, g, [GJB_G.side.east + 0.01, 49.4, 51.2, 53.1, xh, 57, 59, x1], W, (x) => zS(x) + 0.1, H, [48.6, 51, 53.4, 55.8, 58.2, 60.3].map((x): V2 => [x, (zN(x) + zS(x)) / 2]));
  for (const x of [51, 58.5]) kit.lampPoints.push(new THREE.Vector3(x, H - 0.7, (zN(x) + zS(x)) / 2));
  // south side: granite up to the ceiling beside the office; down to the stair's foot the glass of PESU 52 stands on it, round the vestibule's corner (gjb/pesu52.ts)
  const g0 = x0 - 0.4; for (const [p, q, top] of [[g0, 53.2, GJB_P52.y + 0.06], [53.2, xo, H + 0.1]]) kit.segBox('granite', [p, zS(p) + 0.16], [q, zS(q) + 0.16], LOW, top, 0.12, WARM, 0, 0, 0.9);
  // office behind the glass (2025 tour 6:21): a counter, chairs, screens, steel cupboards
  const gz = (x: number) => zS(x) + 0.1, fl = F, HC = H - 0.15;
  g.pane([xo, gz(xo)], [x1, gz(x1)], F + up, H);
  for (let i = 0; i <= 5; i++) { const x = xo + ((x1 - xo) * i) / 5; kit.box('metal', x, (F + up + H) / 2, gz(x), 0.06, H - F - up, 0.1, 0, FACE.FRAME); }
  kit.segBox('metal', [xo, gz(xo)], [x1, gz(x1)], 3.16, 3.24, 0.1, FACE.FRAME);
  c.addPolygon([[x1, zS(x1)], [x1, zb], [xo, zb], [xo, zS(xo)]], SOFFIT - LOW, 'metal', 'glazing', LOW); c.addPolygon([[x0 - 0.4, fs], [xh, fs], [xo, zS(xo)], [xo, zS(xo) + 0.3], [xh, fs + 0.3], [x0 - 0.4, fs + 0.3]], SOFFIT - LOW, 'concrete', 'wall', LOW);
  g.fb('polished').flatPoly([[xo, gz(xo)], [x1, gz(x1)], [x1, zb], [xo, zb]], fl, C.roomFloor, 2); ceiling(kit, [[xo, gz(xo)], [x1, gz(x1)], [x1, zb], [xo, zb]], HC, C.ceiling, g);
  kit.box('white', (xo + x1) / 2, (F + SOFFIT) / 2, zb, x1 - xo, SOFFIT - F, 0.06, 0, C.white, 0.5); kit.box('white', xo + 0.03, (F + SOFFIT) / 2, (gz(xo) + zb) / 2, 0.06, SOFFIT - F, zb - gz(xo), 0, C.white, 0.5);
  const xm = (xo + x1) / 2;
  g.box('wood', xm + 0.1, fl + 0.5, zb - 1.35, x1 - xo - 2.0, 1.0, 0.5, 0, C.oak, 0.5);
  for (const x of [xo + 1.6, xm + 0.4, x1 - 1.3]) { g.box('dark', x, fl + 1.2, zb - 1.32, 0.5, 0.32, 0.03, 0, col('#15171a')); chairAt('chair', x, fl, zb - 0.66, Math.PI, 0.1); }
  for (const x of [xo + 0.62, xo + 1.7]) g.box('metal', x, fl + 1.0, zb - 0.27, 1.0, 2.0, 0.42, 0, col('#8f979c'));
  for (const x of [xm - 2, xm + 2]) tube(g, x, HC, gz(x) + 1.0, 1.2, true);
}

/** Panes of the windows to the drive-through and of the porch's doors. */
function windows(kit: WorldKit, g: GroupKit): void {
  const { band, slots } = ROAD_WINDOWS, W = (s: number): V2 => roadWallAt(s, -0.2), oD = GJB_EAST.glassO + 0.32, P = (z: number): V2 => [fx(z) - GJB_EAST.glassO + oD, z], [o0, o1] = N.doors;
  for (const q of [band, ...slots]) g.pane(W(q.s0), W(q.s1), q.y0, q.y1);
  const d0 = GJB_EAST.pierS + 0.6, d1 = GJB_EAST.porchS - 1.45, head = 4.56;
  g.pane(P(d0), P(o0), F, head); g.pane(P(o1), P(d1), F, head);
  for (const [a, b] of [[o0 - 1.5, o0], [o1, o1 + 1.5]]) g.pane([P(a)[0] - 0.1, a], [P(b)[0] - 0.1, b], F + 0.04, head - 0.04); // the leaves, pushed open
  kit.box('dark', fx(-109) - 0.9, F + 0.02, (o0 + o1) / 2, 1.5, 0.02, 2.6, 0, col('#2b2d2f'));
  kit.segBox('white', P(GJB_EAST.pierS), P(d1), head, 5.7, 0.12, col('#2a2d30'));
}

// ------------------------------------------------------------------------------------------------ admissions lounge
function lounge(kit: WorldKit, g: GroupKit, signs: SignUVs): void {
  const c = kit.collision, O = LO, z0 = O.z0 + 0.16, z1 = O.z1, H = O.ceil, [dx0, dx1] = O.south, [ax0, ax1] = O.aisle, xa = 62, am = (ax0 + ax1) / 2;
  const BASE = col('#3b3f43'), FROST = col('#aebcbc'), FR = col('#2b2f33');
  // solid plinth at the lobby's height
  for (const p of [rect(LX, O.z0, SX, z1), [[SX, SZ1], [fx(SZ1), SZ1], [fx(z1), z1], [SX, z1]] as V2[]]) c.addPolygon(p, F, 'concrete', 'floor');
  g.fb('polished').flatPoly(rect(ax0, O.z0, ax1, z1), F + 0.012, col('#8f8f8c'), 2);
  ceiling(kit, rect(O.x0, O.z0, ax1 + 0.1, z1), H, C.ceiling, g);
  // walls: west (between z = P52.door the way into PESU 52: gjb/pesu52.ts), south (glass door to the food hall)
  const [p0, p1] = GJB_P52.door; for (const [a, b] of [[N.z1, p0], [p1, z1]]) wall(kit, [LX + 0.1, a], [LX + 0.1, b], { y0: 0, top: SOFFIT, gk: g, dadoL: null, dadoR: null });
  wall(kit, [LX, z1], [fx(z1), z1], { y0: 0, top: SOFFIT, openings: [{ at: (dx0 + dx1) / 2 - LX, w: dx1 - dx0, h: F + 2.5, kind: 'open' }] }); // its brick side and the glass leaves: foodhall.ts
  // white walls on both sides of the aisle with dark-framed windows (blinds) and frosted doors, a screen with the number between them
  const west: V2[] = [[z0, -102.1], [-102.1, -97.6], [-97.6, p0], [p1, -88.4], [-88.4, -84.2], [-84.2, -80.1], [-80.1, z1 - 0.1]], east: V2[] = [[z0, -102.2], [-102.2, -98.0], [-98.0, -93.8], [-93.8, -89.6], [-89.6, -85.4], [-85.4, -81.2], [-81.2, z1 - 0.1]];
  const front = (x: number, n: number, za: number, zb: number, no: number) => {
    const zd = zb - 0.85, zw0 = za + 0.4, zw1 = zd - 1.0, zw = (zw0 + zw1) / 2, face = x + n * 0.05;
    kit.box('white', x, (F + H) / 2, (za + zb) / 2, 0.1, H - F, zb - za, 0, C.white); if (zb - za < 2) { kit.box('stone', face + n * 0.01, F + 0.17, (za + zb) / 2, 0.03, 0.34, zb - za, 0, BASE, 0.5); return; } kit.box('stone', face + n * 0.01, F + 0.17, (za + zd - 0.5) / 2, 0.03, 0.34, zd - 0.5 - za, 0, BASE, 0.5); kit.box('stone', face + n * 0.01, F + 0.17, (zd + 0.5 + zb) / 2, 0.03, 0.34, zb - zd - 0.5, 0, BASE, 0.5);
    for (const [a, b, y0, y1] of [[zw0, zw1, 0.5, 2.55], [zd - 0.5, zd + 0.5, 0, 2.55]]) {
      if (b - a < 0.3) continue;
      g.box('metal', face + n * 0.012, F + (y0 + y1) / 2, (a + b) / 2, 0.03, y1 - y0, b - a, 0, FR);
      g.box('polished', face + n * 0.03, F + (y0 + y1) / 2, (a + b) / 2, 0.02, y1 - y0 - 0.14, b - a - 0.14, 0, y0 ? col('#39424a') : FROST, 0.5);
    }
    if (zw1 - zw0 > 0.5) for (let y = 0.64; y < 2.44; y += 0.09) g.box('paint', face + n * 0.042, F + y, zw, 0.006, 0.055, zw1 - zw0 - 0.18, 0, col('#cfd8d7'));
    for (let y = 1.0; y < 1.5; y += 0.1) g.box('paint', face + n * 0.042, F + y, zd, 0.006, 0.05, 0.84, 0, col('#e2e8e7'));
    g.box('metal', face + n * 0.07, F + 1.05, zd + 0.36, 0.05, 0.3, 0.03, 0, col('#c8cbce'));
    g.box('dark', face + n * 0.04, F + 1.9, zd - 0.77, 0.07, 0.5, 0.34, 0, col('#22262a')); g.box('dark', face + n * 0.04, F + 2.12, zd - 0.95, 0.06, 0.5, 0.2, 0, col('#2a2f34'));
    for (const k of [0, 1]) if ((no >> k) & 1 || no > 3) g.box('paint', face + n * 0.08, F + 1.92, zd - 0.81 + k * 0.08, 0.004, 0.13, 0.03, 0, col('#e9e6df'));
  };
  west.forEach(([a, b], i) => { front(ax0, 1, a, b, i + 1); if (i % 2 === 0 && i < 6 && b - a > 2) kit.signQuad(signs.s52.meet[i / 2], ax0 + 0.066, F + 2.72, b - 0.85, 0.8, 0.245, 1, 0, false); c.addPolygon(rect(LX + 0.2, a, ax0 + 0.06, b), SOFFIT, 'metal', 'glazing'); });
  const xR = (z: number) => (z < N.z1 - 0.1 ? SL : z < SZ1 - 0.1 ? SX : fx(z) - 0.1);
  east.forEach(([a, b], i) => { front(ax1, -1, a, b, i + 7); if (i > 0 && i < 4) kit.signQuad(signs.s52.meet[i + 2], ax1 - 0.066, F + 2.72, b - 0.85, 0.8, 0.245, -1, 0, false); c.addPolygon([[ax1 - 0.06, a], [xR((a + b) / 2), a], [xR((a + b) / 2), b], [ax1 - 0.06, b]], SOFFIT, 'metal', 'glazing'); });
  // linked chairs back to back down the middle, a brochure stand at their head, a tray of light round the ceiling, downlights
  for (const z of [-102.6, -98.4, -94.2, -87.4]) { for (const s of [-1, 1]) waiting(am + s * 0.34, z, 4, s > 0 ? Math.PI / 2 : -Math.PI / 2); c.addPolygon(rect(am - 0.72, z - 1.25, am + 0.72, z + 1.25), 0.95, 'metal', 'prop', F); }
  for (let k = 0; k < 3; k++) { g.box('dark', am, F + 0.35 + k * 0.42, -104.3 + k * 0.1, 0.44, 0.4, 0.04, 0, STEEL); g.box('paint', am, F + 0.37 + k * 0.42, -104.325 + k * 0.1, 0.34, 0.3, 0.01, 0, col('#dfe3e1')); }
  const t0 = z0 + 1.2, t1 = z1 - 1.2, tx0 = ax0 + 0.9, tx1 = ax1 - 0.9;
  for (const x of [tx0, tx1]) { g.light(x, H - 0.05, (t0 + t1) / 2, 0.12, 0.04, t1 - t0); kit.box('white', x + (x < am ? -0.16 : 0.16), H - 0.08, (t0 + t1) / 2, 0.18, 0.16, t1 - t0 + 0.4, 0, C.white); }
  for (const z of [t0, t1]) { g.light(am, H - 0.05, z, tx1 - tx0, 0.04, 0.12); kit.box('white', am, H - 0.08, z + (z < -90 ? -0.16 : 0.16), tx1 - tx0 + 0.4, 0.16, 0.18, 0, C.white); }
  for (let z = z0 + 2.4; z < z1 - 1; z += 4.2) for (const x of [ax0 + 0.4, ax1 - 0.4]) g.light(x, H - 0.012, z, 0.16, 0.02, 0.16);
  for (const z of [-102, -93, -84]) kit.lampPoints.push(new THREE.Vector3(am, H - 0.5, z));
  // end wall: the big screen, the glass door to the food hall
  g.box('dark', ax0 + 1.55, F + 1.75, z1 - 0.14, 2.5, 1.4, 0.08, 0, col('#121417')); kit.box('stone', (ax0 + dx0) / 2, F + 0.17, z1 - 0.12, dx0 - ax0, 0.34, 0.04, 0, BASE, 0.5);
}
