import * as THREE from 'three';
import { GeoBuffer } from './buildings';
import { rng } from './geom';
import { col, type WorldKit } from './kit';
import { cycad, hangingPlants, sapling } from './landscape';
import { BUILDINGS, ENTRY_CONES, ENTRY_POST, FORECOURT_STRIP, GATES, MAIN_GATE_PORTAL, ORR_NORMAL, orrPoint, PLAYER_SPAWN, type V2 } from './layout';
import { INNER_H, INNER_W, MURAL_H, MURAL_W, muralTexture } from './murals';
import { collideWallWith, wallWith, windowIn, type Opening } from './openings';
import type { SignUVs } from './signs';

export interface GateVisual { panels: THREE.Object3D[]; prismIds: number[]; closedPos: THREE.Vector3[]; openOffset: THREE.Vector3; openOffsets?: THREE.Vector3[];
  /** Puts panel i where it stands at `cur` (0 = shut, 1 = open); without it the leaves are knocked flat. */
  pose?: (panel: THREE.Object3D, i: number, cur: number, base: THREE.Quaternion, shut: THREE.Vector3) => void }

/**
 * Main gate as it stands in the 2026 videos (sources in layout.ts MAIN_GATE_PORTAL). From the mural building northwards:
 * gate house in the south pillar (walk-through passage with lime-green walls, slatted steel door, barred window), one
 * 9.6 m opening with two sheet-steel leaves, guard room under a planter roof, curved planter, low white building with
 * the thin north leg of the portal and the screen on its truss.
 */
const WHITE = col('#e9e8e3'), OFF = col('#dcdbd6'), SOFF = col('#c3c4c3'), LIME = col('#a4ad4c'), STEEL = col('#363f49'), SHEET = col('#414c58'), BLACK = col('#17191b');
const P = MAIN_GATE_PORTAL;

const bx = (kit: WorldKit, key: Parameters<WorldKit['box']>[0], x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, c: THREE.Color, uv = 0.5) => kit.box(key, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, Math.abs(x1 - x0), Math.abs(y1 - y0), Math.abs(z1 - z0), 0, c, uv);
const rectP = (x0: number, z0: number, x1: number, z1: number): V2[] => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];

export function buildGate(kit: WorldKit, signs: SignUVs, gates: Map<string, GateVisual>): void {
  portal(kit, signs);
  gateHouse(kit, signs);
  guardRoom(kit, signs);
  planter(kit);
  lowBuilding(kit, signs);
  forecourtWalk(kit);
  booms(kit, signs);
  lattices(kit);
  leaves(kit, gates);
}

// =================================================================================================== portal
function portal(kit: WorldKit, signs: SignUVs): void {
  const { x0, x1, zN, zS, height: top, under, pillar: S, leg } = P, C = kit.collision;
  // folded plate: beam, thin north leg; the beam face carries on down the pillar as a narrow strip, the rest of the
  // pillar's front is a panel set back 15 cm under it
  bx(kit, 'white', x0, under, zN, x1, top, zS, WHITE);
  bx(kit, 'white', x0, 0, zN, x1, under, zN + leg, WHITE);
  bx(kit, 'concrete', x0 - 0.05, top, zN - 0.05, x1 + 0.05, top + 0.06, zS, col('#b9b8b2')); // metal-grey capping
  bx(kit, 'white', x0, 3.05, S.z0, x1 - 0.15, under, S.z1, WHITE);
  bx(kit, 'white', x1 - 0.15, 0, S.z0, x1, under, S.z0 + 0.72, WHITE);
  // soffit: pale render between two shadow joints, downlights in two rows
  bx(kit, 'white', x0 + 0.12, under - 0.03, zN + leg + 0.1, x1 - 0.12, under + 0.02, S.z0 - 0.1, SOFF);
  for (let z = -141.8; z < -124.6; z += 2.9) for (const x of [x0 + 1.5, x1 - 1.5]) {
    kit.buf('dark', x, z).cylinder(x, under - 0.07, z, 0.13, 0.06, 10, col('#4a4c4e'));
    kit.box('emissive', x, under - 0.075, z, 0.17, 0.01, 0.17, 0, col('#ffffff'));
  }
  C.addPolygon(rectP(x0, zN, x1, zS), top - under, 'concrete', 'gateBeam', under);
  C.addPolygon(rectP(x0, zN, x1, zN + leg), under, 'concrete', 'gatePillar');
  C.addPolygon(rectP(x0, S.z0, x1, S.z1), under - 3.05, 'concrete', 'gatePillar', 3.05);
  // lettering: logo and "PES UNIVERSITY" (reading upward) on the strip, Kannada name along the beam, wordmark at the end
  const e = x1 + 0.035, w = x0 - 0.035, ys = (top + under) / 2, zl = S.z0 + 0.36;
  kit.signQuad(signs.gateLogo, e, ys, zl, 0.62, 0.62, 1, 0);
  kit.signQuad(signs.gatePillarText, e, 6.2, zl, 2.9, 0.3625, 1, 0, true, Math.PI / 2);
  kit.signQuad(signs.gateKannada, e, ys, S.z0 - 2.35, 4.4, 0.55, 1, 0);
  kit.signQuad(signs.gatePesu, e, ys, zN + 1.25, 1.5, 0.375, 1, 0);
  kit.signQuad(signs.gatePesu, w, ys, S.z0 - 1.3, 1.9, 0.475, -1, 0);
  // LED screen on a steel truss between the leg and the opening, half way back under the beam: dark (March 2026 walk)
  const sx = 166.2, z0 = zN + leg + 0.05, z1 = P.low.z1 - 0.4, y0 = P.low.h + 0.25, y1 = under - 0.05;
  bx(kit, 'dark', sx - 0.1, y0, z0, sx + 0.1, y1, z1 - 0.32, BLACK);
  { const za = z0 + 0.06, zb = z1 - 0.38, ya = y0 + 0.05, yb = y1 - 0.05, nz = 6, ny = 6, seam = col('#15181b'); // cabinets of the screen, hair-line seams between them
    for (let i = 0; i < nz; i++) for (let k = 0; k < ny; k++) { const dz = (zb - za) / nz, dy = (yb - ya) / ny; bx(kit, 'dark', sx + 0.1, ya + k * dy + 0.006, za + i * dz + 0.006, sx + 0.125, ya + (k + 1) * dy - 0.006, za + (i + 1) * dz - 0.006, col('#2b3036').multiplyScalar(0.94 + ((i * 7 + k * 5) % 4) * 0.04)); }
    bx(kit, 'dark', sx + 0.095, ya, za, sx + 0.102, yb, zb, seam); }
  const b = kit.buf('metal', sx, z1);
  for (const [dx, dz] of [[-0.22, 0], [0.22, 0], [-0.22, -0.3], [0.22, -0.3]] as V2[]) b.box(sx + dx, (P.low.h + under) / 2, z1 + dz, 0.06, under - P.low.h, 0.06, 0, BLACK);
  for (let k = 0; k < 9; k++) { const y = P.low.h + 0.15 + k * 0.46; for (const s of [-0.22, 0.22]) { b.beam([sx + s, y, z1], [sx + s, y + 0.46, z1 - 0.3], 0.035, 0.035, BLACK); b.box(sx + s, y, z1 - 0.15, 0.035, 0.035, 0.3, 0, BLACK); } b.box(sx, y, z1, 0.44, 0.035, 0.035, 0, BLACK); }
}

