import { buildCoffee } from './coffee';
import * as THREE from 'three';
import { hash2 } from '../geom';
import { col, type WorldKit } from '../kit';
import { mixedBed } from '../landscape';
import { GJB_G, GJB_L1, GJB_P52, kerbZ, type V2 } from '../layout';
import type { SignUVs } from '../signs';
import { slopedWall } from './faceKit';
import { C, ceiling, wall } from './rooms';
import { block, diamond, handrail, lump, parapet, shutDoor, U, V3 } from './undercroft';
import { carve, rect, segPoly, type GroupKit } from './util';

/**
 * The ground floor behind the side entrance on PES University Rd, under the covered plaza (plan: GJB_G in layout.ts; the front itself:
 * gjb/sideentry.ts). Heights count from this floor (GJB_G.y).
 *  - the VESTIBULE, two storeys of warm speckled granite under one ceiling that runs on over both stairs. Right inside the doors, along the
 *    road, a stair of twenty steps goes up a full storey at either end: left (east) between parapets to the entrance lobby and the meeting rooms
 *    (gjb/nelobby.ts), right (west) to the exam centre (gjb/examway.ts). South of each a wide way to the admission hall: through the eastern one the counters are seen from the doors,
 *    through the western one the coffee counter. In the south wall two gaps, left and right of a granite wall with a bench;
 *  - the back of that wall is the RED WALL. In front of it stands the gold tree on its globe of letters, on a landing that a
 *    stair from each gap comes down to; from there broad seat steps with small steps at both sides go on down past the
 *    chrome elephant to the foyer of the sports hall;
 *  - the ADMISSION HALL lies round that opening, under timber slats with long lines of light: oak-clad columns with raised
 *    diamonds, floor of pale speckled granite with dark dashes, the eight counters at its east end, racks, black chairs; on
 *    the south side it is open to the galleries of the sports hall (gjb/sportshall.ts), on the west side a grey double door is shut
 *    (ZyeL 16:34: a white stair up to the exam centre behind it; ours has only the one by the entrance).
 * Sources: tour 6:16–7:30 (2025), gjb_tour 7:07–7:41 (the slats hang 2.9 m high: 7:12), SmHnHHxbpaE 18:20–19:10 (2025), ZyeLAVjgiYk 16:38–16:52 (2024). Ours: what the racks hold.
 */
const G = GJB_G, [VX0, VX1, VS] = G.vestibule, [HX0, HX1, HN, HS] = G.hall, HW = G.nw, [RX0, RX1] = G.red, [SX0, SX1] = G.sides, [FZ0, FZ1, FZ2, FZ3] = G.flight, LAND = G.landY;
/** underside of the Quad's floor, of the floor of the storey over this one; the slats, the black behind them; ceiling of the vestibule and its stairs; the ways out of it */
const SOFFIT = GJB_L1 - G.slab - G.y, CAP = G.up1 - G.slab - G.y, SLATS = 2.9, DECK = 3.02, TOP = G.lid - G.y, DOOR = 2.6, E = G.side;
/** the closed box in the hall's north-west corner: its east and south side */
const BX = 25.3, BZ = -103.2;
/** where the glass of the next floor begins over the vestibule's ends and the west stair */
const GY = GJB_P52.y + 0.06 - G.y;
const FLOOR = 0.03, GRAN = col('#b9b7b0'), WARM = col('#cdc4b6'), STONE = col('#d8cfbe'); // (WARM: lighter and warmer than the slabs outside: tour 6:48)

/** Inner face of the wall to the road: along the stair to the exam centre, behind the glass of the side entrance, along the way to the lobby. */
export function vestibuleWallZ(x: number): number {
  return x < E.west ? kerbZ(x, E.oW + 0.3) : x < E.east ? kerbZ(x, E.oG + 0.25) : kerbZ(x, E.oE + 0.35);
}

export function buildAdmission(kit: WorldKit, g: GroupKit, signs: SignUVs): void {
  vestibule(kit, g);
  westStair(kit, g);
  atrium(kit, g);
  hall(kit, g);
  counters(kit, g, signs);
  fittings(kit, g);
  buildCoffee(kit, g, signs);
}

/**
 * The ceiling over the vestibule, both its stairs and the way to the lobby (2025 tour 6:20–6:33, one level from end to end): dark above, thin timber
 * slats lying on a lattice of pale beams, lines of light in pairs. `xs`: where its edges z0(x), z1(x) bend; `lamps`: middles of the pairs, 1.9 m long.
 */
export function lattice(kit: WorldKit, g: GroupKit, xs: number[], z0: (x: number) => number, z1: (x: number) => number, y: number, lamps: V2[]): void {
  const SLATW = col('#8a6748'), BEAM = col('#d9d5cc'), a = xs[0], b = xs[xs.length - 1];
  ceiling(kit, [...xs.map((x): V2 => [x, z0(x)]), ...xs.slice().reverse().map((x): V2 => [x, z1(x)])], y, col('#26282a'));
  for (let x = a + 0.1; x < b; x += 0.16) g.box('wood', x, y - 0.17, (z0(x) + z1(x)) / 2, 0.05, 0.09, z1(x) - z0(x) - 0.1, 0, SLATW, 0.5);
  for (let x = a + 0.4; x < b; x += 1.5) g.box('white', x, y - 0.3, (z0(x) + z1(x)) / 2, 0.09, 0.17, z1(x) - z0(x) - 0.1, 0, BEAM, 0.5);
  const Z = xs.flatMap((x) => [z0(x), z1(x)]), zt = Math.max(...Z), st = (b - a) / Math.ceil((b - a) / 0.4);
  for (let z = Math.ceil(Math.min(...Z) / 0.95) * 0.95; z < zt; z += 0.95) { let p = NaN; for (let x = a + st / 2; x < b + st; x += st) { const on = x < b && z > z0(x) + 0.06 && z < z1(x) - 0.03; if (on && Number.isNaN(p)) p = x - st / 2; else if (!on && !Number.isNaN(p)) { g.box('white', (p + x - st / 2) / 2, y - 0.3, z, x - st / 2 - p, 0.16, 0.09, 0, BEAM, 0.5); p = NaN; } } }
  for (const [x, z] of lamps) for (const o of [-0.5, 0.5]) g.light(x, y - 0.4, z + o, 1.9, 0.03, 0.08);
}

