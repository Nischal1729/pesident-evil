import * as THREE from 'three';
import { col, type WorldKit } from '../kit';
import { BUILDINGS, GJB_AC, GJB_ARCADE_TOP, GJB_EAST, GJB_L1, QUAD, type V2 } from '../layout';
import { collideWallWith, type Opening as Cut } from '../openings';
import type { SignUVs } from '../signs';
import { chairAt, itemAt } from '../dressing/furniture';
import { clipPoly, lerpAt } from './eastblock';
import { curtain, FACE, skin } from './faceKit';
import { C, ceiling, doorFrame, fan, floor, noticeBoard, wall, WALL_T, type Opening } from './rooms';
import { GroupKit, rect, segPoly } from './util';

/**
 * The GJB Assessment Centre: the L1 part of the east wing behind the Quad's east colonnade (plan: GJB_AC in layout.ts).
 *
 * Seen in the GJB tour 8:41–9:10: the foyer (timber-slat ceiling with long linear LEDs, indigo glass panel with a white
 * line plan, a glass-fronted room full of oak cubicles, oak double door with big panes under a blue TEST CENTRE plate),
 * the corridor (speckled granite with a granite skirting, white walls over a pale grey dado with a dark joint, white
 * ceiling with shadow gaps, oak frames, numbered black discs, rooms with yellow and orange-red walls behind glass, heaps
 * of shoes). No source shows a hall with single desks, nor where in the block the centre lies: the exam hall, the bag
 * lobby and the position off the Quad are this game's, in the same finishes. The desks and everything loose come from
 * dressing/assessment.ts.
 *
 * Also here: the back wall of the colonnade along both hollow cores (gjb_e2, gjb_e3), slate piers with a pale dado and
 * dark glazing between them (GJB tour 6:06–6:27, uxqjCJBCP_g 11:47–12:08), and the cores' collision and roof.
 */
const L1 = GJB_L1, ARC = GJB_ARCADE_TOP, A = GJB_AC, T = WALL_T / 2;
/** centre line of the white lining behind the colonnade's back wall */
const LINE = 59.28;
const CEIL = L1 + A.ceil, HALL = L1 + A.hallCeil;
const WHITE = col('#f1f0ec'), DADO = col('#e9e8e3'), JOINT = col('#7c7c7a'), SKIRT = col('#bcbcb9'), SPECKLE = col('#bdbdba');
const SLATE = col('#6a717e'), SLATE_DK = col('#4b515c');
const OAK = col('#b9a684'), OAK_LT = col('#c9b793'), CREAM = col('#e9e2cd'), YELLOW = col('#f0d566'), RED = col('#c4472b'), INDIGO = col('#21153c');

export function buildAssessment(kit: WorldKit, signs: SignUVs): void {
  shell(kit, signs);
  const g = new GroupKit(kit), h = new GroupKit(kit);
  foyer(kit, g, signs);
  corridor(kit, g, signs);
  hall(kit, h, signs);
  const far = new THREE.Object3D();
  const inside = (cam: THREE.Vector3, m: number) => cam.y > L1 - 0.6 && cam.y < ARC && cam.z > A.foyer[1] - m && cam.z < A.corridor[3] + m && cam.x < 84;
  g.build('interior:gjb_ac', [70, -48], 1e9, far, (cam) => inside(cam, 20) && cam.x > 34);
  h.build('interior:gjb_ac_hall', [74, -46], 1e9, undefined, (cam) => inside(cam, 0) && cam.x > 57.5);
}

