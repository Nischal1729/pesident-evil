import * as THREE from 'three';
import type { StaticCollision } from '../sim/Collision';
import { GeoBuffer } from './buildings';
import { pointInPoly } from './geom';
import { renderWallMaterial } from './surfaces/detail';
import { EAST_PLAZA, FRONT_RAMP, loopKerbX, PARKING, PARKING_SITE, pkAt, slopeY, STAIR_SIDE, TERRAIN, WALLS, type V2 } from './layout';

/**
 * The campus slope (layout.ts TERRAIN; the user, 2026-09-25): the ground falls from the main gate towards GJB, so the
 * entry corridor, the gate forecourt, the PES Lawn and the Ring Road near the gate stand one storey above GJB level.
 *
 * The world is authored on flat ground (y = 0) and lifted once after it is built (applyTerrain):
 *  - static geometry is lifted vertex by vertex, after triangles that cross a change in height are subdivided, so a
 *    retaining edge stays sharp instead of smearing a slope across a big ground triangle;
 *  - static instanced meshes are lifted per instance, and systems that rebuild their instance buffers at run time
 *    (trees, props) get their source matrices lifted through their own hooks;
 *  - collision prisms and cylinders get their base (ramps: both ends) lifted, then the raised ground is added as
 *    solid 'terrain' prisms (flat plateau, sloped ramps);
 *  - vertical retaining faces are drawn along every edge where the ground steps down, with parapets where people
 *    could walk off a drop into a public area.
 * Structures already built at their raised heights (the 2-wheeler parking, the front ramp, the stairs, the globe block
 * and the pool of the east plaza) sit in exclusion zones and are left alone. The sim reads terrainY for spawn and station heights.
 */
const H = TERRAIN.h;
let enabled = true;
/** Off in the legacy flat sim (?flat): everything stays at y = 0. */
export function setTerrainEnabled(on: boolean): void { enabled = on; }

// ------------------------------------------------------------------------------------------------ shapes
/** The Ring Road wall (the stone wall running WNW from the gate's ring-road return), offset out past its outer face. */
function orrWallOutside(d: number): V2[] {
  const w = WALLS.find((q) => q.pts.some((p) => p[0] === 107.2 && p[1] === -180.2));
  if (!w) return [[TERRAIN.orrX1, -164.3], [TERRAIN.orrX0, -186.4]];
  const pts = w.pts;
  const nrm = (a: V2, b: V2): V2 => { const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1; return [-dz / l, dx / l]; }; // outside = left
  const off: V2[] = pts.map((p, i) => {
    const nIn = i > 0 ? nrm(pts[i - 1], p) : null, nOut = i < pts.length - 1 ? nrm(p, pts[i + 1]) : null;
    let nx: number, nz: number;
    if (nIn && nOut) {
      nx = nIn[0] + nOut[0]; nz = nIn[1] + nOut[1];
      const l = Math.hypot(nx, nz) || 1; nx /= l; nz /= l;
      const cs = nx * nOut[0] + nz * nOut[1] || 1; nx /= cs; nz /= cs;
    } else [nx, nz] = (nIn ?? nOut)!;
    return [p[0] + nx * d, p[1] + nz * d];
  });
  // the stretch between orrX1 and orrX0 (the wall runs with x decreasing)
  const out: V2[] = [];
  const atX = (a: V2, b: V2, x: number): V2 => { const t = (x - a[0]) / (b[0] - a[0]); return [x, a[1] + (b[1] - a[1]) * t]; };
  for (let i = 0; i < off.length - 1; i++) {
    const a = off[i], b = off[i + 1];
    const hi = Math.max(a[0], b[0]), lo = Math.min(a[0], b[0]);
    if (hi < TERRAIN.orrX0 || lo > TERRAIN.orrX1) continue;
    if (!out.length) out.push(a[0] > TERRAIN.orrX1 ? atX(a, b, TERRAIN.orrX1) : a);
    if (b[0] >= TERRAIN.orrX0) out.push(b); else { out.push(atX(a, b, TERRAIN.orrX0)); break; }
  }
  return out;
}
const WALL_OUT = orrWallOutside(0.55);
/** The raised ground runs on under the whole neighbourhood to the north-east (city/), so no edge shows out there. */
const XM = 1300, ZM = -1200;
/**
 * Raised ground at H: the entry corridor east of the road slope (walkway above the reflecting pool, the parking yard
 * approach, the road to the gate), the gate forecourt inside and out with the admission building, the Ring Road east of
 * orrX1, the PES Lawn up to the Ring Road wall (the wall stands on it), and the east plaza with the upper part of its
 * garden down to the front ramp. Its south edge follows the pool's retaining wall, the parking's north face (a notch for
 * the lane mouth) and the east boundary wall; its west edge the PES Lawn (x 96), the globe block, the head of the garden
 * steps and the garden's upper edge; between the ramp's foot and slopeX1 the kerb of the entry road, which falls away there.
 */
