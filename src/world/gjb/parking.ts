import * as THREE from 'three';
import { GeoBuffer } from '../buildings';
import { hash2 } from '../geom';
import { col, type DetailKey, type WorldKit } from '../kit';
import { creepers, cycad, tuftSet, GRASS_TINT } from '../landscape';
import { chairAt } from '../dressing/furniture';
import { PARKING, pkAt, type V2 } from '../layout';
import { terrainY } from '../terrain';
import { gridCover, GroupKit, segPoly } from './util';

/**
 * The 2-wheeler parking, full length (layout.ts PARKING says what stands where and by which source). Seen on the films:
 *  - GJB tour 0:37–0:47, 2:02, 3:12 and 2025 tour 19:22: the open yard with white bay lines and dense scooters; the covered floor's white
 *    portal (deep beam, a pier at each end) with the first rusty panel beside it; the grey parapet, broken off at its north end, between
 *    the yard and the lane; the lane down along a green-painted wall with two rows of small windows; the "17" post; towards the lawn a
 *    white parapet on a green wall with a dark door at its south end;
 *  - 1:10, 1:22–1:27 and 2025 tour 15:10–15:14: the lawn side, smooth rust-brown steel sheets with a column of leaf cut-outs in turn
 *    with dark-green upright rods and creepers, behind them in the south a green wall with dark windows; after the last sheet the green
 *    wall itself with the door of the way out below the PIL.
 * No film shows the floors inside or the labs' rooms; those follow the owner's description and the PIL pictures (PARKING_PIL_NOTES.md).
 * The scooters are the Props.ts bike, placed from parkingSlots().
 */
const P = PARKING, L = P.labs, A = P.a;
const { w: W, len: LEN, w2: W2, v2: V2S, low: LOW, road: ROAD, roof: ROOF, slabT: T, yardV: YV } = P;
const MID = W / 2, MID2 = (W + W2) / 2, CEIL = ROOF - T, UNDER = ROAD - T;
/** the lab block's stair: a landing off the lobby, one flight south, the corridor at its foot */
const ST = { u0: L.lobbyU1 + 0.1, v0: L.v0, vLand: L.v0 + 2, v1: L.robV0 };
const PIL_DOOR: V2 = [L.v0 + 1.0, L.v0 + 2.8], ROBOTICS_DOOR: V2 = [L.uMid + 1.5, L.uMid + 3.3];
const COLS = Array.from({ length: 18 }, (_, i) => 5.2 + i * 6.05); // column lines across the building
const COLS2 = [V2S + 4.9, V2S + 10.95, V2S + 17]; // ... and the second bay
/** interior detail is culled beyond this distance from the lab block */
const LAB_CULL = 55;
/** PIL desk rows and Robotics desk rows: distance from the labs' north wall, from the Robotics wall */
const PIL_ROWS = [6.3, 11.0], ROB_ROWS = [2.2, 4.4], PIL_DESK: V2 = [2.4, W - 2.2], ROB_DESK: V2 = [L.uMid + 1.7, W2 - 1.7];

const at = pkAt;
const R = (u0: number, v0: number, u1: number, v1: number): V2[] => [at(u0, v0), at(u1, v0), at(u1, v1), at(u0, v1)];
const GREEN = col('#3d5c43'), WHITE = col('#eceae4'), CONC = col('#a7a39a'), STEEL = col('#26443f'), RUST = col('#371f19'), DARK = col('#1b1e20');

/** Places the campaign and the set dressing use (dressing/anchors.ts, dressing/south.ts): no scooter within r. [u, v, floor y, r] */
const KEEP: [number, number, number, number][] = [[11.6, 36.4, ROAD, 1.5], [9.5, 15.6, LOW, 1.0], [3.5, 12.4, ROAD, 1.0], [16, 87.2, LOW, 2.9], [22.5, 104, LOW, 3]];

export interface ParkingSlot { x: number; z: number; yaw: number; y: number }

/**
 * Parked scooters on both floors: rows along the building, nosed to the walls and back to back on the column line, in clusters, dense in the yard
 * and the first bays, thinner to the south. yaw 0 = facing +Z.
 */
export function parkingSlots(): ParkingSlot[] {
  const out: ParkingSlot[] = [], H = Math.PI / 2;
  const near = (v: number, list: number[]) => list.some((c) => Math.abs(v - c) < 0.75);
  const inDoor = (v: number) => P.westDoors.some(([a, b]) => v > a - 1.3 && v < b + 1.3);
  const row = (u: number, va: number, vb: number, yaw: number, y: number, skip?: (v: number) => boolean) => {
    for (let v = va, i = 0; v <= vb; v += 0.92, i++) {
      if (skip?.(v) || KEEP.some((k) => k[2] === y && Math.hypot(u - k[0], v - k[1]) < k[3] + 0.5)) continue;
      const yard = y > LOW && v < YV + 9, north = 1 - v / LEN, cluster = hash2(Math.floor(v / 6.5) * 3.1 + u, y + 5.7);
      if (hash2(u * 3.7 + y, i * 1.3 + va) > (yard ? 0.74 : (y > LOW ? 0.15 : 0.13) + 0.26 * north) + (cluster - 0.5) * (yard ? 0.3 : 0.5)) continue;
      const [x, z] = at(u + (hash2(v, u) - 0.5) * 0.16, v);
      out.push({ x, z, yaw: yaw + A, y });
    }
  };
  const col1 = (v: number) => near(v, COLS);
  // a few left outside, against the yard's wall at the lane's mouth (0:43)
  for (let i = 0; i < 5; i++) { const v = 0.55 + i * 0.84, [x, z] = at(W + 1.28 + (hash2(i, 3) - 0.5) * 0.14, v); out.push({ x, z, yaw: -H + 0.28 + (hash2(i, 9) - 0.5) * 0.2 + A, y: ROAD - Math.max(0, v - P.lane.vTop) * 0.0645 }); }
  // -1 floor: the way in from the lane (east wall) and the lawn doors stay clear, and the south end round the generator
  row(1.35, 19, 97, -H, LOW, inDoor); row(MID - 0.97, 3, 95, -H, LOW, col1); row(MID + 0.97, 3, 95, H, LOW, col1);
  row(W - 1.35, 2, 49, H, LOW); row(W - 1.35, 62, V2S - 2, H, LOW); row(W2 - 1.35, V2S + 2, 103, H, LOW);
  // ground floor: yard and covered floor up to a clear strip before the labs
  row(1.4, 2.4, L.v0 - 4, -H, ROAD); row(MID - 0.97, 3.2, L.v0 - 6, -H, ROAD, col1); row(MID + 0.97, 3.2, L.v0 - 6, H, ROAD, col1);
  row(W - 1.5, 4.2, V2S - 1, H, ROAD); row(W2 - 1.35, V2S + 2, L.v0 - 4, H, ROAD); row(MID2 - 0.97, V2S + 1.5, L.v0 - 6, -H, ROAD, (v) => near(v, COLS2));
  return out;
}

