import * as THREE from 'three';
import { GeoBuffer } from '../buildings';
import { col, type WorldKit } from '../kit';
import { BUILDINGS, driveFootpathZ, GJB_ARCADE_TOP, GJB_HALL, GJB_INTERIORS, GJB_L1, GJB_L2, GJB_LOBBY as N, type V2 } from '../layout';
import { clearGlazing, fx } from './eastglass';
import type { SignUVs } from '../signs';
import { C, ceiling, classroom, cooler, facultyRoom, floor, lounge, noticeBoard, oakChair, tube, wall } from './rooms';
import { GroupKit, raisedPlanter, rect, segPoly, underFloor } from './util';

/**
 * The middle of the GJB's east wing over the office lounge (reference/GJB_PLAN.md):
 *  - L1 RED CAFE (gjb_tour 3:20, 6:25; 2025 tour 9:30): red walls, oak tables and chairs, one clear storey from the Quad's east
 *    colonnade through to the garden front; glass doors to the entrance hall in the north (entrancehall.ts) and, at its
 *    north-east corner, to the landing of the granite stair from the entrance lobby (nelobby.ts), with a lift beside it;
 *  - a straight granite flight along the south wall up to L2 (GJB_L2), ours;
 *  - L2 (seen in no walk, ours): an open study lounge over the cafe, glazed on the Quad side and on the east front, with doors
 *    north into two rooms: 2-01 classroom (windows onto the colonnade and the Quad) and 2-02 faculty room.
 * The east wing (gjb_e1) is registered here as solid except those rooms (layout.ts: collide false).
 */
const L1 = GJB_L1, L2 = GJB_L2, ARC = GJB_ARCADE_TOP;
const I = GJB_INTERIORS.east;
const X0 = I.x0, Z0 = I.z0, Z1 = I.z1;
/** slab soffits */
const S1 = L1 - 0.4, S2 = L2 - 0.35;
/** L1 → L2 flight along the south wall (rises east) */
const FL: [number, number, number, number] = [70.6, -78.3, 77.8, Z1 - 0.2];
const SOUTH_WALL = Z1 - 0.1; // wall centre line (−76.2 … −76.0)
const NORTH_WALL = Z0 + 0.1; // (−84.0 … −83.8)
const ROOMS = I.l2Rooms; // [59, −93.2, 80.6, −84]
const DOOR_201 = 67.5, DOOR_202 = 73.0;

export function buildEastBlock(kit: WorldKit, signs: SignUVs): void {
  const g = new GroupKit(kit);
  eastWingCollision(kit);
  cafe(kit, g);
  upper(kit, g, signs);
  fronts(kit, g);
  l2Rooms(kit, g);
  const far = new THREE.Group();
  far.add(farGlass(kit));
  g.build('interior:gjb_east', [71, -84], 64, far);
}

// ------------------------------------------------------------------------------------------------ gjb_e1 collision
/** The east wing (north) is solid except the two L2 rooms at its south end. */
function eastWingCollision(kit: WorldKit): void {
  const b = BUILDINGS.find((d) => d.id === 'gjb_e1');
  if (!b) return;
  const c = kit.collision, tag = 'bld:gjb_e1';
  const top = (b.top ?? (b.floorH ?? 4.4) * b.floors) + 1.1;
  c.addPolygon(b.poly, L2 - S2, 'concrete', tag, S2);
  c.addPolygon(b.poly, top - ARC, 'concrete', tag, ARC);
  // its north end holds the entrance hall on L1 (entrancehall.ts): solid above that
  const hz = GJB_HALL.back, end: V2[] = [[59, driveFootpathZ(59)], [80, driveFootpathZ(80)], [fx(hz), hz], [59, hz]];
  c.addPolygon(end, top - GJB_HALL.top, 'concrete', tag, GJB_HALL.top);
  // the L2 band: the wing's outline minus the rooms rect (the rooms touch its west and south edges)
  const [, rz0, rx1] = ROOMS;
  const north = clipPoly(b.poly, (p) => p[1] <= rz0, (a, q) => lerpAt(a, q, 1, rz0));
  const east = clipPoly(clipPoly(b.poly, (p) => p[1] >= rz0, (a, q) => lerpAt(a, q, 1, rz0)), (p) => p[0] >= rx1, (a, q) => lerpAt(a, q, 0, rx1));
  for (const p of [north, east]) if (p.length >= 3) c.addPolygon(p, ARC - L2, 'concrete', tag, L2);
}

