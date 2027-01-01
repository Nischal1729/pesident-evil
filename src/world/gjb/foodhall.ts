/**
 * The food hall: the long room on the ground floor of the Golden Jubilee Block behind the garden glazing, under the Assessment
 * Centre. Plan: GJB_FOOD in layout.ts. You come in from the meeting rooms in the north (gjb/meetings.ts) or through the steel door in the south.
 *  - an aisle under square rings of light from door to door; west of it tables under a fat round duct and a row of granite piers
 *    with lamps (up and down) in front of a white parapet with orange benches and the dark of the podium behind it;
 *  - east of the aisle, between piers every 9 m: counter 2, the brick block with the wash room and the shut stair, the railed
 *    dining room with long oak tables along the garden glass, the queue, counter 1 with the cake cases, the store block.
 *  - at the north end, east of PESU 52, the hall is narrower: tables in the west, a second railed dining room along the garden glass.
 * Sources: 2026 walk mrdbe_SmHnHHxbpaE 16:24–17:28 (south door northwards on the right, back along the same side), 2024 walk
 * gjbx_ZyeLAVjgiYk 18:03–18:36 (looking south) and 26:44–26:48 (through the meeting rooms' door: pier, railed room and counter on the left, tables on the right), 2026 walk gjbx_cFQAKKwyeWY
 * 11:16–11:36 (counter 1, queue, railed room), 2025 tour.mp4 16:30–16:46 (through the garden glass).
 * Ours: where the glass doors are, the staff passages wide enough to fight through, the link down to the south dining room.
 */
import * as THREE from 'three';
import { GeoBuffer } from '../buildings';
import { col, type WorldKit } from '../kit';
import { GJB_EAST, GJB_FOOD as H, GJB_G, GJB_L1, GJB_LOBBY, type V2 } from '../layout';
import type { SignUVs } from '../signs';
import { darkGlass, fx } from './eastglass';
import { COLONNADE, FACE } from './faceKit';
import { leafGear, pieceAt, pieceTurned } from '../dressing/furniture';
import { chair, darkFan, jali, K, obox, perfMesh, plates, pose, pot, range, rib, ribbed, ring, sconce, table, TOP_BROWN, TOP_OAK, TOP_PALE, washMesh } from './foodkit';
import { C, wall } from './rooms';
import { pipe } from './seats';
import { GroupKit, rect } from './util';

const F = H.floor, TOP = H.soffit, X0 = H.x0, Z0 = H.z0, Z1 = H.z1, [AW, AE] = H.aisle, T = H.pier / 2;
/** top of the brick, of the granite, height of the rings, of the pipe grid */
const BRICK_TOP = F + 3.72, GRAN_TOP = F + 3.5, RING_Y = F + 3.42, GRID_Y = F + 3.86;
const BRICK = col('#784734'), BRICK_N = col('#844c38'), BASE = col('#55585a'), GRAN = col('#a5a196'), DECK = col('#5b656f'), BEAM = col('#343b43'), PIPE = col('#17191c'), SPRINK = col('#7d2024'), VOID = col('#23282d'), FLOOR = col('#7d7a73');
/** the glass over the courts runs down to this z; top of the parapet before it */
const ZG = H.court, SILL = F + 1.04;
const pierE = Array.from({ length: H.east.n }, (_, i) => H.east.z0 + i * H.east.dz), pierW = Array.from({ length: H.west.n }, (_, i) => H.west.z0 + i * H.west.dz);

/** Stretches of the garden glazing with a room behind them [z north, z south]; elsewhere it stays the dark glass of the face. */
export const FOOD_GLASS: V2[] = [[Z0, H.block2[0]], [H.block2[1], H.block1[0]]];
const NO = H.north, XW = NO.x0;
const GX = (z: number): number => fx(z);

export function buildFoodHall(kit: WorldKit, signs: SignUVs): void {
  const g = new GroupKit(kit), wash = new GeoBuffer(), perf = new GeoBuffer({ color: true });
  shell(kit, g);
  north(kit, g, wash);
  glazing(kit, g);
  piers(kit, g, wash);
  overhead(kit, g);
  westSide(kit, g);
  tables(kit);
  eastSide(kit, g, signs, wash, perf);
  link(kit, g, signs, wash);
  const far = darkGlass(kit, 'gk:farFood', [...FOOD_GLASS.map(([a, b]): [V2, V2, number, number] => [[GX(b), b], [GX(a), a], F, TOP]), [[X0 + 0.06, ZG], [X0 + 0.06, Z0], F, TOP], [[GX(Z0), Z0], [GX(NO.zE), NO.zE], F, TOP]]);
  const lod = g.build('interior:gjb_food', [74, -48], 1e9, far, (cam) => {
    if (cam.y < -1 || cam.y > 13) return false;
    if (cam.x > GX(cam.z) - 0.3) return cam.x < 118 && cam.z > -104 && cam.z < -4; // on the walkway, the lawn and the garden
    return cam.y < TOP && cam.y > F - 0.5 && cam.x > X0 - 0.3 && cam.z > -107 && cam.z < 8; // the hall, the meeting rooms' aisle, the south dining room
  });
  (lod.levels[0].object as THREE.Group).add(washMesh(wash), perfMesh(perf));
}

// ------------------------------------------------------------------------------------------------ walls, floor, ceiling
/** Brick wall block with a dark granite base and the dark band over it; solid up to the slab. */
function brick(g: GroupKit, xa: number, za: number, xb: number, zb: number, o: { top?: number; y0?: number; base?: boolean; solid?: boolean } = {}): void {
  const kit = g.kit, top = o.top ?? BRICK_TOP, y0 = o.y0 ?? F, x = (xa + xb) / 2, z = (za + zb) / 2, w = xb - xa, d = zb - za;
  g.box('brick', x, (y0 + top) / 2, z, w, top - y0, d, 0, BRICK);
  if (o.base !== false) kit.box('granite', x, F + 0.2, z, w + 0.03, 0.4, d + 0.03, 0, BASE, 0.5);
  if (top >= BRICK_TOP) kit.box('paint', x, (top + TOP) / 2, z, w - 0.02, TOP - top, d - 0.02, 0, BEAM);
  if (o.solid !== false) kit.collision.addPolygon(rect(xa, za, xb, zb), (top >= BRICK_TOP ? TOP : top) - (o.base === false ? y0 : 0), 'concrete', 'wall', o.base === false ? y0 : 0);
}

