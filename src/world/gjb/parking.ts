import * as THREE from 'three';
import { GeoBuffer } from '../buildings';
import { hash2 } from '../geom';
import { col, type DetailKey, type WorldKit } from '../kit';
import { creepers, cycad, tuftSet, GRASS_TINT } from '../landscape';
import { PARKING, type V2 } from '../layout';
import { tube } from '../mrdParts';
import type { P3 } from '../shapes';
import { terrainY } from '../terrain';
import { at, batten, beam, BEAM_H, BEAM_W, campus, LINES, OXIDE, p3, pipe, PIPE, post, PVC, R, run, Side, signMesh, SOFFIT, STEEL as GREY, threes, wall, WHITE as PLASTER, type Hole, type Sink } from './labParts';
import { buildLabs, gridLights, PIL_WIN, SOUTH_WIN, throwLight } from './labs';
import { labSignMaterial, labUV } from './labSigns';
import { gridCover } from './util';

/**
 * The 2-wheeler parking, full length (layout.ts PARKING says what stands where and by which source). Seen on the films:
 *  - GJB tour 0:37–0:47, 2:02, 3:12 and 2025 tour 19:22: the open yard with white bay lines and dense scooters; the covered floor's white
 *    portal (deep beam, a pier at each end) with the first rusty panel beside it; the grey parapet, broken off at its north end, between
 *    the yard and the lane; the lane down along a green-painted wall with two rows of small windows; the "17" post; towards the lawn a
 *    white parapet on a green wall with a dark door at its south end;
 *  - 1:10, 1:22–1:27 and 2025 tour 15:10–15:14: the lawn side, smooth rust-brown steel sheets with a column of leaf cut-outs in turn
 *    with dark-green upright rods and creepers, behind them in the south a green wall with dark windows; after the last sheet the green
 *    wall itself with the door of the way out below the PIL.
 *  - a photo of 2011 on Wikimedia Commons (reference/frames/parking) shows a floor of it inside: no columns in the middle, deep white beams
 *    from wall to wall every 4.2 m on fins of white plaster, a flat white soffit, bare concrete with one long white line, the scooters two and
 *    three deep along one side and a single row along the other. The lane side's openings stand in threes between the down pipes (0:45).
 * The labs at the south end: labs.ts. The scooters are the Props.ts bike, placed from parkingSlots().
 */
const P = PARKING, L = P.labs, A = P.a;
const { w: W, len: LEN, w2: W2, v2: V2S, low: LOW, road: ROAD, roof: ROOF, slabT: T, yardV: YV } = P;
const MID = W / 2, CEIL = ROOF - T, UNDER = ROAD - T;
const GREEN = col('#48594a'), WHITE = col('#eceae4'), CONC = col('#a7a39a'), INNER = col('#dedad0'), STEEL = col('#26443f'), RUST = col('#371f19'), DARK = col('#1b1e20');

/** Places the campaign and the set dressing use (dressing/anchors.ts, dressing/south.ts): no scooter within r. [u, v, floor y, r] */
const KEEP: [number, number, number, number][] = [[11.6, 36.4, ROAD, 1.4], [9.4, 36.4, ROAD, 1.1], [7.6, 36.4, ROAD, 1.1], [9.5, 15.6, LOW, 1.0], [7.6, 15.6, LOW, 0.9], [3.5, 12.4, ROAD, 1.0], [16, 87.2, LOW, 2.9], [22.5, 104, LOW, 3]];

export interface ParkingSlot { x: number; z: number; yaw: number; y: number }

/**
 * Parked scooters on both floors. In the open yard in rows along its edges and back to back in the middle (GJB tour 0:41); under the roof as on
 * the photo of 2011: one row along the lawn side, three deep along the other, a wide way between them. In clusters, dense in the yard and the
 * first bays, thinner to the south. yaw 0 = facing +Z.
 */