// ------------------------------------------------------------------------------------------------ solids, roof, colonnade wall
function shell(kit: WorldKit, signs: SignUVs): void {
  const c = kit.collision, top = GJB_EAST.beam1;
  for (const id of ['gjb_e2', 'gjb_e3']) {
    const poly = BUILDINGS.find((b) => b.id === id)!.poly, tag = `bld:${id}`;
    c.addPolygon(poly, L1, 'concrete', tag);
    c.addPolygon(poly, top - A.top, 'concrete', tag, A.top);
    // the L1 storey is solid round the rooms (and where they are only looked into)
    const F = A.foyer, H = A.hall, K = A.corridor, B = A.bags, O = A.offices;
    for (const r of [
      [0, -99, 99, F[1]], [F[2], F[1], 99, F[3]], [B[2], B[1], 99, B[3]], [H[2], H[1], 99, H[3]], [K[2], H[3], 99, K[3]], [0, K[3], 99, 99], [O[0], O[1], O[2], O[3]],
    ] as [number, number, number, number][]) {
      const p = clipRect(poly, r);
      if (p.length >= 3) c.addPolygon(p, A.top - L1, 'concrete', tag, L1);
    }
    kit.buf('concrete', 70, (poly[0][1] + poly[3][1]) / 2).flatPoly(poly, top - 0.03, FACE.ROOF, 2);
  }
  // end faces towards the entrance block and the cafeteria
  kit.segBox('plaster', [59, -75.99], [82.9, -75.99], 0, top - 0.05, 0.02, C.wall);
  kit.segBox('plaster', [59, -10.01], [88, -10.01], 0, top - 0.05, 0.02, C.wall);

  // back wall of the colonnade, outer face on x = 59 looking west
  const a: V2 = [59, -76], b: V2 = [59, -10], S = (z: number) => z - a[1];
  const cols: number[] = [];
  for (let z = QUAD.minZ + QUAD.colSpacing / 2; z < -10.5; z += QUAD.colSpacing) if (z > -76) cols.push(z);
  const doors: Cut[] = [
    { s0: S(A.entry[0]), s1: S(A.entry[1]), y0: L1, y1: L1 + 3.0 }, { s0: S(A.exitDoor[0]), s1: S(A.exitDoor[1]), y0: L1, y1: L1 + 2.5 },
  ];
  const low: Cut[] = [], high: Cut[] = [];
  cols.forEach((z, i) => {
    const s0 = S(z) + 0.6, s1 = Math.min(S(-10) - 0.4, s0 + QUAD.colSpacing - 1.2);
    high.push({ s0, s1, y0: L1 + 5.1, y1: L1 + 7.3 });
    if (!doors.some((d) => d.s0 < s1 && d.s1 > s0) && i % 3 !== 1) low.push({ s0, s1, y0: L1 + 0.32, y1: L1 + 3.3 });
  });
  skin(kit, 'plaster', a, b, L1, ARC, 0.18, [...doors, ...low, ...high], SLATE);
  for (const o of low) curtain(kit, a, b, o, 0.08, [['g', 1.1], ['g', 1.1], ['g', 1.1]], [L1 + 2.55], { glass: FACE.GLASS });
  for (const o of high) curtain(kit, a, b, o, 0.08, [['g', 1.1], ['g', 1.1], ['g', 1.1]], [], { glass: FACE.GLASS });
  collideWallWith(kit, [59.09, a[1]], [59.09, b[1]], L1, ARC, 0.18, doors, 'concrete', 'wall');
  // pale dado and speckled skirting on the blank bays, slate piers behind the columns, the beam at the gallery floor
  let s = 0;
  for (const o of [...doors, ...low].sort((p, q) => p.s0 - q.s0).concat({ s0: S(b[1]), s1: 0, y0: 0, y1: 0 })) {
    if (o.s0 - s > 0.1) { kit.segBox('plaster', [58.985, a[1] + s], [58.985, a[1] + o.s0], L1 + 0.3, L1 + 1.15, 0.03, WHITE); kit.segBox('granite', [58.98, a[1] + s], [58.98, a[1] + o.s0], L1, L1 + 0.3, 0.05, SKIRT, 0, 0, 1); }
    s = o.s1;
  }
  for (const z of cols) {
    kit.box('plaster', 58.86, (L1 + 1.15 + ARC) / 2, z, 0.28, ARC - L1 - 1.15, 0.86, 0, SLATE);
    kit.box('plaster', 58.85, L1 + 0.72, z, 0.32, 0.86, 0.92, 0, WHITE);
    kit.box('granite', 58.84, L1 + 0.15, z, 0.36, 0.3, 0.98, 0, SKIRT, 1);
    kit.collision.addPolygon(rect(58.68, z - 0.47, 59.02, z + 0.47), ARC - L1, 'concrete', 'wall', L1);
  }
  kit.box('plaster', 58.9, L1 + 4.25, -43, 0.24, 0.7, 66, 0, SLATE_DK);
  // the way in: name over the opening, a lit soffit strip
  const ze = (A.entry[0] + A.entry[1]) / 2;
  kit.signQuad(signs.acSign, 58.965, L1 + 3.42, ze, 3.3, 0.41, -1, 0, true);
  kit.box('emissive', 58.6, L1 + 3.88, ze, 0.1, 0.03, 3.0, 0, col('#ffffff'));
}