function shell(kit: WorldKit, g: GroupKit): void {
  const c = kit.collision, [lx0, , lx1, lz1] = H.link, [sx, sz] = H.store, [d0, d1] = H.door, xe = (z: number) => GX(z) + 0.1;
  const plan: V2[] = [[X0 - 0.1, Z0], [xe(Z0), Z0], [xe(H.block1[0]), H.block1[0]], [AE, H.block1[0]], [AE, Z1 + 0.2], [sx - 0.1, Z1 + 0.2], [sx - 0.1, sz], [X0 - 0.1, sz]];
  kit.buf('dark', 72, -48).flatPoly(plan, TOP - 0.01, DECK, 2, true);
  g.fb('terrazzo').flatPoly([...plan.slice(0, 2), [xe(H.block1[0]), H.block1[0]], [AE, H.block1[0]], [AE, Z1], [sx - 0.1, Z1], [sx - 0.1, sz], [X0 - 0.1, sz]], F + 0.012, FLOOR, 0.5);
  // solid floor at the walkway's height, solid everything the hall leaves over of the two cores
  c.addPolygon([[59, Z0], [GX(Z0), Z0], [GX(Z1), Z1], [59, Z1]], F, 'concrete', 'floor'); c.addPolygon(rect(X0, Z0, 59, sz), GJB_G.slab, 'concrete', 'floor', F - GJB_G.slab); // (over the sports hall's gallery)
  // west: glass over the courts, a brick wall south of them
  c.addPolygon(rect(X0 - 0.06, Z0, X0 + 0.06, ZG), TOP - F, 'metal', 'glazing', F);
  c.addPolygon(rect(X0 - 0.1, ZG, X0 + 0.1, sz), TOP - F, 'concrete', 'wall', F); g.box('brick', X0, (F + BRICK_TOP) / 2, (ZG + sz) / 2, 0.2, BRICK_TOP - F, sz - ZG, 0, BRICK_N); kit.box('granite', X0 + 0.01, F + 0.2, (ZG + sz) / 2, 0.21, 0.4, sz - ZG, 0, BASE, 0.5); kit.box('paint', X0, (BRICK_TOP + TOP) / 2, (ZG + sz) / 2, 0.18, TOP - BRICK_TOP, sz - ZG, 0, BEAM);
  c.addPolygon([[lx1, Z1], [GX(Z1), Z1], [GX(-10), -10], [lx1, -10]], TOP, 'concrete', 'wall');
  c.addPolygon(rect(59, Z1, lx0, -10), TOP, 'concrete', 'wall');
  c.addPolygon([[AE, H.block1[0]], [GX(H.block1[0]) + 0.15, H.block1[0]], [GX(Z1) + 0.15, Z1], [AE, Z1]], TOP, 'concrete', 'wall');
  c.addPolygon([[AE + 2.9, H.block2[0]], [GX(H.block2[0]) + 0.15, H.block2[0]], [GX(H.block2[1]) + 0.15, H.block2[1]], [AE + 2.9, H.block2[1]]], TOP, 'concrete', 'wall');
  c.addPolygon(rect(59, sz, sx, Z1), TOP, 'concrete', 'wall'); c.addPolygon(rect(X0, sz, 59, sz + 0.3), TOP - F, 'concrete', 'wall', F);
  // south-west store, south wall with the steel door frame
  brick(g, X0, sz - 0.1, sx, sz + 0.1, { solid: false }); brick(g, sx - 0.2, sz, sx, Z1, { solid: false });
  for (const [a, b] of [[sx, d0], [d1, AE]]) brick(g, a, Z1, b, Z1 + 0.2);
  g.box('brick', (d0 + d1) / 2, (F + 2.72 + BRICK_TOP) / 2, Z1 + 0.1, d1 - d0, BRICK_TOP - F - 2.72, 0.2, 0, BRICK); kit.box('paint', (sx + AE) / 2, (BRICK_TOP + TOP) / 2, Z1 + 0.1, AE - sx, TOP - BRICK_TOP, 0.18, 0, BEAM);
  c.addPolygon(rect(d0, Z1, d1, Z1 + 0.2), TOP - F - 2.72, 'concrete', 'wall', F + 2.72);
  const ST = col('#4d565f');
  for (const x of [d0, d1]) kit.box('metal', x, F + 1.36, Z1 + 0.1, 0.14, 2.72, 0.34, 0, ST);
  kit.box('metal', (d0 + d1) / 2, F + 2.66, Z1 + 0.1, d1 - d0, 0.14, 0.34, 0, ST);
  for (const [x, s] of [[d0, -1], [d1, 1]]) kit.box('metal', x + s * 0.03, F + 1.3, Z1 + 0.86, 0.06, 2.5, 1.2, 0, ST), c.addPolygon(rect(x + s * 0.03 - 0.03, Z1 + 0.26, x + s * 0.03 + 0.03, Z1 + 1.46), 2.55, 'metal', 'door', F); // leaves, open into the link
  void lz1;
}

/** Brick wall of the hall's north side at z, seen from the south, from xa to xb; `door`: a gap in it up to 2.5 m. */
function northWall(kit: WorldKit, g: GroupKit, xa: number, xb: number, z: number, door?: V2): void {
  const h = 2.5, runs: V2[] = door ? [[xa, door[0]], [door[1], xb]] : [[xa, xb]];
  for (const [a, b] of runs) { g.box('brick', (a + b) / 2, (F + BRICK_TOP) / 2, z, b - a, BRICK_TOP - F, 0.1, 0, BRICK_N); kit.box('granite', (a + b) / 2, F + 0.2, z + 0.01, b - a, 0.4, 0.11, 0, BASE, 0.5); kit.collision.addPolygon(rect(a, z - 0.15, b, z + 0.06), TOP - F + 0.3, 'concrete', 'wall', F - 0.3); }
  if (door) { g.box('brick', (door[0] + door[1]) / 2, (F + h + BRICK_TOP) / 2, z, door[1] - door[0], BRICK_TOP - F - h, 0.1, 0, BRICK_N); kit.collision.addPolygon(rect(door[0], z - 0.15, door[1], z + 0.06), TOP - F - h, 'concrete', 'wall', F + h); }
  kit.box('paint', (xa + xb) / 2, (BRICK_TOP + TOP) / 2, z, xb - xa, TOP - BRICK_TOP, 0.09, 0, BEAM);
}

/**
 * The narrow north end beside the meeting rooms (owner: their aisle is short, its end wall has the glass door to the hall; ZyeL 26:44–26:48: right
 * behind the door a granite pier, the railed dining room and a counter on the left, tables on the right under the duct). Its length is a reading.
 */
function north(kit: WorldKit, g: GroupKit, wash: GeoBuffer): void {
  const c = kit.collision, { z0, zE } = NO, xe = (z: number) => GX(z) + 0.1, [d0, d1] = GJB_LOBBY.lounge.south, z = z0 + 0.05;
  northWall(kit, g, X0, XW, Z0 + 0.15); northWall(kit, g, XW, AE, z, [d0, d1]); northWall(kit, g, AE, xe(zE), zE - 0.05); brick(g, AE, z0, AE + 0.1, zE, { solid: false });
  brick(g, XW - 0.1, z0, XW, Z0 + 0.2, { solid: false });
  const plan: V2[] = [[XW - 0.05, z0], [AE + 0.05, z0], [AE + 0.05, zE], [xe(zE), zE], [xe(Z0), Z0], [XW - 0.05, Z0]];
  kit.buf('dark', 72, -80).flatPoly(plan, TOP - 0.01, DECK, 2, true); g.fb('terrazzo').flatPoly(plan, F + 0.012, FLOOR, 0.5);
  c.addPolygon([[59, z0 - 0.1], [GX(z0), z0 - 0.1], [GX(Z0), Z0], [59, Z0]], F, 'concrete', 'floor');
  c.addPolygon([[AE, z0 - 0.1], [GX(z0), z0 - 0.1], [GX(zE) + 0.12, zE], [AE, zE]], TOP, 'concrete', 'wall');
  // frameless glass door, both leaves pushed open into the hall, a black lock box on each
  for (const [x, s] of [[d0, 1], [d1, -1]]) {
    g.pane([x + s * 0.05, z + 0.06], [x + s * 0.05, z + 1.2], F + 0.02, F + 2.42); g.box('metal', x + s * 0.05, F + 1.15, z + 1.1, 0.07, 0.3, 0.2, 0, K.black); for (const o of [-0.055, 0.055]) g.b('metal').beam([x + s * 0.05 + o, F + 0.82, z + 1.08], [x + s * 0.05 + o, F + 1.48, z + 1.08], 0.026, 0.026, K.black);
    for (const y of [0.05, 2.4]) g.box('metal', x + s * 0.05, F + y, z + 0.63, 0.05, 0.08, 1.14, 0, K.inox);
  }
  g.box('metal', (d0 + d1) / 2, F + 2.47, z, d1 - d0, 0.06, 0.16, 0, K.black);
  // grey double door of the electrical room in the hall's old north wall, its plate
  const q = Z0 + 0.15, xd = 61.0; for (const s of [-1, 1]) g.box('paint', xd + s * 0.5, F + 1.08, q + 0.07, 0.97, 2.16, 0.05, 0, col('#7d8489')); g.box('paint', xd, F + 1.12, q + 0.055, 2.16, 2.26, 0.03, 0, col('#5d646a')); for (const s of [-1, 1]) leafGear(xd + s * 0.985, F + 0.01, q + 0.096, [0, 1], [-s, 0], 0.97, s > 0 ? 69 : 9, 2.14);
  // the garden glass: frames as all along the walkway (eastface.ts), the panes are this room's
  g.pane([GX(Z0), Z0], [GX(zE), zE], F + 0.04, TOP);
  // pier where the rail begins, one before the glass; the beam over them, pipes, sprinklers, duct
  const zp = H.east.z0 - H.east.dz, x1 = (q1: number) => GX(q1) - 0.1, B = g.b('paint');
  pier(kit, g, wash, H.east.x, zp, [[-1, 0], [0, 1], [0, -1]]); pier(kit, g, wash, GX(zp) - 1.2, zp, [[-1, 0], [0, 1]]);
  kit.box('dark', (XW + x1(zp)) / 2, TOP - 0.3, zp, x1(zp) - XW, 0.58, 0.42, 0, BEAM); kit.box('dark', H.east.x, TOP - 0.24, (zE + Z0) / 2, 0.42, 0.46, Z0 - zE, 0, BEAM);
  for (let y = Z0 - 1.15; y > z0 + 0.3; y -= 2.25) { const b = y < zE ? AE : x1(y); B.box((XW + b) / 2, GRID_Y + 0.08, y, b - XW, 0.05, 0.05, 0, PIPE); }
  for (const x of [65.2, 69.1, 71.3]) B.box(x, GRID_Y, (z0 + Z0) / 2, 0.05, 0.05, Z0 - z0, 0, PIPE); for (const x of [74.6, 77.0, 79.4]) B.box(x, GRID_Y, (zE + Z0) / 2, 0.05, 0.05, Z0 - zE, 0, PIPE);
  B.box(70.2, GRID_Y + 0.24, (z0 + Z0) / 2, 0.055, 0.055, Z0 - z0, 0, SPRINK); for (const y of [Z0 - 1.9, Z0 - 6.4, Z0 - 10.9]) B.box((XW + x1(y)) / 2, GRID_Y + 0.24, y, x1(y) - XW, 0.035, 0.035, 0, SPRINK);
  B.box(71.75, GRID_Y + 0.12, (z0 + Z0) / 2, 0.34, 0.08, Z0 - z0, 0, col('#4a5056'));
  for (const y of [Z0 - 1.5, Z0 - 6, Z0 - 10.5]) for (const k of [0, 1, 2]) g.box('paint', 66.7 + Math.cos(0.55 - k * 0.1) * 0.515, F + 3.62 + Math.sin(0.55 - k * 0.1) * 0.515, y, 0.03, 0.022, 0.9, 0, K.black);
  // light: rings over the aisle, the tables and the railed room
  for (const y of [-77.0, -81.5, -86.0]) { ring(g, 69.95, RING_Y, y, 2.3, TOP); ring(g, 65.2, RING_Y, y, 2.3, TOP, y === -81.5); } for (const y of [-79.2, -87.2]) for (const x of [75.4, 79.7]) ring(g, x, RING_Y, y, 2.3, TOP, y < -80 && x > 78, y < -80 && x > 78 ? 0.28 : 0);
  for (const y of [-81.3, -85.4]) darkFan(g, 77.4, F + 3.55, y, y, TOP);
  for (const [x, y] of [[69.95, -79.2], [69.95, -87.5], [65.2, -83.5], [77.6, -79.0], [77.6, -86.8]]) kit.lampPoints.push(new THREE.Vector3(x, F + 3.3, y));
  // beside the door a panel with framed prints (ZyeL 26:46), screens under the duct
  const xa = d1 + 0.62; pieceAt('panel_art~1.1~2.15', xa, F + 0.012, z + 0.95, Math.PI / 2); c.addPolygon(rect(xa - 0.08, z + 0.38, xa + 0.08, z + 1.52), 2.15, 'metal', 'prop', F);
  for (const y of [-86.9, -79.6]) { const h = F + 2.98; pieceAt(`tv_hung~${+(TOP - h).toFixed(2)}`, XW + 0.32, h, y, Math.PI / 2, undefined, false); }
  // tables along the brick in the west, the railed room with two ways in
  for (const y of [-89.0, -87.2, -83.4, -81.6, -79.8, -78.0]) row(kit, 65.3, y, 1.9, 0.8, 2, TOP_BROWN, 0.3);
  const xr = H.east.x; for (const [a, b] of [[[xr, zE], [xr, -87.1]], [[xr, -84.7], [xr, zp - T]], [[xr, zp + T], [xr, -79.2]], [[xr, -76.8], [xr, -76.5]], [[xr, -76.5], [79.9, -76.5]]] as [V2, V2][]) { jali(g, a, b, F); c.addSegment(a, b, 0.07, 1.05, 'metal', 'prop', F); }
  for (const y of [-88.0, -85.9, -81.9, -79.8, -77.9]) for (const x of [75.6, 79.6]) row(kit, x, y, 2.8, 0.8, 4, TOP_OAK, 0.34);
}