// =================================================================================================== gate house (south pillar)
function gateHouse(kit: WorldKit, signs: SignUVs): void {
  const { x0, x1, pillar: S } = P, C = kit.collision, ceil = 3.05, xb = S.boxX, T = 0.3;
  // front: a 4.5 m box projecting 35 cm, pedestrian opening on the road side, barred window beside it
  const fz = (z: number) => z - S.z1; // metres from the mural wall, negative = north
  const front: Opening[] = [{ s0: -fz(-121.62), s1: -fz(-120.92), y0: 1.0, y1: 2.15 }, { s0: -fz(-123.38), s1: -fz(-121.95), y0: 0, y1: 2.65 }];
  const xf = xb - T / 2, fa: V2 = [xf, S.z1], fb: V2 = [xf, S.boxZ];
  front.forEach((o) => { if (o.s0 > o.s1) [o.s0, o.s1] = [o.s1, o.s0]; });
  wallWith(kit, 'white', fa, fb, 0, S.boxH, T, front, WHITE);
  bx(kit, 'white', x1 - 0.15, 3.05, S.boxZ, xb - T, S.boxH, S.z1, WHITE); // the box is solid above the passage
  bx(kit, 'concrete', x1 - 0.15, S.boxH, S.boxZ - 0.03, xb + 0.03, S.boxH + 0.05, S.z1, col('#c9c8c2'));
  // road-side wall: three tall slots (loopholes over the forecourt and the road)
  const slots: Opening[] = [1.25, 2.75, 4.25].map((s) => ({ s0: s - 0.27, s1: s + 0.27, y0: 0.8, y1: 2.45 }));
  const na: V2 = [x0, S.z0 + 0.12], nb: V2 = [xb - T, S.z0 + 0.12];
  wallWith(kit, 'white', na, [x1 - 0.15, na[1]], 0, ceil, 0.24, slots, WHITE);
  wallWith(kit, 'white', [x0, S.z0 + 0.27], [xb - T, S.z0 + 0.27], 0, ceil, 0.06, slots, LIME);
  collideWallWith(kit, [x0, S.z0 + 0.15], [nb[0], S.z0 + 0.15], 0, ceil, 0.3, slots, 'concrete', 'gatePillar');
  // campus side: a wide opening flush with the mural building
  const back: Opening[] = [{ s0: 0.5, s1: 2.85, y0: 0, y1: 2.65 }];
  wallWith(kit, 'white', [x0 + 0.12, S.z0], [x0 + 0.12, S.z1], 0, ceil, 0.24, back, WHITE);
  collideWallWith(kit, [x0 + 0.12, S.z0], [x0 + 0.12, S.z1], 0, ceil, 0.24, back, 'concrete', 'gatePillar');
  // passage: lime walls (office windows of the mural building on the south side), pale ceiling, stone floor, ID desk
  const zi = S.z1 - 0.12;
  const offs: Opening[] = [{ s0: 0.6, s1: 2.0, y0: 1.0, y1: 2.3 }, { s0: 2.7, s1: 4.1, y0: 1.0, y1: 2.3 }];
  wallWith(kit, 'white', [x0 + 0.24, zi], [xb - T, zi], 0, ceil, 0.06, offs, LIME);
  for (const o of offs) windowIn(kit, [x0 + 0.24 + o.s1, zi], [x0 + 0.24 + o.s0, zi], o.y0, o.y1, 0, { nx: 3, bars: 0, pane: false });
  bx(kit, 'white', x0 + 0.24, ceil - 0.03, S.z0 + 0.3, xb - T, ceil, zi, col('#d9dcc2'));
  bx(kit, 'granite', x0 - 0.1, 0.02, S.z0 + 0.3, xb - T, 0.06, zi, col('#a9a69e'));
  for (const x of [x0 + 1.7, x0 + 4.4]) { bx(kit, 'emissive', x - 0.55, ceil - 0.08, -122.3, x + 0.55, ceil - 0.05, -122.2, col('#ffffff')); }
  bx(kit, 'wood', 167.5, 0.72, S.z0 + 0.32, 168.75, 0.76, S.z0 + 0.92, col('#7a5a3c')); for (const [x, z] of [[167.55, S.z0 + 0.37], [168.7, S.z0 + 0.37], [167.55, S.z0 + 0.87], [168.7, S.z0 + 0.87]]) bx(kit, 'metal', x - 0.02, 0.06, z - 0.02, x + 0.02, 0.72, z + 0.02, STEEL);
  bx(kit, 'paint', 167.75, 0.76, S.z0 + 0.45, 168.05, 0.785, S.z0 + 0.7, col('#a03228')); bx(kit, 'paint', 168.2, 0.76, S.z0 + 0.42, 168.52, 0.8, S.z0 + 0.72, col('#e9e6da')); // register, visitor slips
  C.addPolygon(rectP(167.5, S.z0 + 0.3, 168.75, S.z0 + 0.92), 0.78, 'wood', 'prop');
  // front openings: the slatted steel door is shut, the window has bars; both are solid
  const dz0 = -123.38, dz1 = -121.95, xd = xb - T + 0.06;
  bx(kit, 'metal', xd - 0.03, 0.08, dz0 + 0.03, xd, 2.6, dz1 - 0.03, SHEET);
  for (let k = 0; k < 8; k++) bx(kit, 'metal', xd, 0.16 + k * 0.305, dz0 + 0.06, xd + 0.035, 0.38 + k * 0.305, dz1 - 0.06, STEEL);
  for (const z of [dz0 + 0.02, dz1 - 0.02]) bx(kit, 'metal', xd - 0.05, 0, z - 0.03, xd + 0.05, 2.65, z + 0.03, STEEL);
  bx(kit, 'metal', xd + 0.035, 1.05, dz0 + 0.16, xd + 0.08, 1.13, dz0 + 0.42, col('#9aa0a6')); // bolt
  windowIn(kit, [xf, -120.92], [xf, -121.62], 1.0, 2.15, 0, { nx: 2, bars: 5, glass: col('#1b2126') });
  bx(kit, 'white', xf - 0.16, 0.95, -121.68, xb + 0.05, 1.0, -120.86, OFF);
  collideWallWith(kit, fa, fb, 0, S.boxH, T, [], 'concrete', 'gatePillar');
  // plates, floodlight and camera on the box corner, rain-water pipe in the corner with the mural
  kit.signQuad(signs.gateEntry, xb + 0.03, 2.98, -122.55, 1.35, 0.28, 1, 0);
  kit.signQuad(signs.gateExit, x0 - 0.02, 2.86, -122.4, 0.55, 0.21, -1, 0);
  kit.box('metal', xb + 0.1, S.boxH + 0.12, S.boxZ + 0.2, 0.12, 0.26, 0.36, 0.35, BLACK); kit.box('emissive', xb + 0.165, S.boxH + 0.12, S.boxZ + 0.18, 0.01, 0.2, 0.28, 0.35, col('#ffffff'));
  kit.box('metal', xb + 0.03, 3.45, S.boxZ + 0.18, 0.2, 0.09, 0.09, -0.4, col('#d8d8d4'));
  kit.buf('paint', xb, S.z1).cylinder(xb + 0.08, 0, S.z1 - 0.1, 0.055, S.boxH - 0.15, 8, col('#8f9296'), false);
  kit.lampPoints.push(new THREE.Vector3(xb + 1.4, 4.2, S.boxZ - 0.6));
}