function clipRect(poly: V2[], [x0, z0, x1, z1]: readonly [number, number, number, number] | number[]): V2[] {
  let p = poly;
  for (const [axis, v, sg] of [[0, x0, 1], [0, x1, -1], [1, z0, 1], [1, z1, -1]] as [0 | 1, number, number][]) if (p.length) p = clipPoly(p, (q) => (q[axis] - v) * sg >= 0, (q, r) => lerpAt(q, r, axis, v));
  return p;
}

// ------------------------------------------------------------------------------------------------ walls in the centre's finish
interface Hole { at: number; w: number; h: number; sill?: number; /** drawn by the caller */ bare?: boolean }
/** White wall with dado, joint line and granite skirting on the sides asked for; oak-framed panes where a hole has a sill. */
function acWall(kit: WorldKit, g: GroupKit, a: V2, b: V2, top: number, holes: Hole[], left: boolean, right: boolean): void {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L;
  const P = (s: number): V2 => [a[0] + ux * s, a[1] + uz * s];
  const ops: Opening[] = holes.map((o) => ({ at: o.at, w: o.w, h: o.h, sill: o.sill, kind: o.sill !== undefined ? 'window' : 'open' }));
  wall(kit, a, b, { y0: L1, top, colTop: A.top, openings: ops, color: WHITE });
  for (const sg of [left ? 1 : 0, right ? -1 : 0]) {
    if (!sg) continue;
    const strip = (s0: number, s1: number, lo: number, hi: number, t: number, key: 'plaster' | 'polished', c: THREE.Color) => { if (s1 - s0 > 0.03) g.seg(key, P(s0), P(s1), L1 + lo, L1 + hi, t, c, sg * (T + t / 2), 0, 0.5); };
    let s = 0, q = 0;
    for (const o of holes.slice().sort((m, n) => m.at - n.at).concat({ at: L, w: 0, h: 0 })) {
      const s0 = o.at - o.w / 2;
      strip(s, s0, 0.3, 1.1, 0.012, 'plaster', DADO); strip(s, s0, 1.1, 1.125, 0.016, 'plaster', JOINT);
      s = o.at + o.w / 2;
      if (o.sill === undefined) { strip(q, s0, 0, 0.3, 0.025, 'polished', SKIRT); q = s; }
    }
  }
  for (const o of holes) if (o.sill !== undefined) oakWindow(g, P(o.at - o.w / 2), P(o.at + o.w / 2), L1 + o.sill, L1 + o.h);
}

/** Fixed pane in a deep light-oak frame. */
function oakWindow(g: GroupKit, a: V2, b: V2, y0: number, y1: number): void {
  const d = WALL_T + 0.08, L = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L, w = 0.09;
  const P = (s: number): V2 => [a[0] + ux * s, a[1] + uz * s];
  g.seg('wood', P(0), P(w), y0, y1, d, OAK); g.seg('wood', P(L - w), P(L), y0, y1, d, OAK);
  g.seg('wood', P(w), P(L - w), y0, y0 + w, d, OAK); g.seg('wood', P(w), P(L - w), y1 - w, y1, d, OAK);
  if (L > 2.4) g.seg('wood', P(L / 2 - 0.03), P(L / 2 + 0.03), y0 + w, y1 - w, 0.08, OAK);
  g.pane(P(w), P(L - w), y0 + w, y1 - w);
}

/** Oak leaf with a large pane and tubular handles, hinged at `p`, pointing along the angle `ang` (0 = +x, −z at π/2). */
function glassLeaf(kit: WorldKit, g: GroupKit, p: V2, ang: number, w: number, h: number): void {
  const ux = Math.cos(ang), uz = -Math.sin(ang), at = (s: number, k = 0): V2 => [p[0] + ux * s - uz * k, p[1] + uz * s + ux * k];
  const bar = (s: number, y: number, sw: number, sh: number) => { const q = at(s); g.box('wood', q[0], L1 + y, q[1], sw, sh, 0.045, ang, OAK_LT); };
  bar(0.07, h / 2, 0.14, h); bar(w - 0.07, h / 2, 0.14, h); bar(w / 2, 0.16, w - 0.28, 0.3); bar(w / 2, h - 0.08, w - 0.28, 0.16);
  g.pane(at(0.14), at(w - 0.14), L1 + 0.31, L1 + h - 0.16);
  for (const k of [0.06, -0.06]) { const q = at(w - 0.08, k); g.b('metal').cylinder(q[0], L1 + 0.95, q[1], 0.014, 0.42, 8, C.steelLight); }
  kit.collision.addPolygon(segPoly(p, at(w), 0.07), h, 'wood', 'prop', L1);
}

