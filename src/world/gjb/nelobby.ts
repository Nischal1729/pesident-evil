/**
 * The ground floor behind the porch in the north-east corner of the Golden Jubilee Block, and the rooms south of it:
 *  - the ENTRANCE LOBBY: you come in from the east and face the walnut slat wall with the gold compass, the reception of pale
 *    granite in front of it; on the left a granite wall with copper strips and, along the garden front, the granite stair that
 *    rises south to the 1st floor; on the right the lobby runs on west past the glass front of the admissions office, black
 *    chairs between granite columns along the windows to the drive-through, to a granite portal; behind it a way with a stair at its
 *    end leads past a glazed office down to the side entrance (gjb/admission.ts);
 *  - the ADMISSIONS LOUNGE behind that glass front (white squares in a jagged band): an aisle with linked black chairs down its
 *    middle between white walls with dark-framed windows and doors, a big screen on the end wall, a glass door to the food hall.
 * Sources: 2025 tour gjbx_uxqjCJBCP_g 5:46-6:30, March 2026 walk cFQAKKwyeWY 6:38-7:02, 2024 walk ZyeLAVjgiYk 26:04-26:48;
 * plans: reference/GJB_PLAN.md. Ours: the door from the lounge to the ground-floor corridor; the rooms behind the doors are shut.
 */
import * as THREE from 'three';
import { chairAt } from '../dressing/furniture';
import { col, type WorldKit } from '../kit';
import { driveFootpathZ, GJB_EAST, GJB_G, GJB_HALL, GJB_L1, GJB_L2, GJB_LOBBY as N, GJB_P52, type V2 } from '../layout';
import type { SignUVs } from '../signs';
import { clearGlazing, darkGlass, fx, glassAt } from './eastglass';
import { dist, FACE, slopedWall } from './faceKit';
import { mixedBed } from '../landscape';
import { ROAD_WINDOWS, roadWallAt } from './roadwall';
import { graniteSteps, vestibuleWallZ } from './admission';
import { C, ceiling, doorFrame, tube, wall } from './rooms';
import { GroupKit, raisedPlanter, rect, segPoly, underFloor } from './util';

const S = (x: number) => driveFootpathZ(x) + 0.35, L1 = GJB_L1, F = N.floor, SOFFIT = L1 - 0.4;
const GRANITE = col('#cfccc3'), SPECK = col('#b9b8b4'), DARK = col('#3e4143'), WALNUT = col('#5b3a26'), SLATW = col('#8a6748'), STEEL = col('#1e2124'), GOLD = col('#c9a24a');
const WALLG = col('#a5a5a1');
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

/** A row of `n` linked black waiting chairs on chrome legs, the sitters looking towards `yaw`. */
function waiting(g: GroupKit, x: number, z: number, n: number, yaw: number): void {
  const s = Math.sin(yaw), k = Math.cos(yaw), at = (u: number, w: number): V2 => [x + u * k + w * s, z - u * s + w * k], CHROME = col('#b6bbc0'), L = n * 0.6;
  const q = at(0, 0); g.box('metal', q[0], F + 0.36, q[1], L - 0.1, 0.05, 0.06, yaw, CHROME);
  for (let i = 0; i < n; i++) { const u = (i + 0.5) * 0.6 - L / 2, p = at(u, 0.02), b = at(u, -0.25); g.box('dark', p[0], F + 0.43, p[1], 0.53, 0.035, 0.46, yaw, STEEL); g.box('dark', b[0], F + 0.72, b[1], 0.53, 0.5, 0.035, yaw, STEEL); }
  for (let i = 0; i <= n; i++) { const p = at(i * 0.6 - L / 2, 0); g.box('metal', p[0], F + 0.62, p[1], 0.045, 0.03, 0.4, yaw, CHROME); g.box('metal', p[0], F + 0.49, p[1], 0.03, 0.26, 0.04, yaw, CHROME); }
  for (const u of [-L / 2 + 0.3, L / 2 - 0.3]) { const p = at(u, 0); g.box('metal', p[0], F + 0.2, p[1], 0.05, 0.34, 0.05, yaw, CHROME); g.box('metal', p[0], F + 0.03, p[1], 0.05, 0.04, 0.62, yaw, CHROME); }
}