// ------------------------------------------------------------------------------------------------ vestibule
function vestibule(kit: WorldKit, g: GroupKit): void {
  const n = vestibuleWallZ, x1 = E.east, [uh] = G.up.x, us = G.up.zs, t = 0.2;
  const poly: V2[] = [[VX0, n(34.2)], [38, n(38)], [VX1, n(VX1)], [VX1, VS], [VX0, VS]];
  g.fb('finestone').flatPoly(poly, FLOOR, STONE, 2); g.fb('finestone').flatPoly(rect(VX1 - 0.01, G.toLobby.z[0], G.toLobby.x[0], G.toLobby.z[1]), FLOOR, STONE, 2); g.fb('finestone').flatPoly(rect(G.up.x[1], G.up.zn, VX0 + 0.01, us), FLOOR, STONE, 2);
  // one ceiling of timber slats from the western stair's head to the lobby (the eastern part: gjb/nelobby.ts)
  lattice(kit, g, [uh, 28, 29.7, 31.5, E.west - 0.01, E.west, VX0 - 0.21, VX0 - 0.2, 38, x1 - 0.02, x1 - 0.01], n, (x) => (x < VX0 - 0.205 ? us : x > x1 - 0.015 ? G.toLobby.z[1] + 0.1 : VS), TOP, [[27.2, -107.9], [29, -107.9], [30.8, -107.9], [33, -107.9], [35.4, -108.3], [37.8, -108.3], [40.2, -108.2], [42.6, -108.2], [45, -108.2], [36.4, -105.6], [38.8, -105.6], [41.2, -105.6], [43.6, -105.6]]);
  // the plaza's floor over all this is only a sheet: a dark deck under it
  kit.buf('concrete', 40, -104).flatPoly([[20, n(20)], [E.west, n(E.west)], [38, n(38)], [x1, n(x1)], [x1, n(x1 + 0.01)], [59, n(59)], [59, HS], [20, HS]], SOFFIT + 0.03, col('#3d4043'), 2, true);
  // granite on the inside of the road wall at both sides of the glass, over the windows along the ways
  const lining = (a: number, b: number, y0: number, y1: number) => kit.segBox('granite', [a, n(a) - 0.06], [b, n(b) - 0.06], y0, y1, 0.12, WARM, 0, 0, 0.9);
  for (const [a, b, P] of [[20.5, E.west - 0.02, G.panesW], [x1 + 0.02, 59, G.panes]] as [number, number, typeof G.panes][]) {
    let s = a; for (const [p, q, lo, hi] of [...P, [b, b, 0, 0]] as typeof G.panes) { lining(s, p, 0, TOP); if (q > p) { lining(p, q, 0, lo - G.y); lining(p, q, hi - G.y, TOP); } s = q; }
  }
  for (const [x0, xe] of [[E.west + 0.02, E.glass[0]], [E.glass[1], x1 - 0.02]]) kit.segBox('granite', [x0, n(x0) - 0.02], [xe, n(xe) - 0.02], 0, SOFFIT, 0.1, WARM, 0, 0, 0.9);
  for (const [a, b, y0, y1] of [...G.panesW, ...G.panes]) g.pane([a, n(a) - 0.15], [b, n(b) - 0.15], y0 - G.y, y1 - G.y);
  kit.box('dark', 41, 0.045, n(41) + 1.1, 6.0, 0.02, 1.6, 0.15, col('#2d2e30'));
  // west and east side: granite, next to the south corner the ways to the hall
  const [w0, w1] = G.west, [e0, e1] = G.east, zs = G.toLobby.z[1];
  const gr = (x0: number, z0: number, x2: number, z1: number, y0: number, y1: number) => block(kit, 'granite', x0, z0, x2, z1, y0, y1, WARM, true, 'wall', 0.9);
  gr(VX0 - t, us, VX0 + t, w0, 0, GY); gr(VX0 - t, w0, VX0 + t, w1, DOOR, GY); gr(VX0 - t, w1, VX0 + t, VS + 0.3, 0, GY);
  gr(VX1 - t, zs, VX1 + t, e0, 0, GY); gr(VX1 - t, e0, VX1 + t, e1, DOOR, GY); gr(VX1 - t, e1, VX1 + t, VS + 0.3, 0, GY);
  // on them the rooms of the next floor look in through glass (pesu52.ts)
  for (const [x, z0] of [[VX0, us], [VX1, zs]]) { kit.box('granite', x, GY + 0.012, (z0 + VS) / 2, 2 * t + 0.03, 0.024, VS - z0, 0, col('#b9b1a3'), 0.5); kit.collision.addPolygon(rect(x - t, z0, x + t, VS + 0.3), SOFFIT - GY, 'metal', 'glazing', GY); }
  // south side: a gap at the head of either stair, the wall with the bench between them
  for (const [x0, x2, y0] of [[VX0 + t, SX0, 0], [SX0, RX0, DOOR], [RX1, SX1, DOOR], [SX1, VX1 - t, 0]]) gr(x0, VS, x2, VS + 0.3, y0, TOP);
  gr(RX0, VS, RX1, FZ0 - 0.045, 0, TOP);
  block(kit, 'granite', RX0 + 0.3, VS - 0.62, RX1 - 0.3, VS, 0, 0.44, WARM, true, 'desk', 0.9); kit.box('granite', (RX0 + RX1) / 2, 0.72, VS - 0.1, RX1 - RX0 - 0.6, 0.52, 0.2, 0, WARM, 0.9);
  kit.box('wood', (RX0 + RX1) / 2, 0.5, VS - 0.33, RX1 - RX0 - 0.8, 0.12, 0.56, 0, col('#6b3d28'), 0.5);
  // joints of the slabs
  const J = col('#55524c'), JV = col('#a19a8e'); // (tour 6:50: lying joints thin and dark, upright ones hardly to be seen)
  /** joints on a wall along x (at z) or along z (at x) between two ends, above `lo` */
  const joints = (alongX: boolean, at: number, p: number, q: number, lo: number, TOP: number, step = 1.05) => {
    for (const y of [0.35, 1.62, 2.89, 4.16, 5.43]) if (y > lo + 0.05 && y < TOP) { if (alongX) kit.box('dark', (p + q) / 2, y, at, q - p, 0.01, 0.008, 0, J); else kit.box('dark', at, y, (p + q) / 2, 0.008, 0.01, q - p, 0, J); }
    for (let u = Math.ceil((p + 0.15) / step) * step; u < q - 0.15; u += step) { if (alongX) kit.box('dark', u, (lo + TOP) / 2, at, 0.007, TOP - lo, 0.007, 0, JV); else kit.box('dark', at, (lo + TOP) / 2, u, 0.007, TOP - lo, 0.007, 0, JV); }
  };
  for (const [p, q, lo] of [[VX0 + t, SX0, 0], [SX0, RX0, DOOR], [RX0, RX1, 1], [RX1, SX1, DOOR], [SX1, VX1 - t, 0]]) joints(true, VS - 0.003, p, q, lo, TOP);
  for (const [x, z0, a0, a1] of [[VX0 + t + 0.003, us, w0, w1], [VX1 - t - 0.003, zs, e0, e1]]) { joints(false, x, z0, a0, 0, GY, 0.55); joints(false, x, a0, a1, DOOR, GY); joints(false, x, a1, VS, 0, GY); }
}

