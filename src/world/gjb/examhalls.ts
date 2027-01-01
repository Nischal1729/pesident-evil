import * as THREE from 'three';
import { col, type WorldKit } from '../kit';
import { GJB_AC, GJB_ARCADE_TOP, GJB_G, GJB_L1, GJB_LIB, type V2 } from '../layout';
import type { SignUVs } from '../signs';
import { itemAt } from '../dressing/furniture';
import { slopedWall } from './faceKit';
import { C, ceiling, cooler, doorFrame, fan, flight, floor, noticeBoard, wall, WALL_T, type Opening } from './rooms';
import { carve, GroupKit, rect, segPoly } from './util';
import { raised } from '../raise';

/**
 * The GJB Assessment Centre: the ground floor of the tall library block (plan: GJB_AC in layout.ts, sources: reference/GJB_PLAN.md).
 *
 * Seen in the GJB tour 8:33–9:10: the foyer (timber slats with long linear LEDs, the indigo plan board over a pale dado, the
 * big window of a room full of oak cubicles, the oak double door with large panes under a blue TEST CENTRE plate), the north
 * corridor (speckled granite with a granite skirting, white walls over a pale grey dado with a dark joint, white ceiling with
 * shadow gaps, on both sides a window, an oak door and a hanging number for each room; yellow rooms on the left, orange-red
 * ones on the right; heaps of shoes, water). The rooms' numbers and places come from the board. Ours: the hall of single
 * desks (four of the middle rooms with their folding walls open), the bag room, the look of the west and south corridors, and
 * which way the two stairs turn. The desks and everything loose come from dressing/assessment.ts.
 */
type R4 = readonly [number, number, number, number];
/** heights count from the centre's floor (GJB_AC.y, world/raise.ts), but for solids() and the `W…` ones */
const A = GJB_AC, Y = A.y, L1 = GJB_L1 - Y, TOP = A.top - Y, T = WALL_T / 2, ADM = GJB_G.toExam;
const CEIL = A.ceil, HALL = A.hallCeil, FOYER = 3.3;
/** ceiling of the rooms on L1, and the top of the storey that is solid round them */
const UP = L1 + 3.2, WL1 = GJB_L1, TOP1 = WL1 + 4.5;
/** stairs: depth of the landings, length of a flight */
const LAND_N = 3.1, LAND_S = 2.2, RUN = 5.2;
const WHITE = col('#f1f0ec'), DADO = col('#e9e8e3'), JOINT = col('#7c7c7a'), SKIRT = col('#bcbcb9'), SPECKLE = col('#8f8d89'), BEIGE = col('#e4dacb');
const OAK = col('#b9a684'), OAK_LT = col('#c9b793'), CREAM = col('#e9e2cd'), YELLOW = col('#f0d566'), RED = col('#c4472b'), INDIGO = col('#0d081b'), STEEL = col('#b9bdbf');
const LEAF = { frame: OAK, leaf: OAK_LT };

export function buildExamHalls(kit: WorldKit, signs: SignUVs): void {
  solids(kit);
  const g = new GroupKit(kit), h = new GroupKit(kit), s = new GroupKit(kit), u = new GroupKit(kit);
  raised(Y, () => {
    foyer(kit, g, signs);
    northCorridor(kit, g, signs);
    hall(kit, h, signs);
    southSide(kit, s, signs);
    stairs(kit, g, s);
    upstairs(kit, u);
  });
  // drawn from inside the floor only: its stairs are the only ways in
  const on = (cam: THREE.Vector3) => cam.y < A.top && cam.x > -44 && cam.x < 16 && cam.z > -104 && cam.z < -41;
  const near = (cam: THREE.Vector3, x: number, z: number) => cam.y < WL1 + 3.2 && Math.hypot(cam.x - x, cam.z - z) < 13;
  g.build('interior:gjb_ac', [-15, -84], 1e9, undefined, (cam) => (on(cam) && (cam.z < -69 || cam.x < -39 || cam.x > 10)) || near(cam, 11, -99) || (cam.y < 5 && cam.x > 15 && cam.x < 40 && cam.z > -108 && cam.z < -86));
  h.build('interior:gjb_ac_hall', [-25, -69], 1e9, undefined, (cam) => on(cam) && cam.x < 2);
  u.build('interior:gjb_ac_up', [12, -77], 1e9, undefined, (cam) => cam.x > -1 && cam.x < 40 && cam.z > -104 && cam.z < -36 && cam.y > 1.5 && cam.y < GJB_ARCADE_TOP);
  s.build('interior:gjb_ac_south', [-15, -54], 1e9, undefined, (cam) => (on(cam) && (cam.z > -71 || cam.x < -39 || cam.x > 10)) || near(cam, 10, -49));
}

// ------------------------------------------------------------------------------------------------ solids
/** The library block as one solid, minus the parking mouth, this floor, its stairs and the two small rooms on L1; with the strip behind the west colonnade. */
function solids(kit: WorldKit): void {
  const c = kit.collision, M = GJB_LIB.mouth, O = GJB_LIB.outline, H = GJB_LIB.roof, tag = 'bld:gjb_library';
  const l = Math.hypot(O[0][0] - O[1][0], O[0][1] - O[1][1]), ux = (O[0][0] - O[1][0]) / l, uz = (O[0][1] - O[1][1]) / l;
  const road = (s: number, o = 0): V2 => [O[1][0] + ux * s - uz * o, O[1][1] + uz * s + ux * o], roadZ = (x: number) => O[1][1] + ((x - O[1][0]) * uz) / ux;
  const west = (z: number) => O[0][0] + ((z - O[0][1]) * (O[7][0] - O[0][0])) / (O[7][1] - O[0][1]), N = -98.6, W = O[5][0], S = O[5][1];
  c.addPolygon(O, H - TOP1, 'concrete', tag, TOP1);
  c.addPolygon([[west(S), S], [W, S], O[6], O[7]], TOP1, 'concrete', tag);
  c.addPolygon(rect(13, -95, 16, S), GJB_ARCADE_TOP - TOP1, 'concrete', tag, TOP1);
  // along the road: round the parking mouth, and north of the stair
  const notch = [road(M.s1), road(M.s1, -M.d), road(M.s0, -M.d), road(M.s0)];
  c.addPolygon([O[0], ...notch, [4.5, roadZ(4.5)], [4.5, N], [O[0][0], N]], TOP1, 'concrete', tag);
  c.addPolygon(notch, TOP1 - M.h, 'concrete', tag, M.h);
  for (const s of [M.s0 + 2.1, M.s1 - 1.7]) c.addPolygon([road(s, 0.45 - M.d), road(s + 0.5, 0.45 - M.d), road(s + 0.5, 0.95 - M.d), road(s, 0.95 - M.d)], M.h, 'concrete', 'wall');
  c.addPolygon([[4.5, roadZ(4.5)], [20, -106.6], [20, -103], [4.5, -103]], TOP1, 'concrete', tag);
  // the rest storey by storey
  const sn: R4 = [4.5, -103, 15, -98.6], ss: R4 = [7.4, -51.2, 12.4, -41.3], out: R4[] = [[O[0][0], -103, 4.5, N], [16, -95, 20, S]];
  const fill = (holes: R4[], y0: number, y1: number) => { for (const [x0, z0, x1, z1] of carve([O[0][0], -103, 20, S], [...out, ...holes])) c.addPolygon(x0 === O[0][0] ? [[west(z0), z0], [x1, z0], [x1, z1], [west(z1), z1]] : rect(x0, z0, x1, z1), y1 - y0, 'concrete', tag, y0); };
  // (and the way from the east corridor to the side entrance, gjb/examway.ts)
  fill([], 0, Y);
  fill([A.foyer, A.bay, A.corrE, A.corrN, A.corrW, A.corrS, A.baySouth, A.bags, A.hall, sn, ss, [15.9, ADM[0], 20, ADM[1]]], Y, A.top);
  const [n0, n1, n2, n3] = A.stairN, [s0, s1, s2, s3] = A.stairS;
  fill([[n0, n1, n2 - LAND_N, n3], [s0, s1 + LAND_S, s2, s3]], A.top, WL1); // the slab, open over the flights
  fill([sn, ss, A.landing, A.lobby], WL1, TOP1);
  c.addPolygon(rect(19.8, -103, 20, -95), TOP1 - WL1, 'concrete', tag, WL1);
}