// =================================================================================================== guard room, planter, low building
function guardRoom(kit: WorldKit, signs: SignUVs): void {
  const { guard: R } = P, C = kit.collision, r = rng(311);
  const e: Opening[] = [{ s0: 0.75, s1: 1.4, y0: 1.0, y1: 2.15 }];
  // walls: plain towards the road, dark barred window at the front corner, steel door and window on the campus side
  bx(kit, 'white', R.x0 + 0.2, 0, R.z1 - 0.2, R.x1 - 0.2, R.h, R.z1, WHITE);
  wallWith(kit, 'white', [R.x1 - 0.1, R.z1], [R.x1 - 0.1, R.z0], 0, R.h, 0.2, e, WHITE);
  windowIn(kit, [R.x1 - 0.1, R.z1 - 1.4], [R.x1 - 0.1, R.z1 - 0.75], 1.0, 2.15, 0, { nx: 1, ny: 2, glass: col('#15191c') });
  const w: Opening[] = [{ s0: 0.5, s1: 1.4, y0: 0, y1: 2.1 }, { s0: 2.0, s1: 3.1, y0: 1.0, y1: 2.1 }];
  wallWith(kit, 'white', [R.x0 + 0.1, R.z0], [R.x0 + 0.1, R.z1], 0, R.h, 0.2, w, WHITE);
  bx(kit, 'metal', R.x0 + 0.08, 0.02, R.z0 + 0.5, R.x0 + 0.12, 2.1, R.z0 + 1.4, STEEL); bx(kit, 'metal', R.x0 + 0.04, 1.0, R.z0 + 1.22, R.x0 + 0.08, 1.06, R.z0 + 1.34, col('#a9adb0'));
  windowIn(kit, [R.x0 + 0.1, R.z0 + 2.0], [R.x0 + 0.1, R.z0 + 3.1], 1.0, 2.1, 0, { nx: 2, bars: 7, glass: col('#1d2429') });
  bx(kit, 'dark', R.x0 + 0.24, 0, R.z0 + 0.2, R.x1 - 0.24, R.h, R.z1 - 0.24, col('#14171a'));
  // roof planter: a white fascia 0.75 m high all round, standing out over the walls, planted to the brim
  const f = { x0: R.x0 - 0.2, x1: R.x1 + 0.9, z0: R.z0, z1: R.z1 + 0.55 }, y0 = R.h, y1 = R.h + 0.75, t = 0.14;
  bx(kit, 'white', f.x0, y0, f.z1 - t, f.x1, y1, f.z1, WHITE); bx(kit, 'white', f.x1 - t, y0, f.z0, f.x1, y1, f.z1 - t, WHITE);
  bx(kit, 'white', f.x0, y0, f.z0, f.x0 + t, y1, f.z1 - t, WHITE); bx(kit, 'white', f.x0 + t, y0, f.z0, f.x1 - t, y1, f.z0 + t, WHITE);
  bx(kit, 'white', f.x0 + 0.02, y0 - 0.02, f.z0, f.x1 - 0.02, y0 + 0.02, f.z1 - 0.02, SOFF);
  bx(kit, 'stone', f.x0 + t, y1 - 0.2, f.z0 + t, f.x1 - t, y1 - 0.12, f.z1 - t, col('#3d3226'));
  for (let i = 0; i < 26; i++) cycad(kit, f.x0 + 0.4 + r() * (f.x1 - f.x0 - 0.8), y1 - 0.14, f.z0 + 0.35 + r() * (f.z1 - f.z0 - 0.7), 0.55 + r() * 0.5);
  hangingPlants(kit, [f.x1, f.z1], [f.x1, f.z0], y1 + 0.05, 1.35, 5, (s) => s < 2.2 || s > 3.4);
  hangingPlants(kit, [f.x0 + 3.6, f.z1], [f.x1, f.z1], y1 + 0.05, 0.75, 6, (s) => s > 0.5);
  const id = C.addPolygon(rectP(R.x0, R.z0, R.x1, R.z1), y1, 'concrete', 'wall'); C.setLip(id, 1, 0, R.x0 + 0.3);
  C.addPolygon(rectP(f.x0, f.z0, f.x1, f.z1), y1 - y0, 'concrete', 'wall', y0);
studentWalk(kit, signs);
}

/**
 * The second way in for students, right of the vehicle gate (owner; GJB tour 0:06-0:10; satellite 2026: the pale strip behind the
 * curved planter): a granite footpath from the ring road along the low building to a doorway between it and the guard room,
 * two barred steel leaves under a white canopy. Shut and chained in the outbreak; what stands behind it can be seen.
 */