// ------------------------------------------------------------------------------------------------ lobby
function lobby(kit: WorldKit, g: GroupKit, signs: SignUVs): void {
  const c = kit.collision, x0 = N.x0, z1 = N.z1, H = N.ceil, pn = GJB_EAST.pierS;
  const floorP: V2[] = [[x0, S(x0)], [79.9, S(79.9)], [fx(pn) + 0.32, pn], [fx(z1) + 0.32, z1], [SL, z1], [SL, SN], [x0, SN]];
  g.fb('polished').flatPoly(floorP, F + 0.012, col('#73726f'), 2); underFloor(kit, floorP, 0, F, col('#8d8c87'), 'granite', false);
  // black squares let into the floor along the windows
  for (let x = x0 + 0.5; x < 78.6; x += 0.68) for (let j = 0; j < 3; j++) { const z = S(x) + 0.3 + j * 0.66; g.fb('polished').flatPoly(rect(x, z, x + 0.46, z + 0.46), F + 0.018, DARK, 1); }
  // white panels with long black slots that run towards the portal, half of them lit
  ceiling(kit, floorP, H, C.ceiling, g);
  for (let k = 0, z = -113.2; z < z1 - 0.5; k++, z += 2.25) {
    const xa = (z > SN - 0.1 ? SL : x0) + 0.5, xb = fx(Math.max(z, pn)) - 0.5;
    if (z < S(xb) + 0.3) continue;
    for (const d of k === 2 ? [-0.16, 0, 0.16] : [0]) kit.box('dark', (xa + xb) / 2, H - 0.018, z + d, xb - xa, 0.02, k === 2 ? 0.1 : 0.17, 0, col('#17181a'));
    for (let x = xa + 1.6; x < xb - 1; x += 4.2) g.light(x, H - 0.035, z, 1.5, 0.02, 0.07);
  }
  for (const p of [[66, -109.5], [71.5, -110], [77, -106.5]] as V2[]) kit.lampPoints.push(new THREE.Vector3(p[0], H - 0.5, p[1]));
  // granite walls with dark bases; `box` walls run along x or z from a to b
  const gran = (xa: number, za: number, xb: number, zb: number, y0: number, y1: number) => { kit.box('granite', (xa + xb) / 2, (y0 + y1) / 2, (za + zb) / 2, xb - xa, y1 - y0, zb - za, 0, WALLG, 0.5); c.addPolygon(rect(xa, za, xb, zb), y1 - y0, 'concrete', 'wall', y0); };
  const strip = (x: number, z: number, nx: number, nz: number) => g.box('metal', x + nx * 0.008, F + 2.2, z + nz * 0.008, nx ? 0.014 : 0.09, 3.2, nz ? 0.014 : 0.09, 0, col('#8f5634'));
  const skirt = (xa: number, za: number, xb: number, zb: number) => kit.segBox('stone', [xa, za], [xb, zb], F, F + 0.34, 0.05, DARK, 0, 0, 0.5);
  // west: the portal to the ramp
  const zr = (PZ0 + PZ1) / 2, HEAD = F + 3.3;
  gran(x0 - 0.3, S(x0) - 0.1, x0 + 0.15, PZ0, 0, SOFFIT); gran(x0 - 0.3, PZ1, x0 + 0.15, SN, 0, SOFFIT); gran(x0 - 0.15, PZ0, x0 + 0.15, PZ1, HEAD, SOFFIT);
  kit.box('metal', x0 - 0.06, HEAD + 0.02, zr, 0.5, 0.36, PZ1 - PZ0, 0, col('#3c454d')); skirt(x0 + 0.17, S(x0), x0 + 0.17, PZ0);
  strip(x0 + 0.15, PZ1 + 1.2, 1, 0); strip(x0 + 0.15, PZ1 + 2.9, 1, 0); skirt(x0 + 0.17, SN, x0 + 0.17, PZ1 + 0.3);
  // the block behind the slat wall, granite to the north with two copper strips; the wall beside the stair likewise
  const [ga, gb] = [63.0, 68.3];
  gran(LO.aisle[1], SN, SL - 0.2, z1 + 0.12, 0, SOFFIT); gran(x0 + 0.15, SN, ga, SN + 0.3, 0, SOFFIT); gran(gb, SN, LO.aisle[1], SN + 0.3, 0, SOFFIT); gran(ga, SN, gb, SN + 0.3, F + 3.0, SOFFIT);
  strip(68.9, SN, 0, -1); strip(70.3, SN, 0, -1); skirt(gb, SN - 0.02, SL, SN - 0.02); skirt(x0 + 0.2, SN - 0.02, ga, SN - 0.02);
  gran(SL - 0.2, z1 - 0.12, SX, z1 + 0.12, 0, SOFFIT); strip(72.9, z1 - 0.12, 0, -1); strip(75.9, z1 - 0.12, 0, -1); skirt(SL, z1 - 0.14, SX - 0.05, z1 - 0.14);
  // the slat wall with the compass and the name in gold
  const zm = (SN + z1) / 2, cz = SN + 4.1, cy = F + 2.55, k0 = 0.78;
  c.addPolygon(rect(SL - 0.25, SN, SL, z1), SOFFIT, 'concrete', 'wall'); kit.box('granite', SL - 0.13, (F + H) / 2, SN + 0.06, 0.34, H - F, 0.12, 0, GRANITE, 0.5);
  g.box('wood', SL - 0.1, (F + H) / 2, zm, 0.06, H - F, z1 - SN - 0.24, 0, col('#4a2f1f'), 0.5);
  for (let z = SN + 0.2; z < z1 - 0.14; z += 0.15) g.box('wood', SL - 0.03, (F + 0.4 + H) / 2, z, 0.09, H - F - 0.42, 0.075, 0, col('#7a4a2c'), 0.5);
  kit.box('stone', SL - 0.05, F + 0.2, zm, 0.16, 0.4, z1 - SN - 0.14, 0, DARK, 0.5);
  const em = kit.buf('metal', SL, zm), P3 = (a: number, r: number): [number, number, number] => [SL + 0.05, cy + Math.cos(a) * r * k0, cz - Math.sin(a) * r * k0];
  for (let k = 0; k < 28; k++) { const a = (k / 28) * Math.PI * 2; for (const [r, t] of [[1, 0.09], [0.74, 0.035]]) em.beam(P3(a, r), P3(a + 0.23, r), 0.05, t, GOLD); }
  for (let k = 0; k < 8; k++) em.beam([SL + 0.06, cy, cz], P3((k / 8) * Math.PI * 2, k % 2 ? 0.42 : 0.72), 0.04, k % 2 ? 0.05 : 0.1, GOLD);
  kit.signQuad(signs.lobbyName, SL + 0.06, cy, cz - 2.25, 2.6, 1.2, 1, 0, false);
  // reception: a block of pale granite with a return, a ledge of orange wood let into its front, a desk behind it
  const rx = SL + 2.5, rz0 = SN + 0.9, rz1 = z1 - 1.3, LEDGE = col('#6b3d28'), rm = (rz0 + rz1) / 2;
  kit.box('granite', rx, F + 0.54, rm, 0.42, 1.08, rz1 - rz0, 0, GRANITE, 0.5); kit.box('granite', rx + 0.01, F + 0.1, rm, 0.44, 0.2, rz1 - rz0 + 0.02, 0, DARK, 0.5);
  kit.box('granite', rx - 0.75, F + 0.54, rz1 - 0.21, 1.1, 1.08, 0.42, 0, GRANITE, 0.5);
  kit.box('wood', rx + 0.3, F + 0.74, rz0 + 1.45, 0.34, 0.28, 3.1, 0, LEDGE, 0.5); kit.box('wood', rx - 0.1, F + 0.74, rz0 - 0.08, 1.14, 0.28, 0.2, 0, LEDGE, 0.5);
  g.box('polished', rx, F + 1.095, rm, 0.48, 0.04, rz1 - rz0 + 0.06, 0, col('#b5b2aa'), 0.5);
  g.box('wood', rx - 0.55, F + 0.74, rm - 0.2, 0.62, 0.04, rz1 - rz0 - 0.5, 0, LEDGE, 0.5);
  for (const z of [rm - 1.0, rm + 0.8]) { g.box('dark', rx - 0.45, F + 1.0, z, 0.03, 0.32, 0.5, 0, col('#15171a')); g.box('metal', rx - 0.47, F + 0.8, z, 0.06, 0.12, 0.06, 0, STEEL); chairAt('chair', rx - 1.2, F, z, Math.PI / 2, 0.2); }
  c.addPolygon(rect(rx - 0.85, rz0 - 0.15, rx + 0.45, rz1 + 0.02), 1.12, 'concrete', 'desk', F); c.addPolygon(rect(rx - 1.3, rz1 - 0.42, rx - 0.85, rz1), 1.12, 'concrete', 'desk', F);
  // glass case with a plant at the north end of the slat wall (2024)
  const gx = SL + 0.45, gz = SN + 0.42, at4: V2[] = [[gx - 0.3, gz - 0.3], [gx + 0.3, gz - 0.3], [gx + 0.3, gz + 0.3], [gx - 0.3, gz + 0.3]];
  for (const y of [0.1, 1.95]) kit.box('dark', gx, F + y, gz, 0.64, y < 1 ? 0.2 : 0.1, 0.64, 0, STEEL);
  for (let i = 0; i < 4; i++) { kit.box('metal', at4[i][0], F + 1.05, at4[i][1], 0.03, 1.8, 0.03, 0, col('#8f979c')); g.pane(at4[i], at4[(i + 1) % 4], F + 0.2, F + 1.9); }
  g.box('dark', gx, F + 0.3, gz, 0.44, 0.2, 0.44, 0, col('#3a2f25')); kit.buf('murraya', gx, gz).box(gx, F + 0.72, gz, 0.34, 0.66, 0.34, 0.6, col('#6b8f52')); c.addPolygon(rect(gx - 0.33, gz - 0.33, gx + 0.33, gz + 0.33), 2, 'metal', 'prop', F);
  // granite columns in front of the windows, black chairs in the bays between them; planters
  for (const x of [68.7, 75.9]) { const z = S(x) + 2.5; kit.box('granite', x, (F + H) / 2, z, 0.95, H - F, 0.95, 0, GRANITE, 0.5); kit.box('stone', x, F + 0.2, z, 0.99, 0.4, 0.99, 0, DARK, 0.5); kit.box('dark', x, H - 0.16, z, 1.1, 0.34, 1.1, 0, col('#4a5157')); c.addPolygon(rect(x - 0.5, z - 0.5, x + 0.5, z + 0.5), H - F, 'concrete', 'column', F); }
  const tilt = Math.atan2(-(S(72) - S(70)), 2);
  for (const [x, n] of [[71.1, 3], [73.4, 3], [66.2, 4]]) { const z = S(x) + 2.5; waiting(g, x, z, n, tilt); c.addPolygon(rect(x - n * 0.3 - 0.05, z - 0.45, x + n * 0.3 + 0.05, z + 0.4), 0.95, 'metal', 'prop', F); }
  raisedPlanter(kit, x0 + 0.75, SN - 0.7, 0.8, F); raisedPlanter(kit, fx(-103.4) - 0.5, -102.2, 0.8, F);
  // the glass front of the admissions office: a jagged band of white squares, its name, a mat; two leaves stand open
  const [d0, d1] = LO.front, zg = SN + 0.08, px = g.b('paint'), SQ = col('#dfe6e4');
  for (const [a, b] of [[ga, d0], [d1, gb]]) { g.pane([a, zg], [b, zg], F, F + 3.0); c.addPolygon(rect(a, SN, b, SN + 0.16), 3.0, 'metal', 'glazing', F); }
  g.pane([d0, zg], [d1, zg], F + 2.5, F + 3.0); kit.box('metal', (ga + gb) / 2, F + 2.96, zg, gb - ga, 0.08, 0.1, 0, FACE.FRAME); kit.box('metal', (d0 + d1) / 2, F + 2.48, zg, d1 - d0, 0.05, 0.06, 0, FACE.FRAME);
  for (const x of [ga, d0, d1, gb]) kit.box('metal', x, F + 1.5, zg, 0.05, 3.0, 0.08, 0, FACE.FRAME);
  for (const [x, s] of [[d0, 1], [d1, -1]]) { g.pane([x + s * 0.03, zg + 0.05], [x + s * 0.03, zg + 1.2], F + 0.03, F + 2.44); g.box('metal', x + s * 0.08, F + 1.1, zg + 1.05, 0.03, 0.5, 0.03, 0, col('#c8cbce')); }
  for (let i = 0, x = ga + 0.12; x < gb - 0.12; i++, x += 0.1) {
    if (x > d0 - 0.1 && x < d1 + 0.02) continue;
    const r = (i * 73) % 97, lo = 0.95 + ((i * 31) % 7) * -0.1 + (r > 80 ? -0.3 : 0), hi = 1.75 + ((i * 17) % 5) * 0.1 + (r < 14 ? 0.4 : 0);
    for (let y = lo; y < hi; y += 0.1) px.wallQuad([x, zg - 0.012], [x + 0.078, zg - 0.012], F + y, F + y + 0.078, SQ, 1, true);
  }
  kit.signQuad(signs.officeName, d1 + 0.68, F + 1.5, zg - 0.02, 1.15, 0.145, 0, -1, false);
  g.box('dark', (d0 + d1) / 2, F + 0.02, SN - 0.75, 2.6, 0.02, 1.3, 0, col('#33312f'));
}