const EP = EAST_PLAZA, GTOP = (z: number) => loopKerbX(z) + EP.slope.high, GLOW = (z: number) => loopKerbX(z) + EP.slope.low;
const ROAD_EDGE: [V2, V2] = [[FRONT_RAMP.xFoot, -131.7], [TERRAIN.slopeX1, -133.2]];
/** Outer edge of the lane's wall: the ground of the neighbours begins here. `eastEdge(z)` = the point on it at z. */
const LANE_OUT = PARKING.lane.u1 + 0.2, eastEdge = (z: number): V2 => pkAt(LANE_OUT, (z - PARKING.o[1] + Math.sin(PARKING.a) * LANE_OUT) / Math.cos(PARKING.a));
const PLATEAU: V2[] = [
  [TERRAIN.slopeX1, -110.2], [PARKING.o[0] - 0.3, -110.2], pkAt(-0.3, -0.3), pkAt(LANE_OUT, -0.3), eastEdge(-110.48), [156.15, -110.48], [156.15, -106.4], [XM, -106.4], [XM, ZM],
  [TERRAIN.orrX1, ZM], ...WALL_OUT, [TERRAIN.orrX0, EP.block.ne[1]], [97, EP.block.ne[1]], [97, EP.path.z0], [EP.steps.x1, EP.path.z0],
  [EP.steps.x1, EP.path.z1], [GTOP(EP.path.z1), EP.path.z1], [GTOP(EP.slope.zS), EP.slope.zS], [GTOP(EP.slope.zS), -136.4], [FRONT_RAMP.xFoot, -136.4], ...ROAD_EDGE,
];
// The edge at z −110.48 / x 156.15 stands 2–5 cm proud of the boundary wall's coping (z −110.5) and the admission
// building's west face (x 156.2): on the old line those faces were half lifted (vertices exactly on the edge are not
// inside) and z-fought with the retaining face drawn along it (a flickering streak, a sheared coping and mural).
/**
 * The entry road with its south walkway, sloping down west to GJB level (slopeY). South of the line
 * BAY_A → BAY_B the ground carries on down into the bus bay as a second plane (no step anywhere between road and bay).
 */
const BAY_A: V2 = [TERRAIN.slopeX0, -117.5], BAY_B: V2 = [104, -113.2];
const SLOPE: V2[] = [
  [TERRAIN.slopeX0, -136.4], [FRONT_RAMP.xFoot, -136.4], ...ROAD_EDGE, [TERRAIN.slopeX1, -110.2], [104, -110.2], BAY_B, BAY_A,
];
/** The plaza garden's planted rows: one plane from the loop road's kerb path up to plaza level. */
const GARDEN: V2[] = [[GLOW(EP.path.z1), EP.path.z1], [GTOP(EP.path.z1), EP.path.z1], [GTOP(EP.slope.zS), EP.slope.zS], [GLOW(EP.slope.zS), EP.slope.zS]];
const gardenY = (x: number, z: number) => H * Math.min(1, Math.max(0, (x - GLOW(z)) / (EP.slope.high - EP.slope.low)));
/** Fall of the bay's plane: `sx` per metre east of BAY_A, `sz` per metre south; level with the road slope on A → B. */
const BAY = (() => {
  const sz = 0.115, sx = (slopeY(BAY_B[0]) + sz * (BAY_B[1] - BAY_A[1])) / (BAY_B[0] - BAY_A[0]);
  return { sx, sz, poly: [BAY_A, BAY_B, [BAY_B[0], BAY_A[1] + (sx * (BAY_B[0] - BAY_A[0])) / sz]] as V2[] };
})();
const bayY = (x: number, z: number) => Math.max(0, BAY.sx * (x - BAY_A[0]) - BAY.sz * (z - BAY_A[1]));
/** The Ring Road outside the PES Lawn stretch of the wall, sloping down west from orrX1 to orrX0. */
const ORR_SLOPE: V2[] = [...WALL_OUT, [TERRAIN.orrX0, ZM], [TERRAIN.orrX1, ZM]];
const orrSlopeY = (x: number) => H * Math.min(1, Math.max(0, (x - TERRAIN.orrX0) / (TERRAIN.orrX1 - TERRAIN.orrX0)));
/** East of the campus the streets fall from the Ring Road's level down to the lawn's, over the length of the parking. */
const EAST: V2[] = [eastEdge(-110.48), [156.15, -110.48], [156.15, -106.4], [XM, -106.4], [XM, -40], eastEdge(-40)];
const eastY = (z: number) => H * Math.min(1, Math.max(0, (-40 - z) / 66.4));
/** Built at their raised heights already: never lifted. The parking (its own frame: PARKING_SITE) and [x0, z0, x1, z1] */
const EXCLUDE: [number, number, number, number][] = [
  [FRONT_RAMP.xTop - 0.4, -136.8, FRONT_RAMP.xFoot + 0.05, -131.55], // front ramp
  [FRONT_RAMP.landing.x0 - 3, -137.19, FRONT_RAMP.xTop + 0.2, -124], // the L1 landing at its top
  [EP.steps.x0 - 0.1, EP.path.z0 - 0.05, EP.steps.x1 + 0.02, EP.path.z1 + 0.45], // garden steps
  [GLOW(EP.path.z1) - 0.35, EP.path.z1 - 0.06, EP.steps.x0, EP.path.z1 + 0.45], // the foot of their cheek wall
  [89.8, -164.7, EP.block.se[0] + 0.1, EP.path.z0 + 0.02], // globe block
  [EP.pool.x0 - 0.62, EP.pool.z0 - 0.3, EP.pool.x1 + 0.3, EP.pool.z1 + 0.3], // pool
  [EP.stair.x0 - STAIR_SIDE, EP.stair.zEnd - 0.4, EP.stair.x1 + STAIR_SIDE, EP.stair.zFoot + 0.02], // the granite stair and its portal
];
const REGION_X0 = Math.min(TERRAIN.slopeX0, TERRAIN.orrX0, GLOW(EP.slope.zS)) - 0.1, REGION_Z1 = -100;
const EAST_X0 = eastEdge(-110.48)[0];
const outside = (x: number, z: number, m = 0) => (x < REGION_X0 - m || z > REGION_Z1 + m) && (x < EAST_X0 - m || z > -40 + m);