function studentWalk(kit: WorldKit, signs: SignUVs): void {
  const { guard: R, low: B } = P, C = kit.collision, r = rng(77), za = B.z1, zb = R.z0, xw = R.x0 + 0.1, H = 2.62, D: V2 = [za + 0.35, zb - 0.35], mid = (D[0] + D[1]) / 2;
  // floor: one smooth run through the doorway, big slabs with open joints outside
  bx(kit, 'granite', 163.35, 0.03, za, 169.0, 0.095, zb, col('#b3afa6'));
  bx(kit, 'granite', 169.0, 0.03, za, 180.6, 0.06, -137.65, col('#3b3a37'));
  for (let x = 169.08; x < 180.3; x += 0.9) for (const [z0, z1] of [[za + 0.04, -138.9], [-138.84, -137.69]] as V2[]) bx(kit, 'granite', x, 0.05, z0, x + 0.84, 0.095, z1, col('#bdbab1').multiplyScalar(0.9 + r() * 0.13));
  // doorway and canopy
  wallWith(kit, 'white', [xw, za], [xw, zb], 0, H, 0.2, [{ s0: D[0] - za, s1: D[1] - za, y0: 0, y1: 2.3 }], WHITE);
  bx(kit, 'white', R.x0 - 0.25, H, za - 0.02, 168.6, H + 0.34, zb + 0.02, WHITE); bx(kit, 'concrete', R.x0 - 0.29, H + 0.34, za - 0.02, 168.64, H + 0.39, zb + 0.02, col('#b9b8b2'));
  bx(kit, 'white', R.x0 - 0.1, H - 0.02, za, 168.5, H + 0.01, zb, SOFF);
  for (const x of [165.4, 167.4]) bx(kit, 'emissive', x - 0.5, H - 0.07, mid - 0.05, x + 0.5, H - 0.03, mid + 0.05, col('#ffffff'));
  kit.lampPoints.push(new THREE.Vector3(167.2, H - 0.3, mid));
  kit.signQuad(signs.studentEntry, 168.62, H + 0.17, mid, 1.45, 0.3, 1, 0); kit.signQuad(signs.gateExit, R.x0 - 0.27, H + 0.17, mid, 0.55, 0.21, -1, 0);
  // two leaves of square bars in a steel frame, a chain and padlock through them
  const b = kit.buf('metal', xw, mid), w = (D[1] - D[0]) / 2;
  for (const k of [0, 1]) {
    const z0 = D[0] + k * w + 0.02, z1 = z0 + w - 0.04;
    for (const z of [z0 + 0.03, z1 - 0.03]) b.box(xw, 1.17, z, 0.06, 2.2, 0.06, 0, STEEL);
    for (const y of [0.1, 0.95, 2.24]) b.box(xw, y, (z0 + z1) / 2, 0.05, 0.06, w - 0.1, 0, STEEL);
    b.box(xw, 0.52, (z0 + z1) / 2, 0.02, 0.8, w - 0.12, 0, SHEET);
    for (let i = 1; i < 7; i++) b.box(xw, 1.6, z0 + 0.03 + ((w - 0.1) * i) / 7, 0.025, 1.26, 0.025, 0, STEEL);
  }
  for (let i = 0; i < 7; i++) b.box(xw + 0.045, 1.08 - Math.sin((i / 6) * Math.PI) * 0.13, mid - 0.15 + i * 0.05, 0.02, 0.03, 0.045, 0, col('#9aa0a6'));
  kit.box('metal', xw + 0.06, 0.9, mid, 0.03, 0.075, 0.06, 0, col('#b08d3a'));
  // ID card reader on a post by the low building's wall, a bench for the guard opposite
  kit.box('metal', 165.9, 0.55, za + 0.2, 0.1, 1.1, 0.1, 0, col('#8d9296')); kit.box('dark', 165.95, 1.16, za + 0.2, 0.16, 0.24, 0.05, 0.2, BLACK); kit.box('emissive', 165.96, 1.18, za + 0.229, 0.1, 0.07, 0.005, 0.2, col('#3f8f5a'));
  C.addPolygon(rectP(R.x0 - 0.25, za, 168.6, zb), 0.36, 'concrete', 'wall', H);
  C.setLip(C.addSegment([xw, za], [xw, zb], 0.2, H, 'concrete', 'wall'), 1, 0);
}

/** Curved planter wall between the guard room and the ring road, with its straight back wall and the railed walk behind. */
const PLANTER: V2[] = [[169.0, -133.85], [171.6, -133.72], [174.2, -134.05], [176.6, -134.95], [178.2, -136.2], [179.0, -137.55]];
function planter(kit: WorldKit): void {
  const back = -137.55, r = rng(97), poly: V2[] = [...PLANTER, [169.0, back]];
  for (let i = 1; i < PLANTER.length; i++) {
    const a = PLANTER[i - 1], b = PLANTER[i], n = 3, bend = i > 1 && i < PLANTER.length - 1 ? 0.03 : 0.02;
    for (let k = 0; k < n; k++) {
      const f0 = k / n, f1 = (k + 1) / n, o = (f: number) => Math.sin(f * Math.PI) * bend * 2, L = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = (b[1] - a[1]) / L, nz = -(b[0] - a[0]) / L;
      const p = (f: number): V2 => [a[0] + (b[0] - a[0]) * f - nx * -o(f), a[1] + (b[1] - a[1]) * f - nz * o(f)];
      kit.segBox('white', p(f0), p(f1), 0, 1.0, 0.2, WHITE, 0, 0.03, 0.5);
    }
  }
  kit.segBox('white', [168.9, back], [179.05, back], 0, 1.3, 0.2, WHITE, 0, 0, 0.5);
  kit.buf('stone', 173, -135.6).flatPoly(poly, 0.78, col('#4a3b2b'), 1);
  kit.collision.addPolygon(poly, 0.95, 'concrete', 'planter');
  kit.collision.addSegment([168.9, back], [179.05, back], 0.2, 1.3, 'concrete', 'wall');
  // lime shrubs and crotons along the front, taller dark plants near the guard room, two temple trees
  for (let x = 170.2; x < 178.2; x += 0.62) {
    const front = zOn(x) - 0.45, depth = front - back;
    cycad(kit, x + (r() - 0.5) * 0.3, 0.76, front - r() * depth * 0.3, 0.6 + r() * 0.4, r() < 0.7 ? new THREE.Color(1.35, 1.45, 0.45) : undefined);
    if (depth > 1.2) cycad(kit, x + (r() - 0.5) * 0.4, 0.76, front - depth * (0.45 + r() * 0.45), (x < 173.5 ? 1.0 : 0.65) + r() * 0.45);
  }
  sapling(kit, 170.9, -135.9, 'frangipani', 0.72, false); sapling(kit, 174.9, -136.5, 'frangipani', 0.6, false);
  // steel railing on top of the back wall, over the students' footpath
  const rail = kit.buf('metal', 172, back);
  rail.box(173.9, 1.72, back, 9.7, 0.05, 0.05, 0, BLACK);
  for (let x = 169.1; x <= 178.8; x += 1.6) rail.box(x, 1.5, back, 0.04, 0.44, 0.04, 0, BLACK);
}
function zOn(x: number): number { for (let i = 1; i < PLANTER.length; i++) { const a = PLANTER[i - 1], b = PLANTER[i]; if (x <= b[0]) return a[1] + ((b[1] - a[1]) * (x - a[0])) / (b[0] - a[0]); } return PLANTER[PLANTER.length - 1][1]; }

