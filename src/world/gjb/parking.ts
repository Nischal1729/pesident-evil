import * as THREE from 'three';
import { GeoBuffer } from '../buildings';
import { hash2 } from '../geom';
import { col, type WorldKit } from '../kit';
import { creepers, hedgeBox } from '../landscape';
import { chairAt } from '../dressing/furniture';
import { PARKING, type V2 } from '../layout';
import { gridCover, GroupKit, rect, segPoly } from './util';

/**
 * The 2-wheeler parking (the user's description of 2026-09-25; GJB tour 0:26–0:47, 1:04–1:10, 2:02, 3:16; the user's
 * Google Maps screenshot + reference/sat_east_grid.jpg): a long N–S concrete structure right opposite GJBC's east wing,
 * with the east lawn between it and GJBC, running from the entry walkway (north) to the food court (south). The campus
 * falls from the main gate towards GJB, so:
 *  - the -1 floor (PARKING.low) is at GJB / lawn level: two walk-in doors in the lawn-side corten + green-mesh screen,
 *    open south end by the food court;
 *  - the ground floor (PARKING.road) is at the level of the entry walkway: an open-air yard at the north end straight
 *    off the walkway, then the covered floor under a white fascia; the PES Innovation Lab block fills its south end
 *    (the user's sketch: PIL along the west half, Robotics lab south-east, a lobby between them opening onto the parking,
 *    and east of the lobby a straight stair down to the -1 level, where a corridor runs west under the labs to an exit
 *    in the lawn-side screen);
 *  - vehicles for the -1 floor turn left (east) off the yard into a lane that runs down along the back wall between a
 *    grey parapet and the green-painted back wall to the middle of the parking (0:43–0:45, the "17" post);
 *  - the roof over the covered floor (PARKING.roof) is an empty terrace with no access.
 * The back (east) wall is the campus boundary (layout.ts WALLS). The scooters are the Props.ts `bike` prototype, placed
 * from parkingSlots(). The reflecting pool sits at the north end of the lawn under a tall grey retaining wall (1:04–1:08).
 */
const P = PARKING;
const { x0: X0, x1: X1, z0: Z0, z1: Z1, low: LOW, road: ROAD, roof: ROOF, slabT: T } = P;
const L = P.labs;
const MID_X = (X0 + X1) / 2; // = L.xMid: the middle column line doubles as the PIL / lobby wall
/** middle-line columns: the -1 floor has them all; the covered ground floor those south of the fascia */
const COLS_Z = [-104, -97.3, -90.6, -83.9, -77.2, -70.5, -63.8, -57.1, -50.4, -43.7, -37];
/** bike-row centre lines (x); yaw π/2 = nose east, −π/2 = nose west */
const ROW_W = X0 + 1.25, ROW_MW = MID_X - 0.95, ROW_ME = MID_X + 0.95, ROW_LANE = P.laneX - 1.25, ROW_E = X1 - 1.25;
/** PIL door (lobby → PIL, z range in the dividing wall) and Robotics lab door (lobby → Robotics, x range in its north wall) */
const PIL_DOOR: V2 = [-48.9, -47.1];
const ROBOTICS_DOOR: V2 = [130.1, 131.9];
/**
 * Straight stair east of the lobby (the user: "walking straight down the stairs, there is an exit towards west ... below
 * PIL"): a landing at road level off the lobby (z0 … zLand), one flight south down to the -1 level (zLand … z1), then a
 * corridor west under the labs (z1 … corrZ1) to an exit door in the lawn-side screen.
 */
const ST = { x0: P.labs.lobbyX1, x1: X1, z0: P.labs.z0, zLand: P.labs.z0 + 2.0, z1: P.labs.huaZ0, corrZ1: P.labs.huaZ0 + 2.8 };
/** the corridor's exit door in the lawn-side screen (z range) */
const LAB_EXIT: V2 = [ST.z1 + 0.5, ST.z1 + 2.3];
/** interior detail is culled beyond this distance from the lab block */
const LAB_CULL = 55;

export interface ParkingSlot { x: number; z: number; yaw: number; y: number }

/**
 * Deterministic parked-scooter slots on both floors, in clusters (dense near the walkway end, thinner to the south).
 * yaw 0 = facing +Z.
 */