export function buildParking(kit: WorldKit): void {
  const c = kit.collision;
  const box = (key: DetailKey, u: number, y: number, v: number, su: number, sy: number, sv: number, color: THREE.Color, uv = 0.5) => { const p = at(u, v); kit.box(key, p[0], y, p[1], su, sy, sv, A, color, uv); };
  /** solid block on the plan rectangle, with its collision */
  const solid = (key: DetailKey, u0: number, v0: number, u1: number, v1: number, y0: number, y1: number, color: THREE.Color, tag = 'wall') => {
    box(key, (u0 + u1) / 2, (y0 + y1) / 2, (v0 + v1) / 2, u1 - u0, y1 - y0, v1 - v0, color);
    c.addPolygon(R(u0, v0, u1, v1), y1 - y0, 'concrete', tag, y0);
  };
  const flat = (key: DetailKey, poly: V2[], y: number, color: THREE.Color, uv: number, down = false) => kit.buf(key, poly[0][0], poly[0][1]).flatPoly(poly, y, color, uv, down);
  const laneY = (v: number) => ROAD * Math.min(1, Math.max(0, (P.lane.vFoot - v) / (P.lane.vFoot - P.lane.vTop)));

  // ---------------------------------------------------------------- floors and roof, in lengths (the detail chunks are 60 m or so)
  const main: V2[] = [[0, YV], [YV, 45], [45, 86], [86, LEN]];
  const floor: V2[][] = [...main.map(([a, b]) => R(0, a, W, b)), R(W, V2S, W2, L.v0), R(W, L.v0, L.lobbyU1, L.robV0), R(W, L.robV0, W2, LEN)];
  for (const q of floor) { flat('concrete', q, ROAD, col('#aaa69e'), 3); flat('concrete', q, UNDER, col('#cfcac2'), 3, true); c.addPolygon(q, T, 'concrete', 'deck', UNDER); }
  { // the slab's edges round the PIL stair
    const y = (UNDER + ROAD) / 2, h = T - 0.012, u = (L.lobbyU1 + W2) / 2, w = W2 - L.lobbyU1, edge = col('#b9b5ab');
    box('concrete', L.lobbyU1, y, (L.v0 + L.robV0) / 2, 0.08, h, L.robV0 - L.v0, edge); for (const v of [L.v0, L.robV0]) box('concrete', u, y, v, w, h, 0.08, edge);
  }
  const roof: V2[][] = [...main.slice(1).map(([a, b]) => R(0, a, W, b)), R(W, V2S, W2, LEN)];
  const tone = ['#8d7d70', '#978774', '#86817b', '#7f7b76']; // brown and tan in the north, grey in the south (satellite)
  for (const [i, q] of roof.entries()) { flat('concrete', q, ROOF, col(tone[i]), 3); flat('concrete', q, CEIL, col('#cfcac2'), 3, true); c.addPolygon(q, T, 'concrete', 'roof', CEIL); gridCover(kit, q, ROOF + 0.6); gridCover(kit, q, ROAD + 0.55); }
  for (const q of [R(0, 0, W, 1.8), R(0, 1.8, 1.8, YV), R(W - 1.8, 1.8, W, YV)]) gridCover(kit, q, ROAD + 0.55); // under the open yard only along the walls
  // roof: a low parapet round it, an upstand where the lengths meet (satellite: steps at v 45 and 86), the white edge over the screen south of the second
  const cope = col('#6f6c66');
  for (const [u0, v0, u1, v1] of [[0, YV + 0.35, 0.22, 86], [W - 0.22, YV + 0.35, W, V2S], [W2 - 0.22, V2S, W2, LEN], [0, LEN - 0.22, W2, LEN], [W, V2S, W2, V2S + 0.22]]) { box('white', (u0 + u1) / 2, ROOF + 0.3, (v0 + v1) / 2, u1 - u0, 0.6, v1 - v0, v0 > 84 ? WHITE : col('#c9c5ba')); box('concrete', (u0 + u1) / 2, ROOF + 0.63, (v0 + v1) / 2, u1 - u0 + 0.06, 0.06, v1 - v0, cope); }
  for (const v of [45, 86]) { box('white', MID, ROOF + 0.24, v, W, 0.48, 0.35, WHITE); box('concrete', MID, ROOF + 0.5, v, W, 0.05, 0.42, cope); }
  box('white', -0.28, ROOF + 0.58, (86 + LEN) / 2, 1.0, 0.46, LEN - 86, WHITE); box('concrete', -0.28, ROOF + 0.83, (86 + LEN) / 2, 1.06, 0.05, LEN - 86, cope);

  // ---------------------------------------------------------------- columns and beams
  const column = (u: number, v: number, y0: number, y1: number) => { box('white', u, (y0 + y1) / 2, v, 0.42, y1 - y0, 0.42, col('#d8d4ca')); box('paint', u, y0 + 0.5, v, 0.43, 1.0, 0.43, col('#2d2f31')); box('paint', u, y0 + 0.72, v, 0.435, 0.16, 0.435, col('#d9b23a')); c.addCircle(...at(u, v), 0.3, y1 - y0, 'concrete', 'column', y0); };
  const beam = (u0: number, u1: number, v: number, top: number) => box('concrete', (u0 + u1) / 2, top - 0.19, v, u1 - u0 - 0.44, 0.38, 0.3, col('#c6c1b8'));
  for (const v of COLS) {
    if (v < L.v0 + 6) { column(MID, v, LOW, UNDER); beam(0, W, v, UNDER); }
    if (v > YV + 2 && v < L.v0 - 3) { column(MID, v, ROAD, CEIL); beam(0, W, v, CEIL); }
  }
  for (const v of COLS2) { for (const u of [W, MID2]) { column(u, v, LOW, UNDER); if (v < L.v0 - 3) column(u, v, ROAD, CEIL); } beam(W, W2, v, UNDER); if (v < L.v0 - 3) beam(W, W2, v, CEIL); }

  // ---------------------------------------------------------------- bay lines, tubes
  const line = col('#e4e4de');
  for (let v = 2.2; v < L.v0 - 4; v += 1.84) for (const [u, y] of [[1.4, ROAD], [MID, ROAD], [W - 1.5, ROAD], [1.4, LOW], [MID, LOW], [W - 1.35, LOW]]) {
    if (y === LOW && (P.westDoors.some(([a, b]) => u < 2 && v > a - 1 && v < b + 1) || (u > W - 2 && (v > 50 && v < 61 || v > V2S - 1)))) continue;
    if (y === ROAD && u > W - 2 && v > V2S - 1) continue;
    box('stone', u, y + (y === LOW ? 0.052 : 0.012), v, u === MID ? 3.9 : 2.2, 0.01, 0.07, line);
  }
  { const g = box; for (const u of [2.9, W - 3.1]) g('stone', u, ROAD + 0.012, YV / 2 + 0.6, 0.07, 0.01, YV - 2, line); } // the long lines of the yard
  for (let v = 4; v < L.v0 + 5; v += 6.05) for (const u of [3.3, W - 3.3]) { box('emissive', u, UNDER - 0.03, v, 0.1, 0.05, 1.2, WHITE); if (v > YV + 1 && v < L.v0 - 1) box('emissive', u, CEIL - 0.03, v, 0.1, 0.05, 1.2, WHITE); }
  for (const v of [V2S + 3, V2S + 9, V2S + 15, V2S + 21]) for (const u of [W + 3.1, W2 - 3.1]) { if (v < L.robV0 && (v < L.v0 || u < ST.u0)) box('emissive', u, UNDER - 0.03, v, 0.1, 0.05, 1.2, WHITE); if (v < L.v0 - 1) box('emissive', u, CEIL - 0.03, v, 0.1, 0.05, 1.2, WHITE); }
  for (const s of parkingSlots()) if (s.y > LOW) { const dx = Math.sin(s.yaw) * 0.8, dz = Math.cos(s.yaw) * 0.8; c.addSegment([s.x - dx, s.z - dz], [s.x + dx, s.z + dz], 0.5, 1.1, 'metal', 'prop', ROAD); } // (the lower floor's: Props.ts)

  northEnd(kit, box, solid);
  lawnSide(kit, box, solid);
  eastSide(kit, box, solid, flat, laneY);

  // ---------------------------------------------------------------- second bay and south end: green outside, white inside
  const shell = (u0: number, v0: number, u1: number, v1: number, y0: number, y1: number) => solid('paint', u0, v0, u1, v1, y0, y1, GREEN);
  shell(W, V2S, W2, V2S + 0.22, LOW, ROOF); shell(W2 - 0.22, V2S + 0.22, W2, LEN, LOW, ROOF); shell(0, LEN - 0.22, W2, LEN, LOW, ROOF);
  for (let v = V2S + 3; v < LEN - 2; v += 4.1) for (const y of [LOW + 1.95, ROAD + 1.75]) pane(box, W2, v, y, 1.2, 0.8, 1, v < L.v0 || y > ROAD);
  for (let u = W + 2.4; u < W2 - 1; u += 3.2) for (const y of [LOW + 1.95, ROAD + 1.75]) paneV(box, u, V2S, y, 1.2, 0.8, -1);
  for (let u = 1.9; u < W2 - 1; u += 2.35) if (Math.abs(u - L.uMid) > 1) paneV(box, u, LEN, ROAD + 1.65, 1.6, 1.2, 1, false);

  GeoBuffer.indoors(() => buildLabs(kit));
  poolCourt(kit);
}

type BoxFn = (key: DetailKey, u: number, y: number, v: number, su: number, sy: number, sv: number, color: THREE.Color, uv?: number) => void;
type SolidFn = (key: DetailKey, u0: number, v0: number, u1: number, v1: number, y0: number, y1: number, color: THREE.Color, tag?: string) => void;
/** Window in a wall whose outer face is at u, facing side (+1 east): frame, dark glass, bars; the same inside. */
function pane(box: BoxFn, u: number, v: number, y: number, w: number, h: number, side: number, inside = true): void {
  const FR = col('#2a4d3b'), G = col('#1c2529');
  box('paint', u + side * 0.02, y, v, 0.08, h + 0.12, w + 0.12, FR); box('glass', u + side * 0.05, y, v, 0.06, h, w, G); box('metal', u + side * 0.075, y, v, 0.03, h, 0.04, FR);
  if (inside) { box('paint', u - side * 0.24, y, v, 0.06, h + 0.12, w + 0.12, FR); box('glass', u - side * 0.265, y, v, 0.05, h, w, col('#5f7078')); }
}
function paneV(box: BoxFn, u: number, v: number, y: number, w: number, h: number, side: number, inside = true): void {
  const FR = col('#2a4d3b'), G = col('#1c2529');
  box('paint', u, y, v + side * 0.02, w + 0.12, h + 0.12, 0.08, FR); box('glass', u, y, v + side * 0.05, w, h, 0.06, G); box('metal', u, y, v + side * 0.075, 0.04, h, 0.03, FR);
  if (inside) { box('paint', u, y, v - side * 0.24, w + 0.12, h + 0.12, 0.06, FR); box('glass', u, y, v - side * 0.265, w, h, 0.05, col('#5f7078')); }
}