/** Lower storey of the colonnade's glazing from the lounge to where the stair outside has closed it: clear where a room lies behind. */
function glazing(kit: WorldKit, g: GroupKit): void {
  const zn = Z0, zs = GJB_EAST.upper0, P = (z: number, o = 0): V2 => [GX(z) + o, z];
  // the same joints as in the closed part above (eastface.ts `cells`, faceKit.ts `curtain`), measured northwards from zs
  const L = Math.hypot(GX(zs) - GX(zn), zs - zn), joints: [number, string][] = []; let sum = 0;
  for (let i = 0; sum < L - 0.3; i++) { const [k, w] = COLONNADE[i % COLONNADE.length]; joints.push([sum, k]); sum += w; }
  const zAt = (s: number) => zs - ((zs - zn) * s) / sum, clear = (z: number) => FOOD_GLASS.some(([a, b]) => z > a && z < b), door = (z: number) => H.glassDoors.some(([a, b]) => z > a && z < b);
  const post = (z: number) => kit.segBox('metal', P(z - 0.03), P(z + 0.03), F, TOP, 0.12, FACE.FRAME);
  joints.forEach(([s, kind], i) => {
    const b = zAt(s), a = zAt(joints[i + 1]?.[0] ?? sum), m = (a + b) / 2;
    if (!door(b)) post(b);
    for (const [qa, qb] of cut(a, b)) {
      const q = (qa + qb) / 2, y0 = door(q) ? F + 2.6 : F;
      if (!clear(q)) { kit.segBox('glass', P(qb, -0.1), P(qa, -0.1), y0, TOP, 0.04, FACE.GLASS_DK); if (kind === 'p') kit.segBox('paint', P(qb, -0.04), P(qa, -0.04), y0, TOP, 0.05, FACE.PANEL_DK); continue; }
      if (kind === 'p') kit.segBox('paint', P(qb), P(qa), y0, TOP, 0.07, FACE.PANEL_DK); else g.pane(P(qb), P(qa), y0 + 0.04, TOP);
    }
    // every second bay has two transoms in its middle panes
    if (clear(m) && !door(m) && kind === 'g' && Math.floor(i / 6) % 2 === 0 && (i % 6 === 1 || i % 6 === 2)) for (const y of [F + 2.15, F + 3.05]) kit.segBox('metal', P(b), P(a), y - 0.03, y + 0.03, 0.09, FACE.FRAME);
  });
  function cut(a: number, b: number): V2[] { // split at the edges of the doors and of the clear stretches
    const at = [...H.glassDoors.flat(), ...FOOD_GLASS.flat()].filter((z) => z > a + 0.02 && z < b - 0.02).sort((p, q) => p - q), out: V2[] = []; let z = a;
    for (const q of at) { out.push([z, q]); z = q; } out.push([z, b]); return out;
  }
  for (const y of [F + 0.05, TOP - 0.06]) for (const [a, b] of y < 2 ? gaps(zn, zs) : [[zn, zs] as V2]) kit.segBox('metal', P(b), P(a), y - 0.05, y + 0.05, 0.13, FACE.FRAME);
  function gaps(a: number, b: number): V2[] { const out: V2[] = []; let z = a; for (const [p, q] of H.glassDoors) { out.push([z, p]); z = q; } out.push([z, b]); return out; }
  for (const [a, b] of gaps(zn, zs)) kit.collision.addPolygon([P(a, -0.12), P(a, 0.12), P(b, 0.12), P(b, -0.12)], TOP - F + 0.1, 'metal', 'glazing', F - 0.1);
  for (const [a, b] of H.glassDoors) { // head, jambs, leaves pushed open onto the walkway
    kit.collision.addPolygon([P(a, -0.12), P(a, 0.12), P(b, 0.12), P(b, -0.12)], TOP - F - 2.6, 'metal', 'glazing', F + 2.6);
    kit.segBox('metal', P(b), P(a), F + 2.55, F + 2.65, 0.14, FACE.FRAME); post(a); post(b);
    for (const [z, s] of [[a, 1], [b, -1]]) {
      const x = GX(z) + 0.08, w = (b - a) / 2 - 0.05, zz = z + s * 0.06;
      g.pane([x, zz], [x + w, zz], F + 0.06, F + 2.5); for (const y of [0.05, 2.5]) kit.box('metal', x + w / 2, F + y, zz, w, 0.07, 0.05, 0, FACE.FRAME);
      for (const q of [0.02, w - 0.02]) kit.box('metal', x + q, F + 1.27, zz, 0.05, 2.5, 0.05, 0, FACE.FRAME); g.box('metal', x + w - 0.14, F + 1.1, zz + s * 0.05, 0.03, 0.5, 0.03, 0, K.inox);
    }
    kit.box('dark', GX(a) - 0.9, F + 0.018, (a + b) / 2, 1.3, 0.02, b - a - 0.1, 0, col('#33312f'));
  }
}