/** Granite flight along the garden front, from the lobby south to the landing on the 1st floor. */
function stair(kit: WorldKit, g: GroupKit): void {
  const c = kit.collision, n = 32, run = (SZ1 - SZ0) / n, rise = (L1 - F) / n, xe = (z: number) => fx(z) - 0.12;
  for (let k = 0; k < n; k++) {
    const z = SZ0 + (k + 0.5) * run, top = F + (k + 1) * rise, w = xe(z) - SX;
    kit.box('granite', SX + w / 2, (F + top) / 2, z, w, top - F, run + 0.004, 0, k % 2 ? SPECK : col('#b3b2ae'), 0.5);
    kit.box('granite', SX + w / 2, top - 0.014, z - run / 2 + 0.03, w, 0.034, 0.07, 0, FACE.NOSE);
  }
  c.addRamp([[SX, SZ0], [xe(SZ0), SZ0], [xe(SZ1), SZ1], [SX, SZ1]], [79, SZ0], [79, SZ1], F, L1, 'concrete', 'stair');
  // granite wall with copper strips on the west side, from the lobby to the ceiling of the storey above; a granite parapet along
  // the garden glazing; the well is closed off from the entrance hall, its landing opens west past the lift and south to the cafe
  const TOP = GJB_HALL.top, zh = GJB_HALL.back, S2 = GJB_L2 - 0.35;
  const gw = (za: number, zb: number, y0: number, y1: number) => { kit.box('granite', SX - 0.1, (y0 + y1) / 2, (za + zb) / 2, 0.2, y1 - y0, zb - za, 0, WALLG, 0.5); };
  gw(N.z1, N.landing, F, SOFFIT); gw(N.voidZ - 0.2, zh, SOFFIT, TOP); gw(zh, SZ1, SOFFIT, S2);
  c.addPolygon(rect(SX - 0.2, N.z1, SX, SZ1), SOFFIT, 'concrete', 'wall');
  c.addPolygon(rect(SX - 0.2, N.voidZ - 0.2, SX, SZ1), TOP - SOFFIT, 'concrete', 'wall', SOFFIT);
  const ve = fx(N.voidZ);
  kit.box('granite', (SX - 0.2 + ve) / 2, (SOFFIT + TOP) / 2, N.voidZ - 0.1, ve - SX + 0.2, TOP - SOFFIT, 0.2, 0, WALLG, 0.5); c.addPolygon(rect(SX - 0.2, N.voidZ - 0.2, ve, N.voidZ), TOP - SOFFIT, 'concrete', 'wall', SOFFIT);
  kit.box('white', (SX + ve) / 2, S2 + 0.04, (N.voidZ + zh) / 2, ve - SX + 0.2, 0.08, zh - N.voidZ + 0.1, 0, C.white);
  for (const [z, y0, y1] of [[-98.0, 3.6, 7.2], [-95.6, 4.9, 8.5], [-93.2, 6.1, 9.3]]) kit.box('metal', SX + 0.008, (y0 + y1) / 2, z, 0.014, y1 - y0, 0.09, 0, col('#8f5634'));
  kit.box('white', (SX + fx(SZ1)) / 2, (F + SOFFIT) / 2, SZ1 + 0.06, fx(SZ1) - SX, SOFFIT - F, 0.12, 0, C.wall, 0.5);
  const pe = (z: number): V2 => [fx(z) - 0.26, z];
  slopedWall(kit, 'granite', pe(SZ0 - 0.1), pe(SZ1), [F, F + 1.05], [F, L1 + 1.0], 0.22, GRANITE); slopedWall(kit, 'polished', pe(SZ0 - 0.1), pe(SZ1), [F + 1.05, F + 1.1], [L1 + 1.0, L1 + 1.05], 0.28, col('#8f8e8a'));
  c.addRamp([[fx(SZ0) - 0.4, SZ0], [fx(SZ0), SZ0], [fx(SZ1), SZ1], [fx(SZ1) - 0.4, SZ1]], [79, SZ0], [79, SZ1], F + 1.05, L1 + 1.0, 'concrete', 'parapet');
  // handrail on the wall, low granite cheek at the foot
  kit.buf('metal', SX, SZ0).beam([SX + 0.08, F + 1.0, SZ0], [SX + 0.08, L1 + 1.0, SZ1], 0.05, 0.05, C.steel);
  clearGlazing(kit, g, GJB_HALL.front.stair, GJB_HALL.front.porch, F, L1, [3.3]);
  kit.segBox('stone', glassAt(GJB_HALL.front.stair), glassAt(GJB_HALL.front.porch), SOFFIT - 0.05, L1 + 0.02, 0.3, col('#44484e'));
}