/**
 * The stairs to the lobby and to the exam centre (2025 tour 6:35, zoomed in: two flights of 12 steps with a landing between, a full floor; always two steps of pale
 * speckled granite, then two of polished black with pale edges; at the road side a black block fills the lower black tread, like a piano's key).
 * No handrail: none is to be seen in 6:28–6:36. `a` → `b`: middle of the foot and of the head, along x.
 */
export const LANDING = 1.24;
/** Height of those steps (their landing included) over x. */
export function stairY(xa: number, xb: number, y0: number, y1: number): (x: number) => number { const L = Math.abs(xb - xa), m = (L - LANDING) / 2; return (x) => { const d = Math.min(L, Math.max(0, (x - xa) * Math.sign(xb - xa))); return y0 + ((y1 - y0) / 2) * (d < m ? d / m : d < m + LANDING ? 1 : 1 + (d - m - LANDING) / m); }; }
export function graniteSteps(kit: WorldKit, a: V2, b: V2, w: number, y0: number, y1: number, n: number): void {
  const L = Math.abs(b[0] - a[0]), s = Math.sign(b[0] - a[0]), run = (L - LANDING) / (n - 2), h = (y1 - y0) / n, z = a[1], PALE = col('#c8bfae'), EDGE = col('#ded5c3'), BLACK = col('#1b1b1d'), LINE = col('#77736b');
  for (let i = 0, d = 0; i < n; i++) {
    const black = i % 4 > 1, top = y0 + h * (i + 1), k = black ? 'polished' : 'granite', len = i === n - 1 ? 0 : i === n / 2 - 1 ? LANDING : run, x = a[0] + s * d, dark = black && i % 4 === 2, c = black ? BLACK : PALE;
    kit.box(k, x + s * 0.02, top - h / 2 - 0.016, z, 0.03, h - 0.03, w, 0, c, 1.6);
    if (len) { kit.box(dark ? 'polished' : 'granite', x + s * (len / 2 + 0.006), top - 0.016, z, len + 0.03, 0.032, w, 0, dark ? BLACK : PALE, 1.6); kit.box('polished', x - s * 0.0085, top - 0.016, z, 0.003, 0.03, w - 0.01, 0, dark ? LINE : EDGE, 1); }
    if (dark) { const bw = w * 0.17, r = run + 0.01; kit.buf('polished', x, z).softBox(x + s * (r / 2 + 0.004), top + h / 2 - 0.002, z - w / 2 + bw / 2, r, h, bw, 0, BLACK, 1.6, 'z', 0.005); }
    d += len;
  }
}
/** Ramps and landing under such a stair. */
export function stairSolid(kit: WorldKit, xa: number, xb: number, z0: number, z1: number, y0: number, y1: number): void {
  const s = Math.sign(xb - xa), m = (Math.abs(xb - xa) - LANDING) / 2, p = xa + s * m, q = p + s * LANDING, ym = (y0 + y1) / 2, c = kit.collision, r = (u: number, v: number): V2[] => rect(Math.min(u, v), z0, Math.max(u, v), z1);
  c.addRamp(r(xa, p), [xa, z0], [p, z0], y0, ym, 'concrete', 'stair'); c.addPolygon(r(p, q), ym - y0, 'concrete', 'landing', y0); c.addRamp(r(q, xb), [q, z0], [xb, z0], ym, y1, 'concrete', 'stair');
}

/** The stair at the vestibule's west end, up to the exam centre: granite parapet with copper strips on its north side, plants behind it under the windows. */
function westStair(kit: WorldKit, g: GroupKit): void {
  const c = kit.collision, n = vestibuleWallZ, { x: [xh, xf], zs, zn, n: N } = G.up, H = G.up1 - G.y, zm = (zs + zn) / 2, w = zs - zn;
  graniteSteps(kit, [xf, zm], [xh, zm], w, 0, H, N); stairSolid(kit, xf, xh, zn, zs, 0, H);
  // south side: granite up to the next floor between the stair and the hall; over it PESU 52 looks down through glass (tour 6:28)
  const wl = (x0: number, x1: number, y0: number) => { kit.box('granite', (x0 + x1) / 2, (y0 + TOP) / 2, zs + 0.05, x1 - x0, TOP - y0, 0.1, 0, WARM, 0.9); };
  wl(BX, 25.6, 0); kit.box('granite', (25.6 + VX0 - 0.2) / 2, GY / 2, zs + 0.05, VX0 - 25.8, GY, 0.1, 0, WARM, 0.9); kit.box('granite', (25.6 + VX0) / 2, GY + 0.012, zs + 0.06, VX0 - 25.6, 0.024, 0.16, 0, col('#b9b1a3'), 0.5); c.addPolygon(rect(BX, zs, VX0 - 0.2, zs + 0.2), SOFFIT, 'concrete', 'wall');
  const COP = col('#8f5634'), yAt = (x: number) => H * Math.min(1, Math.max(0, (xf - x) / (xf - xh)));
  for (const [x, h] of [[33.0, 2.9], [31.5, 2.9]]) kit.box('metal', x, (yAt(x) + 0.5 + Math.min(GY - 0.12, yAt(x) + 0.5 + h)) / 2, zs - 0.006, 0.09, Math.min(GY - 0.12, yAt(x) + 0.5 + h) - yAt(x) - 0.5, 0.014, 0, COP);
  // north side: the parapet climbs with the steps and runs on beside the leg until it meets the wall; planters behind it, stepping down with it under the windows
  const zp = zn - 0.1, up = 1.02;
  let xe = xh; while (xe > 24 && n(xe) < zp - 0.16) xe -= 0.05; // (the road wall comes nearer to the west)
  slopedWall(kit, 'granite', [xf + 0.15, zp], [xh, zp], [0, up], [0, H + up], 0.2, WARM); slopedWall(kit, 'granite', [xh, zp], [xe, zp], [0, H + up], [0, H + up], 0.2, WARM);
  slopedWall(kit, 'granite', [xf + 0.17, zp], [xh, zp], [up, up + 0.05], [H + up, H + up + 0.05], 0.26, col('#b9b1a3')); slopedWall(kit, 'granite', [xh, zp], [xe, zp], [H + up, H + up + 0.05], [H + up, H + up + 0.05], 0.26, col('#b9b1a3'));
  for (const [x0, x1] of [[xe, xh], [xh, 28], [28, 29.9], [29.9, 31.9], [31.9, xf + 0.15]] as V2[]) {
    const y = yAt(x1) + up - 0.1, xn = Math.min(x1, E.west - 0.01), q: V2[] = [[x0, n(x0)], [xn, n(xn)], [xn, zp - 0.1], [x0, zp - 0.1]];
    c.addPolygon([[x0, n(x0) - 0.05], [xn, n(xn) - 0.05], [x1, zn], [x0, zn]], yAt(x0) + up + 0.02, 'concrete', 'parapet');
    kit.buf('dark', x0, zn).flatPoly(q, y, col('#3a2f25'), 1); mixedBed(kit, q, y, 31 + Math.round(x0), 0.62, 0.34);
    if (x1 > xh) kit.segBox('granite', [xn, n(xn)], [xn, zp - 0.1], 0, y + 0.06, 0.08, WARM, 0, 0, 0.9);
  }
}