function lowBuilding(kit: WorldKit, signs: SignUVs): void {
  const { low: B } = P, C = kit.collision, T = 0.25, WY = { y0: 0.95, y1: 2.2 };
  // south face: four dark windows in two pairs; campus face: two; a rounded-off white box with a sunk roof
  const S: Opening[] = [1.3, 3.8, 7.2, 8.8].map((s) => ({ s0: s, s1: s + 0.95, ...WY }));
  wallWith(kit, 'white', [B.x0, B.z1 - T / 2], [B.x1, B.z1 - T / 2], 0, B.h, T, S, WHITE);
  for (const o of S) windowIn(kit, [B.x0 + o.s0, B.z1 - 0.12], [B.x0 + o.s1, B.z1 - 0.12], o.y0, o.y1, 0, { nx: 2, bars: 6, glass: col('#171c20') });
  const W: Opening[] = [{ s0: 1.2, s1: 2.2, ...WY }, { s0: 3.9, s1: 4.9, ...WY }];
  wallWith(kit, 'white', [B.x0 + T / 2, B.z0 + T], [B.x0 + T / 2, B.z1 - T], 0, B.h, T, W, WHITE);
  for (const o of W) windowIn(kit, [B.x0 + 0.12, B.z0 + T + o.s0], [B.x0 + 0.12, B.z0 + T + o.s1], o.y0, o.y1, 0, { nx: 2, bars: 6, glass: col('#171c20') });
  bx(kit, 'white', B.x1 - T, 0, B.z0 + T, B.x1, B.h, B.z1 - T, WHITE); bx(kit, 'white', B.x0, 0, B.z0, B.x1, B.h, B.z0 + T, WHITE);
  bx(kit, 'dark', B.x0 + T + 0.06, 0, B.z0 + T + 0.02, B.x1 - T - 0.02, 3.3, B.z1 - T - 0.06, col('#14171a'));
  bx(kit, 'concrete', B.x0 + T, 3.3, B.z0 + T, B.x1 - T, 3.34, B.z1 - T, col('#8f8d87'));
  kit.signQuad(signs.guardBooth, 173.4, 3.28, B.z1 + 0.02, 0.8, 0.26, 0, 1);
  const id = C.addPolygon(rectP(B.x0, B.z0, B.x1, B.z1), B.h, 'concrete', 'wall'); C.setLip(id, 1, 0, B.x0 + 0.3);
  // stone trough with clipped bushes against the end wall, and the pale stone platform between it and the ring road
  bx(kit, 'granite', B.x1 + 0.05, 0, -145.4, B.x1 + 1.75, 0.6, -140.7, col('#a7a49c')); bx(kit, 'granite', B.x1 + 0.02, 0.6, -145.45, B.x1 + 1.8, 0.66, -140.65, col('#8b8983')); bx(kit, 'stone', B.x1 + 0.2, 0.66, -145.2, B.x1 + 1.6, 0.68, -140.9, col('#3d3226'));
  { const r = rng(41); for (let z = -145; z < -140.8; z += 0.42) for (const dx of [0.5, 1.2]) cycad(kit, B.x1 + dx + (r() - 0.5) * 0.2, 0.66, z, 0.7 + r() * 0.35); }
  sapling(kit, B.x1 + 1.0, -143.6, 'frangipani', 0.7, false);
  C.addPolygon(rectP(B.x1 + 0.05, -145.4, B.x1 + 1.75, -140.7), 0.66, 'concrete', 'planter');
  kit.buf('granite', 183, -139).flatPoly([[180.2, -138.4], [184.6, -136.0], [186.8, -140.0], [182.4, -142.4]], 0.16, col('#c9c6bd'), 1);
  for (const [a, b] of [[[180.2, -138.4], [184.6, -136.0]], [[184.6, -136.0], [186.8, -140.0]], [[182.4, -142.4], [180.2, -138.4]]] as [V2, V2][]) kit.segBox('granite', a, b, 0, 0.16, 0.2, col('#b7b4ab'));
}

// =================================================================================================== forecourt
/** Pale granite footway along the relief mural (big slabs with open joints, then one smooth run to the door), stone kerb. */
function forecourtWalk(kit: WorldKit): void {
  const r = rng(52), wall = (x: number) => -120.6 - Math.max(0, x - 184) * 0.0375, kerbZ = (x: number) => Math.min(wall(x) - 0.05, Math.max(-123.95 - Math.max(0, x - 170) * 0.03, -123.0 + (x - 200) * 0.24)), x0 = P.pillar.boxX, dark = col('#3b3a37');
  kit.buf('granite', 178, -122).flatPoly([[x0, kerbZ(x0)], [x0, -120.6], [184, -120.6], [205, wall(205)], [205, kerbZ(205)], [200, kerbZ(200)], [196.5, kerbZ(196.5)]], 0.075, dark, 1);
  bx(kit, 'granite', x0, 0.05, -123.9, 175.4, 0.1, -120.62, col('#bdbab1')); for (const x of [171.6, 173.5]) bx(kit, 'dark', x - 0.008, 0.1, -123.9, x + 0.008, 0.102, -120.62, col('#77746c'));
  for (let x = 175.55; x < 204; x += 0.86) { const c = col('#bdbab1').multiplyScalar(0.92 + r() * 0.12), z1 = -120.75 - Math.max(0, x - 184) * 0.0375 - r() * 0.12; bx(kit, 'granite', x, 0.05, kerbZ(x) + 0.12, x + 0.72, 0.1, z1, c); }
  for (let x = x0; x < 204.5; x += 1.02) kit.segBox('granite', [x, kerbZ(x)], [Math.min(205, x + 1.0), kerbZ(Math.min(205, x + 1))], 0, 0.17, 0.2, col('#a9a69e').multiplyScalar(0.93 + r() * 0.12));
  // interlocking-paver strip between the forecourt and the service road
  { const [a, e] = FORECOURT_STRIP, L = Math.hypot(e[0] - a[0], e[1] - a[1]), d: V2 = [(e[0] - a[0]) / L, (e[1] - a[1]) / L], w = 0.72, b = kit.buf('granite', 194, -131);
    const q = (s: number, o: number): V2 => [a[0] + d[0] * s - d[1] * o, a[1] + d[1] * s + d[0] * o];
    b.flatPoly([q(-0.1, -w - 0.06), q(L, -w - 0.06), q(L, w + 0.06), q(-0.1, w + 0.06)], 0.066, dark, 1);
    for (let s = 0; s < L - 0.5; s += 1.22) b.flatPoly([q(s, -w), q(s + 1.19, -w), q(s + 1.19, w), q(s, w)], 0.072, col('#b1aea5').multiplyScalar(0.88 + r() * 0.16), 1); }
  // beyond the painting the wall swings back along the service road to the first lane (satellite 2026), plain and lower
  { const pts: V2[] = [[212.7, -121.55], [215.0, -120.9], [216.9, -119.2], [219.6, -117.0]]; for (let i = 1; i < pts.length; i++) { kit.segBox('concrete', pts[i - 1], pts[i], 0, 3.1, 0.24, col('#c9c5ba')); kit.segBox('concrete', pts[i - 1], pts[i], 3.1, 3.2, 0.34, col('#dedbd2')); kit.collision.addSegment(pts[i - 1], pts[i], 0.24, 3.2, 'concrete', 'wall'); } }
  // twin-arm street lamp on the verge across the service road (satellite 2026)
  { const [x, z] = orrPoint(121, -16.2), n = ORR_NORMAL; kit.buf('metal', x, z).cylinder(x, 0, z, 0.11, 9.6, 8, col('#8b9094'), false); for (const s of [-1, 1]) { kit.buf('metal', x, z).beam([x, 9.4, z], [x + n[0] * s * 1.9, 9.95, z + n[1] * s * 1.9], 0.07, 0.07, col('#8b9094')); kit.box('metal', x + n[0] * s * 2.2, 9.98, z + n[1] * s * 2.2, 0.75, 0.09, 0.26, Math.atan2(-n[1], n[0]), col('#6d7277')); } kit.collision.addCircle(x, z, 0.14, 9, 'metal', 'prop'); }
  // steel channel the leaves run on, stop post in the middle
  bx(kit, 'metal', P.x - 0.07, 0.055, P.opening.z0, P.x + 0.07, 0.075, P.opening.z1, col('#5c6064'));
}