// ------------------------------------------------------------------------------------------------ walls in the centre's finish
interface Hole { at: number; w: number; h: number; sill?: number }
/** White wall with dado, joint line and granite skirting on the sides asked for; oak-framed panes where a hole has a sill. Holes by their x (or z). */
export function acWall(kit: WorldKit, g: GroupKit, a: V2, b: V2, top: number, holes: Hole[], left: boolean, right: boolean, paint = WHITE): void {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L;
  const P = (s: number): V2 => [a[0] + ux * s, a[1] + uz * s], from = ux ? a[0] : a[1];
  const hs = holes.map((o) => ({ ...o, at: o.at - from })).sort((m, n) => m.at - n.at);
  const ops: Opening[] = hs.map((o) => ({ at: o.at, w: o.w, h: o.h, sill: o.sill, kind: o.sill !== undefined ? 'window' : 'open' }));
  wall(kit, a, b, { y0: 0, top, colTop: TOP, openings: ops, color: paint });
  for (const sg of [left ? 1 : 0, right ? -1 : 0]) {
    if (!sg) continue;
    const strip = (s0: number, s1: number, lo: number, hi: number, t: number, key: 'white' | 'polished', c: THREE.Color) => { if (s1 - s0 > 0.03) g.seg(key, P(s0), P(s1), lo, hi, t, c, sg * (T + t / 2), 0, 0.5); };
    let s = 0, q = 0;
    for (const o of [...hs, { at: L, w: 0, h: 0 } as Hole]) {
      const s0 = o.at - o.w / 2;
      strip(s, s0, 0.3, 1.1, 0.012, 'white', DADO); strip(s, s0, 1.1, 1.125, 0.016, 'white', JOINT);
      s = o.at + o.w / 2;
      if (o.sill === undefined) { strip(q, s0, 0, 0.3, 0.025, 'polished', SKIRT); q = s; }
    }
  }
  for (const o of hs) if (o.sill !== undefined) oakWindow(g, P(o.at - o.w / 2), P(o.at + o.w / 2), o.sill, o.h);
}

/** Fixed pane in a deep light-oak frame. */
function oakWindow(g: GroupKit, a: V2, b: V2, y0: number, y1: number): void {
  const d = WALL_T + 0.08, L = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L, w = 0.1;
  const P = (s: number): V2 => [a[0] + ux * s, a[1] + uz * s];
  g.seg('wood', P(0), P(w), y0, y1, d, OAK); g.seg('wood', P(L - w), P(L), y0, y1, d, OAK);
  g.seg('wood', P(w), P(L - w), y0, y0 + w, d, OAK); g.seg('wood', P(w), P(L - w), y1 - w, y1, d, OAK);
  g.pane(P(w), P(L - w), y0 + w, y1 - w);
}
const win = (at: number, w = 3.0): Hole => ({ at, w, h: 2.75, sill: 0.3 });

/** Oak leaf with a large pane and tubular handles, hinged at `p`, pointing along the angle `ang` (0 = +x, −z at π/2). */
function glassLeaf(kit: WorldKit, g: GroupKit, p: V2, ang: number, w: number, h: number): void {
  const ux = Math.cos(ang), uz = -Math.sin(ang), at = (s: number, k = 0): V2 => [p[0] + ux * s - uz * k, p[1] + uz * s + ux * k];
  const bar = (s: number, y: number, sw: number, sh: number) => { const q = at(s); g.box('wood', q[0], y, q[1], sw, sh, 0.045, ang, OAK_LT); };
  bar(0.07, h / 2, 0.14, h); bar(w - 0.07, h / 2, 0.14, h); bar(w / 2, 0.16, w - 0.28, 0.3); bar(w / 2, h - 0.08, w - 0.28, 0.16);
  g.pane(at(0.14), at(w - 0.14), 0.31, h - 0.16);
  for (const k of [0.06, -0.06]) { const q = at(w - 0.08, k); g.b('metal').cylinder(q[0], 0.95, q[1], 0.014, 0.42, 8, C.steelLight); }
  kit.collision.addPolygon(segPoly(p, at(w), 0.07), h, 'wood', 'prop');
}

type N2 = [number, number];
/** Number of a room on a black disc standing out of the wall at p (its face looks along n), read from both sides. */
function badge(kit: WorldKit, g: GroupKit, p: V2, n: N2, num: number, signs: SignUVs): void {
  const x = p[0] + n[0] * (T + 0.27), z = p[1] + n[1] * (T + 0.27), tx = n[1], tz = -n[0];
  g.box('metal', p[0] + n[0] * (T + 0.05), 2.3, p[1] + n[1] * (T + 0.05), n[0] ? 0.12 : 0.03, 0.03, n[0] ? 0.03 : 0.12, 0, C.steel);
  for (const k of [1, -1]) kit.signQuad(signs.acNum[num - 1], x + tx * k * 0.012, 2.3, z + tz * k * 0.012, 0.38, 0.38, tx * k, tz * k, false);
}
/** Shut oak door on the wall face at p looking along n, with a narrow vision panel; with a number, that stands 1 m beside it (dir = which way along the wall). */
function roomDoor(kit: WorldKit, g: GroupKit, p: V2, n: N2, lit: THREE.Color | null, o: { num?: number; dir?: number; signs?: SignUVs; grey?: boolean } = {}): void {
  const tx = Math.abs(n[1]), tz = Math.abs(n[0]), f = T + 0.02, W = o.grey ? col('#8f969b') : OAK_LT, FR = o.grey ? col('#6d7478') : OAK;
  const box = (key: 'wood' | 'white' | 'metal' | 'paint', along: number, y: number, k: number, sa: number, sy: number, sk: number, c: THREE.Color) =>
    g.box(key, p[0] + tx * along + n[0] * (f + k), y, p[1] + tz * along + n[1] * (f + k), tx ? sa : sk, sy, tx ? sk : sa, 0, c);
  const key = o.grey ? 'white' : 'wood';
  for (const d of [-0.56, 0.56]) box(key, d, 1.2, 0, 0.1, 2.4, 0.08, FR);
  box(key, 0, 2.36, 0, 1.02, 0.1, 0.08, FR); box(key, 0, 1.155, -0.005, 1.02, 2.31, 0.05, W);
  if (lit) box('white', 0.27, 1.4, 0.018, 0.13, 1.3, 0.012, lit);
  box('metal', 0.42, 1.02, 0.06, 0.03, 0.14, 0.03, C.steelLight);
  if (o.num && o.signs) { const d = (o.dir ?? 1) * 1.0; badge(kit, g, [p[0] + tx * d, p[1] + tz * d], n, o.num, o.signs); }
}