// ------------------------------------------------------------------------------------------------ red wall, stairs, tree, elephant
function atrium(kit: WorldKit, g: GroupKit): void {
  const c = kit.collision, low = G.low - G.y, xm = (RX0 + RX1) / 2;
  const red = col('#c23a22');
  kit.box('white', xm, (LAND + 0.5 + DECK) / 2, FZ0 - 0.02, RX1 - RX0, DECK - LAND - 0.5, 0.05, 0, red, 0.5); kit.box('granite', xm, LAND + 0.25, FZ0 - 0.01, RX1 - RX0, 0.5, 0.08, 0, U.SPECK, 0.5);
  block(kit, 'granite', RX0, VS, RX1, FZ0 - 0.045, low, 0, GRAN);
  // stairs beside it: 8 steps, solid down to the foyer's level
  const n = 8, run = (FZ1 - FZ0) / n, rise = -LAND / n;
  for (const [x0, x1] of [[SX0, RX0], [RX1, SX1]]) {
    for (let i = 0; i < n; i++) { const z = FZ0 + (i + 0.5) * run, top = -(i + 1) * rise; kit.box('granite', (x0 + x1) / 2, (top + low) / 2, z, x1 - x0, top - low, run + 0.004, 0, U.STEP, 0.5); kit.box('dark', (x0 + x1) / 2, top + rise / 2 - 0.02, z - run / 2 + 0.004, x1 - x0, rise - 0.05, 0.006, 0, col('#3c3b38')); }
    kit.box('granite', (x0 + x1) / 2, low / 2, VS + 0.1, x1 - x0, -low, 0.2, 0, GRAN);
    c.addRamp(rect(x0, FZ0, x1, FZ1), [x0, FZ0], [x0, FZ1], 0, LAND, 'concrete', 'stair');
  }
  // landing
  block(kit, 'granite', RX0, FZ0, RX1, FZ1, low, LAND, U.STEP, true, 'landing'); block(kit, 'granite', SX0, FZ1, SX1, FZ2, low, LAND, U.STEP, true, 'landing');
  g.fb('polished').flatPoly([[RX0, FZ0], [RX1, FZ0], [RX1, FZ1], [SX1, FZ1], [SX1, FZ2], [SX0, FZ2], [SX0, FZ1], [RX0, FZ1]], LAND + 0.012, U.SPECK, 2);
  // the broad flight: five seat steps, small steps in front of each at both sides
  const k = 5, D = (FZ3 - FZ2) / k, H = (LAND - low) / k, aisle = 2.3, a0 = SX0 + aisle, a1 = SX1 - aisle;
  for (let i = 0; i < k; i++) {
    const z0 = FZ2 + i * D, top = LAND - (i + 1) * H;
    if (top - low > 0.01) block(kit, 'granite', SX0, z0, SX1, z0 + D, low, top, U.STEP, false);
    for (const [x0, x1] of [[SX0, a0], [a1, SX1]]) kit.box('granite', (x0 + x1) / 2, top + H / 4, z0 + D / 4, x1 - x0, H / 2, D / 2, 0, U.SPECK, 0.5);
    kit.box('dark', (a0 + a1) / 2, top + H / 2 - 0.02, z0 + 0.004, a1 - a0, H - 0.06, 0.006, 0, col('#454440'));
    if (top - low > 0.01) c.addPolygon(rect(a0, z0, a1, z0 + D), top - low, 'concrete', 'stair', low);
  }
  for (const [x0, x1] of [[SX0, a0], [a1, SX1]]) c.addRamp(rect(x0, FZ2, x1, FZ3), [x0, FZ2], [x0, FZ3], LAND, low, 'concrete', 'stair');
  // sides of the opening: granite up to the ceiling beside the stairs, then white under a parapet with rails
  const zg = FZ1 - 0.25;
  for (const [x, s] of [[SX0, -1], [SX1, 1]]) {
    block(kit, 'granite', Math.min(x, x + s * 0.24), VS + 0.3, Math.max(x, x + s * 0.24), zg, low, DECK, GRAN);
    block(kit, 'white', Math.min(x, x + s * 0.24), zg, Math.max(x, x + s * 0.24), FZ3, low, 0, U.WHITE);
    parapet(kit, [x + s * 0.12, zg], [x + s * 0.12, G.voidZ + 0.12], 0, -s);
    handrail(kit, V3(x - s * 0.06, 0.9, FZ0), V3(x - s * 0.06, LAND + 0.9, FZ1)); handrail(kit, V3(x - s * 0.06, LAND + 0.9, FZ2), V3(x - s * 0.06, low + 0.9, FZ3));
  }
  parapet(kit, [SX0 - 0.24, G.voidZ + 0.12], [SX1 + 0.24, G.voidZ + 0.12], 0, 1); kit.segBox('granite', [SX0, G.voidZ + 0.03], [SX1, G.voidZ + 0.03], -G.slab - 0.04, 0.02, 0.06, U.SPECK, 0, 0, 0.5);
  g.fb('polished').flatPoly(rect(SX0, FZ3 - (FZ3 - FZ2) / 5, SX1, FZ3), low + 0.02, col('#a9a8a2'), 2);
  goldTree(g, xm + 0.1, LAND, FZ0 + 0.98);
  c.addCircle(xm + 0.1, FZ0 + 0.98, 0.82, 1.5, 'metal', 'prop', LAND);
  elephant(g, xm + 0.3, LAND - 2 * H, FZ2 + 2.45 * D); c.addCircle(xm + 0.3, FZ2 + 2.45 * D, 0.72, 1.9, 'metal', 'prop', LAND - 3 * H);
}

