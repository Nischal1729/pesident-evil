import * as THREE from 'three';
import { BayWall, parapetFace, roofPiece, type ShellCtx, type Zone } from './bayfacade';
import { col, type DetailKey, type WorldKit } from './kit';
import { HOSTEL, hostelArc, type FacadeStyle, type V2 } from './layout';
import { hash2 } from './geom';
import type { SignUVs } from './signs';
import { foliageMaterial, frondShrubGeometry } from './vegetation/shrubs';

/**
 * PES Boys Hostel: the white five-storey bars either side of a quarter-round corner, with the mess in front of it.
 * Everything visible from the yard is measured: two frames of the March 2026 tour (10:53.6 and 10:57, taken from GJB's
 * rear block) were fitted against the OSM corners (0.6 px mean error), which gives storeys of 3.085 m over a 5.15 m
 * ground floor, window pairs 4.9 m apart, the arcs round (36.7, 85.5) and the mess's canopy. The porch at the north end
 * and the west face are from the March 2024 walk (19:56–20:08), the round stair tower at the back from the 2021 hostel tour.
 */
const H = HOSTEL, FH = H.fh, F1 = H.f1, PAR = H.par, C = H.c, SEED = 77;
const DY = F1 - 2 * FH; // shader storeys: level 1 of the building is line 2 of the style
const K = {
  white: col('#e9e7e2'), frame: col('#f4f3ef'), shade: col('#d3d1cb'), navy: col('#4c5359'), navyDark: col('#3c4349'), rail: col('#6f7173'), dark: col('#15181b'), glass: col('#1b2429'), alu: col('#6a7278'),
  sheet: col('#f0f0ee'), floor: col('#6d716f'), step: col('#4b4e50'), cab: col('#b9b7ab'), brick: col('#8a5043'), terra: col('#a65b47'), red: col('#74483c'), pipe: col('#c9c8c2'),
  /** undersides and columns in the shade of the galleries: bright paint, the light there is only what bounces off the terrace */
  soffit: col('#e9e7e2').multiplyScalar(1.75), inner: col('#e9e7e2').multiplyScalar(1.5),
};
const ROWS: Zone[] = [0, 1, 2, 3].map((k) => ({ y0: F1 + k * FH + 0.93, y1: F1 + k * FH + 2.13 }));

/** Bushy areca palm in a terracotta pot, about 1.7 m tall (instanced fronds): `s` 0.16 … 0.26 as in the first plan. */
export function areca(kit: WorldKit, x: number, y: number, z: number, s = 0.22): void {
  const g = kit.buf('stone', x, z), c = col('#7c4636'), k = s / 0.22, h = hash2(x * 7.7, z * 3.3);
  g.cylinder(x, y, z, 0.19, 0.34, 10, c); g.cylinder(x, y + 0.34, z, 0.22, 0.06, 10, c);
  const set = kit.instSet('cycad', () => ({ geo: frondShrubGeometry(), mat: foliageMaterial('shrub'), cast: false, colored: true }));
  for (let i = 0; i < 3; i++) { const a = h * 6 + i * 2.1, t = 0.8 + ((h * 7 + i * 0.37) % 1) * 0.45; kit.addInst(set, new THREE.Vector3(x + Math.cos(a) * 0.07, y + 0.36 + i * 0.16 * k, z + Math.sin(a) * 0.07), a, new THREE.Vector3((1.35 - i * 0.2) * k, (1.35 + i * 0.32) * k, (1.35 - i * 0.2) * k), new THREE.Color(1.05 * t, 1.12 * t, 0.62 * t)); }
}