// ------------------------------------------------------------------------------------------------ piers
/** Granite pier: smooth up to 2.35 m, fluted above, then the bare dark column; lamps on the faces [nx, nz]. */
function pier(kit: WorldKit, g: GroupKit, wash: GeoBuffer, x: number, z: number, faces: V2[], lit = true): void {
  const w = H.pier;
  g.box('pebble', x, F + 1.18, z, w + 0.008, 2.36, w + 0.008, 0, GRAN); // (a hair before the brick it stands in)
  g.box('pebble', x, (F + 2.36 + GRAN_TOP) / 2, z, w - 0.03, GRAN_TOP - F - 2.36, w - 0.03, 0, col('#77746c'));
  kit.box('paint', x, (GRAN_TOP + TOP) / 2, z, w - 0.06, TOP - GRAN_TOP, w - 0.06, 0, BEAM);
  for (let i = 0; i < 16; i++) for (const s of [-1, 1]) { const o = ((i + 0.5) / 16 - 0.5) * (w - 0.02), e = w / 2 - 0.015; rib(g.b('pebble'), x + o, z + s * e, 0, s, 0.034, 0.014, F + 2.36, F + 3.5, GRAN); rib(g.b('pebble'), x + s * e, z + o, s, 0, 0.034, 0.014, F + 2.36, F + 3.5, GRAN); }
  kit.collision.addPolygon(rect(x - T, z - T, x + T, z + T), TOP, 'concrete', 'wall');
  for (const [nx, nz] of faces) sconce(g, wash, x + nx * (w / 2 + 0.008), F + 2.62, z + nz * (w / 2 + 0.008), nx, nz, lit && Math.abs(Math.sin(x * 3.1 + z * 1.7 + nx)) > 0.16);
}

function piers(kit: WorldKit, g: GroupKit, wash: GeoBuffer): void {
  for (const z of pierE) pier(kit, g, wash, H.east.x, z, [[-1, 0], [0, 1], [0, -1]]);
  for (const z of pierW) pier(kit, g, wash, H.west.x, z, [[1, 0], [0, 1]]);
  for (const z of pierE) { if (z > H.block2[0] - 1 && z < H.block2[1] - 0.5) continue; pier(kit, g, wash, GX(z) - 1.2, z, [[-1, 0], [0, 1]]); } // along the glass
}

// ------------------------------------------------------------------------------------------------ ceiling services, light
function overhead(kit: WorldKit, g: GroupKit): void {
  const B = g.b('paint'), D = g.b('paint'), zc = (Z0 + Z1) / 2, [sx, sz] = H.store;
  const room = (z: number) => (z > H.block2[0] && z < H.block2[1]) || z > H.block1[0] ? AE : GX(z) - 0.1, west = (z: number) => (z > sz ? sx : X0);
  // downstand beams on the piers, pipe grid, red sprinkler mains, cable tray along the aisle
  for (const z of pierE) kit.box('dark', (west(z) + room(z)) / 2, TOP - 0.3, z, room(z) - west(z), 0.58, 0.42, 0, BEAM);
  for (const x of [H.west.x, H.east.x]) kit.box('dark', x, TOP - 0.24, (Z0 + sz) / 2, 0.42, 0.46, sz - Z0, 0, BEAM);
  for (let z = Z0 + 1.1; z < Z1; z += 2.25) { const a = west(z), b = room(z); B.box((a + b) / 2, GRID_Y + 0.08, z, b - a, 0.05, 0.05, 0, PIPE); }
  for (const x of [53.0, 55.4, 57.8, 60.2, 62.6, 65.2, 69.1, 71.3]) B.box(x, GRID_Y, ((Z0 + sz) / 2), 0.05, 0.05, sz - Z0, 0, PIPE);
  for (const x of [74.6, 77.0, 79.4, 81.8]) for (const [a, b] of [[Z0, H.block2[0]], [H.block2[1], H.block1[0]]]) B.box(x, GRID_Y, (a + b) / 2, 0.05, 0.05, b - a, 0, PIPE);
  for (const [x, z1] of [[70.2, Z1], [64.5, sz], [56.6, sz]]) D.box(x, GRID_Y + 0.24, (Z0 + z1) / 2, 0.055, 0.055, z1 - Z0, 0, SPRINK);
  for (let z = Z0 + 2.6; z < Z1; z += 4.5) D.box((west(z) + room(z)) / 2, GRID_Y + 0.24, z, room(z) - west(z), 0.035, 0.035, 0, SPRINK);
  B.box(71.75, GRID_Y + 0.12, zc, 0.34, 0.08, Z1 - Z0, 0, col('#4a5056'));
  // the duct: a fat tube with slot outlets towards the aisle, straps every 3 m
  duct(D, 66.7, F + 3.98, NO.z0 + 0.3, sz + 0.1, 0.52);
  for (let z = Z0 + 3; z < sz - 1; z += 4.5) { const a = 0.55; for (const k of [0, 1, 2]) g.box('paint', 66.7 + Math.cos(a - k * 0.1) * 0.515, F + 3.98 + Math.sin(a - k * 0.1) * 0.515 - 0.36, z, 0.03, 0.022, 0.9, 0, K.black); }
  // rings of light: one per half bay over the aisle and over the tables, two rows in the railed room, over the queue, behind the glass
  const at = (x: number, z: number, i: number) => { const q = Math.abs(Math.sin(x * 12.9 + z * 7.7)), dead = q < 0.17; ring(g, x, RING_Y, z, 2.3, TOP, dead, dead && i % 2 ? 0.28 : 0); };
  let i = 0;
  for (let z = -72.5; z < Z1 - 1.5; z += 4.5) at(69.95, z, i++);
  for (let z = -72.5; z < sz - 1; z += 4.5) { at(64.6, z, i++); at(58.6, z, i++); }
  for (const z of [-54.0, -49.5, -45.0, -40.9]) for (const x of [75.4, 80.6]) { at(x, z, i++); if (z < -44) darkFan(g, x, F + 3.55, z, z, TOP); }
  at(81.8, -71.0, i++); at(83.6, -34.5, i++);
  const V = (x: number, z: number, y = F + 3.3) => kit.lampPoints.push(new THREE.Vector3(x, y, z));
  for (let z = -72.5; z < Z1; z += 9) { V(69.95, z); if (z + 4.5 < sz) { V(64.0, z + 4.5); V(57.0, z + 2); } }
  for (const [x, z] of [[78.0, -52.2], [78.0, -45.5], [81.0, -40.6], [81.8, -70.2], [83.0, -34.4]]) V(x, z);
}
/** Round duct along z with a flat of shade under it. */
function duct(B: GeoBuffer, x: number, y: number, z0: number, z1: number, r: number): void {
  const n = 14, c = col('#717980');
  const tube = (a: number, b: number, q: number, t: THREE.Color) => {
    const ids = Array.from({ length: n + 1 }, (_, i) => { const w = (i / n) * Math.PI * 2, s = Math.sin(w), k = Math.cos(w); return [B.vert(x + k * q, y + s * q, a, k, s, 0, i / n, 0, t), B.vert(x + k * q, y + s * q, b, k, s, 0, i / n, b - a, t)]; });
    for (let i = 0; i < n; i++) B.quad(ids[i][0], ids[i + 1][0], ids[i + 1][1], ids[i][1]);
  };
  tube(z0, z1, r, c); for (let z = z0 + 1.2; z < z1; z += 3) tube(z, z + 0.05, r + 0.025, col('#80878d'));
  for (const [z, s] of [[z0, -1], [z1, 1]]) { const m = B.vert(x, y, z, 0, 0, s, 0, 0, c), e = Array.from({ length: n + 1 }, (_, i) => B.vert(x + Math.cos((i / n) * Math.PI * 2) * r, y + Math.sin((i / n) * Math.PI * 2) * r, z, 0, 0, s, 0, 0, c)); for (let i = 0; i < n; i++) if (s > 0) B.tri(m, e[i], e[i + 1]); else B.tri(m, e[i + 1], e[i]); }
}

// ------------------------------------------------------------------------------------------------ west side
/**
 * White parapet with the orange benches, rails on it, glass behind: the clerestory of the sports hall, whose slate columns, rails and beams are seen
 * through it with the courts two storeys down (SmHnHHxbpaE 16:33; ZyeLAVjgiYk 18:23: the lit hall behind the parapet).
 */
