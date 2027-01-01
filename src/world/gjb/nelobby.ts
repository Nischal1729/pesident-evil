/**
 * The ground floor behind the porch in the north-east corner of the Golden Jubilee Block, and the rooms in the middle of the
 * east side south of it:
 *  - the ENTRANCE LOBBY: you come in from the east; on the left the reception of pale granite in front of the walnut slat wall
 *    with the gold compass and, along the garden front, the granite stair that rises south to the 1st floor; black steel chairs
 *    along the windows to the drive-through; at the far end a granite portal and a ramp down past the glazed admission office to
 *    the vestibule (gjb/ground.ts);
 *  - the OFFICE LOUNGE behind a door of frosted glass: numbered cabins on both sides of an aisle, towards the food hall.
 * Sources: 2025 tour gjbx_uxqjCJBCP_g 5:46–6:30, March 2026 walk cFQAKKwyeWY 6:38–7:02, 2024 walk ZyeLAVjgiYk 26:04–26:48;
 * plans: reference/GJB_PLAN.md. Ours: the number of cabins, the door from the lounge to the ground-floor corridor.
 */
import * as THREE from 'three';
import { chairAt } from '../dressing/furniture';
import { col, type WorldKit } from '../kit';
import { driveFootpathZ, GJB_EAST, GJB_HALL, GJB_L1, GJB_LOBBY as N, type V2 } from '../layout';
import type { SignUVs } from '../signs';
import { clearGlazing, darkGlass, fx, glassAt } from './eastglass';
import { dist, FACE, slopedWall } from './faceKit';
import { ROAD_WINDOWS, roadWallAt } from './roadwall';
import { C, ceiling, doorFrame, tube, wall } from './rooms';
import { GroupKit, raisedPlanter, rect, segPoly } from './util';

const S = (x: number) => driveFootpathZ(x) + 0.35, L1 = GJB_L1, F = N.floor, SOFFIT = L1 - 0.4;
const GRANITE = col('#cfccc3'), SPECK = col('#b9b8b4'), DARK = col('#3e4143'), WALNUT = col('#5b3a26'), STEEL = col('#1e2124'), GOLD = col('#c9a24a');
const [SX, SZ0, SZ1] = N.stair, [PZ0, PZ1] = N.portal, LX = 59;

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
  o.build('interior:gjb_offices', [71, -88], 1e9, undefined, (cam) => cam.y < SOFFIT && cam.y > -1 && cam.x > 42 && cam.x < fx(cam.z) && cam.z > -116 && cam.z < -62);
}

/** The 1st floor's slab over the whole north end (open over the stair), the solid plinths under the floors. */
function slabs(kit: WorldKit): void {
  const c = kit.collision, D = driveFootpathZ;
  c.addPolygon([[LX, D(LX)], [80, D(80)], [fx(GJB_EAST.pierS), GJB_EAST.pierS], [fx(N.voidZ), N.voidZ], [SX, N.voidZ], [SX, SZ1], [fx(SZ1), SZ1], [fx(-84), -84], [LX, -84]], L1 - SOFFIT, 'concrete', 'slab', SOFFIT);
  c.addPolygon([[N.x0, D(N.x0)], [80, D(80)], [fx(GJB_EAST.pierS), GJB_EAST.pierS], [fx(N.z1), N.z1], [N.x0, N.z1]], F, 'concrete', 'floor');
}