export function buildHostel(ctx: ShellCtx, signs: SignUVs): void {
  const { kit } = ctx, fac = { floorH: FH, top: 60, seed: SEED, dy: DY };
  const wall = (a: V2, b: V2, style: FacadeStyle = 'hWhite') => new BayWall(ctx, a, b, style, fac);
  /** Same wall with the shader's storey line moved so that its windows sit on a sill at `y0` (ground floor). */
  const low = (a: V2, b: V2, y0: number) => new BayWall(ctx, a, b, 'hWhite', { ...fac, dy: y0 - 0.93 });
  const box = (k: DetailKey, p: V2, y0: number, y1: number, w: number, d: number, rot: number, c: THREE.Color) => kit.box(k, p[0], (y0 + y1) / 2, p[1], w, y1 - y0, d, rot, c, 0.5);
  /** Two sliders in one raised frame. */
  const PW = 1.1175, PG = 0.1175;
  const strips = (uc: number[]): [number, number][] => uc.slice().sort((a, b) => a - b).flatMap((u) => [[u - PW, u - PG], [u + PG, u + PW]] as [number, number][]);
  const frame = (w: BayWall, a: number, b: number, z: Zone) => {
    const t = 0.1, o = 0.02, u = (a + b) / 2;
    w.box('white', u, o, z.y0 - t - 0.04, z.y0, b - a + 0.3, 0.1, K.frame);
    w.box('white', u, o, z.y1, z.y1 + t * 0.7, b - a + 0.16, 0.05, K.frame);
    for (const e of [a - t * 0.4, b + t * 0.4]) w.box('white', e, o, z.y0, z.y1, t * 0.8, 0.05, K.frame);
  };
  /** White wall with window pairs at `uc` on the given rows; `rows` = zone list. */
  const pairs = (w: BayWall, u0: number, u1: number, y0: number, y1: number, uc: number[], rows: Zone[] = ROWS) => {
    const st = strips(uc);
    w.field(u0, u1, y0, y1, st, rows);
    for (const [a, b] of st) for (const z of rows) w.strip(a, b, z, 0.3, null);
    for (const u of uc) for (const z of rows) frame(w, u - PW, u + PW, z);
  };
  const cope = (w: BayWall, u0 = 0, u1 = w.len) => { w.box('white', (u0 + u1) / 2, -0.06, PAR - 0.02, PAR + 0.08, u1 - u0 + 0.12, 0.34, K.frame); parapetFace(ctx, w.at(u1, -0.22), w.at(u0, -0.22), H.top, PAR, SEED); };
  const joint = (w: BayWall, u0: number, u1: number, y = 7.5) => w.box('plaster', (u0 + u1) / 2, 0.004, y, y + 0.03, u1 - u0, 0.02, K.shade);
  /** Rail of four thin bars on posts along a polyline. */
  const rail = (pts: V2[], y: number, h = 1.0, post = 1, bars = 4, c = K.rail) => {
    const g = kit.buf('metal', pts[0][0], pts[0][1]);
    for (let i = 0; i < pts.length; i++) {
      if (i % post === 0 || i === pts.length - 1) g.beam([pts[i][0], y - 0.25, pts[i][1]], [pts[i][0], y + h, pts[i][1]], 0.05, 0.05, c);
      if (i) for (let k = 1; k <= bars; k++) { const q = y + (h * k) / bars; g.beam([pts[i - 1][0], q, pts[i - 1][1]], [pts[i][0], q, pts[i][1]], k === bars ? 0.05 : 0.022, k === bars ? 0.05 : 0.022, c); }
    }
  };
  /** Segmental balcony on a wall: thin white slab, light rail. */
  const balcony = (w: BayWall, u: number, y: number, half = 2.3, dep = 1.15) => {
    const n = 8, arc = Array.from({ length: n + 1 }, (_, i) => { const t = -1 + (2 * i) / n; return w.at(u + t * half, 0.02 + dep * Math.sqrt(Math.max(0, 1 - t * t * 0.94))); }), g = kit.buf('white', arc[0][0], arc[0][1]);
    const poly = [w.at(u - half, 0), ...arc, w.at(u + half, 0)];
    g.flatPoly(poly, y, K.shade, 0.5); g.flatPoly(poly, y - 0.32, K.shade, 0.5, true);
    for (let i = 0; i < n; i++) g.wallQuad(arc[i], arc[i + 1], y - 0.32, y + 0.12, K.white, 0.5, true);
    rail([w.at(u - half, 0.05), ...arc, w.at(u + half, 0.05)], y + 0.12, 0.92, 2);
  };

  // ---------------------------------------------------------------- north bar
  const [A, Aw, Bw] = H.north, J1 = H.j1, J2 = H.j2, Ov = H.overhang; // NE corner, NW corner, SW corner; drum joints
  const ne = wall(J1, A), nw = wall(Aw, Bw), end = wall(A, Aw), y3 = F1 + 2 * FH - 0.72; // y3 = underside of the overhang (levels 3 and 4)
  const eu = [2.64, 7.53, 12.45, 17.36].map((u) => ne.len - u);
  pairs(ne, 0, ne.len, 4.5, PAR, eu); joint(ne, 0, ne.len);
  balcony(ne, eu[1], F1 + 2 * FH + 0.03); balcony(ne, eu[2], F1 + FH + 0.03);
  ne.pipe(ne.len - 4.41, 5.9, PAR);
  {
    const wu = [2.4, 7.3, 12.2, 17.1, 22].filter((u) => u < nw.len - 1.5);
    pairs(nw, 0, nw.len, 4.5, PAR, wu); joint(nw, 0, nw.len, 4.62); joint(nw, 0, nw.len, F1 + 2 * FH - 0.7);
    // ground floor behind the porch: shutter, small paired windows
    nw.plain(7.0, 10.6, 0, 4.5); pairs(low(Aw, Bw, 1.3), 10.6, nw.len, 0, 4.5, [12.2, 17.1, 22], [{ y0: 1.3, y1: 2.5 }]);
    nw.box('paint', 8.6, 0.03, 0.04, 2.3, 2.1, 0.05, col('#5d6468')); for (let k = 0; k < 15; k++) nw.box('paint', 8.6, 0.065, 0.12 + k * 0.145, 0.17 + k * 0.145, 2.06, 0.02, col('#6d7478')); nw.box('metal', 8.6, 0.12, 2.3, 2.62, 2.3, 0.26, K.pipe); // shutter with its roller box
    nw.pipe(9.9, 0, PAR);
  }
  // end face: two tall windows under the overhang, the porch below
  const tall = (w: BayWall, u: number, y0: number, y1: number, half = 0.78) => { w.box('glass', u, 0.02, y0, y1, half * 2, 0.05, K.glass); w.box('white', u, 0.05, y0, y1, 0.06, 0.05, K.frame); frame(w, u - half, u + half, { y0, y1 }); };
  end.plain(0, end.len, 4.5, y3); tall(end, 4.4, 5.25, 7.25); tall(end, 4.4, 8.45, 10.3); // (u counts west from the NE corner)
  { // overhanging end of the top two storeys
    const oe = wall(A, Ov[0]), on = wall(Ov[0], Ov[1]), ow = wall(Ov[1], Aw), r = ROWS.slice(2);
    const one: [number, number][] = [[1.24, 2.23]];
    for (const w of [oe, ow]) { w.field(0, w.len, y3, PAR, one, r); for (const z of r) { w.strip(1.24, 2.23, z, 0.3, null); frame(w, 1.24, 2.23, z); } cope(w); }
    on.plain(0, on.len, y3, PAR); for (const y of [F1 + 2 * FH + 0.15, F1 + 3 * FH + 0.15]) tall(on, 4.4, y, y + 1.95); cope(on);
    kit.buf('white', A[0], A[1]).flatPoly([A, Ov[0], Ov[1], Aw], y3, K.soffit, 0.5, true);
  }

  // ---------------------------------------------------------------- porch: blade columns, stair, raised hostel entrance
  {
    const P = (u: number, d: number): V2 => end.at(u, -d); // u west of the NE corner (−3.3 = the blue wing's end), d into the building
    const G = 1.5, dS = 2.4, dL = 5.2, DP = 7.6;
    for (const u of [-3.1, 0.2, 5.55, end.len - 0.3]) for (const d of [0.55, 6.6]) {
      if (u < 0 && d > 1) continue;
      box('white', P(u, d), 0, 4.6, 0.42, 1.1, end.rot, K.white); kit.collision.addPolygon([P(u - 0.21, d - 0.55), P(u + 0.21, d - 0.55), P(u + 0.21, d + 0.55), P(u - 0.21, d + 0.55)], 4.6, 'concrete', 'column');
    }
    // white lintel over the end plane, running on to the blue wing's corner; ceiling
    const lint = wall(P(-3.35, 0), P(0, 0)); lint.plain(0, lint.len, 4.5, 6.05); box('white', P(-1.7, 0.25), 6.0, 6.08, 3.4, 0.6, end.rot, K.frame);
    kit.buf('white', A[0], A[1]).flatPoly([P(-3.3, 0), P(end.len, 0), P(end.len, 7), P(-3.3, 7)], 4.5, K.soffit, 0.5, true);
    for (const d of [2.4, 4.8]) box('white', P(3, d), 4.1, 4.5, end.len + 3, 0.35, end.rot, K.inner);
    const q = P(-1.15, -0.03); kit.signQuad(signs.west.boysHostel, q[0], 5.33, q[1], 2.95, 1.15, end.n[0], end.n[1], true);
    // apron, stair (nine granite risers), landing
    const n = 9, flight = (d: number) => P(4.2, d);
    kit.buf('polished', A[0], A[1]).flatPoly([P(-3.3, -1.2), P(end.len, -1.2), P(end.len, dS), P(-3.3, dS)], 0.16, K.floor, 0.5);
    box('granite', P(end.len / 2 - 1.65, -1.2), 0, 0.16, end.len + 3.3, 0.12, end.rot, K.step);
    for (let i = 0; i < n; i++) { const y = 0.16 + ((G - 0.16) * (i + 1)) / n, d = dS + ((dL - dS) * i) / n; box('polished', flight(d + (dL - d) / 2 + 0.02), 0, y, 4.6, dL - d + 0.04, end.rot, i % 2 ? K.step : K.floor); }
    kit.collision.addRamp([P(1.9, dS), P(6.5, dS), P(6.5, dL), P(1.9, dL)], P(4.2, dS), P(4.2, dL), 0.16, G, 'concrete', 'hostel:stair');
    kit.collision.addPolygon([P(-3.3, -1.2), P(end.len, -1.2), P(end.len, dS), P(-3.3, dS)], 0.16, 'concrete', 'hostel:apron');
    for (const [a, b] of [[-3.3, 1.9], [6.5, end.len]]) { const pl = [P(a, dS), P(b, dS), P(b, DP), P(a, DP)]; kit.collision.addPolygon(pl, G, 'concrete', 'hostel:floor'); box('white', P((a + b) / 2, dS + (DP - dS) / 2), 0, G - 0.03, b - a, DP - dS, end.rot, K.white); }
    kit.collision.addPolygon([P(1.9, dL), P(6.5, dL), P(6.5, DP), P(1.9, DP)], G, 'concrete', 'hostel:floor');
    kit.buf('polished', A[0], A[1]).flatPoly([P(-3.3, dS), P(1.9, dS), P(1.9, DP), P(-3.3, DP)], G, K.floor, 0.5); kit.buf('polished', A[0], A[1]).flatPoly([P(1.9, dL), P(end.len, dL), P(end.len, DP), P(1.9, DP)], G, K.floor, 0.5); kit.buf('polished', A[0], A[1]).flatPoly([P(6.5, dS), P(end.len, dS), P(end.len, dL), P(6.5, dL)], G, K.floor, 0.5);
    for (const [a, b] of [[P(1.9, dS), P(1.9, dL)], [P(6.5, dS), P(6.5, dL)]]) { const g = kit.buf('metal', a[0], a[1]); for (const h of [0.5, 0.95]) g.beam([a[0], 0.16 + h, a[1]], [b[0], G + h, b[1]], 0.045, 0.045, K.pipe); for (const t of [0, 0.5, 1]) { const x = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t, y = 0.16 + (G - 0.16) * t; g.beam([x, y, z], [x, y + 0.95, z], 0.045, 0.045, K.pipe); } }
    rail([P(1.85, dS + 0.05), P(-3.2, dS + 0.05)], G, 0.95, 1, 4, K.pipe); rail([P(6.55, dS + 0.05), P(end.len - 0.05, dS + 0.05), P(end.len - 0.05, DP)], G, 0.95, 1, 4, K.pipe);
    for (const [a, b] of [[P(1.9, dS), P(-3.3, dS)], [P(6.5, dS), P(end.len, dS)], [P(end.len, dS), P(end.len, DP)]] as [V2, V2][]) kit.collision.addSegment(a, b, 0.12, 0.95, 'metal', 'railing', G);
    // entrance front: dark framed glazing with a double door, the reception desk behind the west window
    const front = new BayWall(ctx, P(-3.3, DP - 0.4), P(end.len, DP - 0.4), 'hWhite', fac); front.plain(0, front.len, G, 4.5);
    for (const [u, w] of [[1.7, 2.6], [end.len + 0.9, 3.6]]) { front.box('glass', u, 0.05, G + 0.9, 4.0, w, 0.06, K.glass); for (let k = 0; k <= 4; k++) front.box('dark', u - w / 2 + (w * k) / 4, 0.1, G + 0.9, 4.0, 0.05, 0.05, K.dark); }
    front.box('glass', 7.4, 0.05, G, 4.0, 4.6, 0.06, K.glass); for (let k = 0; k <= 4; k++) front.box('dark', 5.1 + 1.15 * k, 0.1, G, 4.0, 0.07, 0.07, K.dark); front.box('dark', 7.4, 0.1, G + 2.2, G + 2.32, 4.6, 0.07, K.dark);
    const pd = P(end.len - 2.2, 4.0); box('wood', pd, G, G + 0.8, 1.6, 0.7, end.rot, col('#6b3a26')); kit.collision.addPolygon([P(end.len - 3, 3.65), P(end.len - 1.4, 3.65), P(end.len - 1.4, 4.35), P(end.len - 3, 4.35)], 0.8, 'wood', 'prop', G);
  }

  // ---------------------------------------------------------------- east bar
  const [E0, Es, Ew] = H.east, en = wall(E0, J2), ee = wall(Es, E0), es = wall(Ew, Es);
  pairs(en, 0, en.len, 4.6, PAR, [5.14, 10.0, 14.85, 19.68]); joint(en, 0, en.len); balcony(en, 10.0, F1 + 2 * FH + 0.03); balcony(en, 14.85, F1 + FH + 0.03);
  for (const z of ROWS) { en.box('glass', 0.95, 0.02, z.y0, z.y1, 1.0, 0.05, K.glass); frame(en, 0.45, 1.45, z); }
  { const e0 = low(J2, E0, 1.4); e0.plain(0, en.len, 0, 4.6); e0.box('paint', en.len - 1.6, 0.03, 0.04, 2.15, 1.0, 0.05, col('#5b6a74')); e0.box('metal', en.len - 1.6, 0.05, 2.15, 2.22, 1.12, 0.08, K.pipe); e0.box('metal', en.len - 1.24, 0.08, 1.0, 1.12, 0.03, 0.05, K.dark); e0.vent(en.len - 4.4, en.len - 3.2, 2.3, 0.5); }
  pairs(low(Es, E0, 1.4), 0, ee.len, 0, 4.6, [2.0, ee.len - 2.0], [{ y0: 1.4, y1: 2.6 }]); ee.pipe(ee.len / 2, 0, F1 + FH - 0.4); pairs(ee, 0, ee.len, 4.6, PAR, [ee.len / 2], ROWS); for (const k of [1, 2, 3]) balcony(ee, ee.len / 2, F1 + k * FH + 0.03, 2.2, 2.0);
  pairs(es, 0, es.len, 4.6, PAR, [3.2, 8.1, 13.0, 17.9, 22.8]); joint(es, 0, es.len);
  pairs(low(Ew, Es, 1.4), 0, es.len, 0, 4.6, [3.2, 8.1, 13.0, 17.9, 22.8], [{ y0: 1.4, y1: 2.6 }]);
  for (const u of [5.6, 15.4]) es.pipe(u, 0, PAR);

  // ---------------------------------------------------------------- the round corner: galleries between the two bars
  {
    const D = H.drum, bk = H.recess; // bk: E bar line → chamfer → N bar line
    const g = (x: V2) => kit.buf('white', x[0], x[1]);
    const inset = (p: V2, k: number): V2 => { const dx = C[0] - p[0], dz = C[1] - p[1], l = Math.hypot(dx, dz); return [p[0] + (dx / l) * k, p[1] + (dz / l) * k]; };
    const ring = (pts: V2[], y0: number, y1: number, c: THREE.Color, cap = true) => {
      for (let i = 0; i < pts.length - 1; i++) { g(pts[i]).wallQuad(pts[i + 1], pts[i], y0, y1, c, 0.5); if (cap) { const a = inset(pts[i], 0.22), b = inset(pts[i + 1], 0.22); g(a).flatPoly([pts[i], pts[i + 1], b, a], y1, K.frame, 0.5); g(a).wallQuad(a, b, y0, y1, K.shade, 0.5); } }
    };
    // roof fascia, two full-width galleries, the lower one on columns
    ring(D, 16.9, PAR, K.white); kit.buf('white', C[0], C[1]).flatPoly([...D, ...bk], 16.9, K.soffit, 0.5, true);
    for (const [y0, y1, fl] of [[13.88, 14.6, 14.4], [10.76, 11.42, 11.3]]) {
      ring(D, y0, y1, K.white);
      kit.buf('white', C[0], C[1]).flatPoly([...D, ...bk], y0, K.soffit, 0.5, true); kit.buf('concrete', C[0], C[1]).flatPoly([...D, ...bk], fl, K.shade, 0.5);
      rail(D.map((p) => inset(p, 0.1)), y1, 0.95, 1);
    }
    const lo = hostelArc(11.7, 5, 87, 9);
    ring(lo, 7.62, 8.25, K.white); kit.buf('white', C[0], C[1]).flatPoly([...lo, bk[1], bk[2]], 7.62, K.soffit, 0.5, true); kit.buf('concrete', C[0], C[1]).flatPoly([...lo, bk[1], bk[2]], 8.2, K.shade, 0.5);
    rail(lo.map((p) => inset(p, 0.1)), 8.25, 0.95, 1);
    for (const a of [27, 63]) { const p = hostelArc(11.45, a, a, 0)[0]; g(p).cylinder(p[0], 5.3, p[1], 0.36, 5.5, 14, K.inner, false); }
    // back wall of the galleries: the two bar lines run on, a chamfer between them
    for (let i = 0; i < bk.length - 1; i++) {
      const w = wall(bk[i], bk[i + 1]), n = i === 1 ? 4 : 2, W = 1.15, wins: [number, number][] = Array.from({ length: n }, (_, k) => { const u = (w.len * (k + 0.5)) / n; return [u - W / 2, u + W / 2]; });
      w.field(0, w.len, 5.3, 16.95, wins, ROWS); for (const [a, b] of wins) for (const z of ROWS) w.strip(a, b, z, 0.12, null);
      if (i === 1) for (const y of [5.2, 8.2, 11.3, 14.4]) for (const u of [w.len * 0.33, w.len * 0.72]) { w.box('dark', u, 0.03, y, y + 2.2, 1.1, 0.06, K.dark); }
    }
    // the two upper galleries are narrow walkways (2026): a wall with a window pair to every room stands right behind the rail
    { const n = 8, L0 = D.map((p) => inset(p, 1.5)), pts = Array.from({ length: n + 1 }, (_, i): V2 => { const f = (i / n) * (L0.length - 1), k = Math.min(L0.length - 2, Math.floor(f)), t = f - k; return [L0[k][0] + (L0[k + 1][0] - L0[k][0]) * t, L0[k][1] + (L0[k + 1][1] - L0[k][1]) * t]; });
      for (let i = 0; i < n; i++) {
        const w = wall(pts[i + 1], pts[i]), m = w.len / 2, wins: [number, number][] = [[m - 0.95, m - 0.1], [m + 0.1, m + 0.95]], rows = ROWS.slice(2).map((z) => ({ y0: z.y0 - 0.1, y1: z.y1 }));
        w.field(0, w.len, 11.3, 16.95, wins, rows); for (const [a, b] of wins) for (const z of rows) w.strip(a, b, z, 0.1, null);
      } }
    for (const u of [0.36, 0.7]) { const a = bk[1], b = bk[2], p: V2 = [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u]; box('white', p, 5.3, 16.9, 0.5, 0.3, Math.atan2(-(b[1] - a[1]), b[0] - a[0]), K.inner); }
  }

  // ---------------------------------------------------------------- back: diagonal wall and the round stair tower with terracotta grilles
  {
    const dg = wall(Bw, Ew), T = H.tower, r = H.towerR, top = 21.2, n = 28;
    pairs(dg, 0, dg.len, 4.6, PAR, [3.0, dg.len - 3.2]); dg.plain(0, dg.len, 0, 4.6);
    const at = (a: number, R = r): V2 => [T[0] + Math.sin(a) * R, T[1] - Math.cos(a) * R], a0 = Math.PI * 0.72, a1 = Math.PI * 1.73;
    const g = kit.buf('white', T[0], T[1]), j = kit.buf('plaster', T[0], T[1]), d = kit.buf('dark', T[0], T[1]);
    for (let i = 0; i < n; i++) {
      const p = at((i * 2 * Math.PI) / n), q = at(((i + 1) * 2 * Math.PI) / n), am = ((i + 0.5) * 2 * Math.PI) / n;
      const back = am > a0 && am < a1; g.wallQuad(q, p, back ? 0 : H.top, top, K.white, 0.5);
      if (!back) continue;
      const P = at((i * 2 * Math.PI) / n, r + 0.03), Q = at(((i + 1) * 2 * Math.PI) / n, r + 0.03), mid = Math.abs(am - Math.PI * 1.18) < 0.12, step = am > Math.PI * 1.32;
      for (let f = 0; f < 6; f++) { // jali bands; on the flight side they climb with the stair
        const y0 = 1.0 + f * FH + (step ? ((am - Math.PI * 1.32) / (Math.PI * 0.4)) * 1.5 - 0.4 : 0), y1 = y0 + 1.75;
        if (y1 > top - 0.8) continue;
        (mid ? d : j).wallQuad(Q, P, y0, y1, mid ? K.glass : K.brick, 0.5);
        if (!mid) for (let k = 1; k < 7; k++) j.wallQuad(at(((i + 1) * 2 * Math.PI) / n, r + 0.045), at((i * 2 * Math.PI) / n, r + 0.045), y0 + (1.75 * k) / 7 - 0.02, y0 + (1.75 * k) / 7 + 0.02, K.red, 0.5);
      }
    }
    roofPiece(ctx, Array.from({ length: n }, (_, i) => at((i * 2 * Math.PI) / n)), top - 0.5, SEED + 4);
    box('white', [T[0] + 1.2, T[1] - 0.6], top - 0.5, top + 1.9, 4.6, 3.4, -0.7, K.white); box('metal', [T[0] - 3.4, T[1] - 4.2], top + 0.2, top + 0.3, 2.6, 2.2, 0, K.pipe); g.cylinder(T[0] - 3.4, H.top, T[1] - 4.2, 0.95, 2.6, 14, K.frame);
    kit.collision.addPolygon(Array.from({ length: 14 }, (_, i) => at((i * 2 * Math.PI) / 14)), top, 'concrete', 'bld:hostel1');
  }

  // ---------------------------------------------------------------- roofs
  roofPiece(ctx, [A, ...[Ov[0], Ov[1]], Aw, Bw, J1], H.top, SEED); roofPiece(ctx, [E0, J2, H.recess[1], Ew, Es], H.top, SEED + 1);
  roofPiece(ctx, [...H.drum, [40, 95], Bw].map((p) => p as V2), H.top, SEED + 2);
  for (const w of [ne, nw, en, ee, es]) cope(w); { const dg = wall(Bw, Ew); cope(dg); }
  { // solar rows on both bars, tanks behind the drum's parapet, masts
    const nx = (u: number, d: number) => ne.at(ne.len - u, -d), m = new THREE.Matrix4();
    for (let k = 0; k < 9; k++) for (const v of [2.6, 6.4]) { const p = en.at(1.4 + k * 2.15, -v); ctx.solar.push(m.compose(new THREE.Vector3(p[0], H.top + 1.45, p[1]), new THREE.Quaternion().setFromEuler(new THREE.Euler(0.2, 0.03, 0)), new THREE.Vector3(2.05, 0.06, 3.1)).clone()); }
    for (let k = 0; k < 4; k++) for (const d of [3, 6.6]) { const p = nx(-1.4 + k * 2.15, d); ctx.solar.push(m.compose(new THREE.Vector3(p[0], H.top + 1.45, p[1]), new THREE.Quaternion().setFromEuler(new THREE.Euler(0.2, 0.03, 0)), new THREE.Vector3(2.05, 0.06, 3.1)).clone()); }
    for (const [x, z] of [[49.5, 87], [51, 88], [31, 59], [32.4, 60.2]] as V2[]) ctx.tanks.push(m.compose(new THREE.Vector3(x, H.top + 0.2, z), new THREE.Quaternion(), new THREE.Vector3(0.75, 1.3, 0.75)).clone());
  }

  buildMess(ctx, box, rail);
}