/** The yard's edges, the white portal of the covered floor, the bed along the walkway. */
function northEnd(kit: WorldKit, box: BoxFn, solid: SolidFn): void {
  const c = kit.collision;
  solid('concrete', 0, -0.32, W, 0, LOW, ROAD + 0.006, col('#8f8c85')); // the ground held back under the walkway
  // towards the lawn: green wall, white parapet with a planted trough along its foot, grey coping; the door at its south end
  const [d0, d1] = P.westDoors[0];
  for (const [a, b] of [[-0.3, d0], [d1, P.screen.v0]]) solid('paint', -0.15, a, 0.15, b, LOW, ROAD, GREEN);
  solid('paint', -0.15, d0, 0.15, d1, 2.45, ROAD, GREEN, 'lintel');
  box('dark', -0.17, 1.225, d0 + 0.05, 0.1, 2.45, 0.1, DARK); box('dark', -0.17, 1.225, d1 - 0.05, 0.1, 2.45, 0.1, DARK); box('dark', -0.17, 2.4, (d0 + d1) / 2, 0.1, 0.1, d1 - d0, DARK);
  box('white', -0.17, 2.1, d1 + 0.5, 0.03, 0.34, 0.5, WHITE); box('dark', -0.19, 2.1, d1 + 0.5, 0.01, 0.2, 0.34, col('#3f4648'));
  solid('white', -0.15, -0.3, 0.13, YV, ROAD, ROAD + 1.0, WHITE, 'parapet'); box('concrete', -0.01, ROAD + 1.04, (YV - 0.3) / 2, 0.42, 0.08, YV + 0.3, col('#8b8882'));
  // between yard and lane: the grey parapet, broken off at the north end with its bars sticking out
  const v0 = 2.5;
  solid('concrete', W - 0.22, v0, W, YV, LOW, ROAD + 1.0, col('#98958d'), 'parapet'); box('concrete', W - 0.11, ROAD + 0.35, v0 - 0.12, 0.2, 0.7, 0.26, col('#8a867d'));
  for (let k = 0; k < 7; k++) { const p = at(W - 0.18 + (k % 3) * 0.06, v0 - 0.2 - k * 0.1), q = at(W - 0.24 + hash2(k, 3) * 0.3, v0 - 0.42 - k * 0.1 - hash2(k, 7) * 0.2); kit.buf('dark', p[0], p[1]).beam([p[0], ROAD, p[1]], [q[0], ROAD + 0.3 + hash2(k, 5) * 0.28, q[1]], 0.022, 0.022, col('#5a3524')); }
  // portal
  const y0 = ROAD + 2.3, y1 = ROOF + 0.72;
  box('white', MID, (y0 + y1) / 2, YV + 0.15, W + 0.3, y1 - y0, 0.34, WHITE); box('concrete', MID, y1 + 0.04, YV + 0.15, W + 0.4, 0.08, 0.46, col('#6f6c66')); box('white', MID, y0 + 0.55, YV - 0.05, W - 0.9, 0.05, 0.08, col('#c7c3b9'));
  kit.collision.addPolygon(R(0, YV, W, YV + 0.3), y1 - y0, 'concrete', 'fascia', y0);
  for (const [a, b] of [[-0.15, 0.5], [W - 0.5, W]]) solid('white', a, YV - 0.05, b, YV + 0.35, ROAD, y0, WHITE, 'pier');
  // two bulkhead lamps on the portal light the yard
  for (const u of [3.2, 9.4]) { box('metal', u, y0 + 0.3, YV - 0.1, 0.34, 0.2, 0.18, col('#4a4f52')); box('emissive', u, y0 + 0.3, YV - 0.2, 0.28, 0.14, 0.03, WHITE); const p = at(u, YV - 1.6); kit.lampPoints.push(new THREE.Vector3(p[0], y0 + 0.3, p[1])); }
  // bed between the walkway and the yard (0:41): granite kerb, low shrubs, a few canna leaves; open at its east end
  const bed = R(0.2, -3.0, 7.3, -0.5); kit.buf('stone', ...bed[0]).flatPoly(bed, 0.2, col('#43372b'), 2);
  for (const [a, b] of [[0, 1], [1, 2], [2, 3], [3, 0]]) { kit.segBox('granite', bed[a], bed[b], 0, 0.34, 0.2, col('#8f8c86'), 0, 0.1, 0.5); }
  c.addPolygon(bed, 0.34, 'concrete', 'planter');
  for (let u = 0.6; u < 7; u += 0.5) for (const o of [-2.5, -1.75, -1.0]) { const p = at(u + hash2(u, o) * 0.3, o + (hash2(o, u) - 0.5) * 0.4); cycad(kit, p[0], 0.2, p[1], 0.55 + hash2(u * 3, o) * 0.5, hash2(u, o * 7) < 0.25 ? new THREE.Color(1.5, 1.5, 1.25) : undefined); }
  // steel stand at the mouth of the yard (0:41, 2025 tour 19:22)
  const S = (u: number, y: number, v: number): [number, number, number] => { const p = at(u, v); return [p[0], ROAD + y, p[1]]; }, rod = (a: [number, number, number], b: [number, number, number]) => kit.buf('dark', a[0], a[2]).beam(a, b, 0.045, 0.045, col('#4b2f26'));
  for (const v of [1.0]) { for (const y of [0.35, 1.65]) rod(S(8.1, y, v), S(10.9, y, v)); for (const u of [8.1, 10.9]) { rod(S(u, 0, v), S(u, 1.65, v)); rod(S(u, 0.02, v - 0.4), S(u, 0.02, v + 0.4)); rod(S(u, 0.02, v - 0.4), S(u, 0.7, v)); rod(S(u, 0.02, v + 0.4), S(u, 0.7, v)); } c.addSegment(at(8.1, v), at(10.9, v), 0.12, 1.65, 'metal', 'prop', ROAD); }
}

/** The long face to the lawn: rust-brown sheets with leaf cut-outs in turn with upright green rods, creepers on them. */
function lawnSide(kit: WorldKit, box: BoxFn, solid: SolidFn): void {
  const c = kit.collision, S = P.screen, u = -S.off, [d0, d1] = P.westDoors[1], top = (v: number) => (v < 86 ? ROOF + 0.72 : ROOF + 0.34);
  const wallFrom = d1 + 0.6; // from here on the floors have a wall behind the screen
  for (let k = 0; k < S.n; k++) {
    const v0 = S.v0 + k * S.w, v1 = v0 + S.w, m = (v0 + v1) / 2, h = top(m);
    if (k % 2 === 0) { // steel sheets; the leaf column is cut out between two uprights
      const hw = 0.44, y0 = 1.3, pitch = 0.3, nL = 13, dy = 0.42, t = 0.07, yTop = y0 + nL * pitch + 0.1;
      for (const [a, b] of [[v0 + 0.03, m - hw], [m + hw, v1 - 0.03]]) for (const [p, q] of [[0, 2.2], [2.215, 4.5], [4.515, h]]) box('paint', u, (p + q) / 2, (a + b) / 2, t, q - p, b - a, RUST.clone().multiplyScalar(0.88 + hash2(k, p) * 0.2));
      box('paint', u, y0 / 2, m, t, y0, hw * 2, RUST); box('paint', u, (yTop + h) / 2, m, t, h - yTop, hw * 2, RUST);
      const P3 = (v: number, y: number, o: number): [number, number, number] => { const p = at(u + o, v); return [p[0], y, p[1]]; }, g = kit.buf('paint', ...at(u, m)), n: [number, number, number] = [-Math.cos(A), 0, Math.sin(A)];
      const leaf = (q: [number, number, number][], s: number) => { const i = q.map((p) => g.vert(p[0], p[1], p[2], n[0] * s, 0, n[2] * s, p[2], p[1], RUST)); if (s > 0) g.quad(i[0], i[1], i[2], i[3]); else g.quad(i[3], i[2], i[1], i[0]); };
      for (let i = 0; i <= nL; i++) for (const e of [-1, 1]) { // what stands between the cuts: two slanting strips that meet in the middle
        const y = y0 + i * pitch - 0.02, b = 0.13, q = (o: number): [number, number, number][] => { const r = [P3(m, y - dy * 0.55, o), P3(m + e * hw, y + dy * 0.45, o), P3(m + e * hw, y + dy * 0.45 + b, o), P3(m, y - dy * 0.55 + b, o)]; return e < 0 ? [r[1], r[0], r[3], r[2]] : r; };
        leaf(q(-t / 2), 1); leaf(q(t / 2), -1);
      }
      box('dark', u, h / 2, v0 + 0.02, 0.1, h, 0.05, col('#2c1a13')); box('dark', u, h / 2, v1 - 0.02, 0.1, h, 0.05, col('#2c1a13'));
      c.addPolygon(R(u - 0.1, v0, 0, v1), h, 'metal', 'wall');
    } else { // rods between two posts on three rails
      const door = d0 > v0 && d0 < v1, y0 = door ? 2.5 : 0.1;
      for (const v of [v0 + 0.06, v1 - 0.06, ...(door ? [d0 - 0.04, d1 + 0.04] : [])]) box('metal', u, h / 2, v, 0.09, h, 0.09, STEEL);
      const B = kit.buf('metal', ...at(u, m)), rod = (v: number, a: number, b: number) => { const p = at(u, v); B.box(p[0], (a + b) / 2, p[1], 0.035, b - a, 0.035, A, STEEL); };
      for (let v = v0 + 0.22; v < v1 - 0.15; v += 0.145) rod(v, door && v > d0 - 0.05 && v < d1 + 0.05 ? y0 : 0.1, h - 0.04);
      for (const y of [2.35, 4.6, h - 0.05]) box('metal', u + 0.05, y, m, 0.05, 0.07, S.w - 0.1, STEEL);
      if (door) { box('metal', u, 2.5, (d0 + d1) / 2, 0.12, 0.1, d1 - d0, STEEL); c.addPolygon(R(u - 0.1, v0, 0, d0), h, 'metal', 'wall'); c.addPolygon(R(u - 0.1, d1, 0, v1), h, 'metal', 'wall'); c.addPolygon(R(u - 0.1, d0, 0, d1), h - 2.5, 'metal', 'lintel', 2.5); }
      else { box('metal', u + 0.05, 0.12, m, 0.05, 0.07, S.w - 0.1, STEEL); c.addPolygon(R(u - 0.1, v0, 0, v1), h, 'metal', 'wall'); }
      const a = at(u, v0), b = at(u, v1), lush = hash2(k, 17); // (+1 = left of a → b: the lawn)
      // most panels show their rods and what is behind them, every third is overgrown (1:22, 15:11)
      if (door) creepers(kit, a, b, 2.9, h, 1, 0.06, (s) => s < 1.1 || s > 3.1);
      else if (lush > 0.64) { creepers(kit, a, b, 0, h, 1, 0.06, () => true); creepers(kit, a, b, h * 0.4, h, 1, 0.08, (s) => Math.sin(s * 1.9 + k) > 0); }
      else creepers(kit, a, b, 0, h * (0.25 + lush * 0.8), 1, 0.06, (s) => Math.sin(s * 1.5 + k * 2.1) > -0.1);
    }
  }
  box('dark', u, ROOF + 0.74, (S.v0 + 86) / 2, 0.16, 0.06, 86 - S.v0, col('#241a15'));
  // slab edges behind the screen where the floors are open; kerb and rail on the ground floor
  box('concrete', 0.1, (UNDER + ROAD) / 2, (S.v0 + wallFrom) / 2, 0.24, T, wallFrom - S.v0, CONC); box('metal', 0.1, ROAD + 1.0, (S.v0 + wallFrom) / 2, 0.06, 0.06, wallFrom - S.v0, STEEL); box('metal', 0.1, ROAD + 0.55, (S.v0 + wallFrom) / 2, 0.05, 0.05, wallFrom - S.v0, STEEL);
  for (const v of COLS) if (v > S.v0 && v < wallFrom) for (const [a, b] of [[LOW, UNDER], [ROAD, CEIL]]) { if (a === LOW && v > d0 - 0.4 && v < d1 + 0.4) continue; box('white', 0.2, (a + b) / 2, v, 0.4, b - a, 0.4, col('#d8d4ca')); }
  // the green wall behind and beyond it, with dark windows on both floors, and the door of the way out below the PIL
  const [e0, e1] = L.exit, [s0, s1] = L.store;
  for (const [a, b] of [[wallFrom, e0], [e1, s0], [s1, LEN]]) solid('paint', 0, a, 0.2, b, LOW, ROAD, GREEN);
  for (const [a, b] of [[e0, e1], [s0, s1]]) { solid('paint', 0, a, 0.2, b, 2.35, ROAD, GREEN, 'lintel'); for (const v of [a + 0.03, b - 0.03]) box('dark', 0.05, 1.18, v, 0.34, 2.36, 0.07, DARK); box('dark', 0.05, 2.35, (a + b) / 2, 0.34, 0.07, b - a, DARK); }
  solid('paint', 0, wallFrom, 0.2, LEN, ROAD, ROOF, GREEN);
  box('white', -0.03, 2.72, (e0 + e1) / 2 - 0.1, 0.05, 0.42, 1.0, col('#d9d4c8')); box('concrete', -0.35, 0.03, (e0 + e1) / 2, 0.9, 0.06, e1 - e0 + 0.5, col('#8d897f'));
  for (let v = wallFrom + 1.6, i = 0; v < LEN - 1; v += 2.05, i++) for (const y of [LOW + 1.6, ROAD + 1.65]) { if (y < ROAD && (v > e0 - 1 && v < e1 + 1 || v > s0 - 1 && v < s1 + 1)) continue; pane(box, 0, v, y, 1.3, 1.25, -1, y < ROAD && v < L.robV0 - 1 || y > ROAD && v < L.v0 - 1); }
  // lamps on the wall by both doors (a bulkhead each)
  for (const v of [e0 - 0.6, s1 + 0.6]) { box('metal', -0.08, 2.5, v, 0.16, 0.2, 0.3, col('#4a4f52')); box('emissive', -0.17, 2.5, v, 0.03, 0.14, 0.24, WHITE); const p = at(-0.8, v); kit.lampPoints.push(new THREE.Vector3(p[0], 2.4, p[1])); }
}