/** Closed oak door on the wall face at (x, z) facing (nx, 0), with a narrow vision panel, and its number on a black disc. */
function roomDoor(kit: WorldKit, g: GroupKit, x: number, z: number, nx: number, num: [number, number, number, number], lit: THREE.Color): void {
  const f = x + nx * (T + 0.02);
  for (const d of [-0.56, 0.56]) g.box('wood', f, L1 + 1.2, z + d, 0.08, 2.4, 0.1, 0, OAK);
  g.box('wood', f, L1 + 2.36, z, 0.08, 0.1, 1.02, 0, OAK);
  g.box('wood', f - nx * 0.005, L1 + 1.155, z, 0.05, 2.31, 1.02, 0, OAK_LT);
  g.box('plaster', f + nx * 0.018, L1 + 1.4, z + 0.27, 0.012, 1.3, 0.13, 0, lit);
  g.box('metal', f + nx * 0.06, L1 + 1.02, z + 0.42, 0.03, 0.03, 0.14, 0, C.steelLight);
  const bx = x + nx * (T + 0.27), bz = z - 0.95;
  g.box('metal', x + nx * (T + 0.05), L1 + 2.3, bz, 0.12, 0.03, 0.03, 0, C.steel);
  for (const nz of [1, -1]) kit.signQuad(num, bx, L1 + 2.3, bz + nz * 0.012, 0.36, 0.36, 0, nz, false);
}

/** Long LED line on a ceiling at y (rot as in GeoBuffer.box). */
function led(g: GroupKit, x: number, y: number, z: number, len: number, rot: number): void {
  g.box('metal', x, y - 0.03, z, len + 0.04, 0.06, 0.09, rot, C.white);
  g.light(x, y - 0.07, z, len, 0.02, 0.06, rot);
}

/** Light panels of the exam hall that still work: rows from the back (the bag lobby) to the dais, files from the corridor to the outer wall. */
const LIT = [[0, 0, 1, 0], [1, 0, 0, 0], [0, 0, 1, 0], [0, 1, 0, 0], [0, 0, 0, 1], [0, 1, 1, 0]];
/** White false ceiling with shadow gaps along its sides and fine panel joints. */
function panelCeiling(kit: WorldKit, g: GroupKit, r: [number, number, number, number], y: number, gaps: boolean): void {
  const [x0, z0, x1, z1] = r;
  ceiling(kit, rect(x0, z0, x1, z1), y, C.ceiling, g);
  const line = col('#c9c8c3');
  for (let x = x0 + 1.2; x < x1 - 0.3; x += 1.2) g.box('plaster', x, y - 0.012, (z0 + z1) / 2, 0.014, 0.008, z1 - z0 - 0.1, 0, line);
  for (let z = z0 + 1.2; z < z1 - 0.3; z += 1.2) g.box('plaster', (x0 + x1) / 2, y - 0.012, z, x1 - x0 - 0.1, 0.008, 0.014, 0, line);
  if (gaps) for (const x of [x0 + T + 0.08, x1 - T - 0.08]) g.box('dark', x, y - 0.012, (z0 + z1) / 2, 0.14, 0.012, z1 - z0, 0, col('#15171a'));
}