export function parkingSlots(): ParkingSlot[] {
  const out: ParkingSlot[] = [];
  const near = (z: number, list: number[], r: number) => list.some((c) => Math.abs(z - c) < r);
  const inDoor = (z: number) => P.westDoors.some(([a, b]) => z > a - 1.2 && z < b + 1.2);
  const fillAt = (z: number, y: number, x: number) => {
    const north = (z - Z1) / (Z0 - Z1); // 1 at the walkway end
    const cluster = hash2(Math.floor(z / 7) * 3.1 + x, y + 5.7); // 7 m clusters
    return (y > LOW ? 0.24 : 0.18) + 0.28 * north + (cluster - 0.5) * 0.5;
  };
  const row = (x: number, za: number, zb: number, yaw: number, y: number, skip?: (z: number) => boolean) => {
    for (let z = za; z <= zb; z += 1.0) {
      if (skip?.(z)) continue;
      if (hash2(x * 3.7 + y, z * 1.3) > fillAt(z, y, x)) continue;
      out.push({ x: x + (hash2(z, x) - 0.5) * 0.14, z, yaw, y });
    }
  };
  const colSkip = (z: number) => near(z, COLS_Z, 0.75);
  // -1 floor (north of the lab block's closed-off lower level): west row nosed to the screen (clear of the doors), a
  // back-to-back double row on the column line, and a row along the back wall south of the lane (the lane stays clear)
  const lEnd = L.z0 - 1.5;
  row(ROW_W, Z0 + 2.5, lEnd, -Math.PI / 2, LOW, inDoor);
  row(ROW_MW, Z0 + 3, lEnd, -Math.PI / 2, LOW, colSkip);
  row(ROW_ME, Z0 + 3, lEnd, Math.PI / 2, LOW, colSkip);
  row(ROW_E, P.rampZ + 4, lEnd, Math.PI / 2, LOW);
  // ground floor (yard + covered floor, north of the labs): west row, double row, and an east row nosed to the lane
  // parapet (north) or the back wall (over the -1 lane, south)
  const gEnd = L.z0 - 3.5; // a clear strip in front of the lab block (the lobby opening, the PIL wall)
  row(ROW_W, Z0 + 1.5, gEnd, -Math.PI / 2, ROAD);
  row(ROW_MW, Z0 + 1.5, gEnd, -Math.PI / 2, ROAD, colSkip);
  row(ROW_ME, Z0 + 1.5, gEnd, Math.PI / 2, ROAD, colSkip);
  row(ROW_LANE, Z0 + 1.5, P.rampZ - 1, Math.PI / 2, ROAD);
  row(ROW_E, P.rampZ + 1.5, gEnd, Math.PI / 2, ROAD);
  return out;
}