/** Globe of gold letters on its roots, three stems, a crown of long boughs with pale flowers, spread along the red wall. */
function goldTree(g: GroupKit, x: number, y: number, z: number): void {
  const M = g.b('metal'), GOLD = col('#b08a3c'), BOUGH = col('#9a8350'), R0 = 0.8, cy = y + 0.98;
  for (let i = 0; i < 330; i++) { // short strokes all over a ball: the letters
    const v = 1 - (2 * (i + 0.5)) / 330, a = i * 2.39996, r = Math.sqrt(1 - v * v), N = [Math.cos(a) * r, v, Math.sin(a) * r], h = hash2(i, 3.3) * 6.28, w = 0.05 + hash2(i, 7.7) * 0.05;
    const t1 = [-Math.sin(a), 0, Math.cos(a)], t2 = [N[1] * t1[2], N[2] * t1[0] - N[0] * t1[2], -N[1] * t1[0]], d = [0, 1, 2].map((j) => t1[j] * Math.cos(h) + t2[j] * Math.sin(h));
    M.beam(V3(x + N[0] * R0 - d[0] * w, cy + N[1] * R0 - d[1] * w, z + N[2] * R0 - d[2] * w), V3(x + N[0] * R0 + d[0] * w, cy + N[1] * R0 + d[1] * w, z + N[2] * R0 + d[2] * w), 0.026, 0.02, GOLD);
  }
  g.b('dark').cylinder(x, y, z, 0.3, 0.3, 9, col('#2b2116'));
  for (let i = 0; i < 9; i++) { const a = i * 0.7 - 0.2, l = 0.5 + hash2(i, 1.2) * 0.45; M.beam(V3(x + Math.cos(a) * 0.2, cy - 0.75, z + Math.sin(a) * 0.2), V3(x + Math.cos(a) * l, y + 0.05, z + Math.abs(Math.sin(a)) * l), 0.035, 0.035, GOLD); }
  const top = cy + R0, bough = (p: [number, number, number], dir: number, lift: number, len: number, w: number, depth: number, seed: number): void => {
    let q = p, dy = lift;
    const n = 4;
    for (let i = 0; i < n; i++) {
      const h = hash2(seed + i * 1.7, seed * 2.3), s: [number, number, number] = [q[0] + (dir * len) / n * (0.85 + h * 0.3), q[1] + (dy * len) / n, q[2] + (hash2(seed, i * 3.1) - 0.35) * 0.22];
      M.beam(q, s, w * (1 - i * 0.17), w * (1 - i * 0.17), BOUGH);
      if (depth > 0 && i > 0) bough(s, dir * (h > 0.25 ? 1 : -0.6), dy + (h - 0.5) * 1.2, len * 0.5, w * 0.6, depth - 1, seed * 1.9 + i);
      if (depth === 0 && (i === n - 1 || h > 0.72)) flower(s, seed + i);
      q = s; dy -= 0.07 + h * 0.07;
    }
  };
  const PETAL = col('#c8c3ab'), P = g.b('paint');
  const flower = (p: [number, number, number], seed: number) => { for (let k = 0; k < 5; k++) { const a = (k / 5) * 6.28 + seed, r = 0.15; P.beam(p, V3(p[0] + Math.cos(a) * r, p[1] + Math.sin(a) * r * 0.8, p[2] + 0.05), 0.055, 0.01, PETAL); } };
  for (const [o, ty, h] of [[-0.1, 1.0, 0], [0.04, 1.35, 1], [0.12, 0.85, 2], [-0.06, 0.7, 1.5], [0.08, 0.6, 0.5]]) M.beam(V3(x + o * 0.4, top - 0.06, z), V3(x + o * 3, top + ty, z - 0.08 + h * 0.08), 0.075, 0.075, BOUGH);
  for (const [o, ty, dir, lift, len, s] of [[-0.3, 1.0, -1, 0.34, 2.9, 1.1], [0.12, 1.35, -1, 0.3, 2.6, 2.3], [0.12, 1.35, 1, 0.34, 2.8, 3.7], [0.36, 0.85, 1, 0.4, 3.0, 5.9], [-0.18, 0.7, -1, 0.3, 2.8, 7.1], [0.24, 0.6, 1, 0.34, 2.6, 8.3], [0.04, 1.3, -1, 0.55, 1.5, 4.4], [0.1, 1.3, 1, 0.6, 1.4, 6.6]]) bough(V3(x + o, top + ty, z), dir, lift, len, 0.05, 2, s);
}

/** The chrome elephant on the steps: sitting up, trunk raised, a smaller one against its side. */
function elephant(g: GroupKit, x: number, y: number, z: number): void {
  const B = g.b('metal'), K = col('#f4f7fa');
  const at = (dx: number, dy: number, dz: number): [number, number, number] => [x + dx, y + dy, z + dz];
  lump(B, at(0, 0.42, 0), [0.62, 0.52, 0.56], 0.3, -0.2, 0.22, K, 1); lump(B, at(-0.02, 0.98, -0.1), [0.42, 0.5, 0.42], 0.2, -0.35, 0.22, K, 2); lump(B, at(-0.06, 1.48, 0.08), [0.3, 0.31, 0.33], 0, 0.2, 0.2, K, 3);
  for (const s of [-1, 1]) { lump(B, at(-0.06 + s * 0.36, 1.46, -0.04), [0.22, 0.28, 0.05], s * 0.5, 0.1, 0.2, K, 4 + s); lump(B, at(s * 0.42, 0.16, 0.42), [0.18, 0.18, 0.36], s * 0.25, 0, 0.18, K, 8 + s); lump(B, at(s * 0.34, 0.92, 0.34), [0.13, 0.14, 0.36], s * 0.3, -0.5, 0.18, K, 12 + s); }
  let p = at(-0.06, 1.42, 0.36);
  for (const [dx, dy, dz, r] of [[-0.02, -0.06, 0.16, 0.13], [-0.03, 0.1, 0.17, 0.11], [-0.03, 0.22, 0.1, 0.095], [-0.01, 0.24, -0.02, 0.08], [0.04, 0.16, -0.12, 0.07], [0.05, 0.02, -0.12, 0.06]]) { const q: [number, number, number] = [p[0] + dx, p[1] + dy, p[2] + dz]; B.beam(p, q, r * 2, r * 2, K); p = q; }
  lump(B, at(-0.66, 0.3, 0.3), [0.26, 0.3, 0.3], 0.5, 0, 0.25, K, 21); lump(B, at(-0.74, 0.62, 0.42), [0.17, 0.18, 0.18], 0.5, 0, 0.2, K, 22); B.beam(at(-0.76, 0.58, 0.56), at(-0.84, 0.34, 0.74), 0.08, 0.08, K);
}