// ------------------------------------------------------------------------------------------------ foyer + cubicle room
function foyer(kit: WorldKit, g: GroupKit, signs: SignUVs): void {
  const [x0, z0, x1, z1] = A.foyer, K = A.corridor, c = kit.collision;
  floor(g, rect(58.95, z0, x1, z1), L1 + 0.047, SPECKLE, 'polished', 2);
  const en = A.entry;
  acWall(kit, g, [LINE, z0], [LINE, z1], CEIL + 0.3, [{ at: (en[0] + en[1]) / 2 - z0, w: en[1] - en[0], h: 3.0 }], false, true);
  acWall(kit, g, [x0, z0], [x1, z0], CEIL + 0.3, [], true, false);
  // east wall: the indigo panel, then the pane of the cubicle room beside the door
  const win = { at: -64.05 - z0, w: 3.9, h: 2.85, sill: 0.45 };
  acWall(kit, g, [x1, z0], [x1, z1], CEIL + 0.3, [win], true, false);
  g.box('polished', x1 - T - 0.045, L1 + 2.02, -69.45, 0.07, 2.4, 6.8, 0, INDIGO, 0.5);
  kit.signQuad(signs.acPanel, x1 - T - 0.086, L1 + 2.02, -69.3, 4.7, 2.35, -1, 0, false);
  // south wall with the glazed double door (both leaves stand open), its plate, a dark mat
  const xd = (K[0] + K[2]) / 2, w = 2.2;
  acWall(kit, g, [x0, z1], [x1, z1], CEIL + 0.3, [{ at: xd - x0, w, h: 2.5 }], false, true);
  for (const d of [-1, 1]) g.box('wood', xd + d * (w / 2 - 0.045), L1 + 1.25, z1, 0.09, 2.5, 0.3, 0, OAK);
  g.box('wood', xd, L1 + 2.55, z1, w + 0.1, 0.1, 0.3, 0, OAK);
  g.box('wood', xd, L1 + 2.8, z1 - T - 0.02, w + 0.1, 0.42, 0.04, 0, OAK_LT);
  kit.signQuad(signs.acPlate, xd, L1 + 2.8, z1 - T - 0.045, 1.6, 0.28, 0, -1, false);
  glassLeaf(kit, g, [xd - w / 2 + 0.02, z1 - 0.16], Math.PI / 2 + 0.2, 1.0, 2.45);
  glassLeaf(kit, g, [xd + w / 2 - 0.02, z1 - 0.16], Math.PI / 2 - 0.16, 1.0, 2.45);
  g.box('dark', xd - 0.1, L1 + 0.04, z1 - 1.3, 2.6, 0.02, 1.5, 0, col('#3a3b3a'));
  // timber slats under a dark void, long LED lines between them
  const yS = CEIL + 0.12;
  ceiling(kit, rect(x0, z0, x1, z1), yS + 0.22, col('#1b1a19'));
  g.b('dark').flatPoly(rect(x0, z0, x1, z1), yS + 0.2, col('#1b1a19'), 2, true);
  for (let z = z0 + 0.2; z < z1 - 0.1; z += 0.2) g.box('wood', (x0 + x1) / 2, yS + 0.05, z, x1 - x0 - 0.2, 0.1, 0.085, 0, col('#9a7f68'), 1);
  for (const z of [z0 + 1.7, z0 + 4.3, z0 + 6.9, z0 + 9.5]) led(g, (x0 + x1) / 2, yS + 0.02, z, x1 - x0 - 0.9, 0);
  c.addPolygon(rect(x0 - 0.1, z0, x1, z1), A.top - yS, 'concrete', 'slab', yS);
  noticeBoard(g, 62.2, L1 + 1.75, z0 + T + 0.03, 3.4, 1.3, 0, 1, 23);

  // the cubicle room (closed): oak desks between oak panels in back-to-back rows, cream floor, pale yellow walls
  const [tx0, tz0, tx1, tz1] = A.test, yT = L1 + 2.95;
  floor(g, rect(tx0, tz0, tx1, tz1), L1 + 0.03, CREAM, 'polished', 1);
  g.ceil.flatPoly(rect(tx0, tz0, tx1, tz1), yT, C.ceiling, 2, true);
  kit.buf('plaster', tx0 + 3, tz0 + 3).flatPoly(rect(tx0, tz0, tx1, tz1), yT + 0.01, col('#9a9a97'), 2, true);
  kit.segBox('plaster', [tx0, tz0], [tx1, tz0], L1, yT, 0.2, col('#efe7a6'));
  kit.segBox('plaster', [tx1, tz0], [tx1, tz1], L1, yT, 0.2, col('#efe7a6'));
  kit.segBox('plaster', [tx0 + T, tz1 - T - 0.02], [tx1, tz1 - T - 0.02], L1, yT, 0.03, col('#efe7a6')); // (in front of the bag lobby's wall)
  for (const [x, z, r] of [[tx0 + 2.4, -63.6, 0.5], [tx0 + 2.6, -66.4, 0.5], [tx0 + 2.8, -69.4, 0.5], [tx0 + 6.6, -64.8, 0.5], [tx0 + 6.8, -68, 0.5], [tx0 + 8.6, -71, -0.35]]) led(g, x, yT, z, 4.6, r);
  for (const x of [67.3, 70.6, 73.9]) {
    cubicles(g, x, tz0 + 1.3, tz1 - 0.5, 1); cubicles(g, x, tz0 + 1.3, tz1 - 0.5, -1);
    g.box('wood', x, L1 + 0.66, (tz0 + tz1) / 2 + 0.4, 0.04, 1.26, tz1 - tz0 - 1.8, 0, OAK_LT);
  }
}