export function parkingSlots(): ParkingSlot[] {
  const out: ParkingSlot[] = [], rowOf: V2[] = [], H = Math.PI / 2; // (rowOf: the row's u and the place in it, of each slot)
  const pier = (v: number): boolean => LINES.some((c) => Math.abs(v - c) < 0.56);
  const inDoor = (v: number) => P.westDoors.some(([a, b]) => v > a - 1.3 && v < b + 1.3), ramp = (v: number) => v > 49.5 && v < 61.5, lawnDoor = (v: number) => v > 79 && v < 86.5;
  const row = (u: number, va: number, vb: number, yaw: number, y: number, k: number, skip?: (v: number) => boolean) => {
    for (let v = va, i = 0; v <= vb; v += 0.92, i++) {
      if (skip?.(v) || KEEP.some((q) => q[2] === y && Math.hypot(u - q[0], v - q[1]) < q[3] + 0.5)) continue;
      const yard = y > LOW && v < YV + 9, north = 1 - v / LEN, cluster = hash2(Math.floor(v / 6.5) * 3.1 + u, y + 5.7);
      if (hash2(u * 3.7 + y, i * 1.3 + va) > ((yard ? 0.74 : (y > LOW ? 0.15 : 0.13) + 0.26 * north) + (cluster - 0.5) * (yard ? 0.3 : 0.5)) * k) continue;
      const [x, z] = at(u + (hash2(v, u) - 0.5) * 0.16, v);
      out.push({ x, z, yaw: yaw + A + (hash2(u, v) - 0.5) * 0.08, y }); rowOf[out.length - 1] = [u, v];
    }
  };
  // a few left outside, against the yard's wall at the lane's mouth (0:43)
  for (let i = 0; i < 5; i++) { const v = 0.55 + i * 0.84, [x, z] = at(W + 1.28 + (hash2(i, 3) - 0.5) * 0.14, v); out.push({ x, z, yaw: -H + 0.28 + (hash2(i, 9) - 0.5) * 0.2 + A, y: ROAD - Math.max(0, v - P.lane.vTop) * 0.0645 }); }
  // -1 floor: the way in from the lane (east wall) and the lawn doors stay clear, and the south end round the generator
  row(1.45, 2, 97, -H, LOW, 1.3, (v) => inDoor(v) || pier(v)); row(W - 1.5, 2, V2S - 2, H, LOW, 1.4, (v) => ramp(v) || pier(v)); row(W - 3.35, 3, 95, H, LOW, 1.15, (v) => ramp(v) || lawnDoor(v)); row(W - 5.2, 4, 60, H, LOW, 0.7, ramp);
  row(W2 - 1.5, V2S + 2, 103, H, LOW, 1, pier);
  // ground floor: the yard, then the covered floor up to a clear strip before the labs
  row(1.4, 2.4, YV - 1, -H, ROAD, 1); row(MID - 0.97, 3.2, YV - 1.4, -H, ROAD, 1); row(MID + 0.97, 3.2, YV - 1.4, H, ROAD, 1); row(W - 1.5, 4.2, YV - 1, H, ROAD, 1);
  row(1.45, YV + 1, L.v0 - 4, -H, ROAD, 1.35, pier); row(W - 1.5, YV + 1, V2S - 1, H, ROAD, 1.5, pier); row(W - 3.35, YV + 1.3, L.v0 - 7, H, ROAD, 1.25); row(W - 5.2, YV + 2, 66, H, ROAD, 0.9);
  row(W2 - 1.5, V2S + 2, L.v0 - 4, H, ROAD, 1.1, pier); row(W2 - 3.35, V2S + 2, L.v0 - 6, H, ROAD, 1);
  // Nobody is parked in: in front of an empty place the other rows leave a way out. (Under these ceilings no one gets over a scooter, and who stands
  // in such a pocket would never leave it.)
  const gone = new Set<number>(), BODY = 0.92;
  for (const y of [LOW, ROAD]) for (const rows of [[W - 1.5, W - 3.35, W - 5.2], [W2 - 1.5, W2 - 3.35]]) for (let r = 0; r + 1 < rows.length; r++) {
    const at_ = (u: number): number[] => out.map((_, i) => i).filter((i) => out[i].y === y && !gone.has(i) && rowOf[i]?.[0] === u).sort((i, j) => rowOf[i][1] - rowOf[j][1]), own = at_(rows[r]);
    for (let k = 1; k < own.length; k++) {
      const a = rowOf[own[k - 1]][1] + BODY, b = rowOf[own[k]][1] - BODY; if (b < a - 0.05) continue;
      const front = rows.slice(r + 1).flatMap(at_), blocks = (c: number): number[] => front.filter((i) => Math.abs(rowOf[i][1] - c) < BODY - 0.05);
      let best = blocks((a + b) / 2); for (let c = a; c <= b && best.length; c += 0.23) { const q = blocks(c); if (q.length < best.length) best = q; } // the way that costs the fewest places
      for (const i of best) gone.add(i);
    }
  }
  return out.filter((_, i) => !gone.has(i));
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
  for (const q of floor) { flat('concrete', q, ROAD, col('#aaa69e'), 3); flat('plaster', q, UNDER, SOFFIT, 3, true); c.addPolygon(q, T, 'concrete', 'deck', UNDER); }
  { // the slab's edges round the PIL stair
    const y = (UNDER + ROAD) / 2, h = T - 0.012, u = (L.lobbyU1 + W2) / 2, w = W2 - L.lobbyU1, edge = col('#b9b5ab');
    box('concrete', L.lobbyU1, y, (L.v0 + L.robV0) / 2, 0.08, h, L.robV0 - L.v0, edge); for (const v of [L.v0, L.robV0]) box('concrete', u, y, v, w, h, 0.08, edge);
  }
  const roof: V2[][] = [...main.slice(1).map(([a, b]) => R(0, a, W, b)), R(W, V2S, W2, LEN)];
  const tone = ['#8d7d70', '#978774', '#86817b', '#7f7b76']; // brown and tan in the north, grey in the south (satellite)
  for (const [i, q] of roof.entries()) { flat('concrete', q, ROOF, col(tone[i]), 3); flat('plaster', q, CEIL, SOFFIT, 3, true); c.addPolygon(q, T, 'concrete', 'roof', CEIL); gridCover(kit, q, ROOF + 0.6); gridCover(kit, q, ROAD + 0.55); }
  for (const q of [R(0, 0, W, 1.8), R(0, 1.8, 1.8, YV), R(W - 1.8, 1.8, W, YV)]) gridCover(kit, q, ROAD + 0.55); // under the open yard only along the walls
  // roof: a low parapet round it, an upstand where the lengths meet (satellite: steps at v 45 and 86), the white edge over the screen south of the second
  const cope = col('#6f6c66');
  for (const [u0, v0, u1, v1] of [[0, YV + 0.35, 0.22, 86], [W - 0.22, YV + 0.35, W, V2S], [W2 - 0.22, V2S, W2, LEN], [0, LEN - 0.22, W2, LEN], [W, V2S, W2, V2S + 0.22]]) { box('white', (u0 + u1) / 2, ROOF + 0.3, (v0 + v1) / 2, u1 - u0, 0.6, v1 - v0, v0 > 84 ? WHITE : col('#c9c5ba')); box('concrete', (u0 + u1) / 2, ROOF + 0.63, (v0 + v1) / 2, u1 - u0 + 0.06, 0.06, v1 - v0, cope); }
  for (const v of [45, 86]) { box('white', MID, ROOF + 0.24, v, W, 0.48, 0.35, WHITE); box('concrete', MID, ROOF + 0.5, v, W, 0.05, 0.42, cope); }
  box('white', -0.28, ROOF + 0.58, (86 + LEN) / 2, 1.0, 0.46, LEN - 86, WHITE); box('concrete', -0.28, ROOF + 0.83, (86 + LEN) / 2, 1.06, 0.05, LEN - 86, cope);

  // ---------------------------------------------------------------- beams from wall to wall on white fins (2011), one over each post of the screen
  const signs = new GeoBuffer(), k: Sink = campus(kit, signs), lamp = (p: P3, q: P3, r: number): void => tube(k.b('emissive', (p[0] + q[0]) / 2, (p[2] + q[2]) / 2), p3(...p), p3(...q), r, WHITE);
  const fin = (u0: number, u1: number, v: number, y0: number, y1: number): void => post(k, 'white', u0, v - BEAM_W / 2 - 0.005, u1, v + BEAM_W / 2 + 0.005, y0, y1, PLASTER);
  const bay2 = (v: number): boolean => v > V2S + 1, [r0, r1] = P.lane.door, clearDoor = (v: number): boolean => P.westDoors.some(([a, b]) => v > a - 0.25 && v < b + 0.25) || v > L.exit[0] - 0.3;
  for (const v of LINES) for (const [y0, top, from, to] of [[LOW, UNDER, 0, L.robV0 - 1], [ROAD, CEIL, YV + 0.2, L.v0 - 0.5]]) {
    if (v < from || v > to) continue; const open = y0 === LOW && v > r0 - 0.3 && v < r1 + 0.3, second = bay2(v), lobbyPart = y0 === LOW && v > L.v0; // (at the lane's door the beam lies on one along the wall)
    beam(k, [second ? 0.1 : 0.05, v], [second ? (lobbyPart ? L.lobbyU1 : W2 - 0.15) : open ? W - 0.5 : W - 0.12, v], top);
    if (!(y0 === LOW && clearDoor(v))) { const walled = v > P.westDoors[P.westDoors.length - 1][1] + 0.5; fin(walled ? 0.18 : 0.0, walled ? 0.72 : 0.62, v, y0, top); } // (behind the wall, not in its outer face)
    if (!second) { if (!open) fin(W - 0.82, W - 0.18, v, y0, top); } else { fin(W - 0.34, W + 0.34, v, y0, top); if (!lobbyPart) fin(W2 - 0.84, W2 - 0.2, v, y0, top); }
  }
  beam(k, [W - 0.37, r0 - 1.4], [W - 0.37, r1 + 1.3], UNDER, PLASTER, 0.34, BEAM_H);

  // ---------------------------------------------------------------- paint on the floor: bay lines in the yard, one long line along the way under the roof
  const line = col('#e4e4de'), worn = col('#c4c3bb');
  for (let v = 2.2; v < YV - 1; v += 1.84) for (const u of [1.4, MID, W - 1.5]) box('stone', u, ROAD + 0.0045, v, u === MID ? 3.9 : 2.2, 0.007, 0.07, line);
  for (const u of [2.9, W - 3.1]) box('stone', u, ROAD + 0.006, YV / 2 + 0.6, 0.07, 0.007, YV - 2, line);
  for (const [y, v0, v1] of [[ROAD + 0.0045, YV + 0.8, L.v0 - 3], [LOW + 0.0495, 1, L.v0 - 4]]) for (let v = v0, i = 0; v < v1; i++) { const l = 3.2 + hash2(i, y) * 5, e = Math.min(v1, v + l); for (const u of [2.5, W - 6.35]) if (!(y < ROAD && u > 4 && e > r0 - 1 && v < r1 + 1)) box('stone', u, y, (v + e) / 2, 0.09, 0.007, e - v, hash2(i, u) < 0.35 ? worn : line); v = e + (hash2(i, 7) < 0.3 ? 0.35 : 0.02); }
  // ---------------------------------------------------------------- tube lights between the beams, over the way and over the scooters
  LINES.forEach((v, i) => { const m = v + P.screen.w / 2; for (const [y, a, b] of [[UNDER, 1, L.robV0 - 1], [CEIL, YV + 1, L.v0 - 1]]) { if (m < a || m > b) continue; batten(k, 4.4, y, m, 1.2, 'u', [0, -1, 0], lamp); if (i % 2) batten(k, 9.6, y, m, 1.2, 'u', [0, -1, 0], lamp); if (m > V2S + 1) { if (y > ROAD || m < L.v0) batten(k, 21.0, y, m, 1.2, 'u', [0, -1, 0], lamp); if (i % 2) batten(k, 15.6, y, m, 1.2, 'u', [0, -1, 0], lamp); } } });
  { const soft = new GeoBuffer(); for (const v of LINES) { const m = v + P.screen.w / 2; if (m > YV + 1 && m < L.v0 - 1) for (const u of m > V2S + 1 ? [3.2, 9.2, 15.4, 21.6] : [3.2, 9.2]) throwLight(soft, at(u, m), CEIL - 0.06, 0.3); } kit.group.add(gridLights(soft, 'parking:gridlights')); } // (daylight from both sides goes round between white beams, 2011)
  // ---------------------------------------------------------------- pipes: conduit and a fire main on hangers under the beams (the conduit 2022, 5:52; the main is ours), drains down the fins
  for (const [top, v0, v1] of [[UNDER, 0.3, L.robV0 - 0.4], [CEIL, YV + 0.5, L.v0 - 0.3]]) { const low = top - BEAM_H, h = LINES.filter((_, i) => i % 2 === 0).map((v) => v + 0.32); run(k, 2.2, low - 0.03, v0, v1, 0.014, PIPE, top, h); run(k, 2.32, low - 0.035, v0, v1, 0.019, PIPE, top, h); run(k, W - 2.35, low - 0.075, v0, v1, 0.057, OXIDE, top, h); for (const v of LINES) if (v > v0 && v < v1 && Math.round((v - 18) / P.screen.w) % 2 === 0) { const m = v + P.screen.w / 2; pipe(k, [[2.2, low - 0.03, m], [2.2, top - 0.02, m], [4.0, top - 0.02, m]], 0.01, PIPE); pipe(k, [[W - 2.35, low - 0.075, m + 0.5], [W - 2.35, top - 0.14, m + 0.5]], 0.014, OXIDE); tube(k.b('metal', W - 2.35, m), p3(W - 2.35, top - 0.14, m + 0.5), p3(W - 2.35, top - 0.17, m + 0.5), 0.024, col('#b79a4a'), 6); } }
  for (const v of LINES) for (const [y0, top, from, to] of [[LOW, UNDER, 1, V2S - 3], [ROAD, CEIL, YV + 3, V2S - 3]]) { const i = Math.round((v - 18) / P.screen.w); if (v < from || v > to || (i + 40) % 4 !== 1 || (y0 === LOW && v > r0 - 1 && v < r1 + 1)) continue; const d = v + BEAM_W / 2 + 0.085; pipe(k, [[W - 0.34, y0, d], [W - 0.34, top - 0.24, d], [W - 0.34, top, d]], 0.055, PVC, 10); for (const y of [y0 + 0.5, y0 + 1.9]) tube(k.b('metal', W, v), p3(W - 0.4, y, d), p3(W - 0.28, y, d), 0.062, GREY, 10); }
  // ---------------------------------------------------------------- plates (ours): what may be parked, how fast, how low
  const over = (v: number, top: number): Side => new Side(k, [1, v - BEAM_W / 2], [W - 1, v - BEAM_W / 2], [MID, v - 4]), l0 = LINES.find((v) => v > YV + 2)!;
  for (const [v, top] of [[l0, CEIL], [LINES.find((q) => q > 60)!, UNDER]]) { const f = over(v, top); f.plate(labUV('line'), 3.4, top - 0.27, 0.9, 0.43, DARK, 0.01); f.plate(labUV('twoWheel'), 6.0, top - 0.27, 0.66, 0.42, DARK, 0.01); }
  const east = new Side(k, [W - 0.2, 0], [W - 0.2, V2S], [5, 40]); for (const [v, y] of [[51.85, LOW], [59.3, LOW]]) east.plate(labUV('speed'), v, y + 1.95, 0.5, 0.5, DARK, 0.012); east.plate(labUV('helmet'), 48.9, LOW + 1.75, 1.3, 0.29, DARK, 0.012);
  kit.group.add(signMesh(signs, labSignMaterial(), 'parking:signs'));
  for (const s of parkingSlots()) if (s.y > LOW) { const dx = Math.sin(s.yaw) * 0.8, dz = Math.cos(s.yaw) * 0.8; c.addSegment([s.x - dx, s.z - dz], [s.x + dx, s.z + dz], 0.5, 1.1, 'metal', 'prop', ROAD); } // (the lower floor's: Props.ts)

  northEnd(kit, box, solid);
  lawnSide(kit, box, solid);
  eastSide(kit, box, solid, flat, laneY);

  // ---------------------------------------------------------------- second bay and south end: green outside, white inside, openings in threes as on the lane side
  const G: [DetailKey, THREE.Color] = ['paint', GREEN], I: [DetailKey, THREE.Color] = ['white', INNER], LAB: [DetailKey, THREE.Color] = ['white', PLASTER], t = 0.22, pitch = (W2 - W) / 3;
  const south = (v0: number, y0: number, y1: number): Hole[] => LINES.filter((v) => v > v0 - 0.3 && v < L.v0 - 2).flatMap((v) => threes(v, v0, y0, y1));
  for (const [y0, y1, h0, h1] of [[LOW, ROAD, LOW + 1.45, LOW + 2.3], [ROAD, ROOF, ROAD + 0.85, ROAD + 2.3]]) {
    wall(k, [W, V2S + t / 2], [W2, V2S + t / 2], t, y0, y1, [0, 1, 2].flatMap((i) => threes(W + i * pitch, W, h0, h1, 0.62, 0.98, pitch)), G, I);
    wall(k, [W2 - t / 2, V2S + t], [W2 - t / 2, L.v0], t, y0, y1, south(V2S + t, h0, h1), G, I);
  }
  wall(k, [W2 - t / 2, L.v0], [W2 - t / 2, LEN], t, LOW, ROAD, [], G, LAB); wall(k, [W2 - t / 2, L.v0], [W2 - t / 2, LEN], t, ROAD, ROOF, threes(LINES.find((v) => v > 109)!, L.v0, ROAD + 1.0, ROAD + 2.3), G, LAB);
  wall(k, [W2, LEN - t / 2], [0.012, LEN - t / 2], t, LOW, ROAD, [], G, LAB); wall(k, [W2, LEN - t / 2], [0.012, LEN - t / 2], t, ROAD, ROOF, [SOUTH_WIN.pil, ...SOUTH_WIN.rob].map(([p, q]): Hole => [W2 - q, W2 - p, SOUTH_WIN.y0, SOUTH_WIN.y1]), G, LAB);

  GeoBuffer.indoors(() => buildLabs(kit));
  poolCourt(kit);
}