// ------------------------------------------------------------------------------------------------ the hall
function hall(kit: WorldKit, g: GroupKit): void {
  const c = kit.collision, CZ = G.core[3];
  // floor: pale speckled granite, dark dashes set across it
  const open = [[VX0 - 0.01, -120, VX1 + 0.01, VS + 0.3], [SX0 - 0.02, VS, SX1 + 0.02, G.voidZ], [HX1, HN, 60, CZ], [0, -120, VX0, HW], [0, -120, BX, BZ]];
  const F = g.fb('finestone');
  for (const r of carve([HX0, HN, 59, HS + 0.1], open)) F.flatPoly(rect(...r), FLOOR, STONE, 2);
  // a dark bed under all of it: between two slabs of floor one never looks down on the bright ground
  const n = vestibuleWallZ, D = g.b('dark'), bed = [[[E.west, n(E.west + 0.02) - 0.3], [38, n(38) - 0.3], [E.east, n(E.east - 0.02) - 0.3], [55, -111.2], [55, FZ0 - 0.03], [HX0 - 0.2, FZ0 - 0.03], [HX0 - 0.2, HW - 0.3], [E.west, HW - 0.3]], rect(HX0 - 0.2, FZ0 - 0.3, SX0 - 0.03, HS), rect(SX1 + 0.03, FZ0 - 0.3, 59, HS), rect(SX0 - 0.3, G.voidZ + 0.06, SX1 + 0.3, HS)] as V2[][];
  for (const p of bed) D.flatPoly(p, -0.02, U.BLACK, 1);
  for (const [x0, x1, [z0, z1]] of [[VX0 - 0.2, VX0 + 0.01, G.west], [VX1 - 0.01, VX1 + 0.2, G.east]] as [number, number, V2][]) F.flatPoly(rect(x0, z0, x1, z1), FLOOR + 0.002, STONE, 2);
  for (const [x0, x1] of [[SX0, RX0], [RX1, SX1]]) F.flatPoly(rect(x0, VS - 0.01, x1, FZ0), FLOOR + 0.002, STONE, 2);
  const free = (x: number, z: number, m = 0.9) => x > HX0 + m && x < (z > CZ + 0.3 ? 58 : HX1 - 0.5) - m && !open.some((o) => x > o[0] - m && x < o[2] + m && z > o[1] - 0.3 && z < o[3] + 0.3);
  for (let j = 0, z = HN + 0.8; z < HS - 0.4; j++, z += 1.55) for (let x = HX0 + 1.4 + (j % 2) * 1.7; x < 58; x += 3.4) if (free(x, z)) F.flatPoly(rect(x - 0.62, z - 0.1, x + 0.62, z + 0.1), FLOOR + 0.006, U.DARK, 1);
  // ceiling: slats running north–south on black, a long line of light in every eleventh gap
  const parts = carve([HX0, HN, HX1, HS], [[VX0 - 0.2, -120, VX1 + 0.2, VS + 0.3], [0, -120, VX0, HW], [0, -120, BX, BZ]]);
  for (const r of [...parts, [HX1, CZ, 59, HS] as const]) { ceiling(kit, rect(r[0], r[1], r[2], r[3]), DECK, U.BLACK); }
  const W = g.b('wood'), zAt = (x: number) => (x < BX ? BZ + 0.1 : x < VX0 - 0.2 ? HW + 0.02 : x < VX1 + 0.2 ? VS + 0.3 : x > HX1 ? CZ + 0.1 : HN + 0.1);
  for (let i = 0, x = HX0 + 0.12; x < 58.9; i++, x += 0.27) {
    const z0 = zAt(x), z1 = HS - 0.02;
    if (i % 11 === 5) { for (let z = z1 - 0.9; z > z0 + 0.94; z -= 1.9) g.light(x, SLATS + 0.03, z, 0.09, 0.03, 1.86); continue; }
    W.box(x, SLATS + 0.05, (z0 + z1) / 2, 0.055, 0.1, z1 - z0, 0, U.SLAT, 0.5);
  }
  kit.box('dark', (HX0 + 59) / 2, (SLATS + CAP) / 2, HS + 0.03, 59 - HX0, CAP - SLATS, 0.06, 0, U.BLACK);
  // walls: white over a joint and a granite skirting
  const skin = (a: V2, b: V2, ops: { at: number; w: number; h: number }[] = [], colTop = CAP) => wall(kit, a, b, { y0: 0, top: DECK, colTop, thick: 0.2, color: U.WHITE, openings: ops.map((o) => ({ ...o, kind: 'open' as const })) });
  const foot = (a: V2, b: V2, y = 0) => { kit.segBox('granite', a, b, y, y + 0.3, 0.05, U.SPECK, 0, 0, 0.5); kit.segBox('dark', a, b, 1.06, 1.075, 0.032, col('#8b8b87')); };
  kit.box('white', (BX + VX0 - 0.2) / 2, DECK / 2, HW - 0.04, VX0 - 0.2 - BX, DECK, 0.08, 0, U.WHITE, 0.5); foot([BX, HW + 0.02], [VX0 - 0.2, HW + 0.02]);
  skin([HX0, BZ - 0.1], [BX, BZ - 0.1]); foot([HX0, BZ + 0.02], [BX, BZ + 0.02]); skin([BX - 0.1, HW - 0.2], [BX - 0.1, BZ]); foot([BX + 0.02, HW], [BX + 0.02, BZ + 0.02]);
  skin([VX1 + 0.2, HN], [HX1 + 0.3, HN]); foot([VX1 + 0.2, HN + 0.12], [HX1, HN + 0.12]);
  // (the sides of the vestibule seen from the hall are white)
  for (const [x, [z0, z1], s] of [[VX0 - 0.2, G.west, -1], [VX1 + 0.2, G.east, 1]] as [number, V2, number][]) {
    for (const [a, b, y] of [[s < 0 ? HW : HN + 0.1, z0, 0], [z1, VS + 0.3, 0], [z0, z1, DOOR]]) if (b - a > 0.02) { kit.box('white', x + s * 0.015, (y + DECK) / 2, (a + b) / 2, 0.03, DECK - y, b - a, 0, U.WHITE, 0.5); if (!y) kit.box('granite', x + s * 0.03, 0.15, (a + b) / 2, 0.06, 0.3, b - a, 0, U.SPECK, 0.5); }
    const e = s < 0 ? SX0 - 0.24 : SX1 + 0.24, zo = VS + 0.3, x0 = Math.min(x - s * 0.1, e), x1 = Math.max(x - s * 0.1, e);
    kit.box('white', (x0 + x1) / 2, DECK / 2, zo + 0.015, x1 - x0, DECK, 0.03, 0, U.WHITE, 0.5); kit.box('granite', (x0 + x1) / 2, 0.15, zo + 0.03, x1 - x0, 0.3, 0.06, 0, U.SPECK, 0.5);
    block(kit, 'white', Math.min(e, e - s * 0.02), zo, Math.max(e, e - s * 0.02), FZ1 - 0.25, 0, DECK, U.WHITE, false);
  }
  // west: the grey double door, shut; everything behind this wall is solid up to the way to the exam centre
  const [x0z, x1z] = G.link.door, zb = G.link.z1;
  c.addPolygon(rect(20, G.up.leg, HX0, zb), CAP, 'concrete', 'wall'); kit.box('white', HX0 - 0.1, DECK / 2, (G.up.leg + zb) / 2, 0.2, DECK, zb - G.up.leg, 0, U.WHITE, 0.5);
  for (const [p, q] of [[BZ, x0z], [x1z, zb]]) foot([HX0 + 0.02, p], [HX0 + 0.02, q]);
  shutDoor(g, [HX0, (x0z + x1z) / 2], [1, 0], 0, x1z - x0z - 0.2, col('#68717a'), 2.35);
  // columns: granite foot, oak boards with black joints, clusters of raised diamonds on two sides
  for (const [x, z] of G_COLS) column(kit, g, x, z);
}
/** hall columns: a row along the track on the lines of the court's columns, two north of it */
export const G_COLS: V2[] = [[25.4, HS - 0.75], [33.67, HS - 0.75], [42.33, HS - 0.75], [50.6, HS - 0.75], [28.6, -99.6], [48.9, -98.9]];
function column(kit: WorldKit, g: GroupKit, x: number, z: number): void {
  const h = 0.56, J = col('#241a14'), y1 = DECK;
  kit.box('granite', x, 0.16, z, 2 * h + 0.06, 0.32, 2 * h + 0.06, 0, U.SPECK, 0.5); kit.box('wood', x, (0.32 + y1) / 2, z, 2 * h, y1 - 0.32, 2 * h, 0, U.OAK, 0.5);
  kit.collision.addPolygon(rect(x - h - 0.03, z - h - 0.03, x + h + 0.03, z + h + 0.03), SOFFIT, 'wood', 'column');
  for (const y of [1.0, 2.3]) kit.box('dark', x, y, z, 2 * h + 0.008, 0.035, 2 * h + 0.008, 0, J);
  for (const [nx, nz] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as V2[]) {
    const B = g.b('wood'), fx = x + nx * h, fz = z + nz * h;
    g.box('dark', fx, (0.32 + y1) / 2, fz, nx ? 0.01 : 0.06, y1 - 0.32, nx ? 0.06 : 0.01, 0, J);
    for (const s of [-1, 1]) for (let i = 0; i < 11; i++) {
      const a = hash2(i + x * 3, s + z), u = s * (0.1 + 0.38 * ((i * 0.37 + a * 0.3) % 1)), v = 1.25 + 0.95 * ((i * 0.61 + a * 0.2) % 1), r = 0.03 + 0.045 * hash2(i, x + s);
      diamond(B, V3(fx - nz * u, v, fz + nx * u), [nx, nz], r, 0.025, U.OAK_LT);
    }
  }
}