function westSide(kit: WorldKit, g: GroupKit): void {
  const z1 = ZG - 0.1, zc = (Z0 + z1) / 2, len = z1 - Z0, px = X0 + 0.44;
  g.pane([X0, Z0 + 0.2], [X0, z1], F + 0.05, TOP - 0.05); const L = z1 - Z0 - 0.2, n = Math.round(L / 2.015);
  for (let i = 0; i <= n; i++) kit.box('metal', X0, (F + TOP) / 2, Z0 + 0.2 + (L * i) / n, 0.1, TOP - F, 0.06, 0, FACE.FRAME); for (const y of [F + 0.05, F + 2.75, TOP - 0.06]) kit.box('metal', X0, y, Z0 + 0.2 + L / 2, 0.11, 0.08, L, 0, FACE.FRAME);
  kit.box('dark', (X0 + px) / 2, F + 0.03, zc, px - X0, 0.04, len, 0, VOID);
  kit.box('white', px, F + 0.52, zc, 0.16, 1.04, len, 0, C.white, 0.5); kit.box('granite', px + 0.09, F + 0.09, zc, 0.03, 0.18, len, 0, BASE, 0.5); kit.box('polished', px, F + 1.055, zc, 0.22, 0.03, len, 0, col('#8f8d88'), 0.5);
  kit.collision.addPolygon(rect(X0, Z0, px + 0.08, z1), 1.07, 'concrete', 'wall', F);
  const B = g.b('paint');
  for (const y of [1.2, 1.36]) pipe(B, [[px, F + y, Z0 + 0.25], [px, F + y, z1 - 0.05]], 0.02, K.steel, 8);
  for (let z = Z0 + 1.2; z < z1; z += 1.5) B.box(px, F + 1.22, z, 0.016, 0.32, 0.05, 0, K.steel);
  // benches between the piers, each with a table in front
  for (let i = 0; i < pierW.length - 1; i++) {
    const z = pierW[i] + 2.25, x = px + 0.34; if (z > z1 - 1.5) continue;
    pieceAt('bench_slat~2.7', x, F, z, Math.PI / 2);
    kit.collision.addPolygon(rect(px + 0.08, z - 1.36, x + 0.24, z + 1.36), 0.48, 'wood', 'prop', F);
    if (i % 5 === 3) continue;
    const q = z + Math.sin(i * 2.7) * 0.3; table(px + 1.02, F, q, Math.PI / 2 + Math.sin(i * 5.1) * 0.04, 1.8, 0.7); kit.collision.addPolygon(rect(px + 0.67, q - 0.9, px + 1.37, q + 0.9), 0.76, 'wood', 'prop', F);
  }
}

// ------------------------------------------------------------------------------------------------ tables
/** Two tables end to end per row, chairs on both long sides, blocks of four rows with a lane of 2.2 m between them. */
function tables(kit: WorldKit): void {
  const blocks = [-70.9, -61.7, -52.5, -43.3, -34.1], gone = new Set(['1:1:1', '3:3:1', '0:0:0']);
  blocks.forEach((z0, b) => {
    for (let r = 0; r < 4; r++) for (const s of [0, 1]) {
      if (gone.has(`${b}:${r}:${s}`)) continue;
      row(kit, 65.32 + s * 1.68, z0 + r * 1.72, 1.6, 0.8, 2, TOP_BROWN, 0.34);
      if ((b * 3 + r + s) % 5 !== 2) row(kit, 58.96 + s * 1.68, z0 + r * 1.72, 1.6, 0.8, 2, r % 3 ? TOP_BROWN : TOP_PALE, 0.42);
    }
  });
  // the railed room: four long tables in a row along the glass, two deep, oak in the garden light
  for (const z of [-54.9, -52.7, -50.5, -48.3, -46.1]) for (const [x, n] of [[75.5, 1], [80.6, 0]]) {
    if (z < -54 && !n) { row(kit, x + 0.1, z, 2.7, 0.8, 4, TOP_OAK, 0.5); continue; }
    row(kit, x, z, n ? 3.2 : 2.8, 0.8, 4, TOP_OAK, 0.3);
  }
  // tables thrown over as breastworks across the aisle, each leaving one side open
  for (const [x, z, yaw] of [[69.2, -60.4, 0.5], [69.1, -45.3, -0.16], [71.1, -27.2, 0.08], [68.6, -21.6, 0.9]] as [number, number, number][]) {
    pieceTurned('table_loop~1.8~0.8', x + Math.sin(yaw) * 0.74, F + 0.4, z + Math.cos(yaw) * 0.74, yaw, -Math.PI / 2, 0, TOP_BROWN);
    const c = Math.cos(yaw), s = Math.sin(yaw), P = (u: number, v: number): V2 => [x + u * c + v * s, z - u * s + v * c];
    kit.collision.addPolygon([P(-0.9, -0.12), P(0.9, -0.12), P(0.9, 0.5), P(-0.9, 0.5)], 0.82, 'wood', 'prop', F);
  }
}
function row(kit: WorldKit, x: number, z: number, len: number, w: number, perSide: number, c: number, mess: number): void {
  const t = Math.sin(x * 7.1 + z * 3.3) * 0.025;
  table(x, F, z, t, len, w, c);
  for (let k = 0; k < perSide; k++) for (const s of [-1, 1]) chair(x + ((k + 0.5) / perSide - 0.5) * (len - 0.1), F, z + s * (w / 2 + 0.16), s > 0 ? Math.PI : 0, mess);
  kit.collision.addPolygon(rect(x - len / 2, z - w / 2, x + len / 2, z + w / 2), 0.76, 'wood', 'prop', F);
}