type BoxFn = (key: DetailKey, u: number, y: number, v: number, su: number, sy: number, sv: number, color: THREE.Color, uv?: number) => void;
type SolidFn = (key: DetailKey, u0: number, v0: number, u1: number, v1: number, y0: number, y1: number, color: THREE.Color, tag?: string) => void;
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
  // the green wall behind and beyond it, with dark windows on both floors, and the door of the way out below the PIL
  const [e0, e1] = L.exit, [s0, s1] = L.store;
  const k: Sink = { ...campus(kit, new GeoBuffer()) }, G: [DetailKey, THREE.Color] = ['paint', GREEN], I: [DetailKey, THREE.Color] = ['white', INNER], LAB: [DetailKey, THREE.Color] = ['white', PLASTER], bays = (to: number): number[] => LINES.filter((v) => v > wallFrom - 0.1 && v < to);
  const west = (a: number, b: number, y0: number, y1: number, holes: Hole[], inn: [DetailKey, THREE.Color]): void => wall(k, [0.1, b], [0.1, a], 0.2, y0, y1, holes.map(([p, q, h0, h1]): Hole => [b - q, b - p, h0, h1]), G, inn);
  west(wallFrom, e0, LOW, ROAD, bays(110).flatMap((v) => threes(v, 0, LOW + 1.45, LOW + 2.3)), I); west(e1, s0, LOW, ROAD, [], I); west(s1, LEN, LOW, ROAD, [], I);
  west(wallFrom, L.v0, ROAD, ROOF, bays(L.v0 - 2).flatMap((v) => threes(v, 0, ROAD + 0.85, ROAD + 2.3)), I); west(L.v0, LEN, ROAD, ROOF, [[PIL_WIN.v0, PIL_WIN.v1, PIL_WIN.y0, PIL_WIN.y1]], LAB);
  for (const [a, b] of [[e0, e1], [s0, s1]]) { solid('paint', 0, a, 0.2, b, 2.35, ROAD, GREEN, 'lintel'); for (const v of [a + 0.03, b - 0.03]) box('dark', 0.05, 1.18, v, 0.34, 2.36, 0.07, DARK); box('dark', 0.05, 2.35, (a + b) / 2, 0.34, 0.07, b - a, DARK); }
  box('white', -0.03, 2.72, (e0 + e1) / 2 - 0.1, 0.05, 0.42, 1.0, col('#d9d4c8')); box('concrete', -0.35, 0.03, (e0 + e1) / 2, 0.9, 0.06, e1 - e0 + 0.5, col('#8d897f'));
  // lamps on the wall by both doors (a bulkhead each)
  for (const v of [e0 - 0.6, s1 + 0.6]) { box('metal', -0.08, 2.5, v, 0.16, 0.2, 0.3, col('#4a4f52')); box('emissive', -0.17, 2.5, v, 0.03, 0.14, 0.24, WHITE); const p = at(-0.8, v); kit.lampPoints.push(new THREE.Vector3(p[0], 2.4, p[1])); }
}