// ------------------------------------------------------------------------------------------------ lobby
function lobby(kit: WorldKit, g: GroupKit, signs: SignUVs): void {
  const c = kit.collision, x0 = N.x0, z1 = N.z1, H = N.ceil, pn = GJB_EAST.pierS;
  const floorP: V2[] = [[x0, S(x0)], [79.9, S(79.9)], [fx(pn) + 0.32, pn], [fx(z1) + 0.32, z1], [x0, z1]];
  g.fb('polished').flatPoly(floorP, F + 0.012, col('#8f8f8c'), 2);
  // a chequered runner from the doors to the portal, dark border
  const zr = (PZ0 + PZ1) / 2;
  for (let i = 0; i < 30; i++) for (let j = 0; j < 4; j++) if ((i + j) % 2) { const x = 66.4 + i * 0.44, z = zr - 0.88 + j * 0.44 + Math.max(0, x - 70) * 0.2; g.fb('polished').flatPoly(rect(x, z, x + 0.44, z + 0.44), F + 0.018, DARK, 1); }
  for (const p of [rect(x0, z1, SX - 0.1, z1 + 0.3), [[x0, S(x0)], [79.9, S(79.9)], [79.9, S(79.9) + 0.3], [x0, S(x0) + 0.3]] as V2[]]) g.fb('polished').flatPoly(p, F + 0.016, DARK, 2);
  // white panels with long black slots, half of them lit
  ceiling(kit, floorP, H, C.ceiling, g);
  for (let k = 0, z = -113.2; z < z1 - 0.5; k++, z += 1.15) {
    const xa = x0 + 0.5, xb = fx(Math.max(z, pn)) - 0.5;
    if (z < S(xb) + 0.3) continue;
    kit.box('dark', (xa + xb) / 2, H - 0.018, z, xb - xa, 0.02, 0.16, 0, col('#17181a'));
    if (k % 2 === 0) for (let x = xa + 1.2; x < xb - 1; x += 3.1) g.light(x, H - 0.035, z, 1.9, 0.02, 0.07);
  }
  kit.lampPoints.push(new THREE.Vector3(70, H - 0.5, -108), new THREE.Vector3(77, H - 0.5, -106));
  // west wall: pale granite slabs with copper strips, the portal in it
  const wallW = (a: number, b: number, y0: number, y1: number) => { kit.box('granite', x0, (y0 + y1) / 2, (a + b) / 2, 0.3, y1 - y0, b - a, 0, GRANITE, 0.5); c.addPolygon(rect(x0 - 0.15, a, x0 + 0.15, b), y1 - y0, 'concrete', 'wall', y0); };
  wallW(S(x0) - 0.1, PZ0, 0, SOFFIT); wallW(PZ1, z1, 0, SOFFIT); wallW(PZ0, PZ1, F + 2.7, SOFFIT);
  for (const z of [PZ1 + 0.9, PZ1 + 3.3, PZ1 + 5.7, PZ1 + 8.1]) kit.box('metal', x0 + 0.156, (F + H) / 2, z, 0.012, H - F, 0.05, 0, col('#a8693c'));
  for (const [z, w] of [[PZ0 - 0.14, 0.28], [PZ1 + 0.14, 0.28]]) kit.box('stone', x0, F + 1.45, z, 0.44, 2.9, w, 0, col('#8f8d88'), 0.5);
  kit.box('stone', x0, F + 2.84, zr, 0.44, 0.28, PZ1 - PZ0 + 0.56, 0, col('#8f8d88'), 0.5);
  // south wall: the slat wall with the compass behind the reception, and the frosted door to the office lounge
  const [dx0, dx1] = N.lounge.south, wx0 = dx1 + 0.7, wx1 = SX - 0.12;
  const wallS = (a: number, b: number, y0: number, y1: number) => { kit.box('white', (a + b) / 2, (y0 + y1) / 2, z1, b - a, y1 - y0, 0.24, 0, C.wall, 0.5); c.addPolygon(rect(a, z1 - 0.12, b, z1 + 0.12), y1 - y0, 'concrete', 'wall', y0); };
  wallS(x0, dx0, 0, SOFFIT); wallS(dx1, SX, 0, SOFFIT); wallS(dx0, dx1, F + 2.5, SOFFIT);
  g.box('wood', (wx0 + wx1) / 2, (F + H) / 2, z1 - 0.15, wx1 - wx0, H - F, 0.06, 0, col('#4a2f1f'), 0.5);
  for (let x = wx0 + 0.1; x < wx1; x += 0.24) g.box('wood', x, (F + H) / 2, z1 - 0.22, 0.1, H - F - 0.04, 0.1, 0, col('#6e4a30'), 0.5);
  kit.box('stone', (wx0 + wx1) / 2, F + 0.2, z1 - 0.2, wx1 - wx0, 0.4, 0.2, 0, DARK, 0.5);
  // the compass in gold, the name beside it
  const cx = wx0 + 3.0, cy = F + 2.55, k0 = 0.78;
  for (let k = 0; k < 28; k++) { const a = (k / 28) * Math.PI * 2; for (const [r, t] of [[1, 0.09], [0.74, 0.035]]) kit.buf('metal', cx, z1).beam([cx + Math.cos(a) * r * k0, cy + Math.sin(a) * r * k0, z1 - 0.3], [cx + Math.cos(a + 0.23) * r * k0, cy + Math.sin(a + 0.23) * r * k0, z1 - 0.3], t, 0.05, GOLD); }
  for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2, r = (k % 2 ? 0.42 : 0.72) * k0; kit.buf('metal', cx, z1).beam([cx, cy, z1 - 0.31], [cx + Math.sin(a) * r, cy + Math.cos(a) * r, z1 - 0.31], k % 2 ? 0.05 : 0.1, 0.04, k % 4 ? GOLD : col('#b5503a')); }
  kit.signQuad(signs.lobbyName, cx - 2.25, cy, z1 - 0.3, 2.6, 1.2, 0, -1, false);
  // reception: a block of pale granite with a return, a ledge of orange wood let into its front, a desk behind it
  const rx0 = 71.4, rx1 = 75.6, rz = -102.9, LEDGE = col('#8a4b2b');
  kit.box('granite', (rx0 + rx1) / 2, F + 0.54, rz, rx1 - rx0, 1.08, 0.42, 0, GRANITE, 0.5); kit.box('granite', (rx0 + rx1) / 2, F + 0.1, rz - 0.01, rx1 - rx0 + 0.02, 0.2, 0.44, 0, DARK, 0.5);
  kit.box('granite', rx0 + 0.21, F + 0.54, rz + 0.75, 0.42, 1.08, 1.1, 0, GRANITE, 0.5);
  kit.box('wood', rx0 + 1.5, F + 0.74, rz - 0.3, 3.1, 0.3, 0.34, 0, LEDGE, 0.5); kit.box('wood', rx0 - 0.08, F + 0.74, rz + 0.32, 0.2, 0.3, 1.58, 0, LEDGE, 0.5);
  g.box('polished', (rx0 + rx1) / 2, F + 1.095, rz, rx1 - rx0 + 0.06, 0.04, 0.48, 0, col('#b5b2aa'), 0.5);
  g.box('wood', (rx0 + rx1) / 2 + 0.2, F + 0.74, rz + 0.6, rx1 - rx0 - 0.8, 0.04, 0.66, 0, LEDGE, 0.5);
  for (const x of [72.8, 74.6]) { kit.box('dark', x, F + 1.0, rz + 0.5, 0.5, 0.32, 0.03, 0, col('#15171a')); kit.box('metal', x, F + 0.8, rz + 0.52, 0.06, 0.12, 0.06, 0, STEEL); chairAt('chair', x, F, rz + 1.25, Math.PI, 0.2); }
  c.addPolygon([[rx0 - 0.15, rz - 0.45], [rx1 + 0.05, rz - 0.45], [rx1 + 0.05, rz + 0.95], [rx0 - 0.15, rz + 1.25]], 1.12, 'concrete', 'desk', F);
  // glass case with a plant at the end of the slat wall (2024)
  kit.box('dark', wx0 - 0.25, F + 0.1, z1 - 0.55, 0.62, 0.2, 0.62, 0, STEEL); kit.box('dark', wx0 - 0.25, F + 1.95, z1 - 0.55, 0.62, 0.12, 0.62, 0, STEEL);
  for (const [a, b] of [[-0.3, -0.3], [0.3, -0.3], [-0.3, 0.3], [0.3, 0.3]]) kit.box('metal', wx0 - 0.25 + a, F + 1.05, z1 - 0.55 + b, 0.03, 1.8, 0.03, 0, STEEL);
  for (const [a, b] of [[-1, -1], [1, -1]] as V2[]) g.pane([wx0 - 0.25 - 0.3 * a, z1 - 0.85], [wx0 - 0.25 - 0.3 * a * (b < 0 && a > 0 ? 1 : -1), a > 0 ? z1 - 0.25 : z1 - 0.85], F + 0.2, F + 1.9);
  kit.buf('murraya', wx0, z1).box(wx0 - 0.25, F + 0.75, z1 - 0.55, 0.4, 1.05, 0.4, 0.6, col('#6b8f52')); c.addPolygon(rect(wx0 - 0.58, z1 - 0.88, wx0 + 0.08, z1 - 0.1), 2, 'metal', 'prop', F);
  // black steel chairs in threes along the windows, two palms
  for (const x of [68.6, 71.4, 74.2, 77.0]) {
    const z = S(x) + 0.55, r = Math.atan2(-(S(x + 1) - S(x)), 1);
    kit.box('metal', x, F + 0.44, z, 1.8, 0.05, 0.5, r, STEEL); kit.box('metal', x - 0.03, F + 0.74, z - 0.24, 1.8, 0.5, 0.05, r, STEEL);
    for (const d of [-0.8, 0, 0.8]) kit.box('metal', x + d * Math.cos(r), F + 0.22, z - d * Math.sin(r), 0.05, 0.44, 0.44, r, STEEL);
    c.addPolygon(rect(x - 0.95, z - 0.38, x + 0.95, z + 0.3), 0.8, 'metal', 'prop', F);
  }
  raisedPlanter(kit, x0 + 0.75, PZ1 + 1.0, 0.8, F); raisedPlanter(kit, fx(-103.4) - 0.5, -102.2, 0.8, F);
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
  // wall between the stair and the lounge up to the 1st floor, white parapet with a granite cap and a dark rail over it
  kit.box('white', SX - 0.1, (F + L1) / 2, (N.z1 + N.landing) / 2, 0.2, L1 - F, N.landing - N.z1, 0, C.wall, 0.5);
  c.addPolygon(rect(SX - 0.2, N.z1, SX, SZ1), SOFFIT, 'concrete', 'wall');
  kit.box('white', (SX + fx(SZ1)) / 2, (F + SOFFIT) / 2, SZ1 + 0.06, fx(SZ1) - SX, SOFFIT - F, 0.12, 0, C.wall, 0.5);
  const par = (a: V2, b: V2) => {
    kit.segBox('white', a, b, SOFFIT, L1 + 1.0, 0.2, C.wall); kit.segBox('polished', a, b, L1 + 1.0, L1 + 1.05, 0.28, col('#8f8e8a'), 0, 0, 0.5); kit.segBox('metal', a, b, L1 + 1.2, L1 + 1.25, 0.05, C.steel);
    const m = Math.max(2, Math.round(dist(a, b) / 1.4));
    for (let k = 0; k <= m; k++) kit.box('metal', a[0] + ((b[0] - a[0]) * k) / m, L1 + 1.12, a[1] + ((b[1] - a[1]) * k) / m, 0.04, 0.2, 0.04, 0, C.steel);
    c.addPolygon(segPoly(a, b, 0.2), 1.3, 'concrete', 'parapet', L1);
  };
  par([SX - 0.1, N.voidZ - 0.1], [SX - 0.1, SZ1]); par([SX - 0.1, N.voidZ - 0.1], [fx(N.voidZ) - 0.1, N.voidZ - 0.1]);
  // handrail on the wall, low granite cheek at the foot
  kit.buf('metal', SX, SZ0).beam([SX + 0.08, F + 1.0, SZ0], [SX + 0.08, L1 + 1.0, SZ1], 0.05, 0.05, C.steel);
  slopedWall(kit, 'granite', [SX + 0.02, SZ0 - 0.05], [SX + 0.02, N.z1 + 0.05], [F, F + 0.95], [F, F + 1.3], 0.2, GRANITE);
  clearGlazing(kit, g, GJB_HALL.front.stair, GJB_HALL.front.porch, F, L1, [3.3]);
  kit.segBox('stone', glassAt(GJB_HALL.front.stair), glassAt(GJB_HALL.front.porch), SOFFIT - 0.05, L1 + 0.02, 0.3, col('#44484e'));
}