export function buildParking(kit: WorldKit): void {
  const c = kit.collision;
  const concrete = col('#bdb8ae'), slabTop = col('#aaa69e'), slabUnder = col('#cfcac2'), parapet = col('#9c9a94');
  const green = col('#3f8566'), darkWall = col('#5f6163'), white = col('#f1f1ee');
  const scrTop = ROOF + 1.0; // the lawn-side screen runs up to the roof parapet over the covered floor
  const yardTop = ROAD + 1.1; // ... and doubles as the yard's parapet at the north end

  // --- ground-floor slab at road level: everything but the lane trench (north-east) and the lab stairwell (south-east)
  const slab: V2[] = [[X0, Z0], [P.laneX, Z0], [P.laneX, P.rampZ], [X1, P.rampZ], [X1, ST.z0], [ST.x0, ST.z0], [ST.x0, ST.z1], [X1, ST.z1], [X1, Z1], [X0, Z1]];
  kit.buf('concrete', MID_X, -70).flatPoly(slab, ROAD, slabTop, 3);
  kit.buf('concrete', MID_X, -70).flatPoly(slab, ROAD - T, slabUnder, 3, true);
  c.addPolygon(slab, T, 'concrete', 'deck', ROAD - T);
  // --- roof slab over the covered floor: an empty terrace (the screen, back wall and parapets keep it out of reach)
  const covered = rect(X0, P.yardZ, X1, Z1);
  kit.buf('concrete', MID_X, -64).flatPoly(covered, ROOF, col('#a3a09a'), 3);
  kit.buf('concrete', MID_X, -64).flatPoly(covered, ROOF - T, slabUnder, 3, true);
  c.addPolygon(covered, T, 'concrete', 'roof', ROOF - T);
  gridCover(kit, rect(X0, P.yardZ, X1 + 1.6, Z1), ROOF + 0.6); gridCover(kit, rect(X0, P.yardZ, X1, Z1), ROAD + 0.55);
  gridCover(kit, rect(X0, Z0 - 0.8, P.laneX, Z0 + 1.8), ROAD + 0.55); gridCover(kit, rect(P.laneX - 1.8, Z0 + 1.8, P.laneX + 0.3, P.yardZ), ROAD + 0.55); // under the open yard only along the walls
  // white fascia across the covered floor's north edge (the white "covered bay" read from the yard, 0:40 / 0:47)
  kit.box('paint', MID_X, (ROAD + 2.35 + scrTop) / 2, P.yardZ + 0.15, X1 - X0, scrTop - ROAD - 2.35, 0.3, 0, white, 0.5);
  c.addPolygon(rect(X0, P.yardZ, X1, P.yardZ + 0.3), scrTop - ROAD - 2.35, 'concrete', 'fascia', ROAD + 2.35);

  // painted white bay lines on both floors (not on the lane body or in the lab block)
  for (let z = Z0 + 1.5; z < Z1 - 0.5; z += 2) for (const [x, y] of [[X0 + 2.6, ROAD], [MID_X - 2.4, ROAD], [MID_X + 2.4, ROAD], [X0 + 2.6, LOW], [MID_X - 2.4, LOW], [MID_X + 2.4, LOW]] as V2[]) {
    if (y === ROAD && z > L.z0 - 0.5) continue;
    kit.box('stone', x, y + (y === LOW ? 0.052 : 0.012), z, 1.6, 0.01, 0.06, 0, col('#e8e8e2')); // over the -1 floor's paving (y 0.04)
  }

  // --- columns on the middle line (the screen and the back wall carry the slab edges)
  for (const z of COLS_Z) {
    kit.box('concrete', MID_X, (ROAD - T) / 2, z, 0.42, ROAD - T, 0.42, 0, concrete, 0.5);
    c.addCircle(MID_X, z, 0.3, ROAD - T, 'concrete', 'column');
    if (z > P.yardZ + 0.5 && z < L.z0 - 1.5) { // none right in front of the lab block: it would split its front strip
      kit.box('concrete', MID_X, (ROAD + ROOF - T) / 2, z, 0.42, ROOF - T - ROAD, 0.42, 0, concrete, 0.5);
      c.addCircle(MID_X, z, 0.3, ROOF - T - ROAD, 'concrete', 'column', ROAD);
    }
  }

  // --- lawn-side (west) face: corten + green-mesh screen from the lawn up to the roof parapet (the tall screen along
  // the path by the pool, 1:10), two walk-in doors into the -1 floor (lintels above)
  const uv = 3.2 / 4.4; // one texture repeat (rust panel + green panel) per 4.4 m, as before
  const doors: V2[] = [...P.westDoors, LAB_EXIT];
  const runs: V2[] = [];
  let a = Z0;
  for (const [d0, d1] of doors) { runs.push([a, d0]); a = d1; }
  runs.push([a, Z1]);
  for (const [r0, r1] of runs) {
    kit.segBox('corten', [X0, r0], [X0, r1], 0, yardTop, 0.24, col('#ffffff'), 0, 0, uv);
    c.addPolygon(rect(X0 - 0.15, r0, X0 + 0.15, r1), yardTop, 'metal', 'wall');
  }
  for (const [d0, d1] of doors) {
    kit.segBox('corten', [X0, d0], [X0, d1], 2.5, yardTop, 0.24, col('#ffffff'), 0, 0, uv);
    kit.segBox('metal', [X0 - 0.16, d0], [X0 - 0.16, d1], 2.45, 2.55, 0.06, col('#2a211b'));
    c.addPolygon(rect(X0 - 0.15, d0, X0 + 0.15, d1), yardTop - 2.5, 'metal', 'lintel', 2.5);
  }
  kit.segBox('corten', [X0, P.yardZ], [X0, Z1], yardTop, scrTop, 0.24, col('#ffffff'), 0, 0, uv);
  c.addPolygon(rect(X0 - 0.15, P.yardZ, X0 + 0.15, Z1), scrTop - yardTop, 'metal', 'wall', yardTop);
  // creepers stand out of the green panels on the lawn face (the texture's second half, 6 / uv m per repeat from r0) and
  // steel angles frame every panel
  const per = 6 / uv, green2 = (s: number) => { const f = (s / per) % 1; return f > 0.54 && f < 0.97; };
  const screen = (z0: number, z1: number, y0: number, y1: number) => {
    creepers(kit, [X0, z0], [X0, z1], y0, y1, 1, 0.12, green2);
    for (let s = 0; s < z1 - z0; s += per / 2) kit.box('dark', X0 - 0.145, (y0 + y1) / 2, z0 + s, 0.06, y1 - y0, 0.07, 0, col('#241a15'), 0.5);
  };
  for (const [r0, r1] of runs) screen(r0, r1, 0, yardTop);
  screen(P.yardZ, Z1, yardTop, scrTop);
  kit.segBox('metal', [X0, Z0], [X0, P.yardZ], yardTop, yardTop + 0.08, 0.36, col('#2a211b'));
  kit.segBox('metal', [X0, P.yardZ], [X0, Z1], scrTop, scrTop + 0.08, 0.36, col('#2a211b'));

  // --- north face of the -1 floor under the yard: a green-painted retaining wall (the walkway is at road level)
  kit.segBox('paint', [X0, Z0], [P.laneX, Z0], LOW, ROAD, 0.3, green, -0.15, 0, 0.5);
  c.addPolygon(rect(X0, Z0 - 0.3, P.laneX, Z0), ROAD - LOW, 'concrete', 'wall', LOW);

  // --- lane down to the -1 floor along the back wall: road level at the yard (z0) → -1 floor at rampZ
  const lx0 = P.laneX, lx1 = X1;
  const rb = kit.buf('concrete', (lx0 + lx1) / 2, (Z0 + P.rampZ) / 2);
  const rn = 12, laneCol = col('#a9a59d');
  for (let i = 0; i < rn; i++) {
    const za = Z0 + ((P.rampZ - Z0) * i) / rn, zb = Z0 + ((P.rampZ - Z0) * (i + 1)) / rn;
    const ya = ROAD + ((LOW - ROAD) * i) / rn, yb = ROAD + ((LOW - ROAD) * (i + 1)) / rn;
    const len = Math.hypot(zb - za, yb - ya);
    const ny = (zb - za) / len, nz = -(yb - ya) / len;
    const i0 = rb.vert(lx0, ya + 0.02, za, 0, ny, nz, lx0, za, laneCol), i1 = rb.vert(lx1, ya + 0.02, za, 0, ny, nz, lx1, za, laneCol);
    const i2 = rb.vert(lx1, yb + 0.02, zb, 0, ny, nz, lx1, zb, laneCol), i3 = rb.vert(lx0, yb + 0.02, zb, 0, ny, nz, lx0, zb, laneCol);
    rb.quad(i0, i3, i2, i1);
    for (let k = 1; k < 4; k++) { // anti-skid grooves
      const f = k / 4, z = za + (zb - za) * f, y = ya + (yb - ya) * f;
      kit.box('concrete', (lx0 + lx1) / 2, y + 0.04, z, lx1 - lx0 - 0.3, 0.04, 0.08, 0, col('#8f8b84'));
    }
  }
  c.addRamp(rect(lx0, Z0, lx1, P.rampZ), [(lx0 + lx1) / 2, Z0], [(lx0 + lx1) / 2, P.rampZ], ROAD, LOW, 'concrete', 'ramp');
  // grey parapet between the lane and the ground floor (the lane's side wall below, a 1 m parapet above the floor)
  kit.segBox('concrete', [lx0, Z0], [lx0, P.rampZ], LOW, ROAD + 1.0, 0.25, parapet, 0.125, 0, 0.5);
  c.addPolygon(rect(lx0 - 0.25, Z0, lx0, P.rampZ), ROAD + 1.0 - LOW, 'concrete', 'parapet', LOW);
  // ... and across the slab edge where the lane passes under the ground floor
  kit.segBox('concrete', [lx0, P.rampZ], [lx1, P.rampZ], ROAD - T, ROAD + 1.0, 0.22, parapet, -0.11, 0, 0.5);
  c.addPolygon(rect(lx0, P.rampZ, lx1, P.rampZ + 0.22), T + 1.0, 'concrete', 'parapet', ROAD - T);
  // green-painted back wall along the lane and the -1 floor (the "green block", 0:43), with dark windows and doors
  const gx = X1 - 0.03;
  kit.box('paint', gx, (LOW + ROAD + 1.4) / 2, (Z0 + P.rampZ) / 2, 0.05, ROAD + 1.4 - LOW, P.rampZ - Z0, 0, green, 0.5);
  kit.box('paint', gx, (LOW + ROAD - T) / 2, (P.rampZ + Z1) / 2, 0.05, ROAD - T - LOW, Z1 - P.rampZ, 0, green, 0.5);
  for (let z = Z0 + 4; z < Z1 - 2; z += 6) {
    const laneY = z < P.rampZ ? ROAD + ((LOW - ROAD) * (z - Z0)) / (P.rampZ - Z0) : LOW;
    const door = Math.round((z - Z0) / 6) % 4 === 1;
    const y0 = laneY + (door ? 0.02 : 1.0), y1 = laneY + (door ? 2.1 : 2.0);
    if (y1 > (z < P.rampZ ? ROAD + 1.3 : ROAD - T - 0.2)) continue;
    const w = door ? 1.0 : 1.4, yc = (y0 + y1) / 2, fx = X1 - 0.1, FR = col('#54595b');
    for (const sd of [-1, 1]) kit.box('metal', fx, yc, z + sd * (w / 2 + 0.03), 0.1, y1 - y0 + 0.12, 0.06, 0, FR);
    kit.box('metal', fx, y1 + 0.03, z, 0.1, 0.06, w, 0, FR);
    if (door) { // flush steel door with a vision panel, kick plate and lever
      kit.box('metal', X1 - 0.075, yc, z, 0.05, y1 - y0, w, 0, col('#7d8686'));
      kit.box('dark', X1 - 0.102, y0 + 1.55, z, 0.01, 0.5, 0.22, 0, col('#1d2226'));
      kit.box('metal', X1 - 0.102, y0 + 0.14, z, 0.01, 0.24, w - 0.08, 0, col('#a9aeae'));
      kit.box('metal', X1 - 0.13, y0 + 1.02, z + w / 2 - 0.12, 0.05, 0.03, 0.16, 0, col('#c4c8c8'));
    } else { // louvred opening
      kit.box('dark', X1 - 0.065, yc, z, 0.03, y1 - y0, w, 0, col('#15181a'));
      kit.box('metal', fx, y0 - 0.03, z, 0.14, 0.06, w + 0.12, 0, FR);
      for (let k = 0; k < 8; k++) kit.box('metal', X1 - 0.095, y0 + 0.07 + k * 0.123, z, 0.045, 0.06, w, 0, col('#8d9493'));
    }
  }
  // a "17" level post at the lane mouth
  kit.box('paint', lx1 - 0.35, ROAD + 1.0, Z0 + 1.0, 0.25, 2.0, 0.6, 0, white, 0.5);
  kit.box('dark', lx1 - 0.49, ROAD + 1.45, Z0 + 1.0, 0.02, 0.35, 0.4, 0, col('#c0392b'));
  c.addPolygon(rect(lx1 - 0.48, Z0 + 0.7, lx1 - 0.22, Z0 + 1.3), 2.0, 'concrete', 'post', ROAD);

  // --- tube lights under the ground-floor slab (-1 floor) and under the roof (covered ground floor)
  for (let z = Z0 + 4; z < Z1 - 1; z += 6.5) for (const x of [X0 + 3.5, X1 - 3.5]) {
    if (!(x > P.laneX && z < P.rampZ)) kit.box('emissive', x, ROAD - T - 0.03, z, 0.1, 0.05, 1.2, 0, col('#ffffff'));
    if (z > P.yardZ + 1 && z < L.z0 - 1) kit.box('emissive', x, ROOF - T - 0.03, z, 0.1, 0.05, 1.2, 0, col('#ffffff'));
  }

  // ground-floor bike collision, one segment per parked bike (base = road level; the gaps between bikes stay walkable).
  // The -1 floor bikes get their own prop collision in Props.ts.
  for (const sl of parkingSlots()) {
    if (sl.y > LOW) c.addSegment([sl.x - 0.8, sl.z], [sl.x + 0.8, sl.z], 0.5, 1.1, 'metal', 'prop', ROAD);
  }

  // --- corten screens with a leaf cut-out marking the entrances (the yard's lane corner, the -1 floor's south end)
  for (const [cx, cz, y0, h, alongX] of [[P.laneX - 1.6, Z0 + 0.4, ROAD, 3.4, 1], [X1 - 1.6, Z1 + 0.4, LOW, 5.4, 1]] as number[][]) {
    const sx = alongX ? 2.6 : 0.16, sz = alongX ? 0.16 : 2.6;
    kit.box('corten', cx, y0 + h / 2, cz, sx, h, sz, 0, col('#ffffff'), 1);
    for (let k = 0; k < Math.floor((h - 1.2) / 0.6); k++) {
      const o = ((k % 2) - 0.5) * 0.5;
      kit.box('dark', cx + (alongX ? o : 0.09), y0 + 1.2 + k * 0.6, cz + (alongX ? 0.09 : o), alongX ? 0.12 : 0.02, 0.35, alongX ? 0.02 : 0.12, 0, col('#1a1410'));
    }
    c.addPolygon(rect(cx - sx / 2, cz - sz / 2, cx + sx / 2, cz + sz / 2), h, 'metal', 'screen', y0);
  }

  GeoBuffer.indoors(() => buildLabs(kit));

  // --- reflecting pool at the north end of the lawn, under the entry walkway's tall grey retaining wall (1:04–1:08).
  // The walkway above stands on the raised ground (src/world/terrain.ts draws the retaining face down to the pool); this
  // is its parapet, built flat and lifted onto the walkway's slope piece by piece.
  const W = P.retainingWall;
  const wp = Math.ceil((W.x1 - W.x0) / 2);
  for (let k = 0; k < wp; k++) {
    const xa = W.x0 + ((W.x1 - W.x0) * k) / wp, xb = W.x0 + ((W.x1 - W.x0) * (k + 1)) / wp;
    kit.segBox('concrete', [xa, W.z], [xb, W.z], 0, W.h, 0.35, darkWall, 0, 0.01, 0.5);
    kit.segBox('granite', [xa, W.z], [xb, W.z], W.h, W.h + 0.08, 0.45, col('#2c2e30'), 0, 0.01);
    c.addSegment([xa, W.z], [xb, W.z], 0.35, W.h + 0.08, 'concrete', 'wall');
  }
  hedgeBox(kit, 'hedge', [W.x0 + 1.5, W.z + 0.6], [W.x1 - 0.5, W.z + 0.6], 0, 0.7, 0.7);
  const Q = P.pool;
  const pc = col('#34373a');
  for (const [p0, p1] of [[[Q.x0, Q.z0], [Q.x1, Q.z0]], [[Q.x1, Q.z0], [Q.x1, Q.z1]], [[Q.x1, Q.z1], [Q.x0, Q.z1]], [[Q.x0, Q.z1], [Q.x0, Q.z0]]] as [V2, V2][]) kit.segBox('polished', p0, p1, 0, 0.45, 0.35, pc, 0, 0.35, 0.5);
  kit.buf('glass', (Q.x0 + Q.x1) / 2, (Q.z0 + Q.z1) / 2).flatPoly(rect(Q.x0, Q.z0, Q.x1, Q.z1), 0.32, col('#1f2d33'), 4);
  c.addPolygon(rect(Q.x0 - 0.18, Q.z0 - 0.18, Q.x1 + 0.18, Q.z1 + 0.18), 0.45, 'concrete', 'pool');
  // fountain grass along the foot of the corten screen on the lawn side (between the doors)
  for (const [r0, r1] of runs) if (r1 - r0 > 4) hedgeBox(kit, 'hedge', [X0 - 0.6, r0 + 1], [X0 - 0.6, r1 - 1], 0, 0.55, 0.6);
}