/** Long LED line on a ceiling at y, along x or z. */
export function led(g: GroupKit, x: number, y: number, z: number, len: number, alongX: boolean): void {
  g.box('metal', x, y - 0.03, z, alongX ? len + 0.04 : 0.09, 0.06, alongX ? 0.09 : len + 0.04, 0, C.white);
  g.light(x, y - 0.07, z, alongX ? len : 0.06, 0.02, alongX ? 0.06 : len);
}

/** White false ceiling with fine panel joints; `gaps`: dark shadow gaps along the two long sides. */
export function panelCeiling(kit: WorldKit, g: GroupKit, r: R4, y: number, gaps: boolean): void {
  const [x0, z0, x1, z1] = r, alongX = x1 - x0 > z1 - z0;
  ceiling(kit, rect(x0, z0, x1, z1), y, C.ceiling, g);
  const line = col('#c9c8c3'), dark = col('#141a30');
  for (let x = x0 + 1.2; x < x1 - 0.3; x += 1.2) g.box('white', x, y - 0.012, (z0 + z1) / 2, 0.014, 0.008, z1 - z0 - 0.1, 0, line);
  for (let z = z0 + 1.2; z < z1 - 0.3; z += 1.2) g.box('white', (x0 + x1) / 2, y - 0.012, z, x1 - x0 - 0.1, 0.008, 0.014, 0, line);
  if (!gaps) return;
  if (alongX) for (const z of [z0 + T + 0.12, z1 - T - 0.12]) g.box('dark', (x0 + x1) / 2, y - 0.012, z, x1 - x0, 0.012, 0.24, 0, dark);
  else for (const x of [x0 + T + 0.12, x1 - T - 0.12]) g.box('dark', x, y - 0.012, (z0 + z1) / 2, 0.24, 0.012, z1 - z0, 0, dark);
}
/** Corridor lights: flat panels across the way, sprinkler heads between them. */
function corridorLights(g: GroupKit, r: R4): void {
  const [x0, z0, x1, z1] = r, alongX = x1 - x0 > z1 - z0, n = Math.round((alongX ? x1 - x0 : z1 - z0) / 2.6);
  for (let i = 0; i < n; i++) {
    const f = (i + 0.5) / n, x = alongX ? x0 + (x1 - x0) * f : (x0 + x1) / 2, z = alongX ? (z0 + z1) / 2 : z0 + (z1 - z0) * f, sx = alongX ? 0.28 : 1.15, sz = alongX ? 1.15 : 0.28;
    g.box('metal', x, CEIL - 0.015, z, sx + 0.05, 0.02, sz + 0.05, 0, C.white); g.light(x, CEIL - 0.03, z, sx, 0.015, sz);
    g.b('metal').cylinder(x + (alongX ? 1.3 : 0), CEIL - 0.07, z + (alongX ? 0 : 1.3), 0.03, 0.07, 6, C.steelLight);
  }
}

// ------------------------------------------------------------------------------------------------ rooms behind glass
/** Row of exam cubicles along z on the `sg` side of the spine at x; screens and chairs only in the `near` ones at the window's end (`zw`). */
function cubicles(g: GroupKit, x: number, z0: number, z1: number, sg: number, zw: number, near: number): void {
  const n = Math.floor((z1 - z0) / 1.25), p = (z1 - z0) / n;
  g.box('wood', x + sg * 0.3, 0.74, (z0 + z1) / 2, 0.54, 0.035, z1 - z0, 0, OAK);
  for (let i = 0; i <= n; i++) g.box('wood', x + sg * 0.32, 0.64, z0 + p * i, 0.64, 1.22, 0.035, 0, OAK_LT);
  for (let i = 0; i < n; i++) {
    const z = z0 + p * (i + 0.5);
    if (Math.abs(z - zw) > near * 1.25 + 1) continue;
    itemAt('pc', x + sg * 0.24, 0.76, z, sg > 0 ? Math.PI / 2 : -Math.PI / 2, 0.12);
    taskChair(g, x + sg * (0.84 + 0.1 * Math.sin(i * 2.3 + x)), z + 0.05 * Math.sin(i * 5 + x), -sg, 0.35 * Math.sin(i * 7.1 + x * 3));
  }
}
/** Black mesh chair on a cantilever frame (GJB tour 9:12), the sitter facing `dir` along x, turned a little by `turn`. */
function taskChair(g: GroupKit, x: number, z: number, dir: number, turn: number): void {
  const a = (dir > 0 ? 0 : Math.PI) + turn, ux = Math.cos(a), uz = -Math.sin(a), blk = col('#17181b'), st = col('#3b3e42');
  const box = (f: number, s: number, y: number, sf: number, sy: number, ss: number, c: THREE.Color, k: 'paint' | 'metal' = 'paint') => g.box(k, x + ux * f - uz * s, 0.03 + y, z + uz * f + ux * s, sf, sy, ss, a, c, 0.5);
  box(0, 0, 0.45, 0.44, 0.06, 0.44, blk); box(-0.22, 0, 0.78, 0.045, 0.5, 0.42, blk);
  for (const s of [-0.23, 0.23]) { box(0.2, s, 0.22, 0.025, 0.44, 0.025, st, 'metal'); box(-0.02, s, 0.012, 0.46, 0.024, 0.025, st, 'metal'); box(-0.02, s, 0.66, 0.3, 0.03, 0.045, blk); box(-0.2, s, 0.55, 0.025, 0.24, 0.025, st, 'metal'); }
  box(-0.24, 0, 0.012, 0.025, 0.024, 0.46, st, 'metal');
}
/** A shut room seen through its window: cream floor, painted walls, rows of cubicles running away from the window wall (at z = zw), everybody facing west. */
function lookInto(kit: WorldKit, g: GroupKit, r: R4, zw: number, tone: THREE.Color, near = 2, ceil = CEIL + 0.1): void {
  const [x0, z0, x1, z1] = r, s = zw === z0 ? 1 : -1, zb = zw === z0 ? z1 : z0;
  floor(g, rect(...r), 0.03, CREAM, 'polished', 1);
  ceiling(kit, rect(...r), ceil, C.ceiling, g);
  // (in the merged walls: they keep the sun out)
  kit.segBox('white', [x0 + 0.13, z0], [x0 + 0.13, z1], 0, ceil, 0.05, tone); kit.segBox('white', [x1 - 0.13, z0], [x1 - 0.13, z1], 0, ceil, 0.05, tone);
  kit.segBox('white', [x0, zb - s * 0.13], [x1, zb - s * 0.13], 0, ceil, 0.05, tone);
  const rows = Math.floor((x1 - x0 - 2.0) / 1.48);
  for (let i = 0; i < rows; i++) {
    const x = x0 + 1.5 + i * 1.48, a = zw + s * 1.0, b = zb - s * 1.2;
    cubicles(g, x, Math.min(a, b), Math.max(a, b), 1, zw, near);
    g.box('wood', x, 0.66, (a + b) / 2, 0.04, 1.26, Math.abs(b - a), 0, OAK_LT);
  }
  for (const f of [0.22, 0.5, 0.78]) { const x = x0 + (x1 - x0) * f; const l = (Math.abs(zb - zw) - 2.6) / 3; for (let k = 0; k < 3; k++) led(g, x, ceil, zw + s * (1.4 + l * (k + 0.5)), l - 0.02, false); }
}