export function lerpAt(a: V2, b: V2, axis: 0 | 1, v: number): V2 {
  const t = (v - a[axis]) / (b[axis] - a[axis]);
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
}

/** Sutherland–Hodgman clip of a polygon against one half-plane. */
export function clipPoly(poly: V2[], inside: (p: V2) => boolean, cut: (a: V2, b: V2) => V2): V2[] {
  const out: V2[] = [];
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length];
    const ia = inside(a), ib = inside(b);
    if (ia) out.push(a);
    if (ia !== ib) out.push(cut(a, b));
  }
  return out;
}

// ------------------------------------------------------------------------------------------------ L1 red cafe
function slabPoly(notch: [number, number, number, number]): V2[] {
  return [[X0, Z0], [fx(Z0), Z0], [fx(Z1), Z1], [notch[2], Z1], [notch[2], notch[1]], [notch[0], notch[1]], [notch[0], Z1], [X0, Z1]];
}

function cafe(kit: WorldKit, g: GroupKit): void {
  const c = kit.collision, zN = GJB_HALL.back, xp = N.passage, zl = N.landing, RED = col('#9c3430'), DEEP = col('#742725'), oak = col('#a5703f'), leg = col('#8a5c30');
  c.addPolygon([[X0, Z0], [fx(Z0), Z0], [fx(Z1), Z1], [X0, Z1]], L1 - S1, 'concrete', 'slab', S1);
  // floor: pale granite with a dark band round the room
  const plan: V2[] = [[X0, zN], [xp, zN], [xp, zl], [fx(zl), zl], [fx(Z1), Z1], [X0, Z1]];
  floor(g, plan, L1 + 0.05, col('#6f655c')); underFloor(kit, plan, L1 - 0.3, L1 + 0.04, col('#4a4d50'));
  for (const q of [rect(X0 + 0.3, zN + 0.4, X0 + 0.6, Z1 - 0.5), rect(X0 + 0.3, Z1 - 0.8, FL[0] - 0.3, Z1 - 0.5), rect(X0 + 0.3, zN + 0.4, xp - 0.3, zN + 0.7)]) floor(g, q, L1 + 0.056, col('#3b3c3e'), 'polished', 1);
  floor(g, [[xp, zN], [N.stair[0] - 0.2, zN], [N.stair[0] - 0.2, N.stair[2]], [fx(N.stair[2]), N.stair[2]], [fx(zl), zl], [xp, zl]], L1 + 0.05, col('#9d9a94'));
  underFloor(kit, [[xp, zN], [N.stair[0] - 0.2, zN], [N.stair[0] - 0.2, N.stair[2]], [fx(N.stair[2]), N.stair[2]], [fx(zl), zl], [xp, zl]], L1 - 0.3, L1 + 0.04, col('#4a4d50'));
  // the wall beside the stair landing: red to the cafe, granite with the lift and a white service door to the landing
  kit.box('white', xp - 0.02, (L1 + S2) / 2, (zN + zl) / 2, 0.16, S2 - L1, zl - zN, 0, RED, 0.5); kit.box('granite', xp + 0.1, (L1 + S2) / 2, (zN + zl) / 2, 0.08, S2 - L1, zl - zN, 0, col('#cfccc3'), 0.5);
  c.addPolygon(rect(xp - 0.1, zN, xp + 0.14, zl), S2 - L1, 'concrete', 'wall', L1);
  g.box('stone', xp + 0.16, L1 + 1.3, -93.4, 0.06, 2.6, 2.0, 0, col('#5d5c5a'), 0.5); g.box('metal', xp + 0.2, L1 + 1.1, -93.4, 0.03, 2.2, 1.2, 0, col('#a7acb0')); g.box('dark', xp + 0.22, L1 + 1.1, -93.4, 0.01, 2.2, 0.012, 0, col('#3c4043')); g.light(xp + 0.2, L1 + 2.42, -93.4, 0.02, 0.09, 0.4);
  g.box('white', xp + 0.16, L1 + 1.05, -90.0, 0.05, 2.1, 0.95, 0, col('#e8e6e0')); g.box('metal', xp + 0.2, L1 + 1.05, -89.65, 0.04, 0.14, 0.05, 0, col('#9aa0a6'));
  // glass between the landing and the cafe, double door in it
  const xe = fx(zl), dm = 76.3, dw = 1.15;
  for (const [a, b] of [[xp + 0.14, dm - dw], [dm + dw, xe]]) {
    g.pane([a, zl], [b, zl], L1 + 0.05, S2); c.addPolygon(rect(a, zl - 0.07, b, zl + 0.07), S2 - L1, 'metal', 'glazing', L1);
    const n = Math.max(1, Math.round((b - a) / 1.3)); for (let k = 0; k <= n; k++) kit.box('metal', a + ((b - a) * k) / n, (L1 + S2) / 2, zl, 0.06, S2 - L1, 0.1, 0, C.steel);
  }
  g.pane([dm - dw, zl], [dm + dw, zl], L1 + 2.7, S2); kit.box('metal', (xp + xe) / 2, L1 + 2.66, zl, xe - xp, 0.07, 0.1, 0, C.steel); c.addPolygon(rect(dm - dw, zl - 0.07, dm + dw, zl + 0.07), S2 - L1 - 2.7, 'metal', 'glazing', L1 + 2.7);
  for (const s of [-1, 1]) g.pane([dm + s * dw, zl + 0.05], [dm + s * dw, zl + 1.1], L1 + 0.06, L1 + 2.6);
  // south wall in red with a paler field, the counter in front of it
  kit.box('white', (X0 + fx(Z1)) / 2, (L1 + S2) / 2, SOUTH_WALL - 0.105, fx(Z1) - X0 - 0.1, S2 - L1, 0.01, 0, RED, 0.5);
  g.box('wood', (X0 + FL[0]) / 2, L1 + 0.5, SOUTH_WALL - 0.13, FL[0] - X0 - 0.3, 1.0, 0.04, 0, leg, 0.5);
  kit.box('wood', 64.3, L1 + 0.52, -77.35, 7.6, 1.04, 0.62, 0, oak, 0.5); g.box('polished', 64.3, L1 + 1.07, -77.35, 7.7, 0.05, 0.72, 0, col('#2e2c2a'), 0.5); g.box('wood', 64.3, L1 + 0.55, -77.68, 7.2, 0.5, 0.02, 0, DEEP, 0.5);
  c.addPolygon(rect(60.5, -77.7, 68.1, -77.0), 1.1, 'wood', 'desk', L1);
  for (const y of [1.5, 2.0, 2.5]) g.box('wood', 64.3, L1 + y, SOUTH_WALL - 0.28, 6.4, 0.04, 0.3, 0, oak, 0.5);
  for (let k = 0; k < 26; k++) { const y = [1.5, 2.0, 2.5][k % 3]; g.box('paint', 61.4 + ((k * 0.63) % 5.8), L1 + y + 0.12, SOUTH_WALL - 0.28, 0.1, 0.2, 0.1, 0, [col('#e9e4d8'), col('#c9a24a'), col('#5f7a4a'), col('#39424a')][(k * 7) % 4]); }
  g.box('metal', 66.4, L1 + 1.3, -77.3, 0.55, 0.42, 0.45, 0, col('#a7acb0')); g.box('metal', 62.2, L1 + 1.24, -77.3, 0.34, 0.3, 0.3, 0, col('#2b2d30'));
  // the red end wall carries a relief of discs and waves, and a dark bulkhead with copper lamps over the counter
  for (let k = 0; k < 64; k++) { const u = (k * 0.618) % 1, v = ((k * 0.377) % 1), r = 0.1 + ((k * 7) % 5) * 0.05; g.box('paint', X0 + 0.5 + u * 10.4, L1 + 1.25 + v * 2.2, SOUTH_WALL - 0.125, r * 2, r * 2, 0.03 + (k % 3) * 0.012, 0, k % 3 ? DEEP : col('#b9493a'), 0.5); }
  kit.box('dark', 64.3, L1 + 3.05, -77.3, 8.2, 0.5, 0.5, 0, col('#2a1d19'));
  for (let x = 61; x < 68; x += 1.1) { g.b('metal').beam([x, L1 + 2.8, -77.3], [x, L1 + 2.45, -77.3], 0.02, 0.02, C.steel); g.box('metal', x, L1 + 2.4, -77.3, 0.2, 0.16, 0.2, 0.78, col('#a8693c')); g.light(x, L1 + 2.31, -77.3, 0.12, 0.02, 0.12); }
  // the bar just inside the glass to the entrance hall: fluted dark timber under a stone top, a granite column at its end
  const UMB = col('#4b2f24');
  kit.box('wood', 69.6, L1 + 0.55, -91.3, 6.0, 1.1, 0.7, 0, UMB, 0.5); g.box('polished', 69.6, L1 + 1.12, -91.3, 6.1, 0.05, 0.84, 0, col('#6b625a'), 0.5);
  for (let x = 66.7; x < 72.56; x += 0.12) g.box('wood', x, L1 + 0.55, -91.67, 0.06, 1.04, 0.05, 0, col('#5f3c2d'), 0.5);
  for (let z = -91.6; z < -90.98; z += 0.12) for (const x of [66.57, 72.63]) g.box('wood', x, L1 + 0.55, z, 0.05, 1.04, 0.06, 0, col('#5f3c2d'), 0.5);
  c.addPolygon(rect(66.5, -91.75, 72.7, -90.9), 1.15, 'wood', 'desk', L1);
  g.box('metal', 68.2, L1 + 1.38, -91.2, 0.7, 0.46, 0.46, 0, col('#a7acb0')); g.box('dark', 71.2, L1 + 1.3, -91.2, 0.34, 0.3, 0.05, 0.2, col('#15171a'));
  // leather settees along the garden front (2025 tour 9:12)
  for (const [x, z] of [[76.9, -87.2], [78.9, -87.2]]) { c.addPolygon(rect(x - 0.86, z - 0.4, x + 0.86, z + 0.4), 0.9, 'wood', 'prop', L1); g.box('wood', x, L1 + 0.2, z, 1.7, 0.14, 0.8, 0, leg, 0.5); g.box('paint', x, L1 + 0.36, z, 1.5, 0.2, 0.7, 0, col('#23262c')); g.box('paint', x, L1 + 0.66, z + 0.32, 1.5, 0.5, 0.14, 0, col('#23262c')); for (const a of [-0.82, 0.82]) g.box('wood', x + a, L1 + 0.4, z, 0.08, 0.55, 0.8, 0, oak, 0.5); }
  // oak tables for four, oak chairs; the lanes between them lead from door to door
  const table = (x: number, z: number, turned: boolean) => {
    const sx = turned ? 0.75 : 1.2, sz = turned ? 1.2 : 0.75;
    g.box('wood', x, L1 + 0.76, z, sx, 0.05, sz, 0, oak, 0.5);
    for (const a of [-1, 1]) for (const b of [-1, 1]) g.box('wood', x + a * (sx / 2 - 0.07), L1 + 0.37, z + b * (sz / 2 - 0.07), 0.06, 0.74, 0.06, 0, leg);
    for (const a of [-1, 1]) for (const s of [-1, 1]) if (((x * 7.3 + z * 3.1 + a * 2 + s * 5) % 9 + 9) % 9 > 0.8) oakChair(g, turned ? x + s * 0.68 : x + a * 0.32, L1, turned ? z + a * 0.32 : z + s * 0.68, (turned ? (s > 0 ? -Math.PI / 2 : Math.PI / 2) : (s > 0 ? Math.PI : 0)) + Math.sin(x * 5 + z * 9 + a * 3 + s) * 0.35);
    c.addPolygon(rect(x - sx / 2, z - sz / 2, x + sx / 2, z + sz / 2), 0.78, 'wood', 'prop', L1);
  };
  for (const [x, z] of [[61.0, -94.0], [63.6, -93.6], [61.6, -90.4], [61.5, -87.0], [64.5, -87.0], [67.5, -87.0], [70.5, -87.0], [64.5, -83.5], [67.5, -83.5], [70.5, -83.5], [73.5, -84.3], [79.6, -84.2], [62.4, -84.6], [73.5, -81.0], [76.5, -81.0], [79.6, -81.0], [61.4, -80.4], [67.5, -80.6], [70.5, -80.6]] as V2[]) table(x, z, x > 79);
  // timber slats with lines of light under the dark soffit
  const l2 = slabPoly(FL), up: V2[] = [[X0, zN], [fx(zN), zN], [fx(Z0), Z0], [X0, Z0]];
  ceiling(kit, l2, S2 - 0.02, col('#1a1b1d')); ceiling(kit, up, S2 - 0.02, col('#1a1b1d'));
  for (let z = zN + 0.3; z < Z1 - 0.2; z += 0.28) {
    const xEnd = z > FL[1] - 0.2 ? FL[0] - 0.1 : z < zl ? xp - 0.1 : fx(z) - 0.15;
    g.box('wood', (X0 + 0.15 + xEnd) / 2, S2 - 0.42, z, xEnd - X0 - 0.15, 0.14, 0.07, 0, col('#6d4936'), 0.5);
  }
  for (let x = X0 + 1.2; x < 80.5; x += 2.4) g.box('wood', x, S2 - 0.33, (Math.max(zN, x > xp ? zl : zN) + 0.2 + (x > FL[0] - 0.2 ? FL[1] : Z1) - 0.2) / 2, 0.08, 0.12, (x > FL[0] - 0.2 ? FL[1] : Z1) - 0.4 - Math.max(zN, x > xp ? zl : zN), 0, col('#5d3d2d'), 0.5);
  for (let z = zN + 1.0; z < FL[1] - 0.3; z += 2.0) { const x1 = z < zl ? xp - 0.4 : fx(z) - 0.4; g.light((X0 + 0.4 + x1) / 2, S2 - 0.5, z, x1 - X0 - 0.4, 0.02, 0.05); }
  for (const p of [[64, -90], [65, -81], [77, -84]]) kit.lampPoints.push(new THREE.Vector3(p[0], S2 - 0.8, p[1]));
  ceiling(kit, [[xp, zN], [fx(zN), zN], [fx(zl), zl], [xp, zl]], S2 - 0.4, C.ceiling, g);
  for (const z of [-93.5, -89.6]) tube(g, 75.3, S2 - 0.4, z, 1.2, true);
}