/**
 * Where the entry road starts (March 2026 walk 0:28-0:30): red and white barrier arms standing raised at both kerbs, the blue
 * speed board on its own post beside the south one, two rubber strips, and on the divider line the post with three signs that the
 * row of cones starts from (cones: dressing/outside.ts). All of it keeps 2 m off the last bus.
 */
function booms(kit: WorldKit, signs: SignUVs): void {
  const red = col('#b8281e'), white = col('#eceae4'), pole = col('#5b6268');
  for (const [x, z, h] of [[148.9, -124.3, 4.6], [150.6, -137.1, 4.8]]) {
    kit.box('paint', x, 0.5, z, 0.32, 1.0, 0.28, 0, red); kit.box('dark', x, 1.02, z, 0.36, 0.06, 0.32, 0, BLACK);
    for (let k = 0; k < 7; k++) kit.box('paint', x + 0.05 + k * 0.012, 0.95 + ((k + 0.5) * h) / 7, z, 0.07, h / 7, 0.09, 0, k % 2 ? white : red);
    kit.collision.addCircle(x, z, 0.2, 1.1, 'metal', 'prop');
  }
  { const [x, z] = [147.4, -123.7]; kit.box('metal', x, 1.55, z, 0.08, 3.1, 0.08, 0, pole); kit.box('metal', x + 0.05, 2.62, z, 0.03, 0.84, 1.64, 0, pole); kit.signQuad(signs.roadSigns[3], x + 0.07, 2.62, z, 1.6, 0.8, 1, 0, false); kit.collision.addCircle(x, z, 0.08, 3, 'metal', 'prop'); }
  // where the small road to the two-wheeler parking turns off: a blue board for those who come through the gate
  { const [x, z] = [149.75, -124.0]; kit.box('metal', x, 1.35, z, 0.07, 2.7, 0.07, 0, pole); kit.box('metal', x + 0.045, 2.25, z, 0.025, 0.9, 1.5, 0, pole); kit.signQuad(signs.bikeParking, x + 0.062, 2.25, z, 1.46, 0.86, 1, 0, false); kit.collision.addCircle(x, z, 0.08, 2.7, 'metal', 'prop'); }
  { const [x, z] = ENTRY_POST; kit.box('dark', x, 0.07, z, 0.7, 0.14, 0.7, 0, col('#2b2d30')); kit.box('metal', x, 1.35, z, 0.07, 2.6, 0.07, 0, pole);
    for (const [k, y, s] of [[0, 2.72, 0.82], [1, 2.02, 0.68], [2, 1.32, 0.68]]) { kit.signQuad(signs.roadSigns[k], x + 0.05, y, z, s, s, 1, 0); kit.box('metal', x + 0.035, y, z, 0.012, 0.12, s * 0.5, 0, pole); }
    kit.collision.addCircle(x, z, 0.2, 2.8, 'metal', 'prop'); }
  { const pts = [ENTRY_POST, ...ENTRY_CONES.slice(0, 8)], b = kit.buf('paint', 142, -132); // plastic chain, red and white by turns, sagging
    for (let i = 1; i < pts.length; i++) { const [p, q] = [pts[i - 1], pts[i]], at = (f: number): [number, number, number] => [p[0] + (q[0] - p[0]) * f, 0.74 - Math.sin(f * Math.PI) * 0.17, p[1] + (q[1] - p[1]) * f]; for (let k = 0; k < 8; k++) b.beam(at(k / 8), at((k + 1) / 8), 0.026, 0.026, k % 2 ? white : red); } }
  for (const x of [148.9, 145.6]) for (let z = -136.6; z < -125.4; z += 0.5) kit.box('dark', x, 0.085, z + 0.25, 0.34, 0.035, 0.47, 0, col(Math.round((z + 136.6) * 2) % 2 ? '#2a2a29' : '#4b4534'));
}

/** Folding lattice barriers in orange and maroon: drawn out in a line on the paver strip between the forecourt and the service road (March 2026 walk 0:20), two packed ones by the planter. */
function lattices(kit: WorldKit): void {
  const orange = col('#d08a1e'), maroon = col('#8c2f2a'), foot = (a: V2, dir: V2) => {
    const b = kit.buf('paint', a[0], a[1]), n: V2 = [-dir[1], dir[0]];
    b.box(a[0], 0.62, a[1], 0.09, 0.98, 0.09, 0, orange); b.cylinder(a[0], 1.1, a[1], 0.085, 0.09, 8, orange);
    for (const s of [-1, 1]) { const e: V2 = [a[0] + n[0] * s * 0.34, a[1] + n[1] * s * 0.34]; b.beam([a[0], 0.3, a[1]], [e[0], 0.09, e[1]], 0.06, 0.05, orange); b.box(e[0], 0.05, e[1], 0.08, 0.1, 0.08, 0, col('#2a2a29')); }
  };
  const drawn = (a: V2, e: V2) => {
    const L = Math.hypot(e[0] - a[0], e[1] - a[1]), d: V2 = [(e[0] - a[0]) / L, (e[1] - a[1]) / L], n = Math.round(L / 0.29), b = kit.buf('paint', a[0], a[1]);
    foot(a, d); foot(e, d);
    for (let i = 0; i < n; i++) for (const up of [0, 1]) { const p = (f: number): V2 => [a[0] + d[0] * L * f, a[1] + d[1] * L * f], q0 = p(i / n), q1 = p((i + 1) / n), o = up ? 0.018 : -0.018; b.beam([q0[0] - d[1] * o, up ? 0.26 : 0.98, q0[1] + d[0] * o], [q1[0] - d[1] * o, up ? 0.98 : 0.26, q1[1] + d[0] * o], 0.036, 0.016, (i + up) % 3 ? maroon : orange); }
    kit.collision.addSegment(a, e, 0.08, 1.05, 'metal', 'prop');
  };
  { const [a, e] = FORECOURT_STRIP, L = Math.hypot(e[0] - a[0], e[1] - a[1]), at = (s: number, o = 0): V2 => [a[0] + ((e[0] - a[0]) * s - (e[1] - a[1]) * o) / L, a[1] + ((e[1] - a[1]) * s + (e[0] - a[0]) * o) / L];
    for (const [s0, s1, o] of [[1.4, 5.0, 0], [6.7, 10.3, 0], [12.0, 15.4, -0.7]]) drawn(at(s0), at(s1, o)); }
  for (const [x, z] of [[171.9, -133.25], [180.6, -136.6]] as V2[]) { for (let k = 0; k < 5; k++) foot([x + k * 0.15, z - k * 0.07], [0.9, -0.43]); kit.collision.addSegment([x, z], [x + 0.62, z - 0.29], 0.5, 1.05, 'metal', 'prop'); }
}