/** The mess: one storey on a quarter circle round the drum, blue-grey, a white sheet canopy along the whole curve. */
function buildMess(ctx: ShellCtx, box: (k: DetailKey, p: V2, y0: number, y1: number, w: number, d: number, rot: number, c: THREE.Color) => void, rail: (pts: V2[], y: number, h?: number, post?: number, bars?: number, c?: THREE.Color) => void): void {
  const { kit } = ctx, R = H.wallR, E = H.eaveR, PR = H.plinthR, G = 0.16;
  const at = (r: number, a: number): V2 => hostelArc(r, a, a, 0)[0], rot = (a: number) => (-a * Math.PI) / 180; // a = degrees east of north
  const nv = kit.buf('paint', C[0] + 18, C[1] - 18), wh = kit.buf('white', C[0] + 18, C[1] - 18), A0 = 5.5, A1 = 88, cols = [11, 23.75, 36.5, 49.25, 62, 74.75, 87.4];
  const arcQuad = (g: typeof nv, r: number, a: number, b: number, y0: number, y1: number, c: THREE.Color) => { const n = Math.max(1, Math.round((b - a) / 3.2)); for (let i = 0; i < n; i++) g.wallQuad(at(r, b - ((b - a) * i) / n), at(r, b - ((b - a) * (i + 1)) / n), y0, y1, c, 0.5); };
  const band = (g: typeof nv, r0: number, r1: number, a: number, b: number, y0: number, y1: number, c: THREE.Color, down = false) => { // conical / flat ring between radii r0 (inner, height y0) and r1 (outer, y1)
    const n = Math.max(1, Math.round((b - a) / 3.2)), s = down ? -1 : 1;
    for (let i = 0; i < n; i++) {
      const u = a + ((b - a) * i) / n, v = a + ((b - a) * (i + 1)) / n, p = [at(r0, u), at(r1, u), at(r1, v), at(r0, v)], y = [y0, y1, y1, y0];
      const id = p.map((q, k) => g.vert(q[0], y[k], q[1], 0, s, 0, (k > 1 ? v : u) * 0.25, (k === 0 || k === 3 ? r0 : r1) * 0.5, c));
      if (down) g.quad(id[0], id[1], id[2], id[3]); else g.quad(id[0], id[3], id[2], id[1]);
    }
  };
  // wall above the canopy with pilasters and coping; roof terrace in brown-red tiles
  arcQuad(nv, R, 0, 90, 5.1, 7.1, K.navy);
  for (const a of cols) { const p = at(R + 0.12, a); box('paint', p, 0, 7.1, 0.42, 0.3, rot(a), a < 80 ? K.navyDark : K.navy); }
  for (let i = 0; i < 28; i++) { const a = at(R - 0.1, (i * 90) / 28), b = at(R - 0.1, ((i + 1) * 90) / 28); kit.segBox('paint', a, b, 7.08, 7.18, 0.34, K.navyDark); }
  arcQuad(wh, R - 0.24, 0, 90, 5.4, 7.1, K.navy);
  for (let i = 0; i < 28; i++) { const a = at(R - 0.24, (i * 90) / 28), b = at(R - 0.24, ((i + 1) * 90) / 28); kit.buf('paint', a[0], a[1]).wallQuad(a, b, 5.4, 7.1, K.navyDark, 0.5); }
  kit.buf('granite', C[0] + 14, C[1] - 14).flatPoly([...hostelArc(R - 0.2, -1, 91, 24), H.j2, ...H.drum.slice().reverse(), H.j1].filter((_, i, l) => i === 0 || Math.hypot(l[i][0] - l[i - 1][0], l[i][1] - l[i - 1][1]) > 0.01), 5.4, K.terra, 0.5);
  // canopy: white sheet with ribs, blue-grey fascia, tie beams, dark underside
  band(wh, R, E + 0.14, A0, A1, 5.2, 4.55, K.sheet); band(wh, R, E + 0.14, A0, A1, 5.17, 4.52, K.shade, true); band(nv, R, E, A0, A1, 5.08, 4.42, K.navyDark, true);
  arcQuad(nv, E, A0, A1, 3.62, 4.52, K.navy); arcQuad(nv, E - 0.18, A0, A1, 3.62, 4.4, K.navyDark); band(nv, E - 0.18, E, A0, A1, 3.62, 3.62, K.navyDark, true);
  { const g = kit.buf('white', C[0] + 18, C[1] - 18); for (let a = A0 + 0.4; a < A1; a += 0.85) { const p = at(R + 0.05, a), q = at(E + 0.12, a); g.beam([p[0], 5.215, p[1]], [q[0], 4.565, q[1]], 0.05, 0.035, a % 5 < 0.85 ? K.shade : K.sheet); } }
  { const g = kit.buf('paint', C[0] + 18, C[1] - 18); for (const a of cols) { const p = at(R, a), q = at(E - 0.15, a); g.beam([p[0], 4.3, p[1]], [q[0], 4.0, q[1]], 0.25, 0.45, K.navyDark); } }
  // front: sill wall and dark glazing between the pilasters, the double door in the fourth bay
  arcQuad(nv, R, 0, 90, 0, 1.28, K.navyDark); arcQuad(kit.buf('glass', C[0] + 18, C[1] - 18), R - 0.1, 11, 88, 1.05, 3.7, K.glass); arcQuad(nv, R, 0, 90, 3.5, 5.12, K.navyDark); arcQuad(nv, R, 0, 11, 1.28, 3.5, K.navyDark);
  for (let i = 0; i < cols.length - 1; i++) for (const t of [0.25, 0.5, 0.75]) { const a = cols[i] + (cols[i + 1] - cols[i]) * t, p = at(R - 0.08, a); box('metal', p, 1.28, 3.5, 0.05, 0.08, rot(a), K.alu); }
  { const a = 52.3, p = at(R + 0.03, a); box('dark', p, G, 2.9, 2.5, 0.16, rot(a), K.dark); box('glass', at(R + 0.12, a), G + 0.1, 2.75, 2.2, 0.03, rot(a), K.glass); box('polished', at(R + 0.75, a), 0, 0.3, 3.2, 1.5, rot(a), K.step); }
  // plinth: granite floor with a dark band at every column, curb, drain grating round it
  band(kit.buf('polished', C[0] + 20, C[1] - 20), R, PR, 0, 92, G, G, K.floor); for (const a of cols) { const p = at((R + PR) / 2, a); box('polished', p, G - 0.02, G + 0.006, 0.35, PR - R, rot(a), K.step); }
  { const g = kit.buf('concrete', C[0] + 22, C[1] - 22); arcQuad(g, PR, 0, 92, 0, G, K.shade); band(g, PR - 0.3, PR, 0, 92, G + 0.005, G + 0.005, K.shade); band(kit.buf('dark', C[0] + 22, C[1] - 22), PR + 0.05, PR + 0.6, 2, 92, 0.065, 0.065, K.dark); }
  { const g = kit.buf('metal', C[0] + 22, C[1] - 22); for (let a = 2; a < 92; a += 0.42) { const p = at(PR + 0.32, a); g.box(p[0], 0.075, p[1], 0.06, 0.03, 0.56, rot(a), col('#4a4d4e')); } }
  kit.collision.addPolygon(hostelArc(PR, 0, 92, 20).concat([[C[0] + 20, C[1]], [C[0], C[1] - 20]]), G, 'concrete', 'hostel:plinth');
  // potted palms along the plinth edge in groups (2026)
  for (const a of [16, 17.5, 19, 20.4, 32.4, 33.8, 35.2, 36.6, 38, 46, 47.4, 48.8, 50.2, 58.4, 59.8, 61.2, 62.6, 64, 72, 73.4, 74.8, 76.2]) { const p = at(PR - 0.55, a + 0.4); areca(kit, p[0], G, p[1], 0.2 + ((a * 7) % 3) * 0.022); kit.collision.addCircle(p[0], p[1], 0.3, 0.8, 'concrete', 'planter', G); }
  // electrical cabinets in the recess next to the porch, on a brick kerb
  for (const [a, w] of [[7.6, 1.5], [3.4, 1.35]]) { const p = at(R + 1.5, a); box('metal', p, G + 0.25, G + 1.75, w, 0.6, rot(a), K.cab); box('metal', p, G + 1.75, G + 1.83, w + 0.14, 0.72, rot(a), K.cab); for (const s of [-w / 2 + 0.1, w / 2 - 0.1]) { const q = at(R + 1.5, a + (s / R) * 57.3); box('dark', q, G, G + 0.25, 0.08, 0.5, rot(a), K.dark); } const f = at(R + 1.81, a); box('dark', f, G + 0.35, G + 1.65, 0.02, 0.01, rot(a), K.dark); kit.collision.addPolygon([at(R + 1.2, a - 1.6), at(R + 1.2, a + 1.6), at(R + 1.8, a + 1.6), at(R + 1.8, a - 1.6)], 1.9, 'metal', 'prop'); }
  { const a = at(R + 0.3, 11), b = at(PR - 0.2, 11); kit.segBox('stone', a, b, G, G + 0.22, 0.3, K.red); kit.collision.addSegment(a, b, 0.15, 0.4, 'concrete', 'planter'); }

  // ---------------------------------------------------------------- blue wings where the curve meets the bars
  const wing = (a: V2, b: V2, open: boolean) => { // one outer face; `open` = beam over a low wall
    const g = kit.buf('paint', a[0], a[1]);
    if (open) { g.wallQuad(a, b, 3.9, 6.0, K.navy, 0.5); g.wallQuad(a, b, 0, 1.15, K.navy, 0.5, true); kit.segBox('paint', a, b, 1.13, 1.2, 0.3, K.navyDark); kit.collision.addSegment(a, b, 0.12, 1.2, 'concrete', 'wall'); }
    else g.wallQuad(a, b, 0, 6.0, K.navy, 0.5);
    kit.segBox('paint', a, b, 5.98, 6.07, 0.32, K.navyDark);
  };
  const [w0, w1, w2, w3] = H.wingN; wing(w2, w1, true); box('paint', [w2[0] - 0.2, w2[1] - 3.2], 0, 4, 0.4, 0.4, 0, K.navy); box('paint', [w1[0] - 0.12, w1[1] + 0.5], 0, 6, 0.24, 0.9, 0, K.navy);
  roofPiece(ctx, [w0, w1, w2, w3], 5.4, SEED + 6); kit.buf('white', w1[0], w1[1]).flatPoly([w0, w1, w2, w3], 3.95, K.shade, 0.5, true);
  { // the bank-like counter in the east wing, orange chairs in front of it
    const [e0, e1, e2, e3] = H.wingE, nf = new BayWall(ctx, e2, e1, 'hWhite', { floorH: FH, top: 60, seed: SEED, dy: DY }); wing(e3, e2, false); wing(e2, e1, false); roofPiece(ctx, [e0, e1, e2, e3], 5.4, SEED + 7);
    nf.box('dark', nf.len * 0.42, 0.03, 1.25, 2.9, 4.2, 0.06, K.dark); nf.box('metal', nf.len * 0.42, 0.18, 1.1, 1.2, 4.4, 0.45, K.pipe); nf.box('paint', nf.len * 0.42, 0.05, 2.95, 3.5, 4.4, 0.06, K.navyDark);
  }
  void rail;
}