// ------------------------------------------------------------------------------------------------ east side
function eastSide(kit: WorldKit, g: GroupKit, signs: SignUVs, wash: GeoBuffer, perf: GeoBuffer): void {
  const [bz0, bz1] = H.block2, [dz0, dz1] = H.dining, S = signs.food;
  // block 1 (store): brick towards the aisle and the passage, a red hose cabinet, drinking water round the corner
  const [sz0, sz1] = H.block1;
  brick(g, AE, sz0, AE + 0.25, sz1, { solid: false }); brick(g, AE + 0.25, sz0, GX(sz0) + 0.05, sz0 + 0.25, { solid: false });
  hose(kit, AE, sz0 + 1.35);
  for (const x of [74.7, 76.0]) fountain(kit, x, sz0, 0, -1);
  // block 2, its walls: north towards the passage of counter 2, south with the dining room, west with three recesses
  brick(g, AE + 0.9, bz0, GX(bz0) + 0.05, bz0 + 0.25, { solid: false }); brick(g, AE + 0.9, bz1 - 0.25, GX(bz1) + 0.05, bz1, { solid: false });
  recesses(kit, g, signs, wash);
  // counters
  counter(kit, g, signs, H.counter1[0], H.counter1[1] - 2.1, 82, false, perf);
  counter(kit, g, signs, H.counter2[0], H.counter2[1] - 2.1, 79.6, true, perf);
  // railed dining room
  const xr = H.east.x, rails: [V2, V2][] = [[[xr, dz0], [xr, pierE[3] - T]], [[xr, pierE[3] + T], [xr, dz1]], [[xr, dz1], [77.2, dz1]], [[79.3, dz1], [82.0, dz1]]];
  for (const [a, b] of rails) { jali(g, a, b, F); kit.collision.addSegment(a, b, 0.07, 1.05, 'metal', 'prop', F); }
  for (const z of [-55.55, -55.2]) for (const x of [75.2, 78.4, 81.4]) pieceAt('switch_panel', x, F + 1.5 + (z > -55.4 ? 0.14 : -0.14), bz1 + 0.001, 0, undefined, false); // switch panels on the brick
  // the queue: posts with red belts in front of counter 1's north side, a sign on a stand
  const posts: V2[] = [[74.2, -41.6], [76.3, -41.5], [78.4, -41.6], [74.0, -40.0], [76.2, -39.9], [78.5, -40.0]];
  posts.forEach(([x, z], i) => {
    if (i === 4) { pieceTurned('post_belt', x, F + 0.164, z, 0.7, Math.PI / 2 + 0.134); return; }
    pieceAt('post_belt', x, F, z, i * 0.5);
    const n = posts[i + 1]; if (n && i !== 2 && i !== 3) g.b('paint').beam([x, F + 0.922, z], [n[0], F + 0.922, n[1]], 0.004, 0.05, K.red);
  });
  // sorted bins beside the piers: paper, plastic, compost
  for (const [x, z, nx] of [[AE - 0.28, pierE[3], -1]] as [number, number, number][]) {
    [0x2a3f9c, 0xb8362f, 0x2e7b43].forEach((t, k) => { const q = z + (k - 1) * 0.44; pieceAt('bin_sort', x, F, q, Math.atan2(nx, 0), t); kit.signQuad(S.bins[k], x + nx * 0.235, F + 0.52, q, 0.4, 0.8, nx, 0, false); });
    kit.collision.addPolygon(rect(x - 0.23, z - 0.66, x + 0.23, z + 0.66), 0.98, 'metal', 'prop', F);
  }
  // the buffet that was still being served: folding tables against the railing with chafing dishes and plates (no slot between: who comes over the railing would be caught in it)
  for (const [z, k] of [[-52.2, 0], [-50.3, 1]] as V2[]) {
    const x = xr - 0.42; pieceAt('table_fold~1.8~0.72', x, F, z, Math.PI / 2);
    for (const q of k ? [-0.5, 0.15] : [-0.35, 0.3]) pieceAt(`chafer~${q > 0 ? 1 : 0}`, x, F + 0.75, z + q, -Math.PI / 2); if (!k) { plates(x + 0.02, F + 0.75, z - 0.77, 22); } else plates(x - 0.05, F + 0.75, z + 0.66, 9);
    kit.collision.addPolygon(rect(x - 0.36, z - 0.9, x + 0.36, z + 0.9), 0.78, 'metal', 'prop', F);
  }
  // behind the counters along the glass: a tray trolley, tables pushed together
  table(81.3, F, -74.6, 0); kit.collision.addPolygon(rect(80.4, -75.0, 82.2, -74.2), 0.76, 'wood', 'prop', F);
  trolley(kit, 79.92, -69.9, Math.PI / 2); trolley(kit, 80.9, -32.9, 0.2);
  // television panels over the piers along the tables, two still run
  for (const [i, z] of [[0, -66.0], [1, -57.0], [2, -48.0], [3, -39.0], [4, -30.0]] as V2[]) {
    const x = 63.5, y = F + 2.98; pieceAt(`tv_hung~${+(TOP - y).toFixed(2)}`, x + 0.028, y, z + 0.9, Math.PI / 2, undefined, false);
    if (i === 1 || i === 3) kit.signQuad(S.screen[i >> 1], x + 0.032, y, z + 0.9, 1.18, 0.66, 1, 0, true);
  }
  // easel at the store's corner, a screen on a stand
  easel(kit, signs, 65.9, H.store[1] - 0.75);
  pieceAt('screen_stand', 61.4, F, H.store[1] - 0.5, Math.PI); kit.collision.addPolygon(rect(60.95, -24.75, 61.85, -24.2), 1.9, 'metal', 'prop', F);
}

/** Counter at the aisle: black ribbed front and north side, brick work counter under a steel hood, staff gap of 2.1 m at its south end. */
function counter(kit: WorldKit, g: GroupKit, signs: SignUVs, z0: number, z1: number, xe: number, second: boolean, perf: GeoBuffer): void {
  const c = kit.collision, x0 = AE + 0.02, d = 0.64, S = signs.food, xn = second ? xe - 2.2 : xe - 2.2, z0n = z0 + (second ? 0.3 : 0);
  ribbed(g, [x0, z0n], [x0, z1], F, d); c.addPolygon(rect(x0, z0n, x0 + d, z1), 1.07, 'metal', 'prop', F);
  if (!second) { ribbed(g, [xn, z0], [78.0, z0], F, d); ribbed(g, [75.35, z0], [x0 + d, z0], F, d); // (the cake cases stand between them)
    c.addPolygon(rect(x0, z0, xn, z0 + d), 1.07, 'metal', 'prop', F); }
  // hinged half doors, hanging open
  for (const [x, yaw] of [[x0 + 0.2, 1.25]] as V2[]) { const w = 0.9, M = pose(x, F, z1 + 0.02, yaw); obox(g.b('paint'), M, w / 2, 0.52, 0, w, 0.95, 0.05, K.black); for (let i = 0; i < 7; i++) obox(g.b('paint'), M, (i + 0.5) * (w / 7), 0.52, 0.04, 0.06, 0.93, 0.03, K.rib); }
  // work counter: brick, steel top, shelf over it, the hood with perforated sides
  const wx0 = AE + 3.1, wx1 = wx0 + 0.85, wz0 = z0 + (second ? 1.0 : 2.5), hx0 = wx0 - 0.35, hx1 = wx1 + 2.0, hz0 = wz0 - 0.1, hz1 = z1 - 0.05, y0 = F + 2.12, y1 = F + 3.55, wz = (wz0 + z1) / 2, hz = (hz0 + hz1) / 2, hx = (hx0 + hx1) / 2;
  g.box('brick', (wx0 + wx1) / 2, F + 0.46, wz, wx1 - wx0, 0.92, z1 - wz0, 0, BRICK); g.box('metal', (wx0 + wx1) / 2, F + 0.945, wz, wx1 - wx0 + 0.08, 0.05, z1 - wz0 + 0.08, 0, K.slab); c.addPolygon(rect(wx0, wz0, wx1, z1), 0.97, 'concrete', 'prop', F);
  for (const y of [1.3, 1.55]) g.box('metal', wx1 - 0.15, F + y, wz, 0.34, 0.025, z1 - wz0 - 0.5, 0, K.inox); for (const z of [wz0 + 0.3, z1 - 0.3]) g.box('metal', wx1 - 0.15, F + 1.27, z, 0.04, 0.6, 0.04, 0, K.inox);
  const MESH = col('#4a4f52'), FR = col('#3a3f43');
  for (const [a, b] of [[[hx0, hz0], [hx0, hz1]], [[hx1, hz0], [hx1, hz1]], [[hx0, hz0], [hx1, hz0]], [[hx0, hz1], [hx1, hz1]]] as [V2, V2][]) perf.wallQuad(a, b, y0, y1, MESH);
  g.box('paint', hx, y0 + 0.95, hz, hx1 - hx0 - 0.5, 0.8, hz1 - hz0 - 0.5, 0, col('#33383b')); g.box('paint', hx, y0 + 0.5, hz, hx1 - hx0 - 0.1, 0.03, hz1 - hz0 - 0.1, 0, col('#33383b'));
  for (const y of [y0, y1]) { for (const x of [hx0, hx1]) g.box('metal', x, y, hz, 0.05, 0.05, hz1 - hz0, 0, FR); for (const z of [hz0, hz1]) g.box('metal', hx, y, z, hx1 - hx0, 0.05, 0.05, 0, FR); }
  const nz = Math.max(2, Math.round((hz1 - hz0) / 1.3)); for (let i = 0; i <= nz; i++) for (const x of [hx0, hx1]) g.box('metal', x, (y0 + y1) / 2, hz0 + ((hz1 - hz0) * i) / nz, 0.05, y1 - y0, 0.05, 0, FR);
  g.box('paint', hx + 0.2, (y1 + TOP) / 2 - 0.1, hz, 0.8, TOP - y1 + 0.1, 0.9, 0, col('#565b5e')); g.light(hx - 0.7, y0 + 0.47, hz, 0.1, 0.02, 0.5);
  // perforated fascia over the front with dead screens and white boards hung from it
  perf.wallQuad([x0 + 0.5, z0 + 0.3], [x0 + 0.5, z1], F + 2.99, F + 3.61, MESH); for (const y of [2.99, 3.61]) g.box('metal', x0 + 0.5, F + y, (z0 + z1) / 2, 0.04, 0.04, z1 - z0, 0, FR);
  for (let i = 0; i <= 3; i++) g.box('metal', x0 + 0.5, (F + 2.99 + TOP) / 2, z0 + 0.1 + ((z1 - z0 - 0.2) * i) / 3, 0.035, TOP - F - 2.99, 0.035, 0, FR);
  for (const [z, w] of [[z0 + 1.5, 1.2], [z1 - 1.4, 1.2]]) g.box('paint', x0 + 0.36, F + 2.98, z, 0.06, 0.7, w, 0, K.black);
  kit.signQuad(S.boards[second ? 1 : 0], x0 + 0.3, F + 2.42, (z0 + z1) / 2, 0.95, 0.4, -1, 0, false); kit.signQuad(S.boards[second ? 1 : 0], x0 + 0.315, F + 2.42, (z0 + z1) / 2, 0.95, 0.4, 1, 0, false); g.box('metal', x0 + 0.3075, F + 2.72, (z0 + z1) / 2, 0.01, 0.2, 0.7, 0, FR);
  if (!second) { // the side to the queue: fascia, cake cases, its boards
    perf.wallQuad([x0 + 0.5, z0 + 0.3], [xn, z0 + 0.3], F + 2.99, F + 3.61, MESH); for (const y of [2.99, 3.61]) g.box('metal', (x0 + xn) / 2, F + y, z0 + 0.3, xn - x0, 0.04, 0.04, 0, FR);
    g.box('paint', 76.6, F + 2.98, z0 + 0.2, 1.5, 0.84, 0.06, 0, K.black);
    for (const [x, k] of [[74.3, 2], [78.9, 3]] as V2[]) { kit.signQuad(S.boards[k], x, F + 2.5, z0 + 0.22, 0.95, 0.4, 0, -1, false); kit.signQuad(S.boards[k], x, F + 2.5, z0 + 0.235, 0.95, 0.4, 0, 1, false); g.box('metal', x, F + 2.84, z0 + 0.2275, 0.7, 0.3, 0.01, 0, FR); }
    for (const x of [76.0, 77.35]) cakeCase(g, x, z0 + 0.3, 1.28);
  }
  // towards the garden the kitchen is open over a low brick wall; brick piers at its ends, a dark screen behind the stove
  const bx = xe - 0.2; brick(g, bx, z0, xe, z0 + 0.7); brick(g, bx, z1 - 0.7, xe, z1); g.box('brick', bx + 0.1, F + 0.5, (z0 + z1) / 2, 0.2, 1.0, z1 - z0 - 1.4, 0, BRICK); kit.box('granite', bx + 0.1, F + 0.2, (z0 + z1) / 2, 0.23, 0.4, z1 - z0 - 1.4, 0, BASE, 0.5);
  kit.box('polished', bx - 0.15, F + 1.02, (z0 + z1) / 2, 0.66, 0.045, z1 - z0 - 1.42, 0, K.slab, 0.5); c.addPolygon(rect(bx - 0.48, z0 + 0.7, xe, z1 - 0.7), 1.05, 'concrete', 'prop', F);
  for (const z of [z0 + 0.8, (z0 + z1) / 2, z1 - 0.8]) g.box('brick', bx - 0.2, F + 0.5, z, 0.5, 1.0, 0.12, 0, BRICK);
  g.box('paint', wx1 + 0.06, F + 1.5, z1 - 1.15, 0.05, 1.15, 2.1, 0, K.black);
  // what stands in it: ranges with pots, plate stacks, jugs, coolers on the far side, a steel table with trays
  const BAR = F + 1.094, WORK = F + 0.971, SLAB = F + 1.045, bar = x0 + 0.34;
  range(wx0 + 0.42, WORK, wz0 + 0.7); pot(wx0 + 0.4, WORK, wz0 + 1.6, 0.2, 0.26); plates(wx0 + 0.4, WORK, wz0 + 2.15, 16);
  for (const [z, n] of [[1.0, 28], [1.36, 12], [2.4, 20]]) plates(bar, BAR, z0 + z + 0.3, n);
  pieceAt('jug_steel', bar - 0.05, BAR, z0 + 3.5, 0.8); pieceAt('jug_steel', bar + 0.08, BAR, z0 + 3.75, 2.9); pieceAt('till', bar + 0.02, BAR, z1 - 0.9, Math.PI / 2 - 0.15);
  for (const [z, r] of [[1.6, 0.16], [2.3, 0.2], [3.5, 0.14]]) pot(bx - 0.15, SLAB, z0 + z, r, r * 0.9); plates(bx - 0.1, SLAB, z0 + 2.9, 12);
  const sx = second ? 77.6 : 78.6, sz = z0 + (second ? 1.9 : 3.2); pieceAt('counter_inox~1.5~0.7~0.88', sx, F, sz, 0); pieceAt('trays_pile~7', sx - 0.25, F + 0.88, sz, 0.12); pot(sx + 0.5, F + 0.88, sz - 0.1, 0.16, 0.2); c.addPolygon(rect(sx - 0.75, sz - 0.35, sx + 0.75, sz + 0.35), 0.9, 'metal', 'prop', F);
  const cz = second ? z0 + 0.45 : z0 + 1.05, cx = second ? 78.3 : 77.4; [0, 0.74].forEach((o, i) => pieceAt(i && !second ? 'fridge' : 'visicooler', cx - o, F, cz, 0)); c.addPolygon(rect(cx - 1.1, cz - 0.34, cx + 0.36, cz + 0.34), 1.95, 'metal', 'prop', F);
}