/**
 * The PES Innovation Lab block across the ground floor's south end, laid out from the user's sketch:
 *  - the PIL along the west half (x0 … xMid, z0 … z1), entered through a door in its east wall from the lobby;
 *  - the Robotics innovation lab in the south-east (xMid … x1, huaZ0 … z1), entered from the lobby through its north wall;
 *  - the lobby between them (xMid … lobbyX1, z0 … huaZ0), open on its north side to the parking;
 *  - east of the lobby a straight stair: a landing off the lobby, one flight south down to the -1 level, and a corridor
 *    running west under the labs to an exit door in the lawn-side screen. The rest of the level under the labs is
 *    closed off from the parking.
 * The shell (walls, stair, windows) is always drawn; furniture, linings, ceilings, lights and signs sit in a
 * distance-culled group. Reference for the PIL's look: reference/PARKING_PIL_NOTES.md (black laminate desks, desktop
 * PCs with dual monitors, an orange task chair, a drone build on a workbench, cream plaster, whiteboard).
 */
function buildLabs(kit: WorldKit): void {
  const c = kit.collision;
  const ceil = ROOF - T; // the rooms run up to the roof slab
  const low = ROAD - T; // the lower level runs up to the ground-floor slab
  const wallH = ceil - ROAD;
  const cream = col('#ebe2cf'), frame = col('#2b2f33'), white = col('#f4f3ef'), grey = col('#cfcac2');
  // a straight wall from p0 to p1 (axis-aligned) between y0 and y1, with door gaps (ranges along its length) and lintels
  const wall = (p0: V2, p1: V2, gaps: V2[] = [], y0 = ROAD, y1 = ceil, color = cream) => {
    const alongZ = p0[0] === p1[0];
    let s = alongZ ? p0[1] : p0[0];
    const e = alongZ ? p1[1] : p1[0];
    const at = (u: number): V2 => (alongZ ? [p0[0], u] : [u, p0[1]]);
    const lintel = y0 + 2.2;
    for (const [g0, g1] of [...gaps, [e, e] as V2]) {
      if (g0 > s + 0.01) {
        kit.segBox('white', at(s), at(g0), y0, y1, 0.2, color, 0, 0, 0.5);
        c.addPolygon(segPoly(at(s), at(g0), 0.2), y1 - y0, 'concrete', 'wall', y0);
      }
      if (g1 > g0) {
        kit.segBox('white', at(g0), at(g1), lintel, y1, 0.2, color, 0, 0, 0.5);
        c.addPolygon(segPoly(at(g0), at(g1), 0.2), y1 - lintel, 'concrete', 'lintel', lintel);
        for (const u of [g0, g1]) kit.box('metal', at(u)[0], y0 + 1.1, at(u)[1], alongZ ? 0.24 : 0.08, 2.2, alongZ ? 0.08 : 0.24, 0, frame);
      }
      s = g1;
    }
  };
  // --- ground floor: PIL north wall (facing the parking), PIL / lobby + Robotics wall with the PIL door, Robotics north
  // wall with its door (the part east of the lobby is the stairwell's south wall), lobby / stairwell wall open at the
  // landing, stairwell north wall
  wall([X0 + 0.15, L.z0], [L.xMid, L.z0]);
  wall([L.xMid, L.z0], [L.xMid, Z1], [PIL_DOOR]);
  wall([L.xMid, L.huaZ0], [X1, L.huaZ0], [ROBOTICS_DOOR]);
  wall([L.lobbyX1, L.z0], [L.lobbyX1, L.huaZ0], [[ST.z0 + 0.1, ST.zLand - 0.1]]);
  wall([L.lobbyX1, L.z0], [X1, L.z0], [], LOW, ceil);
  // lobby opening onto the parking: a lintel band over the full width
  kit.box('white', (L.xMid + L.lobbyX1) / 2, (ROAD + 2.6 + ceil) / 2, L.z0, L.lobbyX1 - L.xMid, ceil - ROAD - 2.6, 0.2, 0, cream, 0.5);
  c.addPolygon(rect(L.xMid, L.z0 - 0.1, L.lobbyX1, L.z0 + 0.1), ceil - ROAD - 2.6, 'concrete', 'lintel', ROAD + 2.6);
  // south face of the building, up to the roof parapet, with a band of dark windows to each lab
  kit.segBox('plaster', [X0, Z1], [X1, Z1], ROAD - T, ROOF + 1.0, 0.3, white, 0.15, 0, 0.5);
  c.addPolygon(rect(X0, Z1, X1, Z1 + 0.3), ROOF + 1.0 - (ROAD - T), 'concrete', 'wall', ROAD - T);
  for (let x = X0 + 1.2; x < X1 - 1.4; x += 2.1) {
    if (Math.abs(x + 0.8 - L.xMid) < 0.9) continue;
    kit.box('glass', x + 0.8, ROAD + 1.6, Z1 + 0.31, 1.6, 1.5, 0.04, 0, col('#26323a'));
  }
  // --- stair: landing at road level off the lobby, one flight south down to the corridor
  const sx0 = ST.x0 + 0.1, sx1 = ST.x1 - 0.05;
  kit.box('granite', (sx0 + sx1) / 2, LOW + (ROAD - LOW) / 2, (ST.z0 + ST.zLand) / 2 + 0.05, sx1 - sx0, ROAD - LOW, ST.zLand - ST.z0 - 0.1, 0, col('#b3aea6'), 0.5);
  c.addPolygon(rect(sx0, ST.z0 + 0.1, sx1, ST.zLand), ROAD - LOW, 'concrete', 'landing', LOW);
  const steps = 18, run = (ST.z1 - ST.zLand) / steps, rise = (ROAD - LOW) / steps;
  for (let k = 0; k < steps; k++) {
    const za = ST.zLand + k * run, h = ROAD - LOW - (k + 1) * rise;
    if (h > 0.001) kit.box('granite', (sx0 + sx1) / 2, LOW + h / 2, za + run / 2, sx1 - sx0, h, run + 0.01, 0, col(k % 2 ? '#b3aea6' : '#a7a29a'), 0.5);
  }
  c.addRamp(rect(sx0, ST.zLand, sx1, ST.z1), [(sx0 + sx1) / 2, ST.zLand], [(sx0 + sx1) / 2, ST.z1], ROAD, LOW, 'concrete', 'stair');
  // a steel handrail down the middle of the flight (the stem of the sketch's T)
  const hxm = (sx0 + sx1) / 2;
  kit.buf('metal', hxm, (ST.zLand + ST.z1) / 2).beam([hxm, ROAD + 0.95, ST.zLand], [hxm, LOW + 0.95, ST.z1], 0.05, 0.05, col('#8d9398'));
  for (const z of [ST.zLand + 0.3, (ST.zLand + ST.z1) / 2, ST.z1 - 0.3]) {
    const y = ROAD + ((LOW - ROAD) * (z - ST.zLand)) / (ST.z1 - ST.zLand);
    kit.box('metal', hxm, y + 0.47, z, 0.04, 0.95, 0.04, 0, col('#8d9398'));
  }
  // --- lower level under the labs: closed off from the parking; a corridor from the stair foot west to the lawn exit
  wall([X0 + 0.15, L.z0], [L.lobbyX1, L.z0], [], LOW, low, grey);
  wall([X0 + 0.15, ST.z1], [L.lobbyX1, ST.z1], [], LOW, low, grey);
  wall([X0 + 0.15, ST.corrZ1], [X1, ST.corrZ1], [], LOW, low, grey);
  for (let x = X0 + 3; x < X1 - 1; x += 3.5) kit.box('emissive', x, low - 0.03, (ST.z1 + ST.corrZ1) / 2, 1.2, 0.05, 0.1, 0, col('#ffffff'));
  // a green exit sign over the lawn door, inside
  kit.box('paint', X0 + 0.2, LOW + 2.5, (LAB_EXIT[0] + LAB_EXIT[1]) / 2, 0.04, 0.2, 0.5, 0, col('#1f9d55'));

  // ------------------------------------------------------------------ culled interior detail
  const g = new GroupKit(kit);
  const floorPIL = col('#d8d0bf'), floorLobby = col('#d8d2c6'), floorRobotics = col('#6f7479');
  const pil = rect(X0 + 0.15, L.z0 + 0.1, L.xMid - 0.1, Z1);
  const lobby = rect(L.xMid + 0.1, L.z0 + 0.1, L.lobbyX1 - 0.1, L.huaZ0 - 0.1);
  const hua = rect(L.xMid + 0.1, L.huaZ0 + 0.1, X1, Z1);
  g.b('polished').flatPoly(pil, ROAD + 0.012, floorPIL, 1.6); // pale terrazzo
  g.b('polished').flatPoly(lobby, ROAD + 0.012, floorLobby, 1.2);
  g.b('concrete').flatPoly(hua, ROAD + 0.012, floorRobotics, 1);
  // false ceilings with light panels
  for (const r of [pil, lobby, hua]) g.b('white').flatPoly(r, ceil - 0.25, white, 2, true);
  for (let z = L.z0 + 2; z < Z1 - 1; z += 2.6) {
    for (const x of [X0 + 2.5, X0 + 6]) g.light(x, ceil - 0.27, z, 1.2, 0.03, 0.3);
    if (z > L.huaZ0 + 0.5) for (const x of [L.xMid + 2.5, L.xMid + 6.2]) g.light(x, ceil - 0.27, z, 1.2, 0.03, 0.3);
  }
  g.light((L.xMid + L.lobbyX1) / 2, ceil - 0.27, (L.z0 + L.huaZ0) / 2, 2.0, 0.03, 0.6);
  // inner linings over the corten screen (PIL) and the back wall (Robotics)
  g.box('white', X0 + 0.14, (ROAD + ceil) / 2, (L.z0 + Z1) / 2, 0.04, wallH, Z1 - L.z0, 0, cream, 0.5);
  g.box('white', X1 - 0.02, (ROAD + ceil) / 2, (L.huaZ0 + Z1) / 2, 0.04, wallH, Z1 - L.huaZ0, 0, white, 0.5);

  // PES Innovation Lab: two rows of black desks with desktop PCs and dual monitors and orange chairs, a drone build on
  // a workbench by the north wall, a component rack along the screen, whiteboard + project posters
  const black = col('#1e1f21'), dark = col('#1c1f22'), tower = col('#2a2c30');
  const deskRow = (bz: number, bw: number) => {
    const bx0 = X0 + 2.4, bx1 = L.xMid - 2.2; // ≥ 1.5 m aisles at both ends (1 m nav grid, radius 0.38)
    g.box('wood', (bx0 + bx1) / 2, ROAD + 0.75, bz, bx1 - bx0, 0.04, bw, 0, black);
    g.box('metal', (bx0 + bx1) / 2, ROAD + 0.37, bz, bx1 - bx0 - 0.2, 0.72, 0.05, 0, col('#3a3c40'));
    c.addPolygon(rect(bx0, bz - bw / 2, bx1, bz + bw / 2), 0.8, 'wood', 'prop', ROAD);
    for (let x = bx0 + 0.65; x < bx1 - 0.4; x += 1.3) for (const sd of [-1, 1]) {
      const fz = bz + sd * (bw / 2 - 0.3); // monitors along the desk's centre, users either side
      for (const o of [-0.26, 0.26]) g.box('dark', x + o, ROAD + 0.98, fz - sd * 0.12, 0.48, 0.3, 0.03, 0, dark);
      g.box('metal', x + 0.55, ROAD + 0.98, fz - sd * 0.05, 0.18, 0.42, 0.4, 0, tower);
      chairAt('chair_orange', x, ROAD + 0.012, bz + sd * (bw / 2 + 0.5), sd > 0 ? Math.PI : 0, 0.7);
    }
  };
  deskRow(L.z0 + 7.0, 1.4);
  deskRow(L.z0 + 12.0, 1.4);
  // drone workbench by the north wall
  const dbx = (X0 + L.xMid) / 2 + 0.6, dbz = L.z0 + 1.2;
  g.box('wood', dbx, ROAD + 0.88, dbz, 3.2, 0.05, 0.9, 0, black);
  g.box('metal', dbx, ROAD + 0.43, dbz, 3.0, 0.82, 0.8, 0, col('#3a3c40'));
  c.addPolygon(rect(dbx - 1.6, dbz - 0.45, dbx + 1.6, dbz + 0.45), 0.92, 'wood', 'prop', ROAD);
  g.box('metal', dbx - 0.4, ROAD + 0.98, dbz, 0.3, 0.12, 0.3, 0, col('#d9d9d6')); // drone body
  for (const [ox, oz] of [[-0.62, -0.22], [-0.18, -0.22], [-0.62, 0.22], [-0.18, 0.22]]) {
    g.box('dark', dbx + ox, ROAD + 1.0, dbz + oz, 0.34, 0.01, 0.04, 0.3, dark); // rotors
  }
  g.box('dark', dbx + 0.9, ROAD + 1.12, dbz, 0.55, 0.36, 0.04, 0, dark); // laptop screen
  // component rack along the screen
  for (let z = L.z0 + 2.6; z < Z1 - 1.5; z += 2.2) {
    g.box('metal', X0 + 0.55, ROAD + 1.0, z, 0.6, 2.0, 2.0, 0, col('#5b6168'));
    for (let k = 0; k < 4; k++) g.box('plaster', X0 + 0.62, ROAD + 0.35 + k * 0.45, z, 0.5, 0.04, 1.9, 0, col('#d9dde0'));
  }
  c.addPolygon(rect(X0 + 0.2, L.z0 + 1.6, X0 + 0.9, Z1 - 0.4), 2.0, 'metal', 'shelf', ROAD);
  // whiteboard + project posters on the PIL's east (lobby) wall, south of its door
  g.box('plaster', L.xMid - 0.13, ROAD + 1.45, L.z0 + 7.5, 0.03, 1.2, 3.2, 0, col('#fbfbf8'));
  g.box('metal', L.xMid - 0.17, ROAD + 0.83, L.z0 + 7.5, 0.08, 0.04, 3.2, 0, col('#9aa0a6'));
  for (let k = 0; k < 4; k++) g.box('paint', L.xMid - 0.13, ROAD + 1.6, L.z0 + 10.6 + k * 0.7, 0.02, 0.78, 0.55, 0, col(['#f2b233', '#e5484d', '#3fa7d6', '#6cc070'][k]));

  // lobby: a bench and a notice board on its stairwell wall
  const lbx = L.lobbyX1 - 0.45, lbz = (ST.zLand + L.huaZ0) / 2;
  g.box('wood', lbx, ROAD + 0.42, lbz, 0.45, 0.06, 2.4, 0, col('#8a6a48'));
  g.box('metal', lbx, ROAD + 0.2, lbz, 0.35, 0.4, 2.2, 0, dark);
  c.addPolygon(rect(lbx - 0.25, lbz - 1.2, lbx + 0.25, lbz + 1.2), 0.46, 'wood', 'prop', ROAD);
  g.box('wood', L.lobbyX1 - 0.13, ROAD + 1.55, lbz, 0.03, 0.9, 1.6, 0, col('#9c7a52'));

  // Robotics innovation lab: rows of desks with PCs facing a teal accent wall and a screen on the back wall
  const accent = col('#0f7f8a');
  for (let r = 0; r < 4; r++) {
    const dz = L.huaZ0 + 2.2 + r * 2.2;
    const dx0 = L.xMid + 1.7, dx1 = X1 - 1.6; // walkable aisles at both ends of every row
    g.box('wood', (dx0 + dx1) / 2, ROAD + 0.74, dz, dx1 - dx0, 0.04, 0.75, 0, col('#e9e6df'));
    g.box('metal', (dx0 + dx1) / 2, ROAD + 0.37, dz, dx1 - dx0 - 0.2, 0.7, 0.05, 0, col('#80868b'));
    c.addPolygon(rect(dx0, dz - 0.38, dx1, dz + 0.38), 0.78, 'wood', 'prop', ROAD);
    for (let x = dx0 + 0.6; x < dx1 - 0.3; x += 1.15) {
      g.box('dark', x, ROAD + 0.98, dz - 0.18, 0.5, 0.32, 0.03, 0, dark);
      chairAt('chair', x, ROAD + 0.012, dz + 0.7, Math.PI, 0.7);
    }
  }
  g.box('paint', X1 - 0.06, ROAD + 1.4, (L.huaZ0 + Z1) / 2, 0.02, 2.8, Z1 - L.huaZ0 - 0.4, 0, accent); // clear of the lining (X1 − 0.04)
  g.box('dark', X1 - 0.09, ROAD + 1.55, (L.huaZ0 + Z1) / 2, 0.03, 1.1, 2.0, 0, dark);

  const lod = g.build('interior:parking_labs', [(X0 + X1) / 2, (L.z0 + Z1) / 2], LAB_CULL);
  // lab signs (a small canvas texture): over the PIL door in the lobby and over the Robotics door
  const near = lod.levels[0].object;
  near.add(labSigns());
}