/** East wall over the lane (0:43–0:46): green, two rows of small windows, steel doors, down pipes; the lane, the wall and bank opposite. */
function eastSide(kit: WorldKit, box: BoxFn, solid: SolidFn, flat: (key: DetailKey, poly: V2[], y: number, color: THREE.Color, uv: number, down?: boolean) => void, laneY: (v: number) => number): void {
  const c = kit.collision, Q = P.lane, [d0, d1] = Q.door, wc = (W + Q.u1) / 2;
  const k: Sink = campus(kit, new GeoBuffer()), G: [DetailKey, THREE.Color] = ['paint', GREEN], I: [DetailKey, THREE.Color] = ['white', INNER], side = (a: number, b: number, y0: number, y1: number, holes: Hole[]): void => wall(k, [W - 0.1, a], [W - 0.1, b], 0.2, y0, y1, holes, G, I);
  const bays = LINES.filter((v) => v > YV && v < V2S - 1), steel = bays[4]; // (a steel door stands at the lane's level in one bay, 0:45)
  // the lower openings climb with the lane as long as it lies high, and leave out the way in
  const low = bays.filter((v) => v !== steel).flatMap((v) => threes(v, 0, 0, 0)).filter(([p, q]) => q < d0 - 0.5 || p > d1 + 0.5).map(([p, q]): Hole => [p, q, Math.max(LOW + 1.62, laneY(p) + 0.3), LOW + 2.58]).filter((h) => h[3] - h[2] > 0.4);
  const cut = (a: number, b: number): Hole[] => low.filter(([p, q]) => p > a && q < b).map(([p, q, y0, y1]): Hole => [p - a, q - a, y0, y1]);
  side(0, 2.5, LOW, UNDER, []); box('white', W - 0.235, (LOW + UNDER) / 2, (2.5 + YV) / 2, 0.03, UNDER - LOW, YV - 2.5, INNER); side(YV, d0, LOW, ROAD, cut(YV, d0)); side(d1, V2S, LOW, ROAD, cut(d1, V2S)); solid('paint', W - 0.2, d0, W, d1, 2.7, ROAD, GREEN, 'lintel');
  side(YV, V2S, ROAD, ROOF, bays.flatMap((v) => threes(v, YV, ROAD + 0.95, ROAD + 2.4)));
  box('paint', W + 0.01, (ROAD + 1.0) / 2, YV / 2 + 1.3, 0.03, ROAD + 1.0, 0.02, GREEN);
  bays.forEach((v, i) => { const y = laneY(v); if (i && !(v > d0 && v < d1)) { pipe(k, [[W + 0.07, y, v], [W + 0.07, ROOF - 0.1, v]], 0.052, col('#4a6350'), 8, 'paint'); for (let h = y + 0.5; h < ROOF - 0.4; h += 1.5) tube(k.b('paint', W, v), p3(W + 0.07, h, v), p3(W + 0.07, h + 0.07, v), 0.062, col('#3f5646'), 8); } });
  { const v = steel + P.screen.w / 2, y = laneY(v); box('metal', W + 0.03, y + 1.03, v, 0.07, 2.06, 1.0, col('#3a3f3d')); box('dark', W + 0.025, y + 1.05, v, 0.05, 2.14, 1.12, DARK); box('metal', W + 0.09, y + 1.0, v + 0.36, 0.05, 0.03, 0.14, col('#c4c8c8')); }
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
  for (const [v, k] of [[63.5, 0.6], [70, 0.62], [77, 0.58], [82, 0.5]]) { const p = at(Q.u1 - 0.5, v); kit.addTree('neem', p[0], p[1], k, false); } // (crowns clear of the building)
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