/** Glass case for cakes on the counter's front, a few left. */
function cakeCase(g: GroupKit, x: number, z: number, w: number): void {
  const y = F + 0.2, h = 1.12, d = 0.62; pieceAt(`case_cakes~${w}`, x, F, z, Math.PI);
  for (const t of [-1, 1]) g.pane([x - w / 2, z + (t * d) / 2], [x + w / 2, z + (t * d) / 2], y + 0.03, y + h); g.light(x, y + h - 0.045, z, w - 0.1, 0.02, 0.05);
}

/** West side of block 2, north to south: wash room with a chequered floor, drinking water, the shut stair, a hose cabinet. */
function recesses(kit: WorldKit, g: GroupKit, signs: SignUVs, wash: GeoBuffer): void {
  const [z0, z1] = H.block2, c = kit.collision, x1 = AE + 2.9, HEAD = F + 2.95, LID = col('#a8957c');
  const P = { wash: [z0 + 0.4, z0 + 3.75] as V2, water: [z0 + 4.15, z0 + 5.35] as V2, stair: [z0 + 5.75, z0 + 7.35] as V2 };
  // brick between and over the recesses, their ceilings with a downlight
  for (const [a, b] of [[z0, P.wash[0]], [P.wash[1], P.water[0]], [P.water[1], P.stair[0]], [P.stair[1], z1]]) brick(g, AE, a, x1, b);
  const LOOK: [V2, number][] = [[P.wash, x1], [P.water, AE + 0.75], [P.stair, AE + 0.95]];
  for (const [[a, b], xb] of LOOK) {
    g.box('brick', (AE + x1) / 2, (HEAD + BRICK_TOP) / 2, (a + b) / 2, x1 - AE, BRICK_TOP - HEAD, b - a, 0, BRICK); kit.box('paint', (AE + x1) / 2, (BRICK_TOP + TOP) / 2, (a + b) / 2, x1 - AE - 0.02, TOP - BRICK_TOP, b - a, 0, BEAM);
    c.addPolygon(rect(AE, a, x1, b), TOP - HEAD, 'concrete', 'wall', HEAD); g.box('paint', (AE + xb) / 2 + 0.02, HEAD - 0.015, (a + b) / 2, xb - AE - 0.02, 0.03, b - a - 0.01, 0, LID);
    if (xb < x1) brick(g, xb, a, x1, b);
    g.light((AE + xb) / 2, HEAD - 0.035, (a + b) / 2, 0.14, 0.012, 0.14);
  }
  kit.lampPoints.push(new THREE.Vector3(AE + 0.5, HEAD - 0.3, (P.wash[0] + P.water[1]) / 2));
  // wash room: chequered floor, a free-standing pier, stone basins along two sides
  const [a, b] = P.wash, FL = g.fb('terrazzo'); brick(g, x1 - 0.1, a, x1 + 0.05, b, { solid: false });
  for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) { const w = (x1 - 0.1 - AE - 0.05) / 6, e = (b - a) / 6; FL.flatPoly(rect(AE + 0.05 + i * w, a + j * e, AE + 0.05 + (i + 1) * w, a + (j + 1) * e), F + 0.02, (i + j) % 2 ? col('#35373a') : col('#d4d1c8'), 1); }
  brick(g, AE, a + 0.72, AE + 0.5, a + 1.2); // (2.1 m of free way south of it)
  const SLAB = col('#5a5d60'); kit.box('polished', x1 - 0.36, F + 0.82, (a + b) / 2, 0.52, 0.09, b - a, 0, SLAB, 0.5); kit.box('polished', x1 - 0.12, F + 0.98, (a + b) / 2, 0.04, 0.24, b - a, 0, SLAB, 0.5);
  for (let i = 0; i < 3; i++) { const z = a + (b - a) * ((i + 0.5) / 3); pieceAt('basin_slab', x1 - 0.36, F + 0.8655, z, -Math.PI / 2, undefined, false); g.box('metal', x1 - 0.3, F + 0.68, z, 0.3, 0.2, 0.4, 0, K.inox); }
  c.addPolygon(rect(x1 - 0.62, a, x1, b), 0.9, 'concrete', 'desk', F); pieceAt('mirror_wall~0.9~0.6', AE + 1.5, F + 1.3, b - 0.002, Math.PI, undefined, false);
  // drinking water
  fountain(kit, AE + 0.75, (P.water[0] + P.water[1]) / 2, -1, 0);
  for (const s of [-1, 1]) kit.signQuad(signs.food.water, AE - 0.45, F + 3.05, (P.water[0] + P.water[1]) / 2 + s * 0.012, 0.95, 0.42, 0, s, false); g.box('metal', AE - 0.45, F + 3.3, (P.water[0] + P.water[1]) / 2, 0.8, 0.05, 0.02, 0, K.steel); for (const s of [-0.35, 0.35]) g.box('metal', AE - 0.45 + s, (F + 3.3 + TOP) / 2, (P.water[0] + P.water[1]) / 2, 0.02, TOP - F - 3.3, 0.02, 0, K.steel);
  // steel double door to the stair core, shut
  const zs = (P.stair[0] + P.stair[1]) / 2, xd = AE + 0.93; for (const s of [-1, 1]) { g.box('paint', xd, F + 1.1, zs + s * 0.39, 0.05, 2.2, 0.76, 0, col('#8b9297')); kit.box('glass', xd - 0.028, F + 1.45, zs + s * 0.2, 0.01, 0.8, 0.14, 0, col('#2a3238')); leafGear(xd - 0.026, F + 0.01, zs + s * 0.77, [-1, 0], [0, -s], 0.76, 69, 2.18); }
  hose(kit, AE, z1 - 0.55); sconce(g, wash, AE - 0.01, F + 2.5, z1 - 1.3, -1, 0);
}