// ------------------------------------------------------------------------------------------------ flight + L2 lounge
function upper(kit: WorldKit, g: GroupKit, signs: SignUVs): void {
  const c = kit.collision;
  const [x0, z0, x1, z1] = FL;
  const zc = (z0 + z1) / 2, w = z1 - z0;
  // flight: granite treads on a solid white stringer block (solid down to the L1 slab)
  const steps = 26;
  for (let k = 0; k < steps; k++) {
    const top = L1 + ((L2 - L1) * (k + 1)) / steps, run = (x1 - x0) / steps;
    kit.box('polished', x0 + run * (k + 0.5), (L1 + top) / 2, zc, run + 0.004, top - L1, w, 0, C.granite, 0.5);
  }
  c.addRamp(rect(x0, z0, x1, z1), [x0, zc], [x1, zc], L1, L2, 'concrete', 'stair', L1 - S1);
  // solid white balustrade wall on the open (north) side, following the flight up to the L2 slab soffit; stepped collision
  const FLANK = col('#5b2b28');
  const side = new GeoBuffer({ color: true });
  const zs = z0 - 0.1;
  const q = (x: number) => L1 + ((L2 - L1) * (x - x0)) / (x1 - x0);
  const xk = x0 + ((S2 - 1.0 - L1) / (L2 - L1)) * (x1 - x0); // where the balustrade top meets the L2 slab
  const topAt = (x: number) => Math.min(q(x) + 1.0, S2);
  for (const [xa, xb] of [[x0, xk], [xk, x1]]) {
    for (const [zf, nz] of [[zs - 0.1, -1], [zs + 0.1, 1]] as [number, number][]) {
      const i0 = side.vert(xa, L1 - 0.02, zf, 0, 0, nz, 0, 0, FLANK), i1 = side.vert(xb, L1 - 0.02, zf, 0, 0, nz, 1, 0, FLANK);
      const i2 = side.vert(xb, topAt(xb), zf, 0, 0, nz, 1, 1, FLANK), i3 = side.vert(xa, topAt(xa), zf, 0, 0, nz, 0, 1, FLANK);
      if (nz > 0) side.quad(i0, i1, i2, i3); else side.quad(i0, i3, i2, i1);
    }
    const t0 = side.vert(xa, topAt(xa), zs - 0.1, 0, 1, 0, 0, 0, FLANK), t1 = side.vert(xb, topAt(xb), zs - 0.1, 0, 1, 0, 1, 0, FLANK);
    const t2 = side.vert(xb, topAt(xb), zs + 0.1, 0, 1, 0, 1, 1, FLANK), t3 = side.vert(xa, topAt(xa), zs + 0.1, 0, 1, 0, 0, 1, FLANK);
    side.quad(t0, t3, t2, t1);
  }
  const e0 = side.vert(x0, L1, zs - 0.1, -1, 0, 0, 0, 0, FLANK), e1 = side.vert(x0, L1, zs + 0.1, -1, 0, 0, 1, 0, FLANK);
  const e2 = side.vert(x0, topAt(x0), zs + 0.1, -1, 0, 0, 1, 1, FLANK), e3 = side.vert(x0, topAt(x0), zs - 0.1, -1, 0, 0, 0, 1, FLANK);
  side.quad(e0, e1, e2, e3);
  // east end (seen from the nook under the L2 landing)
  const f0 = side.vert(x1, L1, zs - 0.1, 1, 0, 0, 0, 0, FLANK), f1 = side.vert(x1, L1, zs + 0.1, 1, 0, 0, 1, 0, FLANK);
  const f2 = side.vert(x1, topAt(x1), zs + 0.1, 1, 0, 0, 1, 1, FLANK), f3 = side.vert(x1, topAt(x1), zs - 0.1, 1, 0, 0, 0, 1, FLANK);
  side.quad(f0, f3, f2, f1);
  mergeInto(kit.buf('white', x0, z0), side);
  kit.buf('metal', x0, z0).beam([x0, q(x0) + 1.1, zs + 0.13], [xk, S2 + 0.1, zs + 0.13], 0.05, 0.05, C.steel);
  // collision follows the drawn top: a sloped block up to where it meets the L2 slab, then a wall to the soffit (the old
  // flat quarters stood up to 1.2 m above the balustrade and blocked shots and sight lines from the flight)
  c.addRamp(rect(x0, zs - 0.1, xk, zs + 0.1), [x0, zs], [xk, zs], L1 + 1.1, S2, 'concrete', 'parapet', 1.1);
  c.addPolygon(rect(xk, zs - 0.1, x1, zs + 0.1), S2 - L1, 'concrete', 'parapet', L1);
  // L2 slab (open over the flight), floor, ceiling
  const l2 = slabPoly(FL);
  c.addPolygon(l2, L2 - S2, 'concrete', 'slab', S2);
  floor(g, l2, L2 + 0.03, col('#b7b6b1'));
  kit.box('white', (x0 + x1) / 2, (S2 + L2) / 2, z0 - 0.03, x1 - x0, L2 - S2, 0.06, 0, C.wall);
  kit.box('white', x0 - 0.03, (S2 + L2) / 2, zc, 0.06, L2 - S2, w + 0.2, 0, C.wall);
  ceiling(kit, [[X0, Z0], [fx(Z0), Z0], [fx(Z1), Z1], [X0, Z1]], ARC - 0.05, C.ceiling, g);
  for (let x = X0 + 1.6; x < fx(Z0) - 1; x += 3.2) for (const z of [-82.2, -79.4, -77.0]) {
    if (x > FL[0] - 0.5 && x < FL[2] + 0.5 && z > FL[1]) continue;
    tube(g, x, ARC - 0.05, z, 1.2, true);
  }
  // glass balustrade round the flight opening on L2
  const glassRail = (a: V2, b: V2) => {
    g.pane(a, b, L2 + 0.05, L2 + 1.05);
    kit.segBox('metal', a, b, L2 + 1.05, L2 + 1.1, 0.07, C.steelLight);
    kit.segBox('polished', a, b, L2, L2 + 0.08, 0.12, col('#8f8e8a'), 0, 0, 0.5);
    c.addPolygon(segPoly(a, b, 0.12), 1.1, 'metal', 'parapet', L2);
  };
  glassRail([x0, z0 - 0.06], [x1, z0 - 0.06]);
  glassRail([x0 - 0.06, z0], [x0 - 0.06, SOUTH_WALL - 0.1]);
  // lounge: study tables, a notice board, a water cooler, a planter
  lounge(kit, g, [[67.4, -79.95]], L2);
  noticeBoard(g, 67.2, L2 + 1.55, SOUTH_WALL - 0.12, 2.4, 1.1, 0, -1, 17);
  cooler(kit, 60.0, SOUTH_WALL - 0.31, L2 + 0.03, Math.PI);
  raisedPlanter(kit, fx(-78) - 0.75, -77.0, 0.8, L2);
  // north wall of L2 (doors into the rooms), south wall of both storeys, up to the arcade soffit
  wall(kit, [X0, NORTH_WALL], [fx(Z0), NORTH_WALL], { y0: L2, top: ARC, dadoL: C.dadoGrey, dadoR: C.dadoOak, gk: g, leafSide: -1, openings: [
    { at: DOOR_201 - X0, w: 2.0, kind: 'door' }, { at: DOOR_202 - X0, w: 2.0, kind: 'door' },
  ] });
  wall(kit, [X0, SOUTH_WALL], [fx(Z1), SOUTH_WALL], { y0: S1 - 0.05, top: ARC, color: C.wall });
  // room plates beside the L2 doors
  for (const [x, n] of [[DOOR_201 + 1.35, '201'], [DOOR_202 + 1.35, '202']] as [number, string][]) {
    g.box('paint', x, L2 + 1.75, NORTH_WALL + 0.12, 0.34, 0.24, 0.02, 0, col('#1f2b45'));
    kit.signQuad(signs.gjbRooms[n], x, L2 + 1.75, NORTH_WALL + 0.134, 0.32, 0.22, 0, 1, false);
  }
}