// ------------------------------------------------------------------------------------------------ way and stair down to the vestibule, glazed office
/**
 * From the portal a level way runs west under a lattice of dark slats and lines of light, between granite parapets with copper strips, to
 * the stair down to the vestibule of the side entrance (2025 tour 6:16–6:35: from the lobby a flight of dark and pale granite steps, glass over
 * the southern parapet, plants under the windows to the road). The real flight has about fifteen steps (GJB_G in layout.ts).
 */
function ramp(kit: WorldKit, g: GroupKit): void {
  const T = GJB_G.toLobby, LOW = GJB_G.y, c = kit.collision, [x0, xh] = T.x, xr = N.x0, x1 = xr - 0.15, H = N.ceil, W = vestibuleWallZ, [fn, fs] = T.z, xo = 53.3, zb = -107.62;
  const k = (x: number) => Math.max(0, (x - xh) / (xr - xh)), zN = (x: number) => fn + (PZ0 - fn) * k(x), zS = (x: number) => fs + (PZ1 - fs) * k(x), y = (x: number) => LOW + (F - LOW) * Math.min(1, Math.max(0, (x - x0) / (xh - x0)));
  g.fb('granite').flatPoly([[xh, fn], [xr, PZ0], [xr, PZ1], [xh, fs]], F + 0.014, col('#a9a7a1'), 1);
  graniteSteps(kit, [x0, (fn + fs) / 2], [xh, (fn + fs) / 2], fs - fn, LOW, F, T.n);
  c.addPolygon([[xh, W(xh)], [55, W(55)], [59, W(59)], [xr, W(xr)], [xr, PZ1], [xh, fs]], F, 'concrete', 'floor');
  c.addRamp(rect(x0, fn, xh, fs), [x0, fs], [xh, fs], LOW, F, 'concrete', 'stair');
  // granite parapets on both sides, over the southern one the office's glass; between the northern one and the windows a planted ledge
  const COP = col('#8f5634'), up = 0.95, xf = x0 - 0.2;
  for (const [zo, z] of [[0.1, zS], [-0.1, zN]] as [number, (x: number) => number][]) {
    slopedWall(kit, 'granite', [xf, z(x0) + zo], [xh, z(xh) + zo], [0, LOW + up], [0, F + up], 0.2, GRANITE); slopedWall(kit, 'granite', [xh, z(xh) + zo], [x1, z(x1) + zo], [0, F + up], [0, F + up], 0.2, GRANITE);
    for (const x of [50.2, 54.6, 59.2]) kit.box('metal', x, F + up / 2 + 0.05, z(x) - Math.sign(zo) * 0.004, 0.08, up - 0.1, 0.014, 0.09, COP);
  }
  const xs = [xf, xh, 51, 55, 57, 59, x1], wallLine = xs.map((x): V2 => [x, W(x)]);
  for (let i = 1; i < xs.length; i++) {
    const a = xs[i - 1], b = xs[i], top = y(a) + up - 0.14;
    c.addPolygon([[a, W(a) - 0.05], [b, W(b) - 0.05], [b, zN(b)], [a, zN(a)]], Math.max(y(a), y(b)) + up + 0.02, 'concrete', 'parapet');
    kit.buf('dark', a, W(a)).flatPoly([[a, W(a)], [b, W(b)], [b, zN(b) - 0.2], [a, zN(a) - 0.2]], top, col('#3a2f25'), 1);
    mixedBed(kit, [[a, W(a)], [b, W(b)], [b, zN(b) - 0.2], [a, zN(a) - 0.2]], top, 41 + i, 0.55, 0.3);
  }
  kit.buf('metal', x0, fs).beam([x0, LOW + 0.9, fs + 0.0], [xh, F + 0.9, fs + 0.0], 0.045, 0.045, col('#2f343b'));
  // ceiling (tour 6:25): a lattice of pale beams, thin timber slats lying on it, lines of light in every other field
  const lx = 47.25; ceiling(kit, [[lx, W(lx)], ...wallLine.slice(1), [x1, zS(x1) + 0.1], [lx, zS(lx) + 0.1]], H, col('#26282a'));
  const BEAM = col('#d9d5cc'); for (let x = lx + 0.1; x < x1; x += 0.16) g.box('wood', x, H - 0.17, (W(x) + zS(x)) / 2, 0.05, 0.09, zS(x) - W(x) - 0.1, 0, SLATW, 0.5);
  for (let x = lx + 0.4; x < x1; x += 1.5) g.box('white', x, H - 0.3, (W(x) + zS(x)) / 2, 0.09, 0.17, zS(x) - W(x) - 0.1, 0, BEAM, 0.5);
  for (let z = -112.6; z < PZ1 + 1.6; z += 0.95) { const on = (x: number) => z > W(x) + 0.05 && z < zS(x), xa = [lx, 50, 52, 54, 56, 58, 60].find(on), xb = [x1, 59, 57, 55, 53, 51, 49].find(on); if (xa !== undefined && xb !== undefined && xb > xa) g.box('white', (xa + xb) / 2, H - 0.3, z, xb - xa, 0.16, 0.09, 0, BEAM, 0.5); }
  for (const x of [48.6, 52, 55.4, 58.8]) for (const o of [-0.5, 0.5]) g.light(x, H - 0.4, (zN(x) + zS(x)) / 2 + o, 1.9, 0.03, 0.08);
  for (const x of [51, 58.5]) kit.lampPoints.push(new THREE.Vector3(x, H - 0.7, (zN(x) + zS(x)) / 2));
  // west of the office: granite up to the ceiling
  // (over it from x 48.9 on the glass of PESU 52, gjb/pesu52.ts)
  const g0 = x0 - 0.4; for (const [p, q, top] of [[g0, xh, H + 0.1], [xh, 48.9, H + 0.1], [48.9, 53.2, GJB_P52.y + 0.06], [53.2, xo, H + 0.1]]) kit.segBox('granite', [p, zS(p) + 0.16], [q, zS(q) + 0.16], LOW + 0.6, top, 0.12, GRANITE, 0, 0, 0.9);
  // office behind the glass (2025 tour 6:21): a counter, chairs, screens, steel cupboards
  const gz = (x: number) => zS(x) + 0.1, fl = F;
  g.pane([xo, gz(xo)], [x1, gz(x1)], F + up, H);
  for (let i = 0; i <= 5; i++) { const x = xo + ((x1 - xo) * i) / 5; kit.box('metal', x, (F + up + H) / 2, gz(x), 0.06, H - F - up, 0.1, 0, FACE.FRAME); }
  kit.segBox('metal', [xo, gz(xo)], [x1, gz(x1)], 3.36, 3.44, 0.1, FACE.FRAME);
  c.addPolygon([[x1, zS(x1)], [x1, zb], [xo, zb], [xo, zS(xo)]], SOFFIT, 'metal', 'glazing'); c.addPolygon([[x0 - 0.4, fs], [xh, fs], [xo, zS(xo)], [xo, zS(xo) + 0.3], [xh, fs + 0.3], [x0 - 0.4, fs + 0.3]], SOFFIT, 'concrete', 'wall');
  g.fb('polished').flatPoly([[xo, gz(xo)], [x1, gz(x1)], [x1, zb], [xo, zb]], fl, C.roomFloor, 2); ceiling(kit, [[xo, gz(xo)], [x1, gz(x1)], [x1, zb], [xo, zb]], H - 0.9, C.ceiling, g);
  kit.box('white', (xo + x1) / 2, SOFFIT / 2, zb, x1 - xo, SOFFIT, 0.06, 0, C.white, 0.5); kit.box('white', xo + 0.03, SOFFIT / 2, (gz(xo) + zb) / 2, 0.06, SOFFIT, zb - gz(xo), 0, C.white, 0.5);
  const xm = (xo + x1) / 2;
  g.box('wood', xm + 0.1, fl + 0.5, zb - 1.35, x1 - xo - 2.0, 1.0, 0.5, 0, C.oak, 0.5);
  for (const x of [xo + 1.6, xm + 0.4, x1 - 1.3]) { g.box('dark', x, fl + 1.2, zb - 1.32, 0.5, 0.32, 0.03, 0, col('#15171a')); chairAt('chair', x, fl, zb - 0.66, Math.PI, 0.1); }
  for (const x of [xo + 0.62, xo + 1.7]) g.box('metal', x, fl + 1.0, zb - 0.27, 1.0, 2.0, 0.42, 0, col('#8f979c'));
  for (const x of [xm - 2, xm + 2]) tube(g, x, H - 0.9, gz(x) + 1.0, 1.2, true);
}