// =================================================================================================== leaves
/**
 * Half a leaf of the main gate (2025 tour 0:09-0:14 shut, March 2026 walk 0:21 folded back): navy sheet steel in a grid of five rows
 * on castors. The real leaf is closed to the top; here the three upper rows are upright slats, so the people behind the gate can be seen.
 */
function sheetLeaf(len: number, notes: number): THREE.BufferGeometry {
  const g = new GeoBuffer({ color: true }), y0 = 0.12, rows = 5, dy = 0.452, h = y0 + rows * dy, n = 3, solid = 2, rail = col('#222a3a'), sheet = col('#2e384b');
  for (let k = 0; k <= rows; k++) g.box(0, y0 + k * dy, 0, len, k % rows ? 0.045 : 0.08, 0.06, 0, rail);
  for (let i = 0; i <= n; i++) g.box(-len / 2 + 0.03 + ((len - 0.06) * i) / n, (y0 + h) / 2, 0, i % n ? 0.045 : 0.06, h - y0, 0.062, 0, rail);
  g.box(0, y0 + (solid * dy) / 2, 0, len - 0.06, solid * dy, 0.016, 0, sheet);
  const bars = Math.round(len / 0.15); for (let i = 0; i < bars; i++) g.box(-len / 2 + ((i + 0.5) * len) / bars, y0 + ((solid + rows) / 2) * dy, 0, 0.022, (rows - solid) * dy, 0.03, 0, sheet);
  for (let i = 0; i <= n; i++) g.box(-len / 2 + 0.1 + ((len - 0.2) * i) / n, 0.05, 0, 0.1, 0.1, 0.05, 0, col('#8d9296'));
  if (notes) for (const [x, y] of [[-0.35, 0.84], [0.42, 0.7]]) for (const s of [-1, 1]) g.box(x, y, s * 0.014, 0.3, 0.21, 0.008, 0, col('#d9d7cf')); // notices
  return g.toGeometry();
}
function barLeaf(len: number): THREE.BufferGeometry {
  // the back gate's sliding leaf: dark horizontal slats on posts (2024 walk 23:49, 24:05)
  const pg = new GeoBuffer({ color: true }), slat = col('#40382f'), post = col('#2a2723');
  for (let k = 0; k < 11; k++) pg.box(0, 0.2 + k * 0.19, 0, len, 0.13, 0.035, 0, slat);
  for (let k = 0, n = Math.max(1, Math.round(len / 1.9)); k <= n; k++) pg.box(-len / 2 + 0.05 + ((len - 0.1) * k) / n, 1.12, 0.04, 0.08, 2.2, 0.06, 0, post);
  pg.box(0, 0.07, 0, len, 0.1, 0.09, 0, post);
  return pg.toGeometry();
}

/** Leaves fold in the middle, outwards, and end as a flat pack against the side walls of the portal: nothing stands in the open way. */
function foldLeaves(ux: number, uz: number, ox: number, oz: number, w: number): NonNullable<GateVisual['pose']> {
  const q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), side = Math.sign(uz * ox - ux * oz) || 1;
  return (panel, i, cur, base, shut) => {
    const s = i < 2 ? 1 : -1, inner = i === 1 || i === 2, t = cur * (Math.PI / 2 - 0.02), c = Math.cos(t), n = Math.sin(t) * (w / 2);
    const jamb = inner ? -w * 1.5 : -w / 2, along = (inner ? 1.5 : 0.5) * w * c + cur * (inner ? 0.17 : 0.07);
    panel.position.set(shut.x + ux * s * (jamb + along) + ox * n, shut.y, shut.z + uz * s * (jamb + along) + oz * n);
    panel.quaternion.copy(base).premultiply(q.setFromAxisAngle(up, side * s * (inner ? -t : t)));
  };
}

function leaves(kit: WorldKit, gates: Map<string, GateVisual>): void {
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.4, roughness: 0.5 });
  for (const gate of GATES) {
    const panels: THREE.Object3D[] = [], prismIds: number[] = [], closedPos: THREE.Vector3[] = [], openOffsets: THREE.Vector3[] = [];
    const dx = gate.b[0] - gate.a[0], dz = gate.b[1] - gate.a[1], len = Math.hypot(dx, dz), ux = dx / len, uz = dz / len, rot = Math.atan2(-dz, dx);
    // outward normal of the gate line (away from the player spawn): the leaf tops are campus boundary (setLip)
    const flip = (PLAYER_SPAWN[0] - gate.a[0]) * -uz + (PLAYER_SPAWN[1] - gate.a[1]) * ux > 0 ? -1 : 1, outX = -uz * flip, outZ = ux * flip;
    ([[0, len / 2], [len / 2, len]] as V2[]).forEach(([t0, t1], k) => {
      const l = t1 - t0, tm = (t0 + t1) / 2;
      // the main gate's leaves are two hinged halves each (order: a's outer, a's inner, b's inner, b's outer)
      for (const c of gate.id === 'main' ? [tm - l / 4, tm + l / 4] : [tm]) {
        const w = gate.id === 'main' ? l / 2 : l, mesh = new THREE.Mesh(gate.id === 'main' ? sheetLeaf(w - 0.03, panels.length % 3) : barLeaf(w - 0.05), mat);
        const pos = new THREE.Vector3(gate.a[0] + ux * c, 0, gate.a[1] + uz * c);
        mesh.position.copy(pos);
        mesh.rotation.y = rot;
        mesh.castShadow = true; mesh.receiveShadow = true;
        mesh.name = `gate:${gate.id}:${panels.length}`;
        kit.group.add(mesh);
        panels.push(mesh);
        closedPos.push(pos.clone());
      }
      const id = kit.collision.addSegment([gate.a[0] + ux * t0, gate.a[1] + uz * t0], [gate.a[0] + ux * t1, gate.a[1] + uz * t1], 0.5, 2.4, 'metal', `gate:${gate.id}`);
      kit.collision.setLip(id, outX, outZ);
      prismIds.push(id);
      // per-leaf slide direction: first leaf toward a, second toward b
      const s = k === 0 ? -1 : 1;
      openOffsets.push(new THREE.Vector3(ux * s * l, 0, uz * s * l));
    });
    gates.set(gate.id, { panels, prismIds, closedPos, openOffset: new THREE.Vector3(ux, 0, uz), openOffsets, pose: gate.id === 'main' ? foldLeaves(ux, uz, outX, outZ, len / 4) : undefined });
  }
}