// ------------------------------------------------------------------------------------------------ foyer
function foyer(kit: WorldKit, g: GroupKit, signs: SignUVs): void {
  const [x0, z0, x1, z1] = A.foyer, B = A.bay, E = A.corrE, c = kit.collision, K = A.corrN, top = FOYER + 0.3;
  for (const r of [A.foyer, B, E] as R4[]) floor(g, rect(...r), 0.047, SPECKLE, 'polished', 2);
  // west wall: beside the door the white wall of the corridor, then the beige one of the store; the lifts stand back in a niche
  const zd = (K[1] + K[3]) / 2, w = 2.3;
  acWall(kit, g, [x0, z0], [x0, z1], top, [{ at: zd, w, h: 2.5 }], false, true, BEIGE);
  g.box('white', x0 + T + 0.07, top / 2, -85.72, 0.14, top, 0.62, 0, WHITE); g.box('polished', x0 + T + 0.08, 0.15, -85.72, 0.16, 0.3, 0.64, 0, SKIRT, 0.5); g.box('white', x0 + T + 0.072, 1.11, -85.72, 0.145, 0.025, 0.625, 0, JOINT);
  g.box('white', x0 + T + 0.006, 2.95, (z1 + K[1]) / 2, 0.012, 0.9, z1 - K[1], 0, WHITE);
  acWall(kit, g, [x0, z0], [B[0], z0], top, [], true, false, BEIGE);
  acWall(kit, g, [B[0], B[1]], [B[0], z0], top, [], false, true); acWall(kit, g, [B[2], B[1]], [B[2], z0], top, [], true, false);
  acWall(kit, g, [B[0], B[1]], [B[2], B[1]], top, [], true, false);
  acWall(kit, g, [B[2], z0], [x1, z0], top, [], true, false, BEIGE);
  for (const x of [3.7, 5.5, 7.3]) lift(g, [x, B[1]], [0, 1], 0);
  kit.box('white', (B[0] + B[2]) / 2, (CEIL + 0.1 + FOYER + 0.4) / 2, z0, B[2] - B[0], FOYER + 0.3 - CEIL, 0.16, 0, WHITE);
  panelCeiling(kit, g, B, CEIL + 0.1, false); c.addPolygon(rect(...(B as R4)), TOP - CEIL - 0.1, 'concrete', 'slab', CEIL + 0.1);
  g.box('metal', 5.5, CEIL + 0.085, -92.4, 1.2, 0.02, 0.33, 0, C.white); g.light(5.5, CEIL + 0.07, -92.4, 1.15, 0.015, 0.28);
  roomDoor(kit, g, [9.3, z0], [0, 1], null);
  // east corridor: past the foyer's open end, from the north stair to the south one; a long dark window in its outer wall
  acWall(kit, g, [x1, E[1]], [x1, z0], top, [], false, true); acWall(kit, g, [x1, z1], [x1, A.corrS[1]], top, [], false, true);
  acWall(kit, g, [x1, E[1]], [E[2], E[1]], top, [{ at: 13.2, w: 2.2, h: 2.4 }], true, false);
  doorFrame(g, [12.1, E[1]], [14.3, E[1]], 0, 2.4, WALL_T, 1, LEAF);
  acWall(kit, g, [E[2], E[1]], [E[2], E[3]], top, [{ at: (ADM[0] + ADM[1]) / 2, w: ADM[1] - ADM[0], h: 2.5 }], true, false); // (to the admission hall)
  const yE = CEIL + 0.15, fE = E[2] - T - 0.02;
  panelCeiling(kit, g, E, yE, true); c.addPolygon(rect(...(E as R4)), TOP - yE, 'concrete', 'slab', yE);
  for (let z = E[1] + 2; z < E[3] - 1; z += 3.1) { const x = (E[0] + E[2]) / 2; g.box('metal', x, yE - 0.015, z, 1.2, 0.02, 0.33, 0, C.white); g.light(x, yE - 0.03, z, 1.15, 0.015, 0.28); }
  for (const [a, b] of [[-92.6, -80], [-77, -66], [-63.5, -54.5]]) {
    g.box('glass', fE, 1.95, (a + b) / 2, 0.03, 1.1, b - a, 0, col('#171b20')); g.box('metal', fE - 0.02, 1.37, (a + b) / 2, 0.07, 0.06, b - a + 0.1, 0, C.steel); g.box('metal', fE - 0.02, 2.53, (a + b) / 2, 0.07, 0.06, b - a + 0.1, 0, C.steel);
    for (let z = a; z < b + 0.1; z += (b - a) / 6) g.box('metal', fE - 0.02, 1.95, z, 0.06, 1.2, 0.05, 0, C.steel);
  }
  noticeBoard(g, x1 + T + 0.03, 1.75, -75.5, 3.2, 1.2, 1, 0, 53);
  // south wall: the big window right beside the double door, the board, a second window at the corner
  acWall(kit, g, [x0, z1], [x1, z1], top, [{ at: -2.05, w: 3.1, h: 3.25, sill: 0.45 }, { at: 9.0, w: 3.2, h: 3.25, sill: 0.45 }], false, true);
  const bx = 3.27, bw = 7.1, by = 2.28, bh = 2.3, f = z1 - T;
  g.box('polished', bx, by, f - 0.045, bw, bh, 0.07, 0, INDIGO, 0.5);
  g.box('metal', bx, by + bh / 2 + 0.03, f - 0.05, bw + 0.08, 0.06, 0.1, 0, col('#191329'));
  kit.signQuad(signs.acPanel, bx, by, f - 0.086, bw, bh, 0, -1, false);
  // the double door across the corridor: one leaf shut, one open, the plate over it, a dark mat, the navy notice beside it
  for (const d of [-1, 1]) g.box('wood', x0, 1.25, zd + d * (w / 2 - 0.045), 0.3, 2.5, 0.09, 0, OAK);
  g.box('wood', x0, 2.55, zd, 0.3, 0.1, w + 0.1, 0, OAK);
  g.box('wood', x0 + T + 0.02, 2.82, zd, 0.04, 0.46, w + 0.1, 0, OAK_LT);
  kit.signQuad(signs.acPlate, x0 + T + 0.045, 2.82, zd, 1.75, 0.31, 1, 0, false);
  glassLeaf(kit, g, [x0 - 0.16, zd + w / 2 - 0.05], Math.PI - 0.16, 1.05, 2.45);
  glassLeaf(kit, g, [x0 - 0.16, zd - w / 2 + 0.05], Math.PI + 0.3, 1.05, 2.45);
  g.box('dark', x0 + 1.25, 0.055, zd, 1.5, 0.02, 2.5, 0, col('#3a3b3a'));
  g.box('white', x0 + T + 0.15, 1.75, -85.74, 0.02, 0.62, 0.34, 0, INDIGO);
  for (let k = 0; k < 6; k++) g.box('white', x0 + T + 0.162, 1.92 - k * 0.07, -85.74, 0.004, 0.014, k % 3 ? 0.18 : 0.24, 0, col('#d9d7e4'));
  g.box('white', x0 + T + 0.06, 3.0, -82.85, 0.12, 0.12, 0.1, 0, C.white); // camera over the window's corner
  // timber slats under a dark void, long LED lines between them
  const dark = col('#1b1a19'), yS = FOYER + 0.12, all: R4 = [x0, z0, x1, z1];
  ceiling(kit, rect(...all), yS + 0.22, dark);
  g.b('dark').flatPoly(rect(...all), yS + 0.2, dark, 2, true);
  for (let z = z0 + 0.2; z < z1 - 0.1; z += 0.2) g.box('wood', (x0 + x1) / 2, yS + 0.05, z, x1 - x0 - 0.2, 0.1, 0.085, 0, col('#9a7f68'), 1);
  for (const z of [-83.7, -86.3, -88.9]) led(g, (x0 + x1) / 2, yS + 0.02, z, x1 - x0 - 0.9, true);
  kit.box('white', x1, (yE + yS + 0.3) / 2, (z0 + z1) / 2, 0.16, yS + 0.3 - yE, z1 - z0, 0, WHITE); // (the step to the corridor's lower ceiling)
  c.addPolygon(rect(...all), TOP - yS, 'concrete', 'slab', yS);

  // N01 behind the window: the largest of the cubicle rooms, two white columns, the supervisors' table under a green board
  const N = A.n01 as R4, pale = col('#eceacb');
  lookInto(kit, g, N, N[1], pale, 3, 3.35);
  for (const x of [1.9, 7.1]) for (const z of [-77.6, -73]) kit.box('white', x, 1.68, z, 0.6, 3.36, 0.6, 0, WHITE);
  g.box('white', N[0] + 0.18, 1.9, -76, 0.04, 1.2, 2.6, 0, C.chalk); g.box('wood', N[0] + 0.95, 0.95, -76, 0.6, 0.5, 1.8, 0, OAK);
}