/** Panes of the windows to the drive-through and of the porch's doors. */
function windows(kit: WorldKit, g: GroupKit): void {
  const { band, slots } = ROAD_WINDOWS, W = (s: number): V2 => roadWallAt(s, -0.2), oD = GJB_EAST.glassO + 0.32, P = (z: number): V2 => [fx(z) - GJB_EAST.glassO + oD, z], [o0, o1] = N.doors;
  for (const q of [band, ...slots]) g.pane(W(q.s0), W(q.s1), q.y0, q.y1);
  const d0 = GJB_EAST.pierS + 0.6, d1 = GJB_EAST.porchS - 1.45, soff = 5.05;
  g.pane(P(d0), P(o0), F, soff); g.pane(P(o1), P(d1), F, soff); g.pane(P(o0), P(o1), 3.6, soff);
  for (const [a, b] of [[o0 - 1.5, o0], [o1, o1 + 1.5]]) g.pane([P(a)[0] - 0.1, a], [P(b)[0] - 0.1, b], F + 0.04, 3.5); // the leaves, pushed open
  kit.box('dark', fx(-109) - 0.9, F + 0.02, (o0 + o1) / 2, 1.5, 0.02, 2.6, 0, col('#2b2d2f'));
  kit.segBox('white', P(GJB_EAST.pierS), P(d1), soff, N.ceil + 0.1, 0.12, C.wall);
}