/** Ground height of the campus at (x, z): 0 at GJB level, H on the raised ground, in between on the slopes. */
export function terrainY(x: number, z: number): number {
  if (!enabled || outside(x, z)) return 0;
  if (pointInPoly(x, z, PLATEAU)) return H;
  if (pointInPoly(x, z, SLOPE)) return slopeY(x);
  if (pointInPoly(x, z, BAY.poly)) return bayY(x, z);
  if (pointInPoly(x, z, GARDEN)) return gardenY(x, z);
  if (pointInPoly(x, z, ORR_SLOPE)) return orrSlopeY(x);
  if (pointInPoly(x, z, EAST)) return eastY(z);
  return 0;
}
function excluded(x: number, z: number): boolean {
  if (x > 118 && z > -113 && pointInPoly(x, z, PARKING_SITE)) return true;
  for (const [x0, z0, x1, z1] of EXCLUDE) if (x >= x0 && x <= x1 && z >= z0 && z <= z1) return true;
  return false;
}
/** How far something standing at (x, z) on the flat-authored world is lifted (0 inside the exclusion zones). */
export function liftY(x: number, z: number): number {
  return excluded(x, z) ? 0 : terrainY(x, z);
}

// ------------------------------------------------------------------------------------------------ collision
function liftCollision(col: StaticCollision): void {
  for (const P of col.prisms) {
    if (P.tag === 'terrain') continue;
    let cx = 0, cz = 0;
    for (let i = 0; i < P.n; i++) { cx += P.pts[i * 2]; cz += P.pts[i * 2 + 1]; }
    cx /= P.n; cz /= P.n;
    if (excluded(cx, cz)) continue;
    if (P.ramp) {
      const R = P.ramp; // top = y0 at (ax, az) … y1 at (ax + dx, az + dz)
      const d0 = liftY(R.ax, R.az), d1 = liftY(R.ax + R.dx, R.az + R.dz);
      if (!d0 && !d1) continue;
      const solid = P.base === 0;
      R.y0 += d0; R.y1 += d1;
      R.slope = Math.abs(R.y1 - R.y0) * Math.sqrt(R.inv);
      if (solid) P.height = Math.max(R.y0, R.y1);
      else { P.base += Math.min(d0, d1); P.height = Math.max(R.y0, R.y1) - P.base; }
      continue;
    }
    const dy = terrainY(cx, cz);
    if (P.tag === 'house' && P.base === 0) { // may stand across a step in the ground: closed down to its lowest corner
      let lo = dy;
      for (let i = 0; i < P.n; i++) lo = Math.min(lo, terrainY(P.pts[i * 2], P.pts[i * 2 + 1]));
      P.base = lo; P.height += dy - lo;
      continue;
    }
    if (dy) P.base += dy;
  }
  for (const C of col.cyls) {
    const dy = liftY(C.x, C.z);
    if (dy) C.base += dy;
  }
}

function addTerrainCollision(col: StaticCollision): void {
  const near = (p: V2[]): V2[] => p.map(([x, z]) => [Math.min(x, 300), Math.max(z, -300)]); // nobody gets further out
  col.addPolygon(near(PLATEAU), H, 'concrete', 'terrain');
  const zs = -125;
  col.addRamp(SLOPE, [TERRAIN.slopeX0, zs], [TERRAIN.slopeX1, zs], 0, H, 'concrete', 'terrain');
  { const g = Math.hypot(BAY.sx, BAY.sz), L = 14; col.addRamp(BAY.poly, BAY_A, [BAY_A[0] + (BAY.sx / g) * L, BAY_A[1] - (BAY.sz / g) * L], 0, g * L, 'concrete', 'terrain'); }
  { // along the fall line: perpendicular to the kerb
    const a = GARDEN[0], b = GARDEN[1], kx = GARDEN[3][0] - a[0], kz = GARDEN[3][1] - a[1], l = Math.hypot(kx, kz), nx = kz / l, nz = -kx / l, d = (b[0] - a[0]) * nx + (b[1] - a[1]) * nz;
    col.addRamp(GARDEN, a, [a[0] + nx * d, a[1] + nz * d], 0, H, 'ground', 'terrain');
  }
  col.addRamp(near(ORR_SLOPE), [TERRAIN.orrX0, -230], [TERRAIN.orrX1, -230], 0, H, 'concrete', 'terrain');
  col.addRamp(near(EAST), [200, -40], [200, -106.4], 0, H, 'concrete', 'terrain');
}

// ------------------------------------------------------------------------------------------------ geometry lift
const MIN_EDGE = 0.3, COARSE_EDGE = 12, MAX_DEPTH = 24;
const inRegion = (x: number, z: number) => !outside(x, z, 4);

/**
 * Lift a geometry onto the terrain vertex by vertex. Triangles whose edges cross a change in ground height (or that are
 * big and inside the terrain region) are first subdivided, edge by edge, so no cracks open between neighbours. A small
 * triangle still straddling a step (a retaining edge) is drawn twice, flat at the top and flat at the bottom, instead of
 * as a steep sliver: the retaining face drawn along the edge covers the step. `f` is the lift in the local frame.
 * Returns the number of vertices added (0 and untouched if nothing in it moves).
 */