// ------------------------------------------------------------------------------------------------ counters
function counters(kit: WorldKit, g: GroupKit, signs: SignUVs): void {
  const x = HX1, back = G.core[0] - 0.1, z0 = HN + 0.1, z1 = G.core[3] - 0.1, n = 8, p = (z1 - z0) / n, HD = 2.24, GL = 1.78;
  kit.collision.addPolygon(rect(x - 0.06, z0, back, z1), CAP, 'wood', 'wall');
  const bx = (key: 'wood' | 'granite' | 'dark' | 'glass' | 'metal', xa: number, xb: number, y0: number, y1: number, za: number, zb: number, c: THREE.Color) => g.box(key, (xa + xb) / 2, (y0 + y1) / 2, (za + zb) / 2, xb - xa, y1 - y0, zb - za, 0, c, 0.5);
  bx('granite', x, x + 0.3, 0, 0.3, z0, z1, U.SPECK); bx('wood', x - 0.05, x + 0.3, 0.3, 1.06, z0, z1, U.OAK); bx('dark', x - 0.06, x + 0.75, 1.06, 1.1, z0, z1, U.BLACK);
  bx('wood', x + 0.06, x + 0.8, HD, DECK, z0, z1, U.OAK);
  for (let i = 0; i <= n; i++) { const z = z0 + i * p, a = Math.max(z0, z - 0.19), b = Math.min(z1, z + 0.19); bx('wood', x + 0.02, x + 0.8, 1.1, HD, a, b, U.OAK_LT); }
  for (let i = 0; i < n; i++) {
    const a = z0 + i * p + 0.19, b = a + p - 0.38, m = (a + b) / 2, back2 = x + 0.62;
    bx('wood', back2, back2 + 0.06, GL, HD, a, b, U.OAK); bx('dark', back2 - 0.01, back2 + 0.02, 1.92, 2.1, m - 0.2, m + 0.2, U.BLACK);
    bx('glass', back2 + 0.02, back2 + 0.06, 1.1, GL, a + 0.06, b - 0.06, col('#2c353b')); for (const q of [a + 0.03, b - 0.03]) bx('wood', back2, back2 + 0.08, 1.1, GL, q - 0.03, q + 0.03, U.OAK);
    for (let y = 1.26; y < GL - 0.03; y += 0.16) bx('metal', back2 + 0.012, back2 + 0.02, y, y + 0.012, a + 0.07, b - 0.07, col('#9aa3a6'));
    // (counter 1 stands at the north end)
    kit.signQuad(signs.admission[i], x - 0.1, 2.4, m, 0.98, 0.23, -1, 0, false); bx('dark', x - 0.096, x - 0.07, 2.28, 2.52, m - 0.5, m + 0.5, col('#1e2a52'));
    for (const q of [m - 0.42, m + 0.42]) g.b('metal').beam(V3(x - 0.085, 2.52, q), V3(x - 0.085, SLATS + 0.06, q), 0.008, 0.008, C.steelLight);
  }
}