// ------------------------------------------------------------------------------------------------ glazed fronts
/** West (Quad colonnade) and east (portal) glazing of L1 + L2, with spandrels at the L2 slab. */
function fronts(kit: WorldKit, g: GroupKit): void {
  const c = kit.collision;
  const frame = col('#2b2f33');
  const glaze = (a: V2, b: V2, y0: number, y1: number, mull: number, doors: [number, number][] = []) => {
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const at = (s: number): V2 => [a[0] + ((b[0] - a[0]) * s) / len, a[1] + ((b[1] - a[1]) * s) / len];
    const runs: [number, number][] = [];
    let from = 0; for (const d of doors) { runs.push([from, d[0]]); from = d[1]; } runs.push([from, len]);
    for (const [s0, s1] of runs) {
      if (s1 - s0 < 0.05) continue;
      g.pane(at(s0), at(s1), y0, y1);
      c.addPolygon(segPoly(at(s0), at(s1), 0.14), y1 - y0, 'metal', 'glazing', y0);
    }
    for (const door of doors) {
      g.pane(at(door[0]), at(door[1]), y0 + 2.6, y1);
      kit.segBox('metal', at(door[0]), at(door[1]), y0 + 2.55, y0 + 2.65, 0.14, frame);
      c.addPolygon(segPoly(at(door[0]), at(door[1]), 0.14), y1 - y0 - 2.6, 'metal', 'glazing', y0 + 2.6);
    }
    const n = Math.max(1, Math.round(len / mull));
    for (let k = 0; k <= n; k++) {
      const p = at((len * k) / n);
      kit.box('metal', p[0], (y0 + y1) / 2, p[1], 0.1, y1 - y0, 0.1, 0, frame);
    }
    kit.segBox('metal', a, b, y0, y0 + 0.08, 0.14, frame);
    kit.segBox('metal', a, b, y1 - 0.08, y1, 0.14, frame);
  };
  // west: L1 with a 3.6 m doorway onto the colonnade (glass leaves parked open), L2 floor-to-ceiling glass
  const wA: V2 = [X0, Z0 + 0.2], wB: V2 = [X0, Z1 - 0.2], wN: V2 = [X0, GJB_HALL.back + 0.1], sh = wA[1] - wN[1];
  glaze(wN, wB, L1, S2, 1.5, [[3.2, 5.8], [sh + 1.6, sh + 5.2]]);
  kit.segBox('stone', wN, wA, S2, L2 + 0.05, 0.3, col('#44484e'));
  clearGlazing(kit, g, 0, GJB_HALL.front.s0, L1, S2, [L1 + 2.6]);
  glaze(wA, wB, L2, ARC - 0.1, 1.5);
  kit.segBox('stone', wA, wB, S2, L2 + 0.05, 0.3, col('#44484e'));
  kit.segBox('stone', wA, wB, ARC - 0.1, ARC + 0.02, 0.3, col('#e6e0d2'));
  for (const z of [Z0 + 1.9, Z0 + 5.3, wN[1] + 3.3, wN[1] + 5.7]) g.pane([X0 + 0.1, z], [X0 + 1.2, z], L1 + 0.05, L1 + 2.5);
  // L2: a glass rail inside the Quad-side glazing (the floor-to-ceiling panes start at the slab)
  kit.segBox('metal', [X0 + 0.12, Z0 + 0.2], [X0 + 0.12, Z1 - 0.2], L2 + 1.0, L2 + 1.05, 0.05, C.steelLight);
  // east: two-storey curtain wall above the lobby's glazing, inside the cream portal
  const eA: V2 = [fx(Z0 + 0.2), Z0 + 0.2], eB: V2 = [fx(Z1 - 0.2), Z1 - 0.2];
  glaze(eA, eB, L1 - 0.35, S2, 1.6);
  glaze(eA, eB, L2, ARC - 0.1, 1.6);
  kit.segBox('stone', eA, eB, S1 - 0.05, L1 - 0.35, 0.34, col('#44484e'));
  kit.segBox('stone', eA, eB, S2, L2 + 0.05, 0.34, col('#44484e'));
  kit.segBox('stone', eA, eB, ARC - 0.1, ARC + 0.02, 0.34, col('#e6e0d2'));
}