// =================================================================================================== mural building
export function buildMurals(kit: WorldKit): void {
  const adm = BUILDINGS.find((b) => b.id === 'admission');
  if (!adm) return;
  const { tex, outer, inner } = muralTexture(), b = new GeoBuffer();
  const quad = (uv: [number, number, number, number], p: V2, q: V2, y0: number, y1: number, nx: number, nz: number) => { // p = the viewer's left end
    const [u0, v0, u1, v1] = uv;
    b.quad(b.vert(p[0], y0, p[1], nx, 0, nz, u0, v0), b.vert(q[0], y0, q[1], nx, 0, nz, u1, v0), b.vert(q[0], y1, q[1], nx, 0, nz, u1, v1), b.vert(p[0], y1, p[1], nx, 0, nz, u0, v1));
  };
  // outer wall: from the gate house to the end of the wing (admission block to x 184, wing 184–199.8), ground to coping
  const xg = P.pillar.boxX, xm = 184, x1 = xg + MURAL_W;
  const zAt = (x: number) => (x <= xm ? -120.55 - ((x - 156.2) / 27.8) * 0.05 : -120.6 - ((x - 184) / 16) * 0.6) - 0.04;
  const um = outer[0] + ((outer[2] - outer[0]) * (x1 - xm)) / MURAL_W;
  quad([outer[0], outer[1], um, outer[3]], [x1, zAt(x1)], [xm, zAt(xm + 0.01)], 0.02, MURAL_H, -0.0375, -1);
  quad([um, outer[1], outer[2], outer[3]], [xm, zAt(xm)], [xg, zAt(xg)], 0.02, MURAL_H, 0, -1);
  // tower: west face, and the field of tiles carried round over the hall front between the corner and the gate house
  quad(inner, [156.17, -120.5], [156.17, -120.5 + INNER_W], 0.02, INNER_H, -1, 0);
  kit.box('concrete', 156.18, 5.52, (-120.5 + INNER_W - 106.6) / 2, 0.06, 11.04, 13.9 - INNER_W, 0, col('#8d8a83'), 0.5); // unpainted block wall behind the tower
  { const v = (y: number) => inner[1] + ((inner[3] - inner[1]) * y) / INNER_H, u = inner[0] + (inner[2] - inner[0]) * 0.52; quad([inner[0], v(8.2), u, v(INNER_H)], [163.55, -120.56], [156.17, -120.53], 3.55, INNER_H, 0, -1); quad([inner[0], v(9.4), inner[0] + 0.05, v(INNER_H)], [158.15, -120.55], [156.17, -120.53], 0.02, 3.56, 0, -1); }
  const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.88, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const mesh = new THREE.Mesh(b.toGeometry(), mat); mesh.name = 'gate:murals'; mesh.receiveShadow = true; mesh.matrixAutoUpdate = false; mesh.updateMatrix(); kit.group.add(mesh);
  // windows in the painting: deep dark frames standing out of the wall
  const dk = col('#1f2b2a');
  const win = (p: V2, q: V2, y0: number, y1: number, nx: number, nz: number) => {
    const L = Math.hypot(q[0] - p[0], q[1] - p[1]), ux = (q[0] - p[0]) / L, uz = (q[1] - p[1]) / L, off = (k: number): [V2, V2] => [[p[0] + nx * k, p[1] + nz * k], [q[0] + nx * k, q[1] + nz * k]];
    const [a, e] = off(0.1);
    kit.segBox('metal', a, e, y1, y1 + 0.09, 0.24, dk, 0, 0.18); kit.segBox('metal', a, e, y0 - 0.09, y0, 0.26, dk, 0, 0.18);
    for (const [s0, s1] of [[-0.09, 0], [L, L + 0.09]]) kit.segBox('metal', [a[0] + ux * s0, a[1] + uz * s0], [a[0] + ux * s1, a[1] + uz * s1], y0, y1, 0.24, dk);
    const [g, h] = off(0.045); kit.segBox('glass', g, h, y0, y1, 0.01, col('#222c33'));
    const [m0, m1] = off(0.07); const c: V2 = [(m0[0] + m1[0]) / 2, (m0[1] + m1[1]) / 2]; kit.box('metal', c[0], (y0 + y1) / 2, c[1], 0.06, y1 - y0, 0.06, Math.atan2(-uz, ux), dk);
  };
  for (const d of [0.78, 2.9, 4.85, 6.8]) win([xg + d + 0.56, zAt(xg + d)], [xg + d - 0.56, zAt(xg + d)], 4.0, 5.0, 0, -1);
  for (const d of [2.9, 4.85, 6.8]) win([xg + d + 0.56, zAt(xg + d)], [xg + d - 0.56, zAt(xg + d)], 0.5, 1.5, 0, -1);
  for (const z of [-118.45, -113.95]) for (const y of [3.75, 8.35]) win([156.17, z - 0.95], [156.17, z + 0.95], y, y + 1.3, -1, 0);
  // relief cubes: scattered boxes in the wall's own colour, thicker towards the far end
  const r = rng(1020), fm = (d: number) => xg + d;
  for (let i = 0; i < 46; i++) {
    const s = 0.17 + r() * 0.17, x = fm(11.6 + r() * 8.8), y = 0.35 + r() * 1.7;
    kit.box('white', x, y, zAt(x) - s / 2 + 0.02, s * (0.9 + r() * 0.7), s, s * 1.15, (r() - 0.5) * 0.7, col('#c69a80').multiplyScalar(0.82 + r() * 0.26), 0.5);
  }
  // steel bird cut-outs on stalks beside the upper windows
  const mb = kit.buf('metal', 175, -121);
  for (let i = 0; i < 7; i++) { const x = fm(1.9 + r() * 5.2), y = 5.35 + r() * 0.5, z = zAt(x); mb.beam([x, y - 0.5, z], [x, y, z - 0.32], 0.025, 0.025, dk); for (const s of [-1, 1]) mb.beam([x, y, z - 0.32], [x + s * 0.34, y + 0.2, z - 0.4], 0.09, 0.015, dk); }
}