// ------------------------------------------------------------------------------------------------ loose fittings
/** A row of `n` linked black chairs on chrome legs at height 0, the sitters looking towards +x. */
function chairRow(kit: WorldKit, g: GroupKit, x: number, z: number, n: number): void {
  const L = n * 0.6, S = col('#1d1f22'), K = col('#b6bbc0');
  g.box('metal', x, 0.38, z, 0.06, 0.05, L - 0.1, 0, K);
  for (let i = 0; i < n; i++) { const q = z - L / 2 + (i + 0.5) * 0.6; g.box('dark', x + 0.02, 0.44, q, 0.46, 0.035, 0.54, 0, S); g.box('dark', x - 0.25, 0.74, q, 0.035, 0.52, 0.54, 0, S); }
  for (let i = 0; i <= n; i++) { const q = z - L / 2 + i * 0.6; g.box('metal', x, 0.64, q, 0.4, 0.03, 0.045, 0, K); g.box('metal', x, 0.51, q, 0.04, 0.26, 0.03, 0, K); }
  for (const s of [-1, 1]) { const q = z + s * (L / 2 - 0.3); g.box('metal', x, 0.2, q, 0.05, 0.36, 0.05, 0, K); g.box('metal', x, 0.04, q, 0.6, 0.04, 0.05, 0, K); }
  kit.collision.addPolygon(rect(x - 0.3, z - L / 2, x + 0.28, z + L / 2), 0.95, 'metal', 'prop');
}
function fittings(kit: WorldKit, g: GroupKit): void {
  const c = kit.collision;
  for (const x of [49.0, 50.3]) chairRow(kit, g, x, -101.6, 3);
  for (const x of [45.9, 47.5]) chairRow(kit, g, x, -94.9, 4);
  // oak racks of pigeonholes and a maroon board on the north wall
  const z = HN + 0.1, O = C.oak, rx0 = 47.5, w = 2.4, dp = 0.42;
  for (let i = 0; i <= 4; i++) g.box('wood', rx0 + (w * i) / 4, 1.15, z + dp / 2, 0.035, 2.3, dp, 0, O, 0.5);
  for (const y of [0.05, 0.55, 1.0, 1.45, 1.9, 2.28]) g.box('wood', rx0 + w / 2, y, z + dp / 2, w, 0.035, dp, 0, O, 0.5);
  g.box('wood', rx0 + w / 2, 1.15, z + 0.02, w, 2.3, 0.02, 0, C.oakDark, 0.5); g.box('wood', rx0 + w / 2, 0.3, z + dp - 0.01, w, 0.46, 0.02, 0, O, 0.5);
  for (let i = 0; i < 7; i++) { const a = hash2(i, 4.1), b = hash2(i, 9.4); g.box('paint', rx0 + 0.3 + (i % 4) * 0.6, [0.66, 1.11, 1.56][i % 3], z + 0.22, 0.3 + a * 0.12, 0.16 + b * 0.1, 0.26, 0, [col('#c9c4b4'), col('#6b2b2b'), col('#2b3a6b')][i % 3]); }
  c.addPolygon(rect(rx0, z, rx0 + w, z + dp), 2.3, 'wood', 'prop');
  g.box('wood', 51.2, 1.55, z + 0.03, 1.5, 1.15, 0.05, 0, O, 0.5); g.box('paint', 51.2, 1.55, z + 0.06, 1.38, 1.03, 0.02, 0, col('#5f1a24')); for (const [dx, dy, a] of [[-0.4, 0.2, 0.24], [0.05, 0.1, 0.3], [0.42, -0.12, 0.22], [-0.15, -0.28, 0.2]]) g.box('paint', 51.2 + dx, 1.55 + dy, z + 0.075, a, a * 1.35, 0.01, 0, col('#e9e6dc'));
  // folding boards along the track, a red bin, a hose cabinet
  for (const [x, r] of [[27.6, 0.1], [30.2, -0.12], [36.2, 0.05], [39.4, 0.2], [45.2, -0.08]]) folding(kit, g, x, HS - 0.7, r);
  g.b('paint').cylinder(51.7, 0.03, HS - 0.5, 0.2, 0.62, 12, col('#b3222a')); g.b('dark').cylinder(51.7, 0.65, HS - 0.5, 0.21, 0.06, 12, col('#7d151b')); c.addCircle(51.7, HS - 0.5, 0.22, 0.7, 'metal', 'prop');
}
/** White A-board. */
function folding(kit: WorldKit, g: GroupKit, x: number, z: number, r: number): void {
  const B = g.b('paint'), s = Math.sin(r), k = Math.cos(r), P = (u: number, y: number, d: number) => V3(x + u * k + d * s, y, z - u * s + d * k), W = col('#eceae4');
  for (const e of [1, -1]) for (const q of [-0.3, -0.1, 0.1, 0.3]) B.beam(P(q, 0.04, e * 0.24), P(q, 0.68, 0.02 * e), 0.2, 0.025, W);
  for (const e of [1, -1]) { B.beam(P(-0.16, 0.38, e * 0.148), P(-0.16, 0.5, e * 0.108), 0.16, 0.012, col('#c94f2c')); B.beam(P(0.12, 0.42, e * 0.136), P(0.12, 0.5, e * 0.108), 0.3, 0.012, col('#39405a')); B.beam(P(0.02, 0.2, e * 0.205), P(0.02, 0.24, e * 0.19), 0.5, 0.012, col('#c94f2c')); }
  kit.collision.addPolygon(segPoly([x - 0.38 * k, z + 0.38 * s], [x + 0.38 * k, z - 0.38 * s], 0.4), 0.7, 'wood', 'prop');
}