function liftGeometry(g: THREE.BufferGeometry, f: (x: number, z: number) => number): number {
  const names = Object.keys(g.attributes);
  const src = names.map((nm) => g.attributes[nm] as THREE.BufferAttribute);
  const pi = names.indexOf('position');
  const n0 = src[pi].count;
  const data: number[][] = src.map((a) => Array.from(a.array as ArrayLike<number>));
  const size = src.map((a) => a.itemSize);
  const P = data[pi];
  const T: number[] = [];
  const tAt = (i: number) => (T[i] ??= f(P[i * 3], P[i * 3 + 2]));
  let count = n0;
  const push = (from: (j: number, c: number) => number): number => {
    for (let j = 0; j < data.length; j++) for (let c = 0; c < size[j]; c++) data[j].push(from(j, c));
    return count++;
  };
  const mids = new Map<number, Map<number, number>>();
  const mid = (a: number, b: number): number => {
    const lo = Math.min(a, b), hi = Math.max(a, b);
    let m = mids.get(lo);
    if (!m) mids.set(lo, (m = new Map()));
    let k = m.get(hi);
    if (k === undefined) { k = push((j, c) => (data[j][a * size[j] + c] + data[j][b * size[j] + c]) / 2); m.set(hi, k); }
    return k;
  };
  const needs = (a: number, b: number, depth: number): boolean => {
    if (depth >= MAX_DEPTH) return false;
    const ax = P[a * 3], az = P[a * 3 + 2], bx = P[b * 3], bz = P[b * 3 + 2];
    const len = Math.hypot(bx - ax, bz - az);
    if (len <= MIN_EDGE) return false;
    const mx = (ax + bx) / 2, mz = (az + bz) / 2;
    if (Math.abs(f(mx, mz) - (tAt(a) + tAt(b)) / 2) > 0.02) return true;
    return len > COARSE_EDGE && (inRegion(ax, az) || inRegion(bx, bz) || inRegion(mx, mz));
  };
  const out: number[] = [];
  const refine = (a: number, b: number, c: number, depth: number): void => {
    const sab = needs(a, b, depth), sbc = needs(b, c, depth), sca = needs(c, a, depth);
    if (!sab && !sbc && !sca) { out.push(a, b, c); return; }
    const d = depth + 1;
    if (sab && sbc && sca) {
      const m1 = mid(a, b), m2 = mid(b, c), m3 = mid(c, a);
      refine(a, m1, m3, d); refine(m1, b, m2, d); refine(m3, m2, c, d); refine(m1, m2, m3, d);
    } else if (sab && sbc) {
      const m1 = mid(a, b), m2 = mid(b, c);
      refine(m1, b, m2, d); refine(a, m1, m2, d); refine(a, m2, c, d);
    } else if (sbc && sca) {
      const m2 = mid(b, c), m3 = mid(c, a);
      refine(m3, m2, c, d); refine(a, b, m2, d); refine(a, m2, m3, d);
    } else if (sca && sab) {
      const m3 = mid(c, a), m1 = mid(a, b);
      refine(a, m1, m3, d); refine(m1, b, c, d); refine(m1, c, m3, d);
    } else if (sab) {
      const m1 = mid(a, b); refine(a, m1, c, d); refine(m1, b, c, d);
    } else if (sbc) {
      const m2 = mid(b, c); refine(a, b, m2, d); refine(a, m2, c, d);
    } else {
      const m3 = mid(c, a); refine(a, b, m3, d); refine(m3, b, c, d);
    }
  };
  const idx = g.index ? Array.from(g.index.array as ArrayLike<number>) : Array.from({ length: n0 }, (_, i) => i);
  const groups = g.groups.length ? g.groups.map((gr) => ({ ...gr })) : [{ start: 0, count: idx.length, materialIndex: 0 }];
  const ranges: { start: number; end: number; materialIndex?: number }[] = [];
  for (const gr of groups) {
    const s0 = out.length, end = Math.min(idx.length, gr.start + gr.count);
    for (let i = gr.start; i + 2 < end; i += 3) refine(idx[i], idx[i + 1], idx[i + 2], 0);
    ranges.push({ start: s0, end: out.length, materialIndex: gr.materialIndex });
  }
  // final triangles: a small triangle still across a step is dropped; the terrain's own top surface and the retaining
  // face fill the ≤ MIN_EDGE gap it leaves (no steep slivers)
  const nSplit = count;
  for (let i = 0; i < nSplit; i++) tAt(i);
  const lift: number[] = T.slice(0, nSplit);
  const tri: number[] = [];
  const newGroups: { start: number; count: number; materialIndex?: number }[] = [];
  let moved = false;
  for (const r of ranges) {
    const s0 = tri.length;
    for (let i = r.start; i < r.end; i += 3) {
      const a = out[i], b = out[i + 1], c = out[i + 2];
      const lo = Math.min(lift[a], lift[b], lift[c]), hi = Math.max(lift[a], lift[b], lift[c]);
      if (hi > 0) moved = true;
      // (a long triangle on a gentle slope also spans more than that: only a steep one crosses a step)
      const run = Math.max(Math.hypot(P[a * 3] - P[b * 3], P[a * 3 + 2] - P[b * 3 + 2]), Math.hypot(P[b * 3] - P[c * 3], P[b * 3 + 2] - P[c * 3 + 2]), Math.hypot(P[c * 3] - P[a * 3], P[c * 3 + 2] - P[a * 3 + 2]));
      if (hi - lo <= 0.3 || hi - lo < run * 0.8) tri.push(a, b, c);
    }
    newGroups.push({ start: s0, count: tri.length - s0, materialIndex: r.materialIndex });
  }
  if (!moved) return 0;
  for (let i = 0; i < count; i++) P[i * 3 + 1] += lift[i];
  for (let j = 0; j < names.length; j++) {
    const a = src[j];
    const Ctor = (a.array as Float32Array).constructor as new (n: number) => Float32Array;
    const arr = new Ctor(data[j].length);
    arr.set(data[j]);
    g.setAttribute(names[j], new THREE.BufferAttribute(arr, a.itemSize, a.normalized));
  }
  g.setIndex(count > 65535 ? new THREE.Uint32BufferAttribute(tri, 1) : new THREE.Uint16BufferAttribute(tri, 1));
  g.clearGroups();
  if (g.groups.length === 0 && groups.length > 1) for (const gr of newGroups) g.addGroup(gr.start, gr.count, gr.materialIndex);
  return count - n0;
}