/** East wall over the lane (0:43–0:46): green, two rows of small windows, steel doors, down pipes; the lane, the wall and bank opposite. */
function eastSide(kit: WorldKit, box: BoxFn, solid: SolidFn, flat: (key: DetailKey, poly: V2[], y: number, color: THREE.Color, uv: number, down?: boolean) => void, laneY: (v: number) => number): void {
  const c = kit.collision, Q = P.lane, [d0, d1] = Q.door, wc = (W + Q.u1) / 2;
  for (const [a, b] of [[0, YV], [YV, d0], [d1, V2S]]) { solid('paint', W - 0.2, a, W, b, LOW, a ? ROAD : UNDER, GREEN); }
  solid('paint', W - 0.2, d0, W, d1, 2.7, ROAD, GREEN, 'lintel'); solid('paint', W - 0.2, YV, W, V2S, ROAD, ROOF, GREEN);
  box('paint', W + 0.01, (ROAD + 1.0) / 2, YV / 2 + 1.3, 0.03, ROAD + 1.0, 0.02, GREEN);
  box('white', W - 0.22, (LOW + UNDER) / 2, d0 / 2, 0.03, UNDER - LOW, d0 - 0.2, col('#cfcac0')); box('white', W - 0.22, (ROAD + CEIL) / 2, (YV + V2S) / 2, 0.03, CEIL - ROAD, V2S - YV - 1, col('#cfcac0'));
  for (let v = YV + 2.2, i = 0; v < V2S - 1; v += 2.55, i++) {
    pane(box, W, v, ROAD + 1.85, 1.15, 1.05, 1);
    if (v > d0 - 1.2 && v < d1 + 1.2) continue;
    const y = laneY(v), yc = y + 1.75; if (yc + 0.35 < UNDER - 0.35 && i % 4 !== 1) pane(box, W, v, yc, 0.95, 0.7, 1);
    if (i % 4 === 1 && y + 2.1 < ROAD && i < 12) { box('metal', W + 0.03, y + 1.03, v, 0.07, 2.06, 1.0, col('#6b7a72')); box('dark', W + 0.07, y + 1.5, v, 0.01, 0.4, 0.3, DARK); box('metal', W + 0.09, y + 1.0, v + 0.36, 0.05, 0.03, 0.14, col('#c4c8c8')); }
    if (i % 5 === 3) box('paint', W + 0.07, (ROOF + y) / 2, v + 1.25, 0.1, ROOF - y, 0.1, col('#39684e'));
  }
  // way in from the lane: a white jamb each side, yellow and black on the lintel
  for (const v of [d0 + 0.15, d1 - 0.15]) { box('white', W - 0.1, 1.35, v, 0.34, 2.7, 0.3, WHITE); c.addPolygon(R(W - 0.27, v - 0.15, W + 0.07, v + 0.15), 2.7, 'concrete', 'pier'); }
  for (let k = 0; k < 15; k++) box('paint', W + 0.02, 2.56 + 0.14, d0 + 0.2 + (k * (d1 - d0 - 0.4)) / 14, 0.05, 0.28, (d1 - d0) / 15, k % 2 ? DARK : col('#d9b23a'));

  // lane: mouth level with the walkway, down to the lower floor, a short level end
  const n = 14, cc = col('#a29d93'), N = (a: number, b: number): [number, number, number] => { const dy = laneY(b) - laneY(a), l = Math.hypot(b - a, dy), s = at(0, 0), e = at(0, 1); return [(-dy / l) * (e[0] - s[0]), (b - a) / l, (-dy / l) * (e[1] - s[1])]; };
  flat('concrete', R(W, -0.3, Q.u1, Q.vTop), ROAD + 0.012, cc, 3);
  for (let i = 0; i < n; i++) {
    const a = Q.vTop + ((Q.vFoot - Q.vTop) * i) / n, b = Q.vTop + ((Q.vFoot - Q.vTop) * (i + 1)) / n, m = N(a, b), g = kit.buf('concrete', ...at(wc, (a + b) / 2)), v = ([[W, a], [Q.u1, a], [Q.u1, b], [W, b]] as V2[]).map(([u, q]) => { const p = at(u, q); return g.vert(p[0], laneY(q) + 0.055, p[1], m[0], m[1], m[2], p[0] / 3, -p[1] / 3, cc); });
    g.quad(v[0], v[3], v[2], v[1]);
    for (let k = 1; k < 4; k++) { const q = a + ((b - a) * k) / 4; box('concrete', wc, laneY(q) + 0.05, q, Q.u1 - W - 0.3, 0.025, 0.07, col('#8a867d')); }
  }
  flat('concrete', R(W, Q.vFoot, Q.u1, Q.vEnd), 0.055, cc, 3);
  c.addPolygon(R(W, -0.3, Q.u1, Q.vTop), ROAD, 'concrete', 'ramp');
  c.addRamp(R(W, Q.vTop, Q.u1, Q.vFoot), at(wc, Q.vTop), at(wc, Q.vFoot), ROAD, LOW, 'concrete', 'ramp');
  box('dark', wc, 0.06, Q.vFoot - 0.2, Q.u1 - W - 0.2, 0.02, 0.3, col('#2f3133')); for (let u = W + 0.25; u < Q.u1 - 0.2; u += 0.13) box('metal', u, 0.075, Q.vFoot - 0.2, 0.05, 0.02, 0.28, col('#6b6e70')); // drain at the foot

  // the wall to the neighbours: cream and green plaster against the higher ground, chain link on posts above it
  const wallC = col('#b9bd9f'), wallG = col('#8fa584'), cap = col('#8b8a7c');
  for (let v = -0.3; v < Q.vEnd; v += 2.2) {
    const b = Math.min(v + 2.2, Q.vEnd + 0.2), m = (v + b) / 2, lo = laneY(m), q = at(Q.u1 + 1.6, m), bank = terrainY(q[0], q[1]), h = Math.max(bank + 0.45, lo + 1.5), lean = Math.min(lo, bank);
    box('plaster', Q.u1 + 0.13, (lean - 0.3 + h) / 2, m, 0.26, h - lean + 0.3, b - v + 0.01, v < 24 ? wallC : wallG); box('concrete', Q.u1 + 0.09, h + 0.04, m, 0.34, 0.08, b - v + 0.01, cap); // (flush on the far side: beyond it the ground is raised, terrain.ts)
    c.addPolygon(R(Q.u1, v, Q.u1 + 0.26, b), Math.max(h, lo + 2.9) - LOW + 0.3, 'concrete', 'wall', LOW - 0.3);
    const t = Math.max(h + 1.2, lo + 2.9); { const p = at(Q.u1 + 0.13, v), r = at(Q.u1 + 0.13, b); kit.buf('mesh', p[0], p[1]).wallQuad(p, r, h + 0.08, t, col('#9ba19c'), 0.5); kit.box('metal', p[0], (h + t) / 2, p[1], 0.06, t - h, 0.06, A, col('#8d8a72')); kit.segBox('metal', p, r, t - 0.03, t + 0.02, 0.05, col('#8d8a72')); }
  }
  // end of the lane: green sheets on a steel frame, the trees of the strip behind them over the top
  solid('paint', W, Q.vEnd, Q.u1 + 0.2, Q.vEnd + 0.1, LOW, 2.9, col('#3f6f52')); for (let u = W + 0.15; u < Q.u1; u += 0.3) box('paint', u, 1.45, Q.vEnd - 0.02, 0.09, 2.9, 0.05, col('#376349')); for (const y of [0.25, 2.8]) box('metal', wc, y, Q.vEnd - 0.05, Q.u1 - W, 0.07, 0.06, STEEL);
  for (const [v, k] of [[63.5, 0.8], [70, 0.95], [77, 0.85], [82, 0.6]]) { const p = at(wc + 0.3, v); kit.addTree(k > 0.9 ? 'rain' : 'neem', p[0], p[1], k, false); }
  // the "17" post and a lamp on the lane's outer side
  box('white', Q.u1 - 0.42, laneY(6) + 1.05, 6, 0.5, 2.1, 0.62, WHITE); box('paint', Q.u1 - 0.42, laneY(6) + 1.05, 5.68, 0.44, 1.9, 0.02, col('#e9dfdc')); for (const s of [-1, 1]) seventeen(box, Q.u1 - 0.42, laneY(6) + 1.45, 6 + s * 0.325); c.addPolygon(R(Q.u1 - 0.7, 5.6, Q.u1, 6.4), 2.1, 'concrete', 'post', laneY(6) - 0.1);
  for (const v of [24, 44]) { const y = laneY(v) + 2.55; box('metal', W + 0.08, y, v, 0.18, 0.18, 0.34, col('#4a4f52')); box('emissive', W + 0.18, y, v, 0.03, 0.13, 0.28, WHITE); const p = at(W + 1, v); kit.lampPoints.push(new THREE.Vector3(p[0], y, p[1])); }
}
/** The figures 17 in red strokes. */
function seventeen(box: BoxFn, u: number, y: number, v: number): void {
  const red = col('#a5352c'); box('paint', u - 0.1, y, v, 0.05, 0.34, 0.012, red); box('paint', u - 0.13, y + 0.12, v, 0.05, 0.05, 0.012, red); box('paint', u + 0.08, y + 0.145, v, 0.2, 0.05, 0.012, red); box('paint', u + 0.12, y + 0.02, v, 0.05, 0.22, 0.012, red); box('paint', u + 0.07, y - 0.12, v, 0.05, 0.12, 0.012, red);
}