// ------------------------------------------------------------------------------------------------ ramp to the vestibule, admission office
function ramp(kit: WorldKit, g: GroupKit): void {
  const c = kit.collision, x0 = LX + 0.2, x1 = N.x0 - 0.15, xm = (x0 + x1) / 2, H = N.ceil, zs = PZ1 + 0.1;
  const B = g.fb('granite'), v = (x: number, z: number, y: number) => B.vert(x, y, z, 0, 1, 0, x, z, col('#a9a7a1'));
  const q = [v(x0, PZ1, 0.015), v(x1 + 0.3, PZ1, F + 0.015), v(x1 + 0.3, PZ0 - 0.3, F + 0.015), v(x0, PZ0 - 0.3, 0.015)]; B.quad(q[0], q[1], q[2], q[3]);
  c.addRamp([[x0 - 0.3, PZ0 - 1.4], [x1, PZ0 - 1.9], [x1, PZ1], [x0 - 0.3, PZ1]], [x0, zs], [x1, zs], 0, F, 'concrete', 'ramp');
  // granite parapets on both sides; over the southern one the office's glass
  slopedWall(kit, 'granite', [x0 - 0.1, PZ1 + 0.1], [x1, PZ1 + 0.1], [0, 1.0], [0, F + 1.0], 0.2, GRANITE);
  slopedWall(kit, 'granite', [x0 - 0.1, PZ0 - 0.1], [x1, PZ0 - 0.1], [0, 1.0], [0, F + 1.0], 0.2, GRANITE);
  c.addRamp(rect(x0 - 0.1, PZ0 - 0.2, x1, PZ0), [x0, zs], [x1, zs], 1.0, F + 1.0, 'concrete', 'parapet');
  // (between the northern parapet and the wall runs a planted ledge)
  kit.buf('dark', x0, PZ0).flatPoly([[x0, S(x0)], [x1, S(x1)], [x1, PZ0 - 0.2], [x0, PZ0 - 0.2]], 0.5, col('#3a2f25'), 1);
  c.addPolygon([[x0 - 0.1, S(x0)], [x1, S(x1)], [x1, PZ0 - 0.2], [x0 - 0.1, PZ0 - 0.2]], 1.4, 'concrete', 'wall');
  for (let x = x0 + 0.4; x < x1 - 0.2; x += 0.42) kit.buf('murraya', x, PZ0).box(x, 0.95, (S(x) + PZ0 - 0.2) / 2, 0.5, 0.75, 0.34, x * 7, col('#5f7f48'));
  // lattice ceiling of dark slats
  ceiling(kit, [[LX, S(LX)], [x1, S(x1)], [x1, zs], [LX, zs]], H, col('#26282a'));
  for (let x = x0 + 0.2; x < x1; x += 0.4) g.box('wood', x, H - 0.3, (PZ0 + PZ1) / 2 - 0.2, 0.06, 0.16, 3.0, 0, WALNUT, 0.5);
  for (let z = PZ0 - 0.3; z < zs; z += 0.5) g.box('wood', xm, H - 0.3, z, x1 - x0, 0.15, 0.05, 0, WALNUT, 0.5);
  for (const x of [x0 + 1.6, x1 - 1.6]) g.light(x, H - 0.4, (PZ0 + PZ1) / 2, 1.3, 0.03, 0.12);
  kit.lampPoints.push(new THREE.Vector3(xm, H - 0.7, (PZ0 + PZ1) / 2));
  // admission office: counter, screens and shelves behind the glass
  const zb = N.z1 - 0.15;
  g.pane([x0, zs], [x1, zs], 1.0, H);
  for (let k = 0; k <= 5; k++) kit.box('metal', x0 + ((x1 - x0) * k) / 5, (1.0 + H) / 2, zs, 0.06, H - 1.0, 0.1, 0, FACE.FRAME);
  kit.box('metal', xm, 3.4, zs, x1 - x0, 0.08, 0.1, 0, FACE.FRAME);
  c.addPolygon(rect(x0 - 0.2, zs - 0.1, x1, zb), SOFFIT, 'metal', 'glazing');
  g.fb('polished').flatPoly(rect(x0, zs, x1, zb), F, C.roomFloor, 2); ceiling(kit, rect(x0 - 0.2, zs, x1, zb), H - 0.9, C.ceiling, g);
  kit.box('white', x0 - 0.05, SOFFIT / 2, (zs + zb) / 2, 0.2, SOFFIT, zb - zs, 0, C.wall, 0.5); kit.box('white', xm, SOFFIT / 2, zb, x1 - x0, SOFFIT, 0.2, 0, col('#dfe6e6'), 0.5);
  g.box('wood', xm, F + 0.5, zs + 1.2, x1 - x0 - 1.4, 1.0, 0.6, 0, C.oak, 0.5);
  for (const x of [x0 + 1.5, xm, x1 - 1.5]) { kit.box('dark', x, F + 1.2, zs + 1.25, 0.5, 0.32, 0.03, 0, col('#15171a')); chairAt('chair', x, F, zs + 2.2, Math.PI, 0.2); }
  for (const x of [x0 + 1.2, x0 + 2.4, x0 + 3.6]) kit.box('metal', x, F + 1.0, zb - 0.35, 1.1, 2.0, 0.45, 0, col('#8f979c'));
  tube(g, xm, H - 0.9, (zs + zb) / 2, 1.2, true);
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

// ------------------------------------------------------------------------------------------------ office lounge
function lounge(kit: WorldKit, g: GroupKit, signs: SignUVs): void {
  const c = kit.collision, O = N.lounge, x0 = O.x0, z0 = O.z0, z1 = O.z1, H = O.ceil, [wz0, wz1] = O.west, [dx0, dx1] = O.south;
  const xa = 62, LILAC = C.white, FR = col('#3a3f44');
  // floor: solid plinth at the lobby's height; six steps down to the ground-floor corridor at the west door
  for (const p of [rect(xa, z0, SX, z1), [[SX, SZ1], [fx(SZ1), SZ1], [fx(z1), z1], [SX, z1]] as V2[], rect(LX, z0, xa, wz0), rect(LX, wz1, xa, z1)]) c.addPolygon(p, F, 'concrete', 'floor');
  c.addRamp(rect(LX, wz0, xa, wz1), [LX + 0.9, -82], [xa, -82], 0, F, 'concrete', 'stair');
  g.fb('polished').flatPoly(rect(LX, wz0, LX + 1, wz1), 0.03, C.corridor, 2);
  for (let k = 0; k < 6; k++) { const x = LX + 0.9 + k * 0.35, y = (F * (k + 1)) / 6; g.box('granite', (x + xa) / 2, y - F / 12, (wz0 + wz1) / 2, xa - x, F / 6, wz1 - wz0, 0, SPECK); g.box('granite', x + 0.03, y - 0.012, (wz0 + wz1) / 2, 0.07, 0.034, wz1 - wz0, 0, FACE.NOSE); }
  const plan: V2[] = [[x0, z0], [SX, z0], [SX, SZ1], [fx(SZ1), SZ1], [fx(z1), z1], [x0, z1]];
  g.fb('polished').flatPoly([[xa, z0], [SX, z0], [SX, SZ1], [fx(SZ1), SZ1], [fx(z1), z1], [xa, z1]], F + 0.012, col('#c9c6be'), 2);
  ceiling(kit, plan, H, C.ceiling, g);
  // walls: west (door to the ground-floor corridor), south (door to the food hall)
  wall(kit, [LX + 0.1, N.z1], [LX + 0.1, z1], { y0: 0, top: SOFFIT, gk: g, dadoL: null, dadoR: null, leafSide: -1, openings: [{ at: (wz0 + wz1) / 2 - N.z1, w: wz1 - wz0, kind: 'door' }] });
  wall(kit, [LX, z1], [fx(z1), z1], { y0: 0, top: SOFFIT });
  // cabins: fronts of frosted glass with a pattern of small clear squares, a grey door each, a number beside it
  const west: V2[] = [[-99.9, -96.1], [-96.1, -92.3], [-92.3, -88.5], [-88.5, wz0 - 0.3], [wz1 + 0.3, z1 - 0.1]], east: V2[] = [[-95.4, -91.0], [-91.0, -87.2], [-87.2, -83.4], [-83.4, -79.6], [-79.6, z1 - 0.1]];
  const BASE = col('#3b3f43'), FROST = col('#b9c6c6');
  const front = (x: number, n: number, za: number, zb: number, no: number) => {
    const zd = zb - 0.95, zw0 = za + 0.45, zw1 = zd - 0.95, zw = (zw0 + zw1) / 2, face = x + n * 0.05;
    kit.box('white', x, (F + H) / 2, (za + zb) / 2, 0.1, H - F, zb - za, 0, C.white); kit.box('stone', face + n * 0.01, F + 0.16, (za + zd - 0.5) / 2, 0.03, 0.32, zd - 0.5 - za, 0, BASE, 0.5);
    // window with a frosted lower part and blinds, door of frosted glass, both in dark frames
    for (const [z0w, z1w, y0w, y1w] of [[zw0, zw1, 0.55, 2.5], [zd - 0.5, zd + 0.5, 0, 2.5]]) {
      g.box('metal', face + n * 0.012, F + (y0w + y1w) / 2, (z0w + z1w) / 2, 0.03, y1w - y0w, z1w - z0w, 0, FR);
      g.box('polished', face + n * 0.03, F + (y0w + y1w) / 2, (z0w + z1w) / 2, 0.02, y1w - y0w - 0.14, z1w - z0w - 0.14, 0, FROST, 0.5);
    }
    for (let y = 0.72; y < 2.38; y += 0.085) g.box('paint', face + n * 0.042, F + y, zw, 0.006, 0.05, zw1 - zw0 - 0.16, 0, y > 1.9 ? col('#dfe5e4') : col('#cfd8d7'));
    for (let y = 0.85; y < 1.5; y += 0.11) g.box('paint', face + n * 0.042, F + y, zd, 0.006, 0.06, 0.84, 0, col('#dfe6e5'));
    g.box('metal', face + n * 0.07, F + 1.05, zd + 0.38, 0.05, 0.3, 0.03, 0, col('#c8cbce'));
    g.box('dark', face + n * 0.03, F + 1.8, zd - 0.72, 0.05, 0.62, 0.3, 0, col('#22262a'));
    for (const k of [0, 1]) if ((no >> k) & 1 || no > 3) g.box('paint', face + n * 0.06, F + 1.95, zd - 0.76 + k * 0.08, 0.004, 0.13, 0.03, 0, col('#e9e6df'));
  };
  west.forEach(([a, b], i) => { front(66.6, 1, a, b, i + 1); c.addPolygon(rect(LX + 0.2, a, 66.66, b), SOFFIT, 'metal', 'glazing'); });
  east.forEach(([a, b], i) => { front(70.2, -1, a, b, i + 6); c.addPolygon([[70.14, a], [a < SZ1 - 0.1 ? SX : fx(a) - 0.1, a], [a < SZ1 - 0.1 ? SX : fx(b) - 0.1, b], [70.14, b]], SOFFIT, 'metal', 'glazing'); });
  kit.box('white', (70.2 + SX) / 2, (F + H) / 2, east[0][0], SX - 70.2, H - F, 0.1, 0, LILAC, 0.5);
  for (const z of [wz0 - 0.3, wz1 + 0.3]) { kit.box('white', (LX + 66.6) / 2, H / 2, z, 66.6 - LX, H, 0.12, 0, LILAC, 0.5); }
  for (const x of [60.6, 64.4]) tube(g, x, H, (wz0 + wz1) / 2, 1.2, true);
  // waiting corner in front of the cabins: chairs round a screen, a planter; light cove along the aisle
  for (const z of [-99.3, -97.9]) { g.box('metal', 73.65, F + 0.44, z, 3.9, 0.05, 0.5, 0, STEEL); g.box('metal', 73.65, F + 0.74, z - 0.24, 3.9, 0.5, 0.05, 0, STEEL); for (const x of [71.9, 72.8, 73.65, 74.5, 75.4]) g.box('metal', x, F + 0.33, z, 0.05, 0.62, 0.46, 0, col('#7e858a')); }
  c.addPolygon(rect(71.6, -99.6, 75.7, -97.7), 0.8, 'metal', 'prop', F);
  g.box('dark', 73.6, F + 1.9, east[0][0] - 0.1, 1.9, 1.08, 0.06, 0, col('#121417')); g.box('paint', 73.6, F + 1.9, east[0][0] - 0.135, 1.8, 0.98, 0.01, 0, col('#274a66'));
  raisedPlanter(kit, 76.4, -96.1, 0.8, F);
  for (const x of [67.0, 69.8]) { g.light(x, H - 0.06, (z0 + z1) / 2, 0.1, 0.05, z1 - z0 - 1.0); kit.box('white', x + (x < 68 ? -0.17 : 0.17), H - 0.1, (z0 + z1) / 2, 0.22, 0.2, z1 - z0 - 0.6, 0, C.white); }
  // one row of linked chairs down the middle of the aisle, with gaps to pass through
  for (const z of [-92.6, -86.2]) { g.box('metal', 68.4, F + 0.44, z, 0.95, 0.05, 2.9, 0, STEEL); g.box('metal', 68.4, F + 0.76, z, 0.07, 0.56, 2.9, 0, STEEL); for (const d of [-1.45, -0.48, 0.48, 1.45]) g.box('metal', 68.4, F + 0.31, z + d, 1.0, 0.6, 0.05, 0, col('#7e858a')); c.addPolygon(rect(67.9, z - 1.5, 68.9, z + 1.5), 0.9, 'metal', 'prop', F); }
  for (let z = z0 + 2; z < z1; z += 3.6) tube(g, 68.4, H, z, 1.2, false);
  for (const x of [72.4, 75.0]) tube(g, x, H, -97.6, 1.2, true);
  kit.lampPoints.push(new THREE.Vector3(68.4, H - 0.5, -95), new THREE.Vector3(68.4, H - 0.5, -82));
  // the frosted door towards the lobby (its leaves pushed open), a mat; the sign over the west door; shut doors to the food hall
  for (const x of [dx0 + 0.04, dx1 - 0.04]) kit.box('metal', x, F + 1.25, N.z1, 0.08, 2.5, 0.28, 0, FR);
  for (const [x, s] of [[dx0 + 0.1, 1], [dx1 - 0.1, -1]]) g.box('white', x + s * 0.03, F + 1.2, N.z1 + 0.75, 0.04, 2.3, 1.15, 0, col('#c6d0d3'));
  g.box('dark', (dx0 + dx1) / 2, F + 0.02, N.z1 - 0.9, 2.2, 0.02, 1.2, 0, col('#3a3c3e'));
  g.box('paint', LX + 0.24, 2.87, (wz0 + wz1) / 2, 0.03, 0.32, 1.72, 0, col('#1f2b45')); kit.signQuad(signs.gjbWay, LX + 0.258, 2.87, (wz0 + wz1) / 2, 1.7, 0.3, 1, 0, false);
  doorFrame(g, [dx0, z1], [dx1, z1], F, 2.5, 0.24, -1);
}