/** Flat ground sheets (roads, paths, lawns, paint): every normal up, all within a few cm of the ground. */
function isGroundSheet(g: THREE.BufferGeometry): boolean {
  const n = g.attributes.normal as THREE.BufferAttribute | undefined, b = g.boundingBox!;
  if (!n || b.max.y > 0.3 || b.min.y < -0.05) return false;
  for (let i = 0; i < n.count; i++) if (n.getY(i) < 0.99) return false;
  return true;
}
/**
 * Ground sheets are cut exactly along the raised polygons and each piece laid on its plane, so they keep their few-cm
 * offset over the raised paving and step cleanly at a retaining edge. The flat original stays underneath.
 */
function liftSheet(g: THREE.BufferGeometry): number {
  const names = Object.keys(g.attributes), src = names.map((k) => g.attributes[k] as THREE.BufferAttribute);
  const P = g.attributes.position as THREE.BufferAttribute;
  const data = src.map((a) => Array.from(a.array as ArrayLike<number>)), pi = names.indexOf('position');
  const idx = g.index ? Array.from(g.index.array as ArrayLike<number>) : Array.from({ length: P.count }, (_, i) => i);
  let count = P.count;
  const n0 = idx.length;
  const clips = RAISED.flatMap((r) => triangulate(r.poly).map((t) => ({ t, y: r.t })));
  for (let i = 0; i < n0; i += 3) {
    const [a, b, c] = [idx[i], idx[i + 1], idx[i + 2]];
    const A: V2 = [P.getX(a), P.getZ(a)], B: V2 = [P.getX(b), P.getZ(b)], C: V2 = [P.getX(c), P.getZ(c)];
    const den = (B[1] - C[1]) * (A[0] - C[0]) + (C[0] - B[0]) * (A[1] - C[1]);
    if (Math.abs(den) < 1e-7 || outside(Math.max(A[0], B[0], C[0]), Math.min(A[1], B[1], C[1]))) continue;
    for (const { t, y } of clips) {
      const pts = clipConvex([A, B, C], t);
      if (pts.length < 3) continue;
      const first = count;
      for (const [x, z] of pts) {
        const wa = ((B[1] - C[1]) * (x - C[0]) + (C[0] - B[0]) * (z - C[1])) / den, wb = ((C[1] - A[1]) * (x - C[0]) + (A[0] - C[0]) * (z - C[1])) / den, wc = 1 - wa - wb;
        for (let j = 0; j < data.length; j++) { const k = src[j].itemSize, d = data[j]; for (let q = 0; q < k; q++) d.push(d[a * k + q] * wa + d[b * k + q] * wb + d[c * k + q] * wc + (j === pi && q === 1 ? y(x, z) : 0)); }
        count++;
      }
      for (let k = 1; k + 1 < pts.length; k++) idx.push(first, first + k, first + k + 1);
    }
  }
  if (count === P.count) return 0;
  names.forEach((nm, j) => g.setAttribute(nm, new THREE.BufferAttribute(new Float32Array(data[j]), src[j].itemSize)));
  g.setIndex(count > 65535 ? new THREE.Uint32BufferAttribute(idx, 1) : new THREE.Uint16BufferAttribute(idx, 1));
  return count - P.count;
}

const _m = new THREE.Matrix4(), _v = new THREE.Vector3(), _inv = new THREE.Matrix4(), _box = new THREE.Box3();
function translationOnly(m: THREE.Matrix4): boolean {
  const e = m.elements;
  return Math.abs(e[0] - 1) < 1e-6 && Math.abs(e[5] - 1) < 1e-6 && Math.abs(e[10] - 1) < 1e-6
    && Math.abs(e[1]) < 1e-6 && Math.abs(e[2]) < 1e-6 && Math.abs(e[4]) < 1e-6 && Math.abs(e[6]) < 1e-6 && Math.abs(e[8]) < 1e-6 && Math.abs(e[9]) < 1e-6;
}

/** Objects with their own terrain hook (their instance buffers are rebuilt from source matrices at run time). */
export interface TerrainHooked { applyTerrain(f: (x: number, z: number) => number): void }
function hooked(o: THREE.Object3D): o is THREE.Object3D & TerrainHooked {
  return typeof (o as unknown as TerrainHooked).applyTerrain === 'function';
}