/**
 * Reflecting pool under the entry walkway's tall grey retaining wall (1:04–1:10). The wall's face is terrain (terrain.ts); here its
 * parapet, built flat and lifted onto the walkway's slope piece by piece, and the fountain grass at its foot.
 */
function poolCourt(kit: WorldKit): void {
  const c = kit.collision, G = P.retainingWall, n = Math.ceil((G.x1 - G.x0) / 2), dark = col('#5f6163');
  for (let k = 0; k < n; k++) { // (the walkway's slope starts at x0 and ends 2 dm south of z: nothing of the parapet may stand across those lines, or it is lifted in two halves)
    const xa = G.x0 + (k ? ((G.x1 - G.x0) * k) / n : 0.06), xb = G.x0 + ((G.x1 - G.x0) * (k + 1)) / n;
    kit.segBox('concrete', [xa, G.z], [xb, G.z], 0, G.h, 0.35, dark, 0, 0.01, 0.5); kit.segBox('granite', [xa, G.z], [xb, G.z], G.h, G.h + 0.08, 0.4, col('#2c2e30'), -0.015, 0);
    c.addSegment([xa, G.z], [xb, G.z], 0.35, G.h + 0.08, 'concrete', 'wall');
  }
  const set = tuftSet(kit, false);
  kit.buf('stone', G.x0, G.z + 0.5).flatPoly([[G.x0 + 0.3, G.z + 0.25], [G.x1 - 0.5, G.z + 0.25], [G.x1 - 0.5, G.z + 1.15], [G.x0 + 0.3, G.z + 1.15]], 0.07, col('#4a3d30'), 2);
  for (let x = G.x0 + 0.6; x < G.x1 - 0.6; x += 0.42) { const h = hash2(x, 3); kit.addInst(set, new THREE.Vector3(x, 0.05, G.z + 0.55 + h * 0.4), h * 6.28, new THREE.Vector3(0.75 + h * 0.3, 0.75 + hash2(x, 9) * 0.5, 0.75 + h * 0.3), GRASS_TINT.clone().multiplyScalar(0.9 + h * 0.25)); }
  const q = P.pool, pc = col('#2c2f31'), ring: V2[] = [[q.x0, q.z0], [q.x1, q.z0], [q.x1, q.z1], [q.x0, q.z1]];
  for (let i = 0; i < 4; i++) kit.segBox('polished', ring[i], ring[(i + 1) % 4], 0, 0.45, 0.35, pc, 0, 0.35, 0.5);
  kit.buf('glass', (q.x0 + q.x1) / 2, (q.z0 + q.z1) / 2).flatPoly(ring, 0.32, col('#1f2d33'), 4);
  for (let x = q.x0 + 1.4; x < q.x1; x += 2.4) { kit.box('metal', x, 0.38, (q.z0 + q.z1) / 2, 0.05, 0.14, 0.05, 0, col('#b9bdbf')); } // nozzles
  c.addPolygon([[q.x0 - 0.18, q.z0 - 0.18], [q.x1 + 0.18, q.z0 - 0.18], [q.x1 + 0.18, q.z1 + 0.18], [q.x0 - 0.18, q.z1 + 0.18]], 0.45, 'concrete', 'pool');
}

/**
 * The innovation labs across the building's south end (the owner's sketch): see layout.ts PARKING. The shell (walls, stair) is always
 * drawn; furniture, linings, ceilings, lights and signs sit in a distance-culled group. Look of the PIL: PARKING_PIL_NOTES.md (black laminate
 * desks, desktop PCs with dual monitors, an orange task chair, a drone build on a workbench, cream plaster, whiteboard).
 */