/** Opaque dark glass stand-in for both glazed fronts, shown when the fit-out is culled (panes are in the fit-out). */
function farGlass(kit: WorldKit): THREE.Mesh {
  const g = new GeoBuffer({ color: true });
  const dark = col('#2a343d');
  for (const [a, b] of [[[X0, Z1 - 0.2], [X0, Z0 + 0.2]], [[fx(Z0 + 0.2), Z0 + 0.2], [fx(Z1 - 0.2), Z1 - 0.2]]] as [V2, V2][]) {
    g.wallQuad(a, b, L1, ARC - 0.1, dark, 1, true);
  }
  g.wallQuad([X0, Z0], [X0, GJB_HALL.back], L1, S2, dark, 1, true); g.wallQuad([fx(GJB_HALL.back) - 0.1, GJB_HALL.back], [fx(Z0) - 0.1, Z0], L1, S2, dark, 1, true);
  const m = new THREE.Mesh(g.toGeometry(), kit.material('glass'));
  m.name = 'gk:farGlass';
  m.matrixAutoUpdate = false; m.updateMatrix();
  return m;
}

// ------------------------------------------------------------------------------------------------ L2 rooms in the east wing
function l2Rooms(kit: WorldKit, g: GroupKit): void {
  const [rx0, rz0, rx1, rz1] = ROOMS;
  const mid = 70.2, CEIL = ARC - 0.45;
  const opts = { y0: L2, top: CEIL + 0.05, colTop: ARC, gk: g };
  // west wall just inside the east wing's west face, with windows onto the colonnade and the Quad
  wall(kit, [rx0 + 0.15, rz0], [rx0 + 0.15, rz1 + 0.1], { ...opts, dadoR: C.dadoOak, openings: [
    { at: 1.6, w: 2.2, kind: 'window', sill: 0.9, h: 2.9 }, { at: 4.5, w: 2.2, kind: 'window', sill: 0.9, h: 2.9 }, { at: 7.4, w: 1.8, kind: 'window', sill: 0.9, h: 2.9 },
  ] });
  wall(kit, [rx0 + 0.08, rz0 + 0.1], [rx1, rz0 + 0.1], { ...opts, dadoL: C.dadoOak }); // its end stays behind the facade
  wall(kit, [rx1 - 0.1, rz0], [rx1 - 0.1, rz1 + 0.1], { ...opts, dadoL: C.dadoOak });
  wall(kit, [mid, rz0 + 0.2], [mid, rz1 + 0.1], { ...opts, dadoL: C.dadoOak, dadoR: C.dadoOak });
  for (const r of [[rx0 + 0.25, rz0 + 0.2, mid - 0.1, rz1 - 0.1], [mid + 0.1, rz0 + 0.2, rx1 - 0.2, rz1 - 0.1]] as [number, number, number, number][]) {
    floor(g, rect(r[0] - 0.1, r[1] - 0.1, r[2] + 0.1, r[3] + 0.1), L2 + 0.03, C.roomFloor, 'polished', 1);
    ceiling(kit, rect(r[0] - 0.15, r[1] - 0.15, r[2] + 0.15, r[3] + 0.15), CEIL, C.ceiling, g);
  }
  classroom(kit, g, [rx0 + 0.25, rz0 + 0.2, mid - 0.1, rz1 - 0.1], 'n', L2, CEIL);
  // (front edge on the wall face, and the notice board clear of the parked door leaf; it floated 0.24 m off the wall)
  facultyRoom(kit, g, [mid + 0.1, rz0 + 0.2, rx1 - 0.2, rz1], 's', L2, CEIL, 0.25 * (rx1 - 0.2 - mid - 0.1));
}

function mergeInto(dst: GeoBuffer, src: GeoBuffer): void {
  const base = dst.vertexCount;
  for (let i = 0; i < src.vertexCount; i++) {
    dst.pos.push(src.pos[i * 3], src.pos[i * 3 + 1], src.pos[i * 3 + 2]);
    dst.nrm.push(src.nrm[i * 3], src.nrm[i * 3 + 1], src.nrm[i * 3 + 2]);
    dst.uv.push(src.uv[i * 2], src.uv[i * 2 + 1]);
    if (dst.withColor) { dst.col.push(src.col[i * 3] ?? 1, src.col[i * 3 + 1] ?? 1, src.col[i * 3 + 2] ?? 1); dst.ft.push(src.ft[i] ?? 0); }
    if (dst.withFacade) dst.fac.push(3.5, 3.5, 0, 0);
  }
  for (const k of src.idx) dst.idx.push(base + k);
}