const heavy: string[] = [];
const overlays: THREE.Mesh[] = [];
function liftObject(root: THREE.Object3D): { meshes: number; verts: number; added: number } {
  root.updateMatrixWorld(true);
  const users = new Map<THREE.BufferGeometry, number>();
  root.traverse((o) => { const g = (o as THREE.Mesh).geometry; if (g) users.set(g, (users.get(g) ?? 0) + 1); });
  const stats = { meshes: 0, verts: 0, added: 0 };
  const visit = (o: THREE.Object3D): void => {
    if (o.userData.terrainOverlay) overlays.push(o as THREE.Mesh);
    if (o.userData.noTerrain) return;
    if (hooked(o)) { o.applyTerrain(liftY); return; }
    const im = o as THREE.InstancedMesh;
    if (im.isInstancedMesh) {
      let moved = false;
      for (let i = 0; i < im.count; i++) {
        im.getMatrixAt(i, _m);
        _v.setFromMatrixPosition(_m).applyMatrix4(im.matrixWorld);
        const dy = liftY(_v.x, _v.z);
        if (!dy) continue;
        const sy = im.matrixWorld.elements[5] || 1;
        _m.elements[13] += dy / sy;
        im.setMatrixAt(i, _m);
        moved = true;
      }
      if (moved) { im.instanceMatrix.needsUpdate = true; im.computeBoundingSphere(); im.computeBoundingBox(); }
    } else if ((o as THREE.Mesh).isMesh && (o as THREE.Mesh).geometry?.attributes.position) {
      const mesh = o as THREE.Mesh, g = mesh.geometry;
      if (!g.boundingBox) g.computeBoundingBox();
      _box.copy(g.boundingBox!).applyMatrix4(mesh.matrixWorld);
      if (!outside(_box.max.x, _box.min.z)) {
        if ((users.get(g) ?? 0) > 1) {
          _v.setFromMatrixPosition(mesh.matrixWorld);
          const dy = liftY(_v.x, _v.z);
          if (dy) { mesh.position.y += dy; mesh.updateMatrix(); mesh.updateMatrixWorld(true); }
        } else {
          const e = mesh.matrixWorld.elements;
          const n0 = g.attributes.position.count;
          if (translationOnly(mesh.matrixWorld) && (g.index || n0 % 3 === 0)) {
            const tx = e[12], tz = e[14];
            const before = g.attributes.position;
            const added = !tx && !tz && !g.groups.length && isGroundSheet(g) ? liftSheet(g) : liftGeometry(g, (x, z) => liftY(x + tx, z + tz));
            if (g.attributes.position !== before) {
              g.computeBoundingBox(); g.computeBoundingSphere();
              stats.meshes++; stats.verts += g.attributes.position.count; stats.added += added;
              if (added > 5000) heavy.push(`${mesh.name || mesh.parent?.name || '?'}: ${n0} → +${added}`);
            }
          } else {
            _inv.copy(mesh.matrixWorld).invert();
            const p = g.attributes.position as THREE.BufferAttribute;
            let any = false;
            for (let i = 0; i < p.count; i++) {
              _v.fromBufferAttribute(p, i).applyMatrix4(mesh.matrixWorld);
              const dy = liftY(_v.x, _v.z);
              if (!dy) continue;
              _v.y += dy;
              _v.applyMatrix4(_inv);
              p.setXYZ(i, _v.x, _v.y, _v.z);
              any = true;
            }
            if (any) { p.needsUpdate = true; g.computeBoundingBox(); g.computeBoundingSphere(); stats.meshes++; stats.verts += p.count; }
          }
        }
      }
    }
    for (const ch of o.children) visit(ch);
  };
  visit(root);
  return stats;
}

// ------------------------------------------------------------------------------------------------ retaining faces
function signedArea(poly: V2[]): number {
  let a = 0;
  for (let i = 0; i < poly.length; i++) { const p = poly[i], q = poly[(i + 1) % poly.length]; a += p[0] * q[1] - q[0] * p[1]; }
  return a / 2;
}

/** Wall a → b of even thickness whose bottom and top run straight between the heights at its ends. */
function rakedWall(g: GeoBuffer, a: V2, b: V2, thick: number, bot: V2, top: V2, c: THREE.Color): void {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / l, uz = (b[1] - a[1]) / l, nx = -uz * thick / 2, nz = ux * thick / 2, k = (top[1] - top[0]) / l, kl = Math.hypot(k, 1);
  const q = (p: [V2, number, number, number][], n: [number, number, number]) => { const v = p.map(([e, s, y, u]) => g.vert(e[0] + nx * s, y, e[1] + nz * s, n[0], n[1], n[2], u, y, c)); g.quad(v[0], v[1], v[2], v[3]); };
  q([[a, 1, bot[0], 0], [b, 1, bot[1], l], [b, 1, top[1], l], [a, 1, top[0], 0]], [-uz, 0, ux]);
  q([[b, -1, bot[1], l], [a, -1, bot[0], 0], [a, -1, top[0], 0], [b, -1, top[1], l]], [uz, 0, -ux]);
  q([[a, 1, top[0], 0], [b, 1, top[1], l], [b, -1, top[1], l], [a, -1, top[0], 0]], [-k * ux / kl, 1 / kl, -k * uz / kl]);
  q([[a, -1, bot[0], 0], [b, -1, bot[1], l], [b, 1, bot[1], l], [a, 1, bot[0], 0]], [0, -1, 0]);
  q([[a, -1, bot[0], 0], [a, 1, bot[0], thick], [a, 1, top[0], thick], [a, -1, top[0], 0]], [-ux, 0, -uz]);
  q([[b, 1, bot[1], 0], [b, -1, bot[1], thick], [b, -1, top[1], thick], [b, 1, top[1], 0]], [ux, 0, uz]);
}