function buildLabs(kit: WorldKit): void {
  const c = kit.collision, wallH = CEIL - ROAD;
  const cream = col('#ebe2cf'), frame = col('#2b2f33'), white = col('#f4f3ef'), grey = col('#cfcac2');
  const box = (key: DetailKey, u: number, y: number, v: number, su: number, sy: number, sv: number, color: THREE.Color, uv = 0.5) => { const p = at(u, v); kit.box(key, p[0], y, p[1], su, sy, sv, A, color, uv); };
  /** straight wall along u or v between two points, with door gaps (ranges along it) and lintels */
  const wall = (p0: V2, p1: V2, gaps: V2[] = [], y0 = ROAD, y1 = CEIL, color = cream) => {
    const alongV = p0[0] === p1[0], e = alongV ? p1[1] : p1[0], q = (s: number): V2 => (alongV ? at(p0[0], s) : at(s, p0[1])), lintel = y0 + 2.2;
    let s = alongV ? p0[1] : p0[0];
    for (const [g0, g1] of [...gaps, [e, e] as V2]) {
      if (g0 > s + 0.01) { kit.segBox('white', q(s), q(g0), y0, y1, 0.2, color, 0, 0, 0.5); c.addPolygon(segPoly(q(s), q(g0), 0.2), y1 - y0, 'concrete', 'wall', y0); }
      if (g1 > g0) {
        kit.segBox('white', q(g0), q(g1), lintel, y1, 0.2, color, 0, 0, 0.5); c.addPolygon(segPoly(q(g0), q(g1), 0.2), y1 - lintel, 'concrete', 'lintel', lintel);
        for (const t of [g0, g1]) { const p = q(t); kit.box('metal', p[0], y0 + 1.1, p[1], alongV ? 0.24 : 0.08, 2.2, alongV ? 0.08 : 0.24, A, frame); }
      }
      s = g1;
    }
  };
  const inW = 0.2, inE = W2 - 0.22, inS = LEN - 0.22; // inner faces of the building's outer walls
  // --- ground floor: PIL north wall with two windows to the parking, PIL / lobby + Robotics wall with the PIL's door, Robotics north wall with its
  // door (its east part is the stairwell's south wall), lobby / stairwell wall open at the landing, stairwell north wall
  wall([inW, L.v0], [L.uMid, L.v0]);
  wall([L.uMid, L.v0], [L.uMid, inS], [PIL_DOOR]);
  wall([L.uMid, L.robV0], [inE, L.robV0], [ROBOTICS_DOOR]);
  wall([L.lobbyU1, L.v0], [L.lobbyU1, L.robV0], [[ST.v0 + 0.1, ST.vLand - 0.05]]);
  wall([L.lobbyU1, L.v0], [inE, L.v0], [], LOW, CEIL);
  // the lobby's opening onto the parking: a band over its full width
  box('white', (L.uMid + L.lobbyU1) / 2, (ROAD + 2.5 + CEIL) / 2, L.v0, L.lobbyU1 - L.uMid, CEIL - ROAD - 2.5, 0.2, cream);
  c.addPolygon(R(L.uMid, L.v0 - 0.1, L.lobbyU1, L.v0 + 0.1), CEIL - ROAD - 2.5, 'concrete', 'lintel', ROAD + 2.5);
  for (const u of [3.4, 8.9]) { box('metal', u, ROAD + 1.6, L.v0 - 0.02, 2.5, 1.2, 0.22, frame); box('glass', u, ROAD + 1.6, L.v0 - 0.03, 2.36, 1.06, 0.24, col('#4a5860')); } // the PIL's windows to the parking
  // --- stair
  const su0 = ST.u0, su1 = inE, sm = (su0 + su1) / 2, sw = su1 - su0;
  box('granite', sm, ROAD / 2, (ST.v0 + ST.vLand) / 2 + 0.05, sw, ROAD, ST.vLand - ST.v0 - 0.1, col('#b3aea6'));
  c.addPolygon(R(su0, ST.v0 + 0.1, su1, ST.vLand), ROAD, 'concrete', 'landing', LOW);
  const steps = 18, run = (ST.v1 - ST.vLand) / steps, rise = ROAD / steps;
  for (let k = 0; k < steps; k++) { const va = ST.vLand + k * run, h = ROAD - (k + 1) * rise; if (h > 0.001) { box('granite', sm, h / 2, va + run / 2, sw, h, run + 0.01, col(k % 2 ? '#b3aea6' : '#a7a29a')); box('dark', sm, h + 0.002, va + 0.03, sw - 0.1, 0.006, 0.04, col('#4a4742')); } }
  c.addRamp(R(su0, ST.vLand, su1, ST.v1), at(sm, ST.vLand), at(sm, ST.v1), ROAD, LOW, 'concrete', 'stair');
  for (const u of [su0 + 0.08, su1 - 0.08]) { const p = at(u, ST.vLand), q = at(u, ST.v1); kit.buf('metal', p[0], p[1]).beam([p[0], ROAD + 0.92, p[1]], [q[0], LOW + 0.92, q[1]], 0.05, 0.05, col('#8d9398')); } // hand rails on the walls
  // --- the lower floor below the labs: the parking runs on to the corridor's wall; corridor from the stair's foot west to the exit; a store south of it
  const cw = [L.robV0, L.corrV1];
  wall([inW, cw[0]], [L.lobbyU1, cw[0]], [], LOW, UNDER, grey);
  wall([L.lobbyU1, L.v0], [L.lobbyU1, cw[0]], [], LOW, UNDER, grey);
  wall([inW, cw[1]], [inE, cw[1]], [[17.2, 19.2]], LOW, UNDER, grey);
  for (let u = 2.4; u < W2 - 1; u += 3.6) { box('emissive', u, UNDER - 0.03, (cw[0] + cw[1]) / 2, 1.2, 0.05, 0.1, WHITE); box('emissive', u + 0.9, UNDER - 0.03, (cw[1] + LEN) / 2, 1.2, 0.05, 0.1, WHITE); }
  for (const u of [2.2, 11, 18.4]) { const p = at(u, (cw[0] + cw[1]) / 2); kit.lampPoints.push(new THREE.Vector3(p[0], UNDER - 0.3, p[1])); }
  box('paint', 0.24, 2.62, (L.exit[0] + L.exit[1]) / 2, 0.04, 0.2, 0.5, col('#1f9d55')); // exit sign over the way out, inside
  for (const v of cw) for (const s of [v === cw[0] ? 1 : -1]) { box('paint', (inW + L.lobbyU1) / 2, 0.55, v + s * 0.105, L.lobbyU1 - inW, 1.1, 0.012, col('#7f9a8a')); }

  // ------------------------------------------------------------------ culled interior detail
  const g = new GroupKit(kit);
  const gb = (key: DetailKey, u: number, y: number, v: number, su: number, sy: number, sv: number, yaw = 0, color?: THREE.Color, uv = 1) => { const p = at(u, v); g.box(key, p[0], y, p[1], su, sy, sv, A + yaw, color, uv); };
  const light = (u: number, v: number, su: number, sv: number) => { const p = at(u, v); g.light(p[0], CEIL - 0.27, p[1], su, 0.03, sv, A); };
  const pil = R(inW, L.v0 + 0.1, L.uMid - 0.1, inS), lobby = R(L.uMid + 0.1, L.v0 + 0.1, L.lobbyU1 - 0.1, L.robV0 - 0.1), rob = R(L.uMid + 0.1, L.robV0 + 0.1, inE, inS);
  g.b('polished').flatPoly(pil, ROAD + 0.012, col('#d8d0bf'), 1.6); // pale terrazzo
  g.b('polished').flatPoly(lobby, ROAD + 0.012, col('#d8d2c6'), 1.2);
  g.b('concrete').flatPoly(rob, ROAD + 0.012, col('#6f7479'), 1);
  for (const r of [pil, lobby, rob]) g.ceil.flatPoly(r, CEIL - 0.25, white, 2, true); // false ceilings with light panels
  for (let v = L.v0 + 2; v < LEN - 1; v += 2.7) for (const u of [2.6, 6.3, 10]) light(u, v, 1.2, 0.3);
  for (let v = L.robV0 + 1.6; v < LEN - 1; v += 2.5) for (const u of [L.uMid + 2.4, L.uMid + 6.2, L.uMid + 10]) light(u, v, 1.2, 0.3);
  for (const u of [L.uMid + 2.2, L.uMid + 5.8]) light(u, (L.v0 + L.robV0) / 2, 1.6, 0.6);
  // linings on the outer walls
  const south = (L.v0 + LEN) / 2, robM = (L.robV0 + inS) / 2;
  gb('white', inW + 0.02, (ROAD + CEIL) / 2, south, 0.04, wallH, LEN - L.v0 - 0.3, 0, cream, 0.5);
  gb('white', inE - 0.02, (ROAD + CEIL) / 2, robM, 0.04, wallH, inS - L.robV0 - 0.2, 0, white, 0.5);
  gb('white', W2 / 2, (ROAD + CEIL) / 2, inS - 0.02, W2 - 0.5, wallH, 0.04, 0, cream, 0.5);
  for (let u = 1.9; u < W2 - 1; u += 2.35) { // the south windows from inside, their roller blinds down
    if (Math.abs(u - L.uMid) < 1) continue;
    gb('metal', u, ROAD + 1.65, inS - 0.05, 1.7, 1.3, 0.04, 0, frame); gb('white', u, ROAD + 1.7, inS - 0.08, 1.54, 1.1, 0.02, 0, col('#d9d6cb')); gb('metal', u, ROAD + 1.14, inS - 0.09, 1.54, 0.03, 0.04, 0, col('#9aa0a6'));
  }

  // PIL: two rows of black desks with a low partition down the middle, sockets on the skirt, dual monitors (the PCs with their towers:
  // dressing/south.ts) and orange chairs; a drone build on a workbench by the north wall
  const black = col('#1e1f21'), dark = col('#1c1f22'), socket = col('#e4e2da');
  for (const r of PIL_ROWS) {
    const bz = L.v0 + r, bw = 1.4, [b0, b1] = PIL_DESK, um = (b0 + b1) / 2, w = b1 - b0;
    gb('wood', um, ROAD + 0.75, bz, w, 0.04, bw, 0, black); gb('wood', um, ROAD + 0.6, bz, w + 0.04, 1.2, 0.05, 0, black);
    for (let k = 0; k <= 4; k++) gb('wood', b0 + 0.02 + ((w - 0.04) * k) / 4, ROAD + 0.37, bz, 0.04, 0.72, bw - 0.12, 0, black);
    c.addPolygon(R(b0, bz - bw / 2, b1, bz + bw / 2), 0.8, 'wood', 'prop', ROAD);
    for (const u of labSeats(b0, b1, 1.3)) for (const sd of [-1, 1]) {
      const mu = u - sd * 0.54, mv = bz + sd * 0.2, a = sd * 0.16; // the second monitor, on its foot
      gb('dark', mu, ROAD + 1.07, mv, 0.48, 0.3, 0.03, a, dark); gb('dark', mu, ROAD + 0.87, mv - sd * 0.02, 0.05, 0.2, 0.03, a, dark); gb('dark', mu, ROAD + 0.78, mv, 0.24, 0.015, 0.17, a, dark);
      gb('dark', u, ROAD + 0.62, bz + sd * 0.2, 1.24, 0.22, 0.02, 0, black);
      for (const o of [-0.3, 0.3]) { gb('white', u + o, ROAD + 0.62, bz + sd * 0.216, 0.2, 0.09, 0.014, 0, socket); for (const q of [-0.045, 0.045]) gb('dark', u + o + q, ROAD + 0.62, bz + sd * 0.224, 0.03, 0.03, 0.004, 0, dark); }
      const p = at(u, bz + sd * (bw / 2 + 0.5)); chairAt('chair_orange', p[0], ROAD + 0.012, p[1], (sd > 0 ? Math.PI : 0) + A, 0.7);
    }
  }
  // drone workbench: the six-armed frame half built, its battery and wires beside it
  const du = PIL_BENCH[0], dv = PIL_BENCH[1], dy = ROAD + 0.905;
  gb('wood', du, ROAD + 0.88, dv, 3.2, 0.05, 0.9, 0, black); gb('wood', du, ROAD + 0.43, dv - 0.1, 3.1, 0.82, 0.04, 0, black);
  for (const o of [-1.56, 0, 1.56]) gb('wood', du + o, ROAD + 0.43, dv, 0.04, 0.86, 0.84, 0, black);
  for (const o of [-1.0, 0.5]) { gb('white', du + o, ROAD + 0.74, dv, 0.26, 0.1, 0.014, 0, socket); for (const q of [-0.06, 0.06]) gb('dark', du + o + q, ROAD + 0.74, dv + 0.009, 0.035, 0.035, 0.004, 0, dark); }
  c.addPolygon(R(du - 1.6, dv - 0.45, du + 1.6, dv + 0.45), 0.92, 'wood', 'prop', ROAD);
  const [qx, qz] = at(du - 0.45, dv), B = g.b('dark'), alu = col('#c9ccce');
  g.box('metal', qx, dy + 0.13, qz, 0.17, 0.012, 0.17, 0.2, alu); g.box('metal', qx, dy + 0.175, qz, 0.15, 0.012, 0.15, 0.2, alu); g.box('paint', qx, dy + 0.15, qz, 0.11, 0.035, 0.07, 0.2, col('#2c6b3f')); // plates and flight controller
  for (let k = 0; k < 6; k++) {
    const a = 0.2 + (k * Math.PI) / 3, ex = qx + Math.cos(a) * 0.31, ez = qz + Math.sin(a) * 0.31, u = a * 1.7 + 0.4;
    B.beam([qx + Math.cos(a) * 0.07, dy + 0.135, qz + Math.sin(a) * 0.07], [ex, dy + 0.135, ez], 0.022, 0.016, dark);
    B.beam([ex, dy + 0.12, ez], [ex, dy + 0.18, ez], 0.036, 0.036, col('#3a3d42'));
    if (k !== 4) B.beam([ex - Math.cos(u) * 0.12, dy + 0.186, ez - Math.sin(u) * 0.12], [ex + Math.cos(u) * 0.12, dy + 0.19, ez + Math.sin(u) * 0.12], 0.024, 0.005, col(k % 3 ? '#dfe1e0' : '#17191b'));
    if (k % 2 === 0) B.beam([qx + Math.cos(a) * 0.12, dy + 0.13, qz + Math.sin(a) * 0.12], [qx + Math.cos(a) * 0.2, dy, qz + Math.sin(a) * 0.2], 0.012, 0.012, dark);
  }
  for (let k = 0; k < 10; k++) { const a = (k / 10) * 6.283, b = ((k + 1) / 10) * 6.283, zf = qz + 0.2; g.b('paint').beam([qx + 0.02 + Math.cos(a) * 0.075, dy + 0.085 + Math.sin(a) * 0.075, zf], [qx + 0.02 + Math.cos(b) * 0.075, dy + 0.085 + Math.sin(b) * 0.075, zf], 0.03, 0.014, col('#3fae4c')); } // the green guard ring
  g.box('paint', qx + 0.52, dy + 0.02, qz + 0.12, 0.14, 0.04, 0.05, 0.5, col('#2b57a5')); g.box('paint', qx + 0.5, dy + 0.01, qz - 0.16, 0.09, 0.02, 0.06, -0.3, col('#b5382c'));
  // (steel racks, lockers and a cupboard along the west wall: dressing/south.ts)
  c.addPolygon(R(inW, L.v0 + 1.6, inW + 0.72, LEN - 2.4), 2.0, 'metal', 'shelf', ROAD);
  // whiteboard and posters on the PIL's east wall, south of its door (what is on them: labSigns)
  const frameBox = (u: number, y: number, v: number, h: number, w: number, tone: THREE.Color) => { for (const d of [-1, 1]) { gb('metal', u, y + (d * h) / 2, v, 0.035, 0.03, w + 0.03, 0, tone); gb('metal', u, y, v + (d * w) / 2, 0.035, h + 0.03, 0.03, 0, tone); } };
  gb('metal', L.uMid - 0.16, ROAD + 0.83, L.v0 + 6.6, 0.09, 0.03, 3.2, 0, col('#9aa0a6')); frameBox(L.uMid - 0.115, ROAD + 1.45, L.v0 + 6.6, 1.2, 3.2, col('#9aa0a6'));

  // lobby: a bench and a notice board on its stairwell wall, a second bench by the Robotics wall
  const lu = L.lobbyU1 - 0.45, lv = (ST.vLand + L.robV0) / 2 + 0.2;
  gb('wood', lu, ROAD + 0.42, lv, 0.45, 0.06, 2.4, 0, col('#8a6a48')); gb('metal', lu, ROAD + 0.2, lv, 0.35, 0.4, 2.2, 0, dark); c.addPolygon(R(lu - 0.25, lv - 1.2, lu + 0.25, lv + 1.2), 0.46, 'wood', 'prop', ROAD);
  frameBox(L.lobbyU1 - 0.115, ROAD + 1.55, lv, 0.9, 1.6, col('#6b4a30'));

  // Robotics lab: two rows of desks with PCs facing the door, a long workbench along the south wall, a teal wall with a screen at the east end
  const [r0, r1] = ROB_DESK, rm = (r0 + r1) / 2;
  for (const r of ROB_ROWS) {
    const dz = L.robV0 + r;
    gb('wood', rm, ROAD + 0.74, dz, r1 - r0, 0.04, 0.75, 0, col('#e9e6df')); gb('metal', rm, ROAD + 0.37, dz, r1 - r0 - 0.2, 0.7, 0.05, 0, col('#80868b')); for (const u of [r0 + 0.05, rm, r1 - 0.05]) gb('metal', u, ROAD + 0.36, dz, 0.05, 0.72, 0.68, 0, col('#80868b'));
    c.addPolygon(R(r0, dz - 0.38, r1, dz + 0.38), 0.78, 'wood', 'prop', ROAD);
    for (const u of labSeats(r0, r1, 1.15)) { const p = at(u, dz + 0.7); chairAt('chair', p[0], ROAD + 0.012, p[1], Math.PI + A, 0.7); } // (a PC at every seat: dressing/south.ts)
  }
  const wb: V2 = [18.6, 23.6], wv = inS - 0.42; // the workbench: vices, a small arm on a plate, boxes of parts
  gb('wood', (wb[0] + wb[1]) / 2, ROAD + 0.86, wv, wb[1] - wb[0], 0.06, 0.74, 0, col('#9a7b55')); for (const u of [wb[0] + 0.1, (wb[0] + wb[1]) / 2, wb[1] - 0.1]) gb('metal', u, ROAD + 0.42, wv, 0.06, 0.84, 0.66, 0, col('#5d6468')); gb('wood', (wb[0] + wb[1]) / 2, ROAD + 0.25, wv, wb[1] - wb[0] - 0.2, 0.03, 0.6, 0, col('#8c8f8e'));
  c.addPolygon(R(wb[0], wv - 0.38, wb[1], inS), 0.9, 'wood', 'prop', ROAD);
  { const p = (u: number, y: number): [number, number, number] => { const q = at(u, wv); return [q[0], ROAD + 0.89 + y, q[1]]; }, or = col('#d9731f'), K = g.b('paint'); gb('metal', 20.2, ROAD + 0.9, wv, 0.5, 0.02, 0.5, 0, alu); K.cylinder(p(20.2, 0)[0], ROAD + 0.9, p(20.2, 0)[2], 0.1, 0.12, 12, dark); K.beam(p(20.2, 0.1), p(20.35, 0.45), 0.08, 0.08, or); K.beam(p(20.35, 0.45), p(20.75, 0.5), 0.07, 0.07, or); K.beam(p(20.75, 0.5), p(20.85, 0.3), 0.05, 0.05, dark);
    for (const [u, t] of [[21.6, '#2f5fa0'], [21.95, '#b5382c'], [22.3, '#2f5fa0'], [22.75, '#8a8f92']] as [number, string][]) gb('paint', u, ROAD + 0.97, wv + 0.14, 0.28, 0.16, 0.34, 0, col(t)); gb('metal', 19.1, ROAD + 0.97, wv - 0.2, 0.12, 0.16, 0.24, 0, col('#3c5d79')); }
  gb('paint', inE - 0.055, ROAD + 1.4, robM, 0.02, 2.8, inS - L.robV0 - 0.3, 0, col('#0f7f8a')); // clear of the lining
  gb('dark', inE - 0.1, ROAD + 1.55, robM, 0.05, 1.18, 2.08, 0, dark);

  const lod = g.build('interior:parking_labs', at(W2 / 2, south), LAB_CULL);
  lod.levels[0].object.add(labSigns()); // over the PIL's door in the lobby and over the Robotics lab's
}