/** Two sign boards on one small canvas texture, parented to the culled interior group (whose meshes use world coordinates). */
function labSigns(): THREE.Mesh {
  const cv = document.createElement('canvas');
  cv.width = 512; cv.height = 256;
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
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  const geo = new THREE.BufferGeometry();
  const pos: number[] = [], uv: number[] = [], idx: number[] = [];
  const quad = (p: [number, number, number][], v0: number, v1: number) => {
    const b = pos.length / 3;
    for (const q of p) pos.push(q[0], q[1], q[2]);
    uv.push(0, v0, 1, v0, 1, v1, 0, v1); // CanvasTexture flips Y: v0 (bottom of the band) at the bottom edge
    idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
  };
  // between the door lintels (ROAD + 2.2) and the false ceilings (ceil − 0.25 = ROAD + 2.6); 4:1 like the canvas bands
  const y0 = ROAD + 2.23, y1 = ROAD + 2.55, hw = 0.64;
  // PIL sign on the lobby face of the dividing wall, above the PIL door (facing +x)
  const pz = (PIL_DOOR[0] + PIL_DOOR[1]) / 2, sx = L.xMid + 0.11;
  quad([[sx, y0, pz + hw], [sx, y0, pz - hw], [sx, y1, pz - hw], [sx, y1, pz + hw]], 0.5, 1);
  // Robotics sign on the lobby face of the lobby's south wall, above the Robotics door (facing −z)
  const hx = (ROBOTICS_DOOR[0] + ROBOTICS_DOOR[1]) / 2, sz = L.huaZ0 - 0.11;
  quad([[hx + hw, y0, sz], [hx - hw, y0, sz], [hx - hw, y1, sz], [hx + hw, y1, sz]], 0, 0.5);
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: tex, roughness: 0.6 }));
  m.name = 'parking:lab_signs';
  return m;
}