/** Steel lift doors in a stone frame on the wall at p looking along n, with a call panel. */
function lift(g: GroupKit, p: V2, n: N2, y: number): void {
  const tx = Math.abs(n[1]), tz = Math.abs(n[0]);
  const box = (key: 'metal' | 'polished' | 'dark', along: number, h: number, k: number, sa: number, sy: number, sk: number, c: THREE.Color) =>
    g.box(key, p[0] + tx * along + n[0] * (T + k), y + h, p[1] + tz * along + n[1] * (T + k), tx ? sa : sk, sy, tx ? sk : sa, 0, c);
  for (const d of [-0.68, 0.68]) box('polished', d, 1.15, 0.03, 0.18, 2.3, 0.06, col('#55585c'));
  box('polished', 0, 2.38, 0.03, 1.54, 0.18, 0.06, col('#55585c'));
  for (const d of [-0.295, 0.295]) box('metal', d, 1.145, 0.012, 0.58, 2.29, 0.024, STEEL);
  box('dark', 0, 1.145, 0.014, 0.012, 2.29, 0.026, col('#1a1c1e'));
  box('dark', 0.98, 1.2, 0.012, 0.12, 0.26, 0.02, col('#26292c'));
}

// ------------------------------------------------------------------------------------------------ north corridor, bag room
function northCorridor(kit: WorldKit, g: GroupKit, signs: SignUVs): void {
  const [x0, z0, x1, z1] = A.corrN, W = A.corrW, c = kit.collision;
  for (const r of [A.corrN, W] as R4[]) {
    floor(g, rect(...r), 0.047, SPECKLE, 'polished', 2);
    c.addPolygon(rect(...r), TOP - CEIL, 'concrete', 'slab', CEIL);
    panelCeiling(kit, g, r, CEIL, true); corridorLights(g, r);
  }
  const top = CEIL + 0.05, [bd, bw] = A.bagDoor, [hd, hw] = A.back, H = A.hall, warm = col('#d98b62'), pale = col('#e2d489');
  // right-hand side (north): N02, N04 (the bags), N06, toilets
  acWall(kit, g, [x0, z0], [x1, z0], top, [win(-8.2), win(-17.6), { at: bd, w: bw, h: 2.5 }, win(-28.0)], true, false);
  roomDoor(kit, g, [-11.4, z0], [0, 1], warm, { num: 2, dir: -1, signs });
  badge(kit, g, [bd - bw / 2 - 1.35, z0], [0, 1], 4, signs);
  roomDoor(kit, g, [-31.2, z0], [0, 1], warm, { num: 6, dir: -1, signs });
  roomDoor(kit, g, [-37.5, z0], [0, 1], null, { grey: true });
  doorFrame(g, [bd - bw / 2, z0], [bd + bw / 2, z0], 0, 2.5, WALL_T, -1, LEAF);
  lookInto(kit, g, A.n02 as R4, z0, RED);
  lookInto(kit, g, A.n06 as R4, z0, RED);
  // left-hand side (south): N03, then the hall (N05, N07) with its back door, the stores
  acWall(kit, g, [W[2], z1], [H[0], z1], top, [], false, true);
  acWall(kit, g, [H[0], z1], [H[2], z1], HALL + 0.02, [win(-18.3), { at: hd, w: hw, h: 2.5 }, win(-30.4)], true, true);
  acWall(kit, g, [H[2], z1], [x1, z1], top, [win(-8.7)], false, true);
  roomDoor(kit, g, [-11.9, z1], [0, -1], pale, { num: 3, dir: -1, signs });
  badge(kit, g, [hd + hw / 2 + 1.35, z1], [0, -1], 5, signs); badge(kit, g, [-33.0, z1], [0, -1], 7, signs);
  lookInto(kit, g, A.n03 as R4, z1, YELLOW);

  // the bag room: N04 cleared, orange-red walls, slotted-angle racks
  const R = A.bags as R4, yR = CEIL + 0.1;
  floor(g, rect(...R), 0.047, CREAM, 'polished', 1);
  panelCeiling(kit, g, R, yR, false);
  c.addPolygon(rect(...R), TOP - yR, 'concrete', 'slab', yR);
  for (const [a, b, l] of [[[R[0], R[1]], [R[2], R[1]], 1], [[R[0], R[1]], [R[0], R[3]], 0], [[R[2], R[1]], [R[2], R[3]], 1]] as [V2, V2, number][]) acWall(kit, g, a, b, yR + 0.02, [], !!l, !l, RED);
  for (const r of RACK.rows) racks(kit, g, r);
  for (const x of [-22.6, -17.4]) for (const z of [-95.6, -91.6, -87.6]) led(g, x, yR, z, 2.4, true);

  // west corridor: three doors, daylight behind a frosted window at the end of the north corridor
  acWall(kit, g, [W[0], z0], [W[0], A.corrS[3]], top, [], false, true);
  acWall(kit, g, [W[2], W[1]], [W[2], W[3]], top, [], true, false);
  const f = W[0] + T + 0.03;
  g.box('wood', f, 1.55, -84.05, 0.08, 2.5, 1.9, 0, OAK); g.box('white', f + 0.03, 1.55, -84.05, 0.04, 2.3, 1.7, 0, col('#dfe9ee')); g.box('wood', f + 0.05, 1.55, -84.05, 0.03, 2.3, 0.06, 0, OAK);
  for (const [z, n] of [[-77.5, 8], [-68.5, 9], [-60, 10]]) roomDoor(kit, g, [W[0], z], [1, 0], pale, { num: n, dir: 1, signs });
  for (const z of [-79.6, -73.2, -66.6, -60.4]) roomDoor(kit, g, [W[2], z], [-1, 0], null, { grey: true });
  noticeBoard(g, W[2] - T - 0.03, 1.75, -70, 2.6, 1.2, -1, 0, 19);
}