/** middle of the drone workbench by the PIL's north wall (u, v) */
const PIL_BENCH: V2 = [6.9, L.v0 + 1.25];
/** Seats along a desk from u0 to u1. */
function labSeats(u0: number, u1: number, step: number): number[] {
  const out: number[] = [];
  for (let u = u0 + (step === 1.3 ? 0.75 : 0.6); u < u1 - 0.3; u += step) out.push(u);
  return out;
}
/** The labs' PCs [x, z, yaw, desk height] for the set dressing: PIL desks from both sides, the Robotics rows from their south side. */
export function labPCs(): [number, number, number, number][] {
  const out: [number, number, number, number][] = [], put = (u: number, v: number, yaw: number, y: number) => { const p = at(u, v); out.push([p[0], p[1], yaw + A, y]); };
  for (const o of PIL_ROWS) for (const u of labSeats(...PIL_DESK, 1.3)) for (const sd of [-1, 1]) put(u, L.v0 + o + sd * 0.24, sd > 0 ? 0 : Math.PI, ROAD + 0.77);
  for (const r of ROB_ROWS) for (const u of labSeats(...ROB_DESK, 1.15)) put(u, L.robV0 + r - 0.1, 0, ROAD + 0.76);
  return out;
}

/** The labs' signs, whiteboard, posters, notice board and screen on one canvas texture, parented to the culled interior group (whose meshes use world coordinates). */
function labSigns(): THREE.Mesh {
  const cv = document.createElement('canvas');
  cv.width = 1024; cv.height = 896;
  const x = cv.getContext('2d')!;
  // top half: PES Innovation Lab (navy with an orange mark); bottom half: Robotics (white with a teal robot)
  x.fillStyle = '#12284b'; x.fillRect(0, 0, 512, 128);
  x.fillStyle = '#f28c28'; x.fillRect(24, 34, 60, 60);
  x.textBaseline = 'middle';
  // shrink the font until the text fits between the mark and the right edge
  const fit = (text: string, x0: number, y: number, size: number) => {
    for (; size > 16; size -= 2) { x.font = `bold ${size}px sans-serif`; if (x.measureText(text).width <= 500 - x0) break; }
    x.fillText(text, x0, y);
  };
  x.fillStyle = '#ffffff'; fit('PES INNOVATION LAB', 100, 66, 44);
  x.fillStyle = '#ffffff'; x.fillRect(0, 128, 512, 128);
  // a robot head: square jaw, two eyes, an aerial
  x.fillStyle = '#0f7f8a'; x.fillRect(40, 172, 60, 48); x.fillRect(67, 154, 6, 18); x.beginPath(); x.arc(70, 152, 7, 0, 7); x.fill(); x.fillRect(32, 188, 6, 18); x.fillRect(102, 188, 6, 18);
  x.fillStyle = '#ffffff'; for (const ex of [56, 84]) { x.beginPath(); x.arc(ex, 190, 7, 0, 7); x.fill(); } x.fillRect(54, 206, 32, 5);
  x.fillStyle = '#1b1b1b'; fit('ROBOTICS INNOVATION LAB', 112, 194, 40);
  labBoards(x);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  const geo = new THREE.BufferGeometry();
  const pos: number[] = [], uv: number[] = [], idx: number[] = [];
  const quad = (p: [number, number, number][], [u, v, w, h]: [number, number, number, number]) => { // the sheet's rectangle in pixels
    const b = pos.length / 3;
    for (const q of p) { const w = at(q[0], q[2]); pos.push(w[0], q[1], w[1]); } // given as (u, y, v)
    const a = u / cv.width, e = (u + w) / cv.width, t = 1 - v / cv.height, o = 1 - (v + h) / cv.height; uv.push(a, o, e, o, e, t, a, t);
    idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
  };
  // between the door lintels (ROAD + 2.2) and the false ceilings (ceil − 0.25 = ROAD + 2.6); 4:1 like the canvas bands
  const y0 = ROAD + 2.23, y1 = ROAD + 2.55, hw = 0.64;
  // PIL sign on the lobby face of the dividing wall, above the PIL door (facing +x)
  const pz = (PIL_DOOR[0] + PIL_DOOR[1]) / 2, sx = L.uMid + 0.11;
  quad([[sx, y0, pz + hw], [sx, y0, pz - hw], [sx, y1, pz - hw], [sx, y1, pz + hw]], [0, 0, 512, 128]);
  // Robotics sign on the lobby face of the lobby's south wall, above the Robotics door (facing −z)
  const hx = (ROBOTICS_DOOR[0] + ROBOTICS_DOOR[1]) / 2, sz = L.robV0 - 0.11;
  quad([[hx + hw, y0, sz], [hx - hw, y0, sz], [hx - hw, y1, sz], [hx + hw, y1, sz]], [0, 128, 512, 128]);
  // facing west: the whiteboard and four posters in the PIL, the lobby's notice board, the Robotics lab's screen
  const west = (bx: number, y: number, z: number, h: number, w: number, px: [number, number, number, number]) => quad([[bx, y - h / 2, z - w / 2], [bx, y - h / 2, z + w / 2], [bx, y + h / 2, z + w / 2], [bx, y + h / 2, z - w / 2]], px);
  west(L.uMid - 0.11, ROAD + 1.45, L.v0 + 6.6, 1.2, 3.2, [0, 256, 1024, 384]);
  for (let k = 0; k < 4; k++) west(L.uMid - 0.108, ROAD + 1.6 + (k % 2 ? 0.03 : 0), L.v0 + 9.6 + k * 0.7, 0.78, 0.55, [480 + k * 136, 640, 135, 191]);
  west(L.lobbyU1 - 0.11, ROAD + 1.55, (ST.vLand + L.robV0) / 2 + 0.2, 0.9, 1.6, [512, 0, 455, 256]);
  west(W2 - 0.348, ROAD + 1.55, (L.robV0 + LEN - 0.22) / 2, 1.1, 2.0, [0, 640, 465, 256]);
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: tex, roughness: 0.6 }));
  m.name = 'parking:lab_signs'; m.receiveShadow = true;
  return m;
}