/** Row of exam cubicles along z on the `sg` side of the spine at x: desk tops, dividing panels, screens, chairs. */
function cubicles(g: GroupKit, x: number, z0: number, z1: number, sg: number, every = 1): void {
  const n = Math.floor((z1 - z0) / 1.25), p = (z1 - z0) / n;
  g.box('wood', x + sg * 0.34, L1 + 0.74, (z0 + z1) / 2, 0.62, 0.035, z1 - z0, 0, OAK);
  for (let i = 0; i <= n; i++) g.box('wood', x + sg * 0.38, L1 + 0.64, z0 + p * i, 0.76, 1.22, 0.035, 0, OAK_LT);
  for (let i = 0; i < n; i += every) {
    const z = z0 + p * (i + 0.5);
    itemAt('pc', x + sg * 0.26, L1 + 0.76, z, sg > 0 ? Math.PI / 2 : -Math.PI / 2, 0.12);
    chairAt('chair', x + sg * 0.95, L1 + 0.03, z, sg > 0 ? -Math.PI / 2 : Math.PI / 2, 0.4);
  }
}

// ------------------------------------------------------------------------------------------------ corridor, bag lobby, offices, exit
function corridor(kit: WorldKit, g: GroupKit, signs: SignUVs): void {
  const [x0, z0, x1, z1] = A.corridor, B = A.bags, O = A.offices, X = A.exit, H = A.hall, c = kit.collision;
  // floors and ceilings of the L-shaped way
  for (const r of [A.corridor, [58.95, X[1], X[2], X[3]], B] as [number, number, number, number][]) {
    floor(g, rect(...r), L1 + 0.047, SPECKLE, 'polished', 2);
    c.addPolygon(rect(...r), A.top - CEIL, 'concrete', 'slab', CEIL);
  }
  panelCeiling(kit, g, A.corridor, CEIL, true); panelCeiling(kit, g, B, CEIL, false); panelCeiling(kit, g, X, CEIL, false);
  const xc = (x0 + x1) / 2, panel = (x: number, z: number, sx: number, sz: number) => { g.box('metal', x, CEIL - 0.015, z, sx + 0.05, 0.02, sz + 0.05, 0, C.white); g.light(x, CEIL - 0.03, z, sx, 0.015, sz); };
  for (let z = z0 + 1.5; z < z1 - 1; z += 2.55) { panel(xc, z, 1.15, 0.28); g.b('metal').cylinder(xc, CEIL - 0.07, z + 1.27, 0.03, 0.07, 6, C.steelLight); }
  for (let x = B[0] + 1.9; x < B[2] - 0.8; x += 2.7) panel(x, (B[1] + B[3]) / 2, 1.15, 0.28);
  panel((X[0] + X[2]) / 2, (X[1] + X[3]) / 2, 1.15, 0.28);
  // east wall: open to the bag lobby, four panes into the hall, its front door
  const s = (z: number) => z - z0, F = A.front;
  acWall(kit, g, [x1, z0], [x1, z1], HALL + 0.02, [
    { at: s((B[1] + B[3]) / 2), w: B[3] - B[1] - 0.24, h: 2.75 }, ...[-54.9, -50.7, -46.5, -42.3].map((z) => ({ at: s(z), w: 3.0, h: 2.6, sill: 0.3 })), { at: s(F[0]), w: F[1], h: 2.4 },
  ], true, false);
  doorFrame(g, [x1, F[0] - F[1] / 2], [x1, F[0] + F[1] / 2], L1, 2.4, WALL_T, -1);
  // west wall: three rooms behind glass (yellow, orange-red, yellow), their doors closed
  const step = (O[3] - O[1]) / 3, holes: Hole[] = [];
  for (let i = 0; i < 3; i++) holes.push({ at: s(O[1] + step * i + 3.0), w: 3.0, h: 2.6, sill: 0.3 });
  acWall(kit, g, [x0, z0], [x0, X[1]], CEIL + 0.05, holes, false, true);
  for (let i = 0; i < 3; i++) {
    const a = O[1] + step * i, b = a + step, tone = i === 1 ? RED : YELLOW;
    roomDoor(kit, g, x0, a + 7.6, 1, signs.acNum[i], i === 1 ? col('#d98b62') : col('#e2d489'));
    floor(g, rect(O[0], a, O[2], b), L1 + 0.03, CREAM, 'polished', 1);
    ceiling(kit, rect(O[0], a, O[2], b), CEIL, C.ceiling, g);
    kit.segBox('plaster', [O[0] + 0.13, a], [O[0] + 0.13, b], L1, CEIL, 0.05, tone); // (in the merged walls: it keeps the sun out)
    for (const z of [a + 0.06, b - 0.06]) g.box('plaster', (O[0] + O[2]) / 2, L1 + 1.5, z, O[2] - O[0] - 0.2, 3.0, 0.1, 0, tone);
    cubicles(g, O[0] + 0.18, a + 0.5, b - 0.5, 1, 2);
    for (const d of [-2.4, 1.6]) led(g, (O[0] + O[2]) / 2 + 0.3, CEIL, (a + b) / 2 + d, 2.4, Math.PI / 2);
  }
  // the numbered disc of the hall beside its front door
  for (const nz of [1, -1]) kit.signQuad(signs.acNum[4], x1 - T - 0.27, L1 + 2.3, F[0] - 1.35 + nz * 0.012, 0.36, 0.36, 0, nz, false);
  // bag lobby
  acWall(kit, g, [B[0], B[1]], [B[2], B[1]], CEIL + 0.05, [], true, false);
  acWall(kit, g, [B[2], B[1]], [B[2], B[3]], CEIL + 0.05, [], true, false);
  racks(kit, g, B[0] + 1.5, B[2] - 4.4, B[1] + T + 0.02);
  // south end and the way out to the colonnade
  acWall(kit, g, [X[0], X[3]], [x1, X[3]], CEIL + 0.05, [], false, true);
  acWall(kit, g, [X[0], X[1]], [X[2], X[1]], CEIL + 0.05, [], true, false);
  const [d0, d1] = A.exitDoor;
  acWall(kit, g, [LINE, X[1]], [LINE, X[3]], CEIL + 0.05, [{ at: (d0 + d1) / 2 - X[1], w: d1 - d0, h: 2.5 }], false, true);
  for (const z of [d0 + 0.05, d1 - 0.05]) g.box('wood', 59.19, L1 + 1.25, z, 0.46, 2.5, 0.1, 0, OAK);
  g.box('wood', 59.19, L1 + 2.45, (d0 + d1) / 2, 0.46, 0.1, d1 - d0, 0, OAK);
  glassLeaf(kit, g, [59.44, d0 + 0.02], 0.1, 0.98, 2.38);
  glassLeaf(kit, g, [59.44, d1 - 0.02], -0.1, 0.98, 2.38);
  g.box('plaster', x1 - T - 0.02, L1 + 1.35, H[3] + 3.2, 0.03, 0.9, 0.7, 0, col('#b8241c'));
  g.box('glass', x1 - T - 0.04, L1 + 1.35, H[3] + 3.2, 0.01, 0.6, 0.5, 0, col('#5a6468'));
}