/** Vertical faces where the ground steps down, parapets along the public drops. */
function buildEdges(group: THREE.Group, col: StaticCollision): void {
  const face = new GeoBuffer({ color: true });
  const wallCol = new THREE.Color('#7d7b76'), whiteCol = new THREE.Color('#efeee9'), copeCol = new THREE.Color('#8e8c86');
  const e = 0.06; // probe distance either side of an edge
  for (const poly of [PLATEAU, SLOPE, BAY.poly, GARDEN, ORR_SLOPE, EAST]) {
    const ccw = signedArea(poly) > 0; // x right, z down: outward normal of a→b is (dz, −dx) for ccw in this sense
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i], b = poly[(i + 1) % poly.length];
      const dx = b[0] - a[0], dz = b[1] - a[1], len = Math.hypot(dx, dz);
      if (len < 1e-3) continue;
      let nx = dz / len, nz = -dx / len;
      if (!ccw) { nx = -nx; nz = -nz; }
      if (Math.max(Math.abs(a[0]), Math.abs(b[0])) > 1200 || Math.min(a[1], b[1]) < -1100) continue; // out in the haze
      const steps = Math.max(1, Math.ceil(len / 1.0));
      for (let s = 0; s < steps; s++) {
        const u0 = s / steps, u1 = (s + 1) / steps;
        const p0: V2 = [a[0] + dx * u0, a[1] + dz * u0], p1: V2 = [a[0] + dx * u1, a[1] + dz * u1];
        const m: V2 = [(p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2];
        if (excluded(m[0] - nx * e, m[1] - nz * e) || excluded(m[0] + nx * e, m[1] + nz * e)) continue;
        // at the polygon's corners the heights are taken just before the corner: beyond it the ground is another one, and the face ended in a triangle with a hole beside it
        const q0: V2 = s ? p0 : [p0[0] + (dx / len) * e, p0[1] + (dz / len) * e], q1: V2 = s < steps - 1 ? p1 : [p1[0] - (dx / len) * e, p1[1] - (dz / len) * e];
        const hi0 = terrainY(q0[0] - nx * e, q0[1] - nz * e), lo0 = terrainY(q0[0] + nx * e, q0[1] + nz * e);
        const hi1 = terrainY(q1[0] - nx * e, q1[1] - nz * e), lo1 = terrainY(q1[0] + nx * e, q1[1] + nz * e);
        if (hi0 - lo0 < 0.03 && hi1 - lo1 < 0.03) continue;
        // quad facing outward (+n) from lo to hi
        const i0 = face.vert(p0[0], lo0, p0[1], nx, 0, nz, 0, lo0, wallCol), i1 = face.vert(p1[0], lo1, p1[1], nx, 0, nz, len * (u1 - u0), lo1, wallCol);
        const i2 = face.vert(p1[0], hi1, p1[1], nx, 0, nz, len * (u1 - u0), hi1, wallCol), i3 = face.vert(p0[0], hi0, p0[1], nx, 0, nz, 0, hi0, wallCol);
        face.quad(i0, i1, i2, i3);
        face.quad(i0, i3, i2, i1); // both sides: some edges are seen from the high side through gaps
      }
    }
  }
  // parapet on the public drop: the PES Lawn's west edge
  const parapets: [V2, V2][] = [
    [[96.15, WALL_OUT[WALL_OUT.length - 1][1] + 0.9], [96.15, EP.block.ne[1]]],
  ];
  for (const [a, b] of parapets) {
    const dx = b[0] - a[0], dz = b[1] - a[1], len = Math.hypot(dx, dz);
    const steps = Math.max(1, Math.ceil(len / 2));
    for (let s = 0; s < steps; s++) {
      const p0: V2 = [a[0] + (dx * s) / steps, a[1] + (dz * s) / steps], p1: V2 = [a[0] + (dx * (s + 1)) / steps, a[1] + (dz * (s + 1)) / steps];
      const hA = hiSide(p0), hB = hiSide(p1), lo = Math.min(hA, hB), hi = Math.max(hA, hB);
      if (lo < 1.0) continue; // low drops (the slope's toe) need no parapet
      face.segBox(p0, p1, lo - 0.02, hi + 0.9, 0.25, whiteCol, 0, 0.125, 0.5);
      face.segBox(p0, p1, hi + 0.9, hi + 0.98, 0.34, copeCol, 0, 0.17);
      col.addSegment(p0, p1, 0.25, hi + 1.0 - lo, 'concrete', 'wall', lo - 0.02);
    }
  }
  // low retaining wall between the promenade and the entry road that falls away beside it, from the ramp's foot east
  for (let k = 0; k < 10; k++) {
    const at = (f: number): V2 => [ROAD_EDGE[0][0] + (ROAD_EDGE[1][0] - ROAD_EDGE[0][0]) * f, ROAD_EDGE[0][1] + (ROAD_EDGE[1][1] - ROAD_EDGE[0][1]) * f], p = at(k / 10), q = at((k + 1) / 10);
    face.segBox(p, q, slopeY(p[0]) - 0.1, H + 0.1, 0.24, wallCol, 0, 0.01); face.segBox(p, q, H + 0.1, H + 0.17, 0.32, copeCol, 0, 0.01);
  }
  // where the plaza garden ends against the ramp and the landing (left out above: an exclusion zone begins there) a navy
  // wall like the ramp's holds the soil, its coping a hand above the planting; a short return meets the ramp's own wall
  {
    const navy = new THREE.Color('#555d66'), cap = new THREE.Color('#2c2e30'), z = EP.slope.zS, x0 = GLOW(z) - 0.35, x1 = GTOP(z), up = 0.22;
    rakedWall(face, [x0, z], [x1 + 0.14, z], 0.28, [-0.05, -0.05], [up, H + up], navy); rakedWall(face, [x0 - 0.04, z], [x1 + 0.18, z], 0.36, [up, H + up], [up + 0.06, H + up + 0.06], cap);
    face.segBox([x1, z + 0.14], [x1, -136.58], -0.05, H + up, 0.28, navy); face.segBox([x1, z + 0.18], [x1, -136.58], H + up, H + up + 0.06, 0.36, cap);
  }
  // low stone kerb wall where the bay's ground stands above the pool court and the lawn
  for (let z = -110.2; z < BAY.poly[2][1] - 1.5; z += 1.4) {
    const z1 = Math.min(z + 1.4, BAY.poly[2][1] - 1.5), y0 = bayY(104, z), y1 = bayY(104, z1);
    face.beam([104, (y0 + 0.4) / 2 - 0.05, z], [104, (y1 + 0.4) / 2 - 0.05, z1], 0.24, y0 + 0.5, wallCol);
    face.beam([104, y0 + 0.44, z], [104, y1 + 0.44, z1], 0.32, 0.08, copeCol);
    col.addSegment([104, z], [104, z1], 0.24, y0 + 0.48, 'concrete', 'wall');
  }
  const mesh = new THREE.Mesh(face.toGeometry(), renderWallMaterial());
  mesh.name = 'terrain:edges';
  mesh.castShadow = true; mesh.receiveShadow = true;
  mesh.matrixAutoUpdate = false;
  mesh.updateMatrix();
  group.add(mesh);
}
/** Ground height just on the high side of a parapet line point (max of the two sides). */
function hiSide(p: V2): number {
  return Math.max(terrainY(p[0] + 0.2, p[1]), terrainY(p[0] - 0.2, p[1]), terrainY(p[0], p[1] + 0.2), terrainY(p[0], p[1] - 0.2));
}