/** Whiteboard (1024 × 384 at y 256), notice board (455 × 256 at 512, 0), screen (465 × 256 at 0, 640), posters (135 × 191 from 480, 640). */
function labBoards(x: CanvasRenderingContext2D): void {
  const text = (t: string, px: number, py: number, font: string, c: string, a = 0) => { x.save(); x.translate(px, py); x.rotate(a); x.font = font; x.fillStyle = c; x.fillText(t, 0, 0); x.restore(); };
  const line = (c: string, w: number, ...pts: number[]) => { x.strokeStyle = c; x.lineWidth = w; x.beginPath(); for (let i = 0; i < pts.length; i += 2) x.lineTo(pts[i], pts[i + 1]); x.stroke(); };
  x.lineJoin = x.lineCap = 'round'; x.textAlign = 'left'; x.textBaseline = 'middle';
  const hand = (n: number) => `${n}px "Bradley Hand", "Segoe Print", "Comic Sans MS", cursive`, BLUE = '#2747a0', RED = '#b8332c', GREEN = '#2f7a43', INK = '#25282c';
  // the whiteboard: the hexacopter's wiring, a flight-time sum, a list of jobs
  x.fillStyle = '#eef0ee'; x.fillRect(0, 256, 1024, 384);
  x.globalAlpha = 0.1; for (let i = 0; i < 26; i++) line('#5a6b86', 10 + hash2(i, 1) * 16, hash2(i, 2) * 1024, 270 + hash2(i, 3) * 350, hash2(i, 2) * 1024 + 60 + hash2(i, 5) * 120, 270 + hash2(i, 3) * 350 + (hash2(i, 6) - 0.5) * 40); x.globalAlpha = 1;
  text('HEXA v3', 40, 292, hand(38), BLUE); line(BLUE, 3, 38, 314, 196, 311);
  const cx = 210, cy = 470;
  for (let k = 0; k < 6; k++) { const a = 0.52 + (k * Math.PI) / 3, ex = cx + Math.cos(a) * 118, ey = cy + Math.sin(a) * 104; line(INK, 4, cx + Math.cos(a) * 34, cy + Math.sin(a) * 30, ex, ey); x.strokeStyle = k === 4 ? RED : INK; x.lineWidth = 3; x.beginPath(); x.ellipse(ex, ey, 34, 30, 0, 0, 7); x.stroke(); text(k === 4 ? 'M5 ?!' : `M${k + 1}`, ex - 15, ey, hand(20), k === 4 ? RED : INK); }
  x.strokeStyle = INK; x.lineWidth = 4; x.strokeRect(cx - 34, cy - 24, 68, 48); text('FC', cx - 16, cy + 1, hand(26), GREEN);
  text('11.1 V · 5200 mAh', 410, 300, hand(26), INK); text('22 A at hover', 410, 338, hand(26), INK); text('→ 14 min', 410, 380, hand(34), BLUE); line(BLUE, 3, 410, 402, 566, 399);
  text('minus payload 400 g', 410, 432, hand(22), INK); text('→ 9 min (!)', 410, 466, hand(30), RED);
  line(INK, 3, 420, 600, 420, 500); line(INK, 3, 420, 600, 610, 600); line(GREEN, 4, 424, 512, 460, 518, 500, 532, 540, 556, 580, 592); text('t', 616, 602, hand(20), INK); text('V', 404, 498, hand(20), INK);
  text('TO DO', 700, 292, hand(32), RED); ['solder ESC 5', 'GPS mast', 'props: buy 6 more', 'demo video', 'return soldering iron!!'].forEach((t, i) => { x.strokeStyle = INK; x.lineWidth = 2.5; x.strokeRect(702, 326 + i * 40, 18, 18); if (i === 1 || i === 3) line(GREEN, 4, 704, 334 + i * 40, 711, 343 + i * 40, 726, 320 + i * 40); text(t, 734, 336 + i * 40, hand(25), INK); });
  text('DO NOT RUB', 760, 582, hand(38), RED, -0.05); line(RED, 3, 752, 610, 990, 598); line(RED, 3, 752, 616, 990, 604);
  // the notice board: cork with papers pinned on it
  x.fillStyle = '#a37a4c'; x.fillRect(512, 0, 455, 256);
  for (let i = 0; i < 700; i++) { x.fillStyle = i % 2 ? 'rgba(70,42,20,0.35)' : 'rgba(214,176,124,0.4)'; x.fillRect(512 + hash2(i, 11) * 453, hash2(i, 12) * 254, 2, 2); }
  const paper = (px: number, py: number, w: number, h: number, bg: string, head: string, a: number, hc = INK) => {
    x.save(); x.translate(px, py); x.rotate(a); x.fillStyle = 'rgba(30,18,8,0.35)'; x.fillRect(3, 4, w, h); x.fillStyle = bg; x.fillRect(0, 0, w, h);
    text(head, 8, 16, 'bold 14px sans-serif', hc); x.fillStyle = 'rgba(40,42,46,0.6)'; for (let i = 0; i * 9 + 34 < h - 8; i++) x.fillRect(8, 30 + i * 9, (w - 18) * (0.55 + hash2(i + px, py) * 0.45), 2.5);
    x.fillStyle = '#c23a30'; x.beginPath(); x.arc(w / 2, 5, 4, 0, 7); x.fill(); x.restore();
  };
  paper(532, 20, 112, 148, '#f3f1e8', 'LAB TIMINGS', -0.02); paper(660, 14, 124, 92, '#f7e58e', 'LOST: PEN DRIVE', 0.03); paper(664, 122, 112, 118, '#f3f1e8', 'KEY REGISTER', -0.03);
  paper(800, 18, 146, 104, '#dfeaf3', 'WORKSHOP: ROS 2', 0.015, BLUE); paper(812, 138, 124, 100, '#f3f1e8', 'NO FOOD INSIDE', 0.035, RED); paper(546, 180, 96, 62, '#f2c9c4', 'TEAM NEEDED', 0.04);
  // the big screen: nothing is sent to it any more
  x.fillStyle = '#0b0d10'; x.fillRect(0, 640, 465, 256); text('NO SIGNAL', 178, 770, 'bold 20px sans-serif', '#5d6a78');
  // four posters
  const heads: [string, string, string, string][] = [['#e9a92c', '#20242b', '36 HOURS', 'HACKATHON'], ['#c8413d', '#f6efe6', 'SEE LIKE', 'A MACHINE'], ['#2f86b3', '#f3f6f7', 'SENSORS', 'EVERYWHERE'], ['#4d9a57', '#f3f6ee', 'ROADSHOW', 'OPEN DAY']];
  heads.forEach(([bg, fg, a, b], k) => {
    const px = 480 + k * 136, py = 640; x.fillStyle = bg; x.fillRect(px, py, 135, 191);
    text(a, px + 10, py + 24, 'bold 20px sans-serif', fg); text(b, px + 10, py + 46, 'bold 17px sans-serif', fg);
    x.save(); x.beginPath(); x.rect(px, py, 135, 191); x.clip(); x.strokeStyle = x.fillStyle = fg; x.lineWidth = 4;
    if (k === 0) { x.beginPath(); x.arc(px + 68, py + 112, 38, 0, 7); x.stroke(); line(fg, 5, px + 68, py + 112, px + 68, py + 84); line(fg, 5, px + 68, py + 112, px + 88, py + 122); }
    if (k === 1) { x.beginPath(); x.ellipse(px + 68, py + 112, 48, 26, 0, 0, 7); x.stroke(); x.beginPath(); x.arc(px + 68, py + 112, 15, 0, 7); x.fill(); for (const [u, v] of [[14, 74], [121, 74], [14, 150], [121, 150]]) { const du = u < 60 ? 16 : -16, dv = v < 100 ? 16 : -16; line(fg, 3, px + u + du, py + v, px + u, py + v, px + u, py + v + dv); } }
    if (k === 2) { const q = [[30, 86], [104, 80], [68, 112], [26, 142], [108, 140]]; for (let i = 0; i < 5; i++) for (let j = i + 1; j < 5; j++) if (i === 2 || j === 2) line(fg, 2, px + q[i][0], py + q[i][1], px + q[j][0], py + q[j][1]); for (const [u, v] of q) { x.beginPath(); x.arc(px + u, py + v, u === 68 ? 11 : 7, 0, 7); x.fill(); } }
    if (k === 3) { x.fillRect(px + 40, py + 82, 56, 44); x.fillRect(px + 65, py + 68, 6, 14); x.fillStyle = bg; x.fillRect(px + 51, py + 96, 10, 10); x.fillRect(px + 75, py + 96, 10, 10); x.fillStyle = fg; x.fillRect(px + 48, py + 132, 40, 18); }
    x.fillStyle = fg; x.globalAlpha = 0.8; x.fillRect(px + 10, py + 164, 92, 3); x.fillRect(px + 10, py + 172, 70, 3); x.globalAlpha = 1; x.restore();
  });
}