/** Slotted-angle racks for the bags in N04 (the bags: dressing/assessment.ts): depth, shelves, bay, rows [x0, x1, z of the back], the front towards +z. */
export const RACK = {
  depth: 0.46, shelves: [0.14, 0.78, 1.42], bay: 2.0,
  rows: [[A.bags[0] + 0.55, A.bags[2] - 0.55, A.bags[1] + T + 0.02], [-22.0, -18.0, -93.4]] as [number, number, number][],
};
function racks(kit: WorldKit, g: GroupKit, [x0, x1, zb]: [number, number, number]): void {
  const n = Math.round((x1 - x0) / RACK.bay), p = (x1 - x0) / n, grey = col('#7f868b');
  for (let i = 0; i <= n; i++) for (const d of [0.03, RACK.depth - 0.03]) g.box('metal', x0 + p * i, 0.98, zb + d, 0.04, 1.96, 0.04, 0, grey);
  for (const y of [...RACK.shelves, 1.94]) g.box('metal', (x0 + x1) / 2, y - 0.015, zb + RACK.depth / 2, x1 - x0, 0.03, RACK.depth, 0, col('#9aa1a5'));
  kit.collision.addPolygon(rect(x0 - 0.03, zb - 0.05, x1 + 0.03, zb + RACK.depth), 1.95, 'metal', 'wall');
}

// ------------------------------------------------------------------------------------------------ exam hall
/** Light panels of the exam hall that still work: rows from the back to the dais, files from west to east. */
const LIT = [[0, 1, 0, 0, 1], [0, 0, 1, 0, 0], [1, 0, 0, 0, 1], [0, 0, 1, 0, 0], [0, 1, 0, 0, 0], [0, 0, 0, 1, 0], [0, 1, 1, 0, 0]];
function hall(kit: WorldKit, g: GroupKit, signs: SignUVs): void {
  const [x0, z0, x1, z1] = A.hall, c = kit.collision, D = A.dais, [bx, bw] = A.back;
  floor(g, rect(x0, z0, x1, z1), 0.047, col('#d9d3c4'), 'polished', 1);
  panelCeiling(kit, g, A.hall, HALL, false);
  c.addPolygon(rect(x0, z0, x1, z1), TOP - HALL, 'concrete', 'slab', HALL);
  doorFrame(g, [bx - bw / 2, z0], [bx + bw / 2, z0], 0, 2.5, WALL_T, 1, LEAF);
  acWall(kit, g, [x0, z0], [x0, z1], HALL + 0.02, [], false, true);
  acWall(kit, g, [x1, z0], [x1, z1], HALL + 0.02, [], true, false);
  // where the four rooms met: the tracks of the folding walls across the ceiling, the walls themselves stacked at both sides
  const zm = A.n03[3], xm = A.bags[0];
  for (const [sx, sz, x, z] of [[x1 - x0, 0.16, (x0 + x1) / 2, zm], [0.16, z1 - z0, xm, (z0 + z1) / 2]]) g.box('metal', x, HALL - 0.02, z, sx, 0.05, sz, 0, col('#8b9093'));
  for (const [x, s] of [[x0 + T, 1], [x1 - T, -1]]) for (let k = 0; k < 7; k++) {
    g.box('white', x + s * (0.56 + (k % 2) * 0.03), HALL / 2, zm - 0.36 + k * 0.12, 1.0, HALL - 0.06, 0.1, 0, k % 2 ? col('#dfd8c8') : col('#e8e2d3'));
    if (!k) c.addPolygon(rect(Math.min(x, x + s * 1.1), zm - 0.42, Math.max(x, x + s * 1.1), zm + 0.42), HALL, 'wood', 'wall');
  }
  // front: orange-red wall as in the glass rooms, the long whiteboard in an oak frame, the dais
  const cx = (D[0] + D[2]) / 2, zf = z1 - T, [fx, fw] = A.front;
  for (const [a, b] of [[x0 + 0.11, fx - fw / 2 - 0.1], [fx + fw / 2 + 0.1, x1 - 0.11]]) g.box('white', (a + b) / 2, (1.125 + HALL) / 2, zf - 0.01, b - a, HALL - 1.125, 0.02, 0, RED);
  g.box('white', fx, (2.5 + HALL) / 2, zf - 0.01, fw + 0.2, HALL - 2.5, 0.02, 0, RED);
  g.box('wood', cx, 1.95, zf - 0.04, 5.5, 1.5, 0.05, 0, OAK);
  g.box('white', cx, 1.95, zf - 0.07, 5.36, 1.36, 0.03, 0, C.white);
  g.box('metal', cx, 1.24, zf - 0.11, 5.0, 0.03, 0.09, 0, C.steelLight);
  kit.signQuad(signs.acBoard, cx, 1.95, zf - 0.09, 5.2, 1.3, 0, -1, false);
  g.box('wood', cx, D[4] / 2 + 0.01, (D[1] + D[3]) / 2, D[2] - D[0], D[4] + 0.02, D[3] - D[1], 0, col('#a98158'));
  g.box('metal', cx, D[4] + 0.005, D[1] + 0.02, D[2] - D[0], 0.04, 0.05, 0, C.steelLight);
  c.addPolygon(rect(D[0], D[1], D[2], D[3]), D[4], 'wood', 'dais');
  // split units and pinboards on the side walls, fans and flat panels overhead
  for (const z of [-79.2, -74.4, -64.6, -59.8]) for (const [x, s] of [[x1 - T, -1], [x0 + T, 1]]) {
    g.box('white', x + s * 0.12, 3.0, z, 0.24, 0.32, 1.05, 0, C.white);
    g.box('dark', x + s * 0.245, 2.89, z, 0.01, 0.05, 0.95, 0, col('#5b6063'));
  }
  noticeBoard(g, x1 - T - 0.03, 1.85, -76.8, 3.0, 1.2, -1, 0, 31);
  noticeBoard(g, x0 + T + 0.03, 1.85, -62.2, 2.6, 1.2, 1, 0, 37);
  const W = x1 - x0, Z = z1 - z0, nx = LIT[0].length, nz = LIT.length;
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
    const x = x0 + (W * (i + 0.5)) / nx, z = z0 + (Z * (j + 0.5)) / nz;
    g.box('metal', x, HALL - 0.015, z, 1.24, 0.02, 0.64, 0, C.white);
    // most of the panels have died: pools of light over the dais, the doors and a few desks
    if (LIT[j][i]) g.light(x, HALL - 0.03, z, 1.18, 0.015, 0.58); else g.box('metal', x, HALL - 0.03, z, 1.18, 0.015, 0.58, 0, col('#8d9294'));
  }
  for (let i = 1; i < nx; i++) for (let j = 1; j < nz; j++) if ((i + j) % 2 === 0) fan(g, x0 + (W * i) / nx, HALL, z0 + (Z * j) / nz + 0.25, i * 1.3 + j);
}