/** Red hose cabinet with two panes, one over the other, on a wall that faces west. */
function hose(kit: WorldKit, x: number, z: number): void {
  for (const y of [0.375, 1.353]) pieceAt('cab_hose~0.72~0.965~0.25', x, F + y, z, -Math.PI / 2, undefined, false);
  kit.collision.addPolygon(rect(x - 0.26, z - 0.36, x, z + 0.36), 2.35, 'metal', 'prop', F);
}
/** Steel drinking fountain on a wall, its front towards (nx, nz). */
function fountain(kit: WorldKit, x: number, z: number, nx: number, nz: number): void {
  pieceAt('fountain_wall', x, F, z, Math.atan2(nx, nz)); const a: V2 = [x, z], b: V2 = [x + nx * 0.5, z + nz * 0.5];
  kit.collision.addPolygon(nx ? rect(Math.min(a[0], b[0]), z - 0.25, Math.max(a[0], b[0]), z + 0.25) : rect(x - 0.25, Math.min(a[1], b[1]), x + 0.25, Math.max(a[1], b[1])), 1.6, 'metal', 'prop', F);
}
function trolley(kit: WorldKit, x: number, z: number, yaw: number): void {
  pieceAt('trolley_trays', x, F, z, yaw);
  const c = Math.cos(yaw), s = Math.sin(yaw), P = (u: number, v: number): V2 => [x + u * c + v * s, z - u * s + v * c]; kit.collision.addPolygon([P(-0.4, -0.28), P(0.4, -0.28), P(0.4, 0.28), P(-0.4, 0.28)], 1.4, 'metal', 'prop', F);
}
/** Poster of the new counter on a wooden easel. */
function easel(kit: WorldKit, signs: SignUVs, x: number, z: number): void {
  pieceAt('easel_board', x, F, z, Math.PI); kit.signQuad(signs.food.easel, x, F + 1.28, z - 0.137, 0.84, 1.2, 0, -1, false); kit.collision.addCircle(x, z + 0.05, 0.4, 1.9, 'wood', 'prop', F);
}

// ------------------------------------------------------------------------------------------------ link to the south dining room
/** White lobby south of the steel door (ZyeL 18:36, SmHn 16:18): granite dado, piers with lamps, six steps down to the old floor. */
function link(kit: WorldKit, g: GroupKit, signs: SignUVs, wash: GeoBuffer): void {
  const [x0, z0, x1, z1] = H.link, [s0, s1] = H.steps, [o0, o1] = H.south, c = kit.collision, top = 4.42, xm = (x0 + x1) / 2, DADO = col('#77797a');
  kit.buf('white', xm, z0).flatPoly(rect(x0, z0 + 0.2, x1, z1), top, C.ceiling, 2, true);
  g.fb('terrazzo').flatPoly(rect(x0, z0, x1, s0), F + 0.012, col('#a9a7a0'), 2); g.fb('terrazzo').flatPoly(rect(x0, s1, x1, z1 + 0.15), 0.03, col('#a9a7a0'), 2);
  c.addPolygon(rect(x0, z0, x1, s0), F, 'concrete', 'floor'); c.addRamp(rect(x0, s0, x1, s1), [xm, s0], [xm, s1], F, 0, 'concrete', 'stair');
  for (let k = 0; k < 6; k++) { const t = (s1 - s0) / 6, a = s0 + t * k, y = (F * (5 - k)) / 6; if (y > 0.01) kit.box('granite', xm, y / 2, a + t / 2, x1 - x0, y, t, 0, col('#b9b8b4')); kit.box('granite', xm, y + F / 6 - 0.012, a - 0.02, x1 - x0, 0.034, 0.07, 0, FACE.NOSE); }
  const side = (xa: number, za: number, xb: number, zb: number) => { kit.segBox('white', [xa, za], [xb, zb], 0, TOP, 0.16, C.white, 0, 0, 0.5); kit.segBox('granite', [xa, za], [xb, zb], 0, F + 0.9, 0.2, DADO, 0, 0, 0.5); };
  side(x0 - 0.02, z0 + 0.3, x0 - 0.02, z1); side(x1 + 0.02, z1, x1 + 0.02, z0 + 0.3);
  // back of the hall's wall, the way out in the south wall
  for (const [a, b] of [[x0, H.door[0]], [H.door[1], x1]]) { kit.box('white', (a + b) / 2, (F + TOP) / 2, z0 + 0.24, b - a, TOP - F, 0.08, 0, C.white, 0.5); kit.box('granite', (a + b) / 2, F + 0.45, z0 + 0.285, b - a, 0.9, 0.03, 0, DADO, 0.5); }
  c.addPolygon(rect(x0, z0, H.door[0], z0 + 0.28), TOP, 'concrete', 'wall'); c.addPolygon(rect(H.door[1], z0, x1, z0 + 0.28), TOP, 'concrete', 'wall');
  kit.box('white', (H.door[0] + H.door[1]) / 2, (F + 2.72 + TOP) / 2, z0 + 0.24, H.door[1] - H.door[0], TOP - F - 2.72, 0.08, 0, C.white, 0.5);
  wall(kit, [59, z1 + 0.1], [GX(z1), z1 + 0.1], { y0: 0, top: 4.45, colTop: GJB_L1, openings: [{ at: (o0 + o1) / 2 - 59, w: o1 - o0, h: 2.6, kind: 'door' }], gk: g, dadoL: null, dadoR: null, leafSide: 1 });
  kit.signQuad(signs.food.title, xm + 1.2, F + 3.05, z0 + 0.29, 3.4, 0.5, 0, 1, true);
  for (const z of [-16.6]) for (const x of [x0 + 1.3, x1 - 1.3]) { g.box('pebble', x, (F + top) / 2, z, 0.8, top - F, 0.8, 0, GRAN); c.addPolygon(rect(x - 0.4, z - 0.4, x + 0.4, z + 0.4), TOP, 'concrete', 'wall'); sconce(g, wash, x, F + 2.5, z + 0.408, 0, 1); }
  for (const x of [x0 + 2.6, xm + 0.2, x1 - 2.4]) for (const z of [-16.4, -11.6]) { g.box('metal', x, top - 0.04, z, 1.3, 0.07, 0.16, 0, C.white); g.light(x, top - 0.08, z, 1.2, 0.02, 0.1); }
  kit.lampPoints.push(new THREE.Vector3(xm, F + 3.2, -15.6), new THREE.Vector3(xm + 1.5, 3.3, -11.4));
}