/** Slotted-angle racks for the bags along a wall facing +z, 0.45 deep (the bags: dressing/assessment.ts). */
export const RACK = { depth: 0.46, shelves: [0.14, 0.78, 1.42], bay: 2.0 };
function racks(kit: WorldKit, g: GroupKit, x0: number, x1: number, zb: number): void {
  const n = Math.round((x1 - x0) / RACK.bay), p = (x1 - x0) / n, grey = col('#7f868b');
  for (let i = 0; i <= n; i++) for (const d of [0.03, RACK.depth - 0.03]) g.box('metal', x0 + p * i, L1 + 0.98, zb + d, 0.04, 1.96, 0.04, 0, grey);
  for (const y of [...RACK.shelves, 1.94]) g.box('metal', (x0 + x1) / 2, L1 + y - 0.015, zb + RACK.depth / 2, x1 - x0, 0.03, RACK.depth, 0, col('#9aa1a5'));
  kit.collision.addPolygon(rect(x0 - 0.03, zb - 0.05, x1 + 0.03, zb + RACK.depth), 1.95, 'metal', 'wall', L1);
}

// ------------------------------------------------------------------------------------------------ exam hall
function hall(kit: WorldKit, g: GroupKit, signs: SignUVs): void {
  const [x0, z0, x1, z1] = A.hall, c = kit.collision, D = A.dais, [bx, bw] = A.back;
  floor(g, rect(x0, z0, x1, z1), L1 + 0.047, col('#d9d3c4'), 'polished', 1);
  panelCeiling(kit, g, A.hall, HALL, false);
  acWall(kit, g, [x0, z0], [x1, z0], HALL + 0.02, [{ at: bx - x0, w: bw, h: 2.5 }], true, true);
  doorFrame(g, [bx - bw / 2, z0], [bx + bw / 2, z0], L1, 2.5, WALL_T, 1);
  acWall(kit, g, [x1, z0], [x1, z1], HALL + 0.02, [], true, false);
  acWall(kit, g, [x0, z1], [x1, z1], HALL + 0.02, [], false, true);
  // the corridor wall's finish on this side (the wall itself is the corridor's)
  const cuts: [number, number, number][] = [...[-54.9, -50.7, -46.5, -42.3].map((z): [number, number, number] => [z - 1.5, z + 1.5, 1]), [A.front[0] - A.front[1] / 2, A.front[0] + A.front[1] / 2, 0]];
  let q = z0, k = z0;
  const X = x0 + T;
  for (const [a, b, win] of [...cuts, [z1, z1, 0] as [number, number, number]]) {
    g.box('plaster', X + 0.006, L1 + 0.7, (q + a) / 2, 0.012, 0.8, a - q, 0, DADO); g.box('plaster', X + 0.008, L1 + 1.112, (q + a) / 2, 0.016, 0.025, a - q, 0, JOINT);
    q = b;
    if (!win) { g.box('polished', X + 0.012, L1 + 0.15, (k + a) / 2, 0.025, 0.3, a - k, 0, SKIRT, 0.5); k = b; }
  }
  // front: orange-red wall as in the glass rooms, the long whiteboard in an oak frame, the dais
  const cx = (D[0] + D[2]) / 2, zf = z1 - T;
  g.box('plaster', (x0 + x1) / 2, L1 + (1.125 + A.hallCeil) / 2, zf - 0.01, x1 - x0 - 0.22, A.hallCeil - 1.125, 0.02, 0, RED);
  g.box('wood', cx, L1 + 1.95, zf - 0.04, 5.5, 1.5, 0.05, 0, OAK);
  g.box('plaster', cx, L1 + 1.95, zf - 0.07, 5.36, 1.36, 0.03, 0, C.white);
  g.box('metal', cx, L1 + 1.24, zf - 0.11, 5.0, 0.03, 0.09, 0, C.steelLight);
  kit.signQuad(signs.acBoard, cx, L1 + 1.95, zf - 0.09, 5.2, 1.3, 0, -1, false);
  g.box('wood', cx, L1 + D[4] / 2 + 0.01, (D[1] + D[3]) / 2, D[2] - D[0], D[4] + 0.02, D[3] - D[1], 0, col('#a98158'));
  g.box('metal', cx, L1 + D[4] + 0.005, D[1] + 0.02, D[2] - D[0], 0.04, 0.05, 0, C.steelLight);
  c.addPolygon(rect(D[0], D[1], D[2], D[3]), D[4], 'wood', 'dais', L1);
  // split units and a pinboard on the outer wall, fans and flat panels overhead
  for (const z of [-54.5, -47.5, -40.5]) {
    g.box('plaster', x1 - T - 0.12, L1 + 3.3, z, 0.24, 0.32, 1.05, 0, C.white);
    g.box('dark', x1 - T - 0.245, L1 + 3.19, z, 0.01, 0.05, 0.95, 0, col('#5b6063'));
    g.box('plaster', x1 - T - 0.04, L1 + 3.75, z + 0.4, 0.06, 0.65, 0.06, 0, C.white);
  }
  noticeBoard(g, x1 - T - 0.03, L1 + 1.85, -51, 3.0, 1.2, -1, 0, 31);
  noticeBoard(g, 69.0, L1 + 1.85, z0 + T + 0.03, 2.6, 1.2, 0, 1, 37);
  const W = x1 - x0, Z = z1 - z0;
  for (let i = 0; i < 4; i++) for (let j = 0; j < 6; j++) {
    const x = x0 + (W * (i + 0.5)) / 4, z = z0 + (Z * (j + 0.5)) / 6;
    g.box('metal', x, HALL - 0.015, z, 1.24, 0.02, 0.64, 0, C.white);
    // half of the panels have died: pools of light over the dais, the doors and a few desks
    if (LIT[j][i]) g.light(x, HALL - 0.03, z, 1.18, 0.015, 0.58); else g.box('metal', x, HALL - 0.03, z, 1.18, 0.015, 0.58, 0, col('#8d9294'));
  }
  for (let i = 1; i < 4; i++) for (let j = 1; j < 6; j += 1) if ((i + j) % 2 === 0) fan(g, x0 + (W * i) / 4, HALL, z0 + (Z * j) / 6, i * 1.3 + j);
}