// ------------------------------------------------------------------------------------------------ south corridor, south lifts
function southSide(kit: WorldKit, g: GroupKit, signs: SignUVs): void {
  const [x0, z0, x1, z1] = A.corrS, B = A.baySouth, H = A.hall, c = kit.collision, [fx, fw] = A.front, top = CEIL + 0.05, warm = col('#d98b62'), pale = col('#e2d489');
  for (const r of [A.corrS, B] as R4[]) { floor(g, rect(...r), 0.047, SPECKLE, 'polished', 2); c.addPolygon(rect(...r), TOP - CEIL, 'concrete', 'slab', CEIL); }
  panelCeiling(kit, g, A.corrS, CEIL, true); panelCeiling(kit, g, B, CEIL, false); corridorLights(g, A.corrS);
  // north side: the stores, the hall with its front door, N17, N19
  acWall(kit, g, [A.corrW[2], z0], [H[0], z0], top, [], true, false);
  acWall(kit, g, [H[0], z0], [H[2], z0], HALL + 0.02, [{ at: fx, w: fw, h: 2.4 }], true, true);
  doorFrame(g, [fx - fw / 2, z0], [fx + fw / 2, z0], 0, 2.4, WALL_T, 1, LEAF);
  acWall(kit, g, [H[2], z0], [x1, z0], top, [win(-8.7)], true, false);
  lookInto(kit, g, A.n17 as R4, z0, YELLOW);
  roomDoor(kit, g, [-11.9, z0], [0, 1], pale, { num: 17, dir: -1, signs });
  badge(kit, g, [fx - fw / 2 - 1.35, z0], [0, 1], 15, signs);
  blind(g, [2.5, z0], [0, 1], 3.0); roomDoor(kit, g, [-1.2, z0], [0, 1], pale, { num: 19, dir: -1, signs });
  noticeBoard(g, -29.5, 1.75, z0 + T + 0.03, 3.2, 1.2, 0, 1, 41);
  // south side: toilets, N14, N16, N18
  acWall(kit, g, [x0, z1], [B[0], z1], top, [win(-18.4)], false, true);
  lookInto(kit, g, A.n16 as R4, z1, RED);
  roomDoor(kit, g, [-37.5, z1], [0, -1], null, { grey: true });
  blind(g, [-28.2, z1], [0, -1], 3.0); roomDoor(kit, g, [-31.6, z1], [0, -1], warm, { num: 14, dir: -1, signs });
  roomDoor(kit, g, [-21.6, z1], [0, -1], warm, { num: 16, dir: -1, signs });
  blind(g, [-7.6, z1], [0, -1], 3.0); roomDoor(kit, g, [-11.2, z1], [0, -1], warm, { num: 18, dir: -1, signs });
  cooler(kit, g, 2.1, B[3] + 0.5, 0);
  // in front of the lifts
  acWall(kit, g, [B[0], z1], [B[0], B[3]], top, [], false, true);
  acWall(kit, g, [B[0], B[3]], [A.corrE[2], B[3]], top, [{ at: 11.1, w: 2.0, h: 2.4 }], false, true);
  doorFrame(g, [10.1, B[3]], [12.1, B[3]], 0, 2.4, WALL_T, -1, LEAF);
  // (the east corridor's ceiling is a little higher)
  kit.box('white', A.corrE[0], CEIL + 0.12, (z0 + B[3]) / 2, 0.1, 0.26, B[3] - z0, 0, WHITE); kit.box('white', (A.corrE[0] + A.corrE[2]) / 2, CEIL + 0.15, B[3], A.corrE[2] - A.corrE[0], 0.3, WALL_T, 0, WHITE);
  for (const x of [4.0, 6.2]) lift(g, [x, B[3]], [0, -1], 0);
  g.box('metal', 7.3, CEIL - 0.015, -52, 1.2, 0.02, 0.33, 0, C.white); g.light(7.3, CEIL - 0.03, -52, 1.15, 0.015, 0.28);
}
/** An oak-framed window with its blind down, on the wall face at p. */
function blind(g: GroupKit, p: V2, n: N2, w: number): void {
  const at = (s: number, k: number): V2 => [p[0] + s, p[1] + n[1] * (T + k)], y0 = 0.3, y1 = 2.75;
  g.seg('white', at(-w / 2 + 0.08, 0.02), at(w / 2 - 0.08, 0.02), y0 + 0.08, y1 - 0.08, 0.03, col('#cfcabd'));
  for (let y = y0 + 0.16; y < y1 - 0.1; y += 0.09) g.seg('white', at(-w / 2 + 0.08, 0.036), at(w / 2 - 0.08, 0.036), y, y + 0.012, 0.006, col('#a9a498'));
  for (const s of [-w / 2 + 0.05, w / 2 - 0.05]) g.seg('wood', at(s - 0.05, 0.03), at(s + 0.05, 0.03), y0, y1, 0.07, OAK);
  for (const y of [y0, y1 - 0.1]) g.seg('wood', at(-w / 2, 0.03), at(w / 2, 0.03), y, y + 0.1, 0.07, OAK);
}

// ------------------------------------------------------------------------------------------------ stairs
/**
 * Dog-leg granite stair from the ground to L1: u runs from the landings (0) to the turn, v across; the upper flight lies at
 * v = 0, the lower one beyond the spine. Flights are ramps solid to the ground.
 */
function dogleg(kit: WorldKit, P: (u: number, v: number) => V2, W: number, U: number, land: number): void {
  const c = kit.collision, w = (W - 0.2) / 2, ym = L1 / 2, far = land + RUN, q = (u0: number, v0: number, u1: number, v1: number): V2[] => [P(u0, v0), P(u1, v0), P(u1, v1), P(u0, v1)];
  const lo = w + 0.2 + w / 2, up = w / 2;
  flight(kit, P(land, lo), P(far, lo), 0, ym, w, 0, 14); flight(kit, P(far, up), P(land, up), ym, L1, w, 0, 14);
  c.addRamp(q(land, w + 0.2, far, W), P(land, lo), P(far, lo), 0, ym, 'concrete', 'stair');
  c.addRamp(q(land, 0, far, w), P(far, up), P(land, up), ym, L1, 'concrete', 'stair');
  const box = (key: 'polished' | 'white', r: V2[], y0: number, y1: number, k: THREE.Color) => { const xs = r.map((p) => p[0]), zs = r.map((p) => p[1]), a = Math.min(...xs), b = Math.max(...xs), d = Math.min(...zs), e = Math.max(...zs); kit.box(key, (a + b) / 2, (y0 + y1) / 2, (d + e) / 2, b - a, y1 - y0, e - d, 0, k, 0.5); };
  box('polished', q(far, 0, U, W), 0, ym, C.granite); c.addPolygon(q(far, 0, U, W), ym, 'concrete', 'landing');
  // the slab's edge over the lower flight, and the wall that closes the space under the upper one towards the ground-floor landing
  box('white', q(land - 0.06, w + 0.1, land + 0.02, W), CEIL, L1, WHITE); box('white', q(land - 0.1, 0, land - 0.02, w + 0.1), 0, CEIL, WHITE);
  // spine: a parapet that climbs with the upper flight
  slopedWall(kit, 'white', P(far, w + 0.1), P(land, w + 0.1), [0, ym + 1.05], [0, L1 + 1.05], 0.2, WHITE);
  for (let k = 0; k < 5; k++) c.addPolygon(q(land + (RUN * k) / 5, w, land + (RUN * (k + 1)) / 5, w + 0.2), L1 + 1.05 - ((L1 - ym) * (k + 0.5)) / 5, 'concrete', 'wall');
  // rail along the edge of the upper landing, handrail on the spine
  const a = P(land - 0.05, w + 0.2), b = P(land - 0.05, W), s0 = P(far, w + 0.1), s1 = P(land, w + 0.1);
  kit.segBox('metal', a, b, L1 + 1.0, L1 + 1.06, 0.06, C.steel); kit.segBox('metal', a, b, L1 + 0.12, L1 + 0.94, 0.015, col('#5b6167'));
  for (let k = 0; k <= 3; k++) kit.box('metal', a[0] + ((b[0] - a[0]) * k) / 3, L1 + 0.5, a[1] + ((b[1] - a[1]) * k) / 3, 0.04, 1.0, 0.04, 0, C.steel);
  c.addPolygon(q(land - 0.1, w + 0.2, land, W), 1.1, 'metal', 'parapet', L1);
  kit.buf('metal', s0[0], s0[1]).beam([s0[0], ym + 1.1, s0[1]], [s1[0], L1 + 1.1, s1[1]], 0.05, 0.05, C.steel);
}