// ------------------------------------------------------------------------------------------------ admissions lounge
function lounge(kit: WorldKit, g: GroupKit, signs: SignUVs): void {
  const c = kit.collision, O = LO, z0 = O.z0 + 0.16, z1 = O.z1, H = O.ceil, [wz0, wz1] = O.west, [dx0, dx1] = O.south, [ax0, ax1] = O.aisle, xa = 62, am = (ax0 + ax1) / 2;
  const BASE = col('#3b3f43'), FROST = col('#aebcbc'), FR = col('#2b2f33');
  // solid plinth at the lobby's height; four steps down to the galleries of the sports hall at the west door
  for (const p of [rect(xa, O.z0, SX, z1), [[SX, SZ1], [fx(SZ1), SZ1], [fx(z1), z1], [SX, z1]] as V2[], rect(LX, O.z0, xa, wz0), rect(LX, wz1, xa, z1)]) c.addPolygon(p, F, 'concrete', 'floor');
  const G0 = GJB_G.y, nS = 4, xs0 = xa - nS * 0.35, rS = (F - G0) / nS;
  c.addPolygon(rect(LX, wz0, xa, wz1), G0, 'concrete', 'floor'); c.addRamp(rect(xs0, wz0, xa, wz1), [xs0, -82], [xa, -82], G0, F, 'concrete', 'stair');
  g.fb('polished').flatPoly(rect(LX, wz0, xs0 + 0.05, wz1), G0 + 0.03, C.corridor, 2);
  for (let k = 0; k < nS; k++) { const x = xs0 + k * 0.35, y = G0 + rS * (k + 1); g.box('granite', (x + xa) / 2, y - rS / 2, (wz0 + wz1) / 2, xa - x, rS, wz1 - wz0, 0, SPECK); g.box('granite', x + 0.03, y - 0.012, (wz0 + wz1) / 2, 0.07, 0.034, wz1 - wz0, 0, FACE.NOSE); }
  for (const p of [rect(ax0, O.z0, ax1, z1), rect(xa, wz0, ax0, wz1)]) g.fb('polished').flatPoly(p, F + 0.012, col('#8f8f8c'), 2);
  ceiling(kit, rect(O.x0, O.z0, ax1 + 0.1, z1), H, C.ceiling, g);
  // walls: west (door to the ground-floor corridor), south (glass door to the food hall)
  // (north of z = P52.door the stair up to PESU 52 goes through it: gjb/pesu52.ts)
  const [p0, p1] = GJB_P52.door; kit.box('white', LX + 0.1, (GJB_G.y + 2.35) / 2, (p0 + p1) / 2, 0.16, 2.35 - GJB_G.y, p1 - p0, 0, C.wall, 0.5); wall(kit, [LX + 0.1, N.z1], [LX + 0.1, p0], { y0: GJB_G.y, top: SOFFIT, gk: g, dadoL: null, dadoR: null }); c.addPolygon(rect(LX + 0.02, p0, LX + 0.18, p1), 2.35, 'concrete', 'wall');
  wall(kit, [LX + 0.1, p1], [LX + 0.1, z1], { y0: GJB_G.y, top: SOFFIT, gk: g, dadoL: null, dadoR: null, leafSide: -1, openings: [{ at: (wz0 + wz1) / 2 - p1, w: wz1 - wz0, kind: 'door' }] });
  wall(kit, [LX, z1], [fx(z1), z1], { y0: 0, top: SOFFIT, openings: [{ at: (dx0 + dx1) / 2 - LX, w: dx1 - dx0, h: F + 2.5, kind: 'open' }] }); // its brick side and the glass leaves: foodhall.ts
  // white walls on both sides of the aisle with dark-framed windows (blinds) and frosted doors, a screen with the number between them
  const west: V2[] = [[z0, -102.1], [-102.1, -97.6], [-97.6, p0], [p1, -88.4], [-88.4, wz0 - 0.3], [wz1 + 0.3, z1 - 0.1]], east: V2[] = [[z0, -102.2], [-102.2, -98.0], [-98.0, -93.8], [-93.8, -89.6], [-89.6, -85.4], [-85.4, -81.2], [-81.2, z1 - 0.1]];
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
  west.forEach(([a, b], i) => { front(ax0, 1, a, b, i + 1); if (i % 2 === 0 && b - a > 2) kit.signQuad(signs.s52.meet[i / 2], ax0 + 0.066, F + 2.72, b - 0.85, 0.8, 0.245, 1, 0, false); c.addPolygon(rect(LX + 0.2, a, ax0 + 0.06, b), SOFFIT, 'metal', 'glazing'); });
  const xR = (z: number) => (z < N.z1 - 0.1 ? SL : z < SZ1 - 0.1 ? SX : fx(z) - 0.1);
  east.forEach(([a, b], i) => { front(ax1, -1, a, b, i + 7); if (i > 0 && i < 4) kit.signQuad(signs.s52.meet[i + 2], ax1 - 0.066, F + 2.72, b - 0.85, 0.8, 0.245, -1, 0, false); c.addPolygon([[ax1 - 0.06, a], [xR((a + b) / 2), a], [xR((a + b) / 2), b], [ax1 - 0.06, b]], SOFFIT, 'metal', 'glazing'); });
  for (const z of [wz0 - 0.3, wz1 + 0.3]) kit.box('white', (LX + ax0) / 2, H / 2, z, ax0 - LX, H, 0.12, 0, C.white, 0.5);
  // linked chairs back to back down the middle, a brochure stand at their head, a tray of light round the ceiling, downlights
  for (const z of [-102.6, -98.4, -94.2, -87.4]) { for (const s of [-1, 1]) waiting(g, am + s * 0.34, z, 4, s > 0 ? Math.PI / 2 : -Math.PI / 2); c.addPolygon(rect(am - 0.72, z - 1.25, am + 0.72, z + 1.25), 0.95, 'metal', 'prop', F); }
  for (let k = 0; k < 3; k++) { g.box('dark', am, F + 0.35 + k * 0.42, -104.3 + k * 0.1, 0.44, 0.4, 0.04, 0, STEEL); g.box('paint', am, F + 0.37 + k * 0.42, -104.325 + k * 0.1, 0.34, 0.3, 0.01, 0, col('#dfe3e1')); }
  const t0 = z0 + 1.2, t1 = z1 - 1.2, tx0 = ax0 + 0.9, tx1 = ax1 - 0.9;
  for (const x of [tx0, tx1]) { g.light(x, H - 0.05, (t0 + t1) / 2, 0.12, 0.04, t1 - t0); kit.box('white', x + (x < am ? -0.16 : 0.16), H - 0.08, (t0 + t1) / 2, 0.18, 0.16, t1 - t0 + 0.4, 0, C.white); }
  for (const z of [t0, t1]) { g.light(am, H - 0.05, z, tx1 - tx0, 0.04, 0.12); kit.box('white', am, H - 0.08, z + (z < -90 ? -0.16 : 0.16), tx1 - tx0 + 0.4, 0.16, 0.18, 0, C.white); }
  for (let z = z0 + 2.4; z < z1 - 1; z += 4.2) for (const x of [ax0 + 0.4, ax1 - 0.4]) g.light(x, H - 0.012, z, 0.16, 0.02, 0.16);
  for (const x of [60.6, 62.6]) tube(g, x, H, (wz0 + wz1) / 2, 1.2, true);
  for (const z of [-102, -93, -84]) kit.lampPoints.push(new THREE.Vector3(am, H - 0.5, z));
  // end wall: the big screen, the glass door to the food hall; the sign over the west door
  g.box('dark', ax0 + 1.55, F + 1.75, z1 - 0.14, 2.5, 1.4, 0.08, 0, col('#121417')); kit.box('stone', (ax0 + dx0) / 2, F + 0.17, z1 - 0.12, dx0 - ax0, 0.34, 0.04, 0, BASE, 0.5);
  g.box('paint', LX + 0.24, 2.87, (wz0 + wz1) / 2, 0.03, 0.32, 1.72, 0, col('#1f2b45')); kit.signQuad(signs.gjbWay, LX + 0.258, 2.87, (wz0 + wz1) / 2, 1.7, 0.3, 1, 0, false);
}