// ------------------------------------------------------------------------------------------------ raised ground surfaces
const RAISED: { poly: V2[]; t: (x: number, z: number) => number }[] = [
  { poly: PLATEAU, t: () => H }, { poly: SLOPE, t: slopeY }, { poly: BAY.poly, t: bayY }, { poly: GARDEN, t: gardenY }, { poly: ORR_SLOPE, t: orrSlopeY }, { poly: EAST, t: (_x, z) => eastY(z) },
];
function triangulate(poly: V2[]): V2[][] {
  const tris = THREE.ShapeUtils.triangulateShape(poly.map(([x, z]) => new THREE.Vector2(x, z)), []);
  return tris.map(([a, b, c]) => [poly[a], poly[b], poly[c]]);
}
/** Sutherland–Hodgman: `subject` clipped by the convex polygon `clip`. */
function clipConvex(subject: V2[], clip: V2[]): V2[] {
  const ccw = signedArea(clip) > 0;
  let out = subject;
  for (let i = 0; i < clip.length && out.length; i++) {
    const a = clip[i], b = clip[(i + 1) % clip.length];
    const side = (p: V2) => { const v = (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]); return ccw ? v : -v; };
    const inp = out;
    out = [];
    for (let j = 0; j < inp.length; j++) {
      const p = inp[j], q = inp[(j + 1) % inp.length], sp = side(p), sq = side(q);
      if (sp >= 0) out.push(p);
      if ((sp >= 0) !== (sq >= 0)) { const t = sp / (sp - sq); out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]); }
    }
  }
  return out;
}
/**
 * The two big flat ground layers (the soil plane and the campus paving, tagged terrainOverlay in Campus.ts) stay at
 * y = 0 and end up hidden inside the raised ground; each gets a copy over the raised polygons (the paving clipped to
 * its own outline) at the raised height, in its own material.
 */
function buildOverlays(group: THREE.Group): void {
  for (const base of overlays) {
    const cfg = base.userData.terrainOverlay as { poly?: V2[]; y: number; uv: number };
    const buf = new GeoBuffer();
    const emit = (pts: V2[], t: (x: number, z: number) => number) => {
      if (pts.length < 3) return;
      const flip = signedArea(pts) > 0; // make every triangle face up (the kit's flatPoly convention)
      const v = pts.map(([x, z]) => buf.vert(x, t(x, z) + cfg.y, z, 0, 1, 0, x / cfg.uv, -z / cfg.uv));
      for (let i = 1; i + 1 < v.length; i++) flip ? buf.tri(v[0], v[i + 1], v[i]) : buf.tri(v[0], v[i], v[i + 1]);
    };
    const own = cfg.poly ? triangulate(cfg.poly) : null;
    for (const r of RAISED) for (const rt of triangulate(r.poly)) {
      if (!own) { emit(rt, r.t); continue; }
      for (const ot of own) emit(clipConvex(ot, rt), r.t);
    }
    const mesh = new THREE.Mesh(buf.toGeometry(), base.material);
    mesh.name = `terrain:${base.name}`;
    mesh.receiveShadow = true;
    mesh.matrixAutoUpdate = false;
    mesh.updateMatrix();
    group.add(mesh);
  }
}

// ------------------------------------------------------------------------------------------------ entry point
/**
 * Lift the flat-authored world onto the campus terrain and add the raised ground. Call once after the campus and props
 * are built and before any World (nav graph) is created. `roots` are the static scene groups; `hooks` are systems that
 * keep their own instance matrices (TreeSystem). The edge geometry is added to `edgeGroup`.
 */
export function applyTerrain(opts: { roots: THREE.Object3D[]; collision: StaticCollision; hooks?: TerrainHooked[]; edgeGroup: THREE.Group }): { ms: number; meshes: number; verts: number; added: number } {
  const t0 = performance.now();
  const stats = { ms: 0, meshes: 0, verts: 0, added: 0 };
  if (!enabled) return stats;
  liftCollision(opts.collision);
  for (const r of opts.roots) {
    const s = liftObject(r);
    stats.meshes += s.meshes; stats.verts += s.verts; stats.added += s.added;
  }
  for (const h of opts.hooks ?? []) h.applyTerrain(liftY);
  addTerrainCollision(opts.collision);
  buildOverlays(opts.edgeGroup);
  buildEdges(opts.edgeGroup, opts.collision);
  stats.ms = Math.round(performance.now() - t0);
  if (heavy.length) console.debug('[terrain] heavy subdivision:', heavy.join(' | '));
  return stats;
}