function stairs(kit: WorldKit, g: GroupKit, s: GroupKit): void {
  const [nx0, nz0, nx1, nz1] = A.stairN, [sx0, sz0, sx1, sz1] = A.stairS, plain = { top: UP + 0.05, color: WHITE, dadoL: C.dadoGrey, dadoR: C.dadoGrey };
  dogleg(kit, (u, v) => [nx1 - u, nz1 - v], nz1 - nz0, nx1 - nx0, LAND_N);
  dogleg(kit, (u, v) => [sx0 + v, sz0 + u], sx1 - sx0, sz1 - sz0, LAND_S);
  // north shaft: closed below, open to the landing in the east above
  const N = nz0 - T, S = nz1 + T, W = nx0 - T, E = nx1 + T;
  wall(kit, [W, N], [E, N], { y0: 0, ...plain }); wall(kit, [W, N], [W, S], { y0: 0, ...plain });
  wall(kit, [W, S], [A.corrE[0], S], { y0: 0, ...plain }); wall(kit, [A.corrE[0], S], [E, S], { y0: FOYER + 0.3, top: UP + 0.05, color: WHITE });
  wall(kit, [E, N], [E, S], { y0: 0, top: L1 - 0.05, color: WHITE, dadoL: C.dadoGrey });
  floor(g, rect(nx1 - LAND_N, N, E, S), 0.045, SPECKLE, 'polished', 2); ceiling(kit, rect(nx1 - LAND_N, N, E, S), CEIL, C.ceiling, g);
  g.box('metal', 13.3, CEIL - 0.015, -101.6, 1.2, 0.02, 0.33, 0, C.white); g.light(13.3, CEIL - 0.03, -101.6, 1.15, 0.015, 0.28);
  // south shaft
  const n = sz0 - T, d = sz1 + T, w = sx0 - T, e = sx1 + T;
  wall(kit, [w, n], [w, d], { y0: 0, ...plain }); wall(kit, [e, n], [e, d], { y0: 0, ...plain }); wall(kit, [w, d], [e, d], { y0: 0, ...plain });
  floor(s, rect(w, n, e, sz0 + LAND_S), 0.045, SPECKLE, 'polished', 2); ceiling(kit, rect(w, n, e, sz0 + LAND_S), CEIL, C.ceiling, s);
  s.box('metal', 9.9, CEIL - 0.015, -50, 1.2, 0.02, 0.33, 0, C.white); s.light(9.9, CEIL - 0.03, -50, 1.15, 0.015, 0.28);
}

// ------------------------------------------------------------------------------------------------ L1: the two landings
function upstairs(kit: WorldKit, g: GroupKit): void {
  const Lg = A.landing, Lo = A.lobby, G = C.dadoGrey, F = (r: R4) => floor(g, rect(...r), L1 + 0.046, col('#aeafab'), 'polished', 2);
  const E = A.stairN[2] + T, w = (a: V2, b: V2, dL: THREE.Color | null, dR: THREE.Color | null, openings: Opening[] = [], thick = WALL_T) => wall(kit, a, b, { y0: L1, top: UP + 0.05, color: WHITE, dadoL: dL, dadoR: dR, openings, thick });
  const light = (x: number, z: number, alongX: boolean) => { g.box('metal', x, UP - 0.015, z, alongX ? 1.25 : 0.36, 0.02, alongX ? 0.36 : 1.25, 0, C.white); g.light(x, UP - 0.03, z, alongX ? 1.2 : 0.3, 0.015, alongX ? 0.3 : 1.2); };
  const [nx0, nz0, , nz1] = A.stairN, [sx0, , sx1, sz1] = A.stairS;
  // wall lights over the turns of the stairs
  for (const y of [L1 / 2 + 2.3, L1 + 2.6]) { g.light(nx0 + 0.04, y, (nz0 + nz1) / 2, 0.05, 0.07, 1.3); g.light((sx0 + sx1) / 2, y, sz1 - 0.04, 1.3, 0.07, 0.05); }
  // north: stair, landing, the door to the colonnade's north end
  F([A.stairN[2] - LAND_N, Lg[1], Lg[2], A.stairN[3] + T]); F([E, A.stairN[3] + T, Lg[2], Lg[3] + 0.1]);
  ceiling(kit, rect(A.stairN[0] - T, Lg[1], Lg[2], Lg[3] - 0.15), UP, C.ceiling, g);
  w([E, Lg[1]], [Lg[2], Lg[1]], G, null); w([Lg[2] - 0.09, Lg[1]], [Lg[2] - 0.09, Lg[3]], G, null, [], 0.1);
  w([E, A.stairN[3] + T], [E, Lg[3] + 0.02], null, G);
  const [d0, d1] = A.landingDoor, z = Lg[3] - 0.27, H = 2.35;
  wall(kit, [E, z], [Lg[2], z], { y0: L1, top: UP + 0.05, color: WHITE, dadoR: G, thick: 0.1, collide: false, openings: [{ at: (d0 + d1) / 2 - E, w: d1 - d0, h: H }] });
  for (const [a, b, y] of [[E, d0, 0], [d1, Lg[2], 0], [d0, d1, H]]) kit.collision.addPolygon(rect(a, z - 0.05, b, Lg[3]), UP - L1 - y, 'concrete', 'wall', L1 + y);
  for (const [x, zl] of [[9.5, -100.8], [13.5, -100.8], [17.5, -100.8], [17.5, -97.2]]) light(x, zl, true);
  // south: the lift lobby behind the colonnade (the east end of the yellow-column hall, still to come)
  const zs = Lo[3];
  F(Lo as R4); F([A.stairS[0] - T, zs, A.stairS[2] + T, A.stairS[1] + LAND_S]);
  ceiling(kit, rect(...(Lo as R4)), UP, C.ceiling, g); ceiling(kit, rect(A.stairS[0] - T, zs, A.stairS[2] + T, A.stairS[3] + T), UP, C.ceiling, g);
  w([Lo[0], Lo[1]], [Lo[2] - 0.2, Lo[1]], G, null); w([Lo[0], Lo[1]], [Lo[0], zs], null, G);
  w([Lo[0], zs], [Lo[2] - 0.2, zs], null, G, [{ at: (A.stairS[0] + A.stairS[2]) / 2 - Lo[0], w: 4.6, h: 2.7 }]);
  const [o0, o1] = A.lobbyDoor;
  w([Lo[2] - 0.26, Lo[1]], [Lo[2] - 0.26, zs], G, null, [{ at: (o0 + o1) / 2 - Lo[1], w: o1 - o0, h: 3.0 }], 0.16);
  for (const x of [2.4, 4.8]) lift(g, [x, zs], [0, -1], L1);
  for (const x of [1.5, 4.5, 7.5, 10.5, 13.5]) for (const zl of [-57.2, -53.4]) light(x, zl, true);
  light(9.9, -46.5, true);
}
