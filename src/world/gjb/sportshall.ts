import * as THREE from 'three';
import { hash2 } from '../geom';
import { col, type WorldKit } from '../kit';
import { GJB_AUDI, GJB_G, GJB_L1, GJB_P52, GJB_LOBBY, GJB_PIT, type V2 } from '../layout';
import type { SignUVs } from '../signs';
import { chairAt } from '../dressing/furniture';
import { skin } from './faceKit';
import { C, ceiling, flight, wall } from './rooms';
import { block, parapet, shutDoor, U, V3 } from './undercroft';
import { carve, rect, type GroupKit, segPoly } from './util';

/**
 * The SPORTS HALL under the Quad (plan: GJB_G in layout.ts): a maple court two storeys below the road level, white walls
 * with fins and tall narrow windows, and round it on the road level the open galleries with their red running track, slate
 * columns on white and granite feet, a terracotta band under the clerestory, red pipes and steel trays under black ceilings,
 * deep slate beams with floodlights across the court. At both ends stands of grey granite lead up under the gallery between
 * two white piers: in the north to the foyer at the foot of the wide flight from the admission hall (gjb/admission.ts), in
 * the south to a passage with a painted wall and doors, from which a stair goes up to the gallery.
 * Sources: tour 7:38–8:02, SmHnHHxbpaE 17:38–17:54 (2025), ZyeLAVjgiYk 17:02–17:20 (2024). Depth from the net posts and the players:
 * the parapets stand 7 m over the court. Ours: that stair, the gallery's west side, what lies behind the shut doors.
 */
/** heights count from the storey's floor (GJB_G.y, world/raise.ts) */
const G = GJB_G, [X0, X1] = G.pit, [ZN, ZS] = G.rails, LOW = G.low - G.y, Y = G.court - G.y, SOFFIT = GJB_L1 - G.slab - G.y, XE = G.wallE, XW = G.wallW, HS = G.hall[3], S = G.south;
const PITCH = (ZS - ZN) / G.bays, Z = (k: number): number => ZN + PITCH * k, CEIL = 3.45, FLOOR = 0.03, PIERS = [X0 + (X1 - X0) / 3, X1 - (X1 - X0) / 3];
const ROWS = G.rows, D = G.rowD, H = G.rowH, [SN, SS] = G.stands, FOOT_N = SN + ROWS * D, FOOT_S = SS - ROWS * D;
/** the tall slots in the walls */
const SL0 = Y + 0.4, SL1 = -1.0;
const LINO = col('#a9a8a2'), BAND = [3.1, 4.15] as V2;
/** the opening under the food hall's windows: first and last bay of it, its floor */
const WL = G.well, [W0, W1] = WL.z, WY = WL.y - G.y, inWell = (z: number): boolean => z > W0 - 0.1 && z < W1 + 0.1;

export function buildSportsHall(kit: WorldKit, g: GroupKit, signs: SignUVs): void {
  for (const p of GJB_PIT.parts) kit.collision.addPit(p.poly, p.y);
  shell(kit, g, signs);
  stands(kit, g);
  ends(kit, g, signs);
  galleries(kit, g);
  roof(kit, g);
  court(kit, g);
}

// ------------------------------------------------------------------------------------------------ the pit's walls
function shell(kit: WorldKit, g: GroupKit, signs: SignUVs): void {
  const c = kit.collision, z0 = G.flight[3], [a, b] = G.sides;
  for (const x of [X0, X1]) {
    const s = x === X0 ? 1 : -1, out = x - s * 0.3; // s: towards the court
    // (in the east it stays low under the opening in the gallery)
    const runs: [number, number, number][] = s > 0 ? [[z0, S, 0]] : [[z0, W0, 0], [W0, W1, WY], [W1, S, 0]];
    for (const [za, zb, top] of runs) c.addPolygon(rect(Math.min(x, out), za === z0 ? z0 - 0.3 : za, Math.max(x, out), zb === S ? S + 0.3 : zb), top - Y, 'concrete', 'wall', Y);
    const mid = Array.from({ length: G.bays }, (_, k) => Z(k + 0.5)).filter((z) => z > FOOT_N + 0.6 && z < FOOT_S - 0.6);
    for (const [za, zb, top] of runs) {
      const p: V2 = [x, s > 0 ? zb : za], q: V2 = [x, s > 0 ? za : zb], at = (z: number) => Math.abs(z - p[1]);
      skin(kit, 'white', p, q, Y, top, 0.3, mid.filter((z) => z > za && z < zb).map((z) => ({ s0: at(z) - 0.38, s1: at(z) + 0.38, y0: SL0, y1: Math.min(SL1, top - 0.5) })), U.WHITE);
    }
    for (const z of mid) { const SL1 = s < 0 && inWell(z) ? WY - 0.5 : -1.0; kit.box('glass', x - s * 0.24, (SL0 + SL1) / 2, z, 0.04, SL1 - SL0, 0.76, 0, col('#39444d')); for (const y of [Y + 1.7, Y + 3.4]) kit.box('metal', x - s * 0.2, y, z, 0.05, 0.05, 0.76, 0, U.RAIL); }
    for (let k = 0; k <= G.bays; k++) {
      const z = Z(k);
      block(kit, 'white', Math.min(x, x + s * 0.34), z - 0.45, Math.max(x, x + s * 0.34), z + 0.45, Y, 1.0, U.WHITE); // (up to the top of the parapet)
      if (k % 2 === 1) kit.signQuad(signs.sportBanner[((k - 1) / 2) % 2], x + s * 0.36, -2.3, z, 0.78, 3.66, s, 0, false);
    }
    kit.box('concrete', x + s * 0.02, Y + 0.1, (FOOT_N + FOOT_S) / 2, 0.05, 0.2, FOOT_S - FOOT_N, 0, U.DARK);
  }
  // north wall of the foyer on both sides of the flight, south wall of the passage
  for (const [x0, x1] of [[X0 - 0.3, a - 0.24], [b + 0.24, X1 + 0.3]]) block(kit, 'white', x0, z0 - 0.3, x1, z0, LOW, 0, U.WHITE);
  c.addPolygon(rect(X0 - 0.3, S, X1 + 0.3, S + 0.3), -LOW, 'concrete', 'wall', LOW); kit.box('white', (X0 + X1) / 2, LOW / 2, S + 0.05, X1 - X0, -LOW, 0.1, 0, col('#e6d9c2'), 0.5);
  for (const [za, zb] of [[z0, SN], [SS, S]]) g.fb('polished').flatPoly(rect(X0, za, X1, zb), LOW + 0.02, LINO, 2);
}

/** Six rows of grey granite at either end; white piers at their feet carry the edge beam of the gallery above. */
function stands(kit: WorldKit, g: GroupKit): void {
  const xm = (X0 + X1) / 2, w = X1 - X0;
  for (let i = 0; i < ROWS; i++) for (const [z, s] of [[SN + (i + 0.5) * D, -1], [SS - (i + 0.5) * D, 1]]) {
    const top = LOW - (i + 1) * H;
    if (top - Y > 0.01) kit.collision.addPolygon(rect(X0, z - D / 2, X1, z + D / 2), top - Y, 'concrete', 'stand', Y);
    if (top - Y > 0.01) kit.box('granite', xm, (Y + top) / 2, z, w, top - Y, D, 0, col('#6d6e6f'), 0.5);
    kit.box('dark', xm, top + H / 2 - 0.03, z + s * (D / 2 - 0.004), w, H - 0.08, 0.006, 0, col('#3b3c3e'));
    // small steps in the two gangways, on the lines of the piers
    if (i > 0) for (const x of PIERS) kit.box('granite', x, top + H / 2 / 2, z + s * (D / 4), 1.3, H / 2, D / 2, 0, col('#8a8b8b'), 0.5);
  }
  for (const z of [ZN, ZS]) {
    const s = z === ZN ? 1 : -1;
    block(kit, 'white', X0, z - 0.2, X1, z + 0.2, -1.0, 0, U.WHITE);
    for (const x of PIERS) block(kit, 'white', x - 0.46, Math.min(z - s * 0.2, z + s * 0.4), x + 0.46, Math.max(z - s * 0.2, z + s * 0.4), Y, 0, U.WHITE, true, 'column'), kit.box('white', x, 0.5, z + s * 0.3, 0.92, 1.0, 0.2, 0, U.WHITE, 0.5);
  }
  // floor slabs of the galleries over them
  const [h0, h1, h2] = G.stairS, c = kit.collision, soff = -G.slab - 0.02;
  c.addPolygon(rect(X0, G.voidZ, X1, ZN + 0.2), G.slab, 'concrete', 'slab', -G.slab);
  const south = carve([X0, ZS - 0.2, X1, S], [[h0, h2, h1, S + 1]]);
  for (const r of south) c.addPolygon(rect(...r), G.slab, 'concrete', 'slab', -G.slab);
  // the slab's edge round the head of the stair
  for (const [a, b] of [[[h0 + 0.03, h2], [h0 + 0.03, S]], [[h1 - 0.03, h2], [h1 - 0.03, S]], [[h0, h2 - 0.03], [h1, h2 - 0.03]]] as [V2, V2][]) kit.segBox('granite', a, b, -G.slab - 0.04, 0.02, 0.06, U.SPECK, 0, 0, 0.5);
  for (const r of [[X0, G.voidZ + 0.05, X1, ZN] as const, ...south]) ceiling(kit, rect(r[0], r[1], r[2], r[3]), soff, col('#d9d8d3'), g);
  for (const z of [G.flight[3] + 1.9, SS + 1.3]) for (let k = 0; k < 6; k++) { const x = X0 + 2.2 + k * 4.32; g.box('metal', x, soff - 0.03, z, 1.3, 0.05, 0.14, 0, C.white); g.light(x, soff - 0.065, z, 1.24, 0.02, 0.09); }
}

/** What stands behind the stands: the painted wall, doors and the stair in the south passage. */
function ends(kit: WorldKit, g: GroupKit, signs: SignUVs): void {
  const c = kit.collision, [h0, h1, z0, z1] = G.stairS, zm = (z0 + z1) / 2, w = z1 - z0;
  void signs;
  flight(kit, [h1, zm], [h0, zm], LOW, 0, w, LOW, 20, U.STEP);
  c.addRamp(rect(h0, z0, h1, z1), [h1, zm], [h0, zm], LOW, 0, 'concrete', 'stair');
  kit.box('white', (h0 + h1) / 2, LOW / 2, z1 + 0.06, h1 - h0, -LOW, 0.1, 0, U.WHITE, 0.5);
  c.addPolygon(rect(h0, z1, h1, S), -LOW, 'concrete', 'wall', LOW);
  parapet(kit, [h0, z0 - 0.1], [h1 + 0.12, z0 - 0.1], 0, -1); parapet(kit, [h1 + 0.1, z0], [h1 + 0.1, S], 0, -1);
  // sloping cheek on the passage side
  for (let i = 0; i < 20; i++) { const x = h1 - ((i + 0.5) * (h1 - h0)) / 20, y = LOW + (-LOW * (i + 1)) / 20; kit.box('metal', x, y + 0.9, z0 + 0.03, (h1 - h0) / 20 + 0.02, 0.05, 0.05, 0, U.RAIL); if (i % 3 === 0) kit.box('metal', x, y + 0.45, z0 + 0.03, 0.04, 0.9, 0.04, 0, U.RAIL); }
  // the painted wall in the eastern third: warm waves
  const P = g.b('paint'), T = ['#d9852f', '#e2b13e', '#b23a26', '#f0e3c8', '#6a2c55', '#d0562c'].map((q) => col(q));
  for (let i = 0; i < 46; i++) {
    const a = hash2(i, 2.2), b = hash2(i, 8.8), x = 43 + (i * 0.1565) % 7.2 + a * 0.3, r = 0.28 + b * 0.5, y = LOW + 0.9 + ((i * 0.618) % 1) * 1.15, n = 7, pts = Array.from({ length: n }, (_, k) => { const t = (k / n) * 6.283 + a * 3; return [Math.min(50.9, x + Math.cos(t) * r * 1.5), Math.min(LOW + 2.4, Math.max(LOW + 0.45, y + Math.sin(t) * r * 0.6))] as V2; });
    const ids = pts.map(([px, py]) => P.vert(px, py, S - 0.012 - i * 0.0006, 0, 0, -1, 0, 0, T[i % 6]));
    for (let k = 1; k < n - 1; k++) P.tri(ids[0], ids[k + 1], ids[k]);
  }
  for (const x of [37.1, 38.95]) shutDoor(g, [x, S], [0, -1], LOW, 1.8, col('#c9a97c'));
  for (const x of [41.5]) shutDoor(g, [x, S], [0, -1], LOW, 1.0, U.SLATE_DK);
}

// ------------------------------------------------------------------------------------------------ galleries on the road level
function slateColumn(kit: WorldKit, x: number, z: number, collide = true): void {
  const h = 0.37;
  kit.box('granite', x, 0.22, z, 2 * h + 0.16, 0.44, 2 * h + 0.16, 0, U.SPECK, 0.5); kit.box('white', x, 0.72, z, 2 * h + 0.14, 0.56, 2 * h + 0.14, 0, U.WHITE, 0.5); kit.box('white', x, (1 + SOFFIT) / 2, z, 2 * h, SOFFIT - 1, 2 * h, 0, U.SLATE, 0.5);
  if (collide) kit.collision.addPolygon(rect(x - h - 0.08, z - h - 0.08, x + h + 0.08, z + h + 0.08), SOFFIT, 'concrete', 'column');
}
function galleries(kit: WorldKit, g: GroupKit): void {
  const [h0, h1, z0h] = G.stairS, F = g.fb('polished'), L = GJB_LOBBY.lounge, c = kit.collision;
  for (const r of carve([20, HS + 0.1, XE, S], [[X0, ZN, X1, ZS], [X1 - 0.1, W0, WL.x, W1], [h0, z0h, h1, S], [21.8, G.toAudi, 24.2, S]])) F.flatPoly(rect(...r), FLOOR, LINO, 2);
  F.flatPoly(rect(20, G.link.z1 + 0.1, G.hall[0], HS + 0.1), FLOOR, LINO, 2);
  // two steps down to the small halls' lobby (audi.ts), a strip of pale granite on each
  for (const [z0, z1, y] of [[G.toAudi, G.toAudi + 0.35, -G.y / 2], [G.toAudi + 0.35, S + 0.1, -G.y]]) { F.flatPoly(rect(21.8, z0, 24.2, z1), y + FLOOR, U.SPECK, 2); kit.box('granite', 23, y + G.y / 4 + FLOOR, z0 - 0.01, 2.4, G.y / 2, 0.02, 0, U.STEP, 0.5); kit.box('granite', 23, y + G.y / 2 + FLOOR - 0.006, z0 - 0.035, 2.4, 0.014, 0.06, 0, U.DARK); }
  for (const x of [21.79, 24.21]) kit.box('granite', x, -G.y / 2, (G.toAudi + S) / 2, 0.02, G.y, S - G.toAudi, 0, U.SPECK, 0.5);
  // running track: a loop along the parapets
  const t = 2.3, m = 0.85, B = g.fb('paint'), tr = (q: readonly [number, number, number, number]) => B.flatPoly(rect(...q), FLOOR + 0.005, U.TRACK, 1);
  // (round the opening in the east: between its parapet and the wall)
  const n0 = W0 - 0.9, n1 = W1 + 0.9; for (const r of carve([X0 - m - t, ZN - m - t, X1 + m + t, ZS + m + t], [[X0 - m, ZN - m, X1 + m, ZS + m], [X1, n0, X1 + 9, n1]])) tr(r);
  for (const q of [[X1 + m + t, n0 - t, 58.5, n0], [56.2, n0, 58.5, n1], [X1 + m + t, n1, 58.5, n1 + t]] as const) tr(q);
  // parapets, columns on them; a second row in the wide east gallery
  for (const x of [X0, X1]) {
    const e = x === X0 ? -0.12 : 0.12;
    for (let k = 0; k <= G.bays; k++) { if (k < G.bays && !(x === X1 && inWell(Z(k + 0.5)))) parapet(kit, [x + e, Z(k) + 0.4], [x + e, Z(k + 1) - 0.4], 0, x === X0 ? 1 : -1); slateColumn(kit, x + e, Z(k)); }
  }
  for (const [z, e] of [[ZN, -0.06], [ZS, 0.06]]) { const xs = [X0, ...PIERS, X1]; for (let i = 0; i < 3; i++) parapet(kit, [xs[i] + 0.4, z + e], [xs[i + 1] - 0.4, z + e], 0, z === ZN ? -1 : 1); for (const x of PIERS) slateColumn(kit, x, z + e); }
  for (let k = 0; k <= G.bays; k++) slateColumn(kit, 55.5, Z(k));
  well(kit);
  // outer walls: white over a joint and a granite skirting; shut doors
  const W = (a: V2, b: V2, ops: [number, number, number][] = [], side = 1) => {
    wall(kit, a, b, { y0: 0, top: CEIL, colTop: SOFFIT, thick: 0.2, color: U.WHITE, openings: ops.map(([at, w, h]) => ({ at, w, h, kind: 'open' as const })) });
    const d = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / d, uz = (b[1] - a[1]) / d; let s = 0;
    for (const [at, w] of [...ops, [d, 0, 0]] as [number, number, number][]) { const e = at - w / 2; if (e - s > 0.05) { const p: V2 = [a[0] + ux * s, a[1] + uz * s], q: V2 = [a[0] + ux * e, a[1] + uz * e]; kit.segBox('granite', p, q, 0, 0.3, 0.05, U.SPECK, side * 0.115, 0, 0.5); kit.segBox('dark', p, q, 1.06, 1.075, 0.03, col('#8b8b87'), side * 0.1); } s = at + w / 2; }
  };
  W([XW - 0.1, G.link.z1 + 0.2], [XW - 0.1, S], [], -1); W([XW - 0.1, G.link.z1 + 0.1], [G.hall[0], G.link.z1 + 0.1], [], -1);
  // (between z = P52.door it is low: over it the stair from the meeting rooms to PESU 52 comes through, boxed in under the slats)
  const [p0, p1] = GJB_P52.door, pm = (p0 + p1) / 2, pw = p1 - p0, eh = GJB_P52.east[0], lo = 2.35 - G.y;
  const P = WL.panes, pa = P[0], pb = P[P.length - 1]; W([XE, G.core[3]], [XE, p0], [], 1); W([XE, p1], [XE, pa], [[(L.west[0] + L.west[1]) / 2 - p1, L.west[1] - L.west[0] + 0.1, 2.5]], 1); W([XE, pb], [XE, S], [], 1);
  foodWindows(kit, pa, pb);
  kit.box('white', XE, lo / 2, pm, 0.2, lo, pw, 0, U.WHITE, 0.5); kit.box('granite', XE - 0.11, 0.15, pm, 0.03, 0.3, pw, 0, U.SPECK, 0.5);
  kit.box('white', eh - 0.015, lo + 0.35, pm, 0.03, 0.72, pw + 0.06, 0, U.WHITE, 0.5); kit.box('white', (eh + XE) / 2, lo + 0.005, pm, XE - eh, 0.03, pw + 0.06, 0, U.WHITE, 0.5); for (const z of [p0 - 0.015, p1 + 0.015]) kit.box('white', (eh + XE) / 2, lo + 0.35, z, XE - eh, 0.72, 0.03, 0, U.WHITE, 0.5);
  W([XW - 0.1, S + 0.1], [XE, S + 0.1], [[(GJB_AUDI.link[0] + GJB_AUDI.link[2]) / 2 - XW + 0.1, GJB_AUDI.link[2] - GJB_AUDI.link[0], 2.5]], -1);
  for (let k = 0; k < G.bays; k++) {
    const z = Z(k + 0.5);
    if (k % 2) shutDoor(g, [XW, z], [1, 0], 0, 1.0, col('#6a7580'));
    if (k !== 1 && k !== 0 && (z + 1.6 < pa || z - 0.6 > pb)) shutDoor(g, [XE - 0.1, z + 0.6], [-1, 0], 0, k % 3 ? 1.0 : 1.8, U.SLATE_DK);
  }
  // south side: the open way to the small halls (audi.ts), the doors seen behind the rail in tour 7:50
  for (const x of [36.4, 39.6, 42.8, 46, 49.2, 52.6, 56.4]) shutDoor(g, [x, S], [0, -1], 0, 1.0, U.SLATE_DK);
  void c;
  // ceilings: black, with trays and red pipes along the long sides; lines of light
  for (const r of [...carve([20, HS, XE, S + 0.1], [[X0, ZN, X1, ZS]]), [XW, G.link.z1 + 0.2, G.hall[0], HS] as const]) ceiling(kit, rect(r[0], r[1], r[2], r[3]), CEIL, col('#4a2320'), g);
  for (let k = 0; k < G.bays; k++) for (const x of [X0 - 2.0, X1 + 2.0, 57.3]) { const z = Z(k + 0.5); g.box('metal', x, CEIL - 0.09, z, 0.14, 0.05, 1.3, 0, C.white); g.light(x, CEIL - 0.125, z, 0.09, 0.02, 1.24); }
  for (const z of [(HS + ZN) / 2, ZS + 2.0, S - 2.2]) for (let k = 0; k < 6; k++) { const x = X0 + 2.2 + k * 4.32; if (z > ZS + 3 && x < h1 + 0.6) continue; g.box('metal', x, CEIL - 0.09, z, 1.3, 0.05, 0.14, 0, C.white); g.light(x, CEIL - 0.125, z, 1.24, 0.02, 0.09); }
  for (const z of [S - 1.5, S - 4.6]) { g.box('metal', 23, CEIL - 0.09, z, 1.3, 0.05, 0.14, 0, C.white); g.light(23, CEIL - 0.125, z, 1.24, 0.02, 0.09); } // (before the way to the small halls)
  const M = g.b('metal'), PIPE = col('#8e1f22');
  for (const [x, s] of [[X0, -1], [X1, 1]]) {
    for (const [d, y, r] of [[3.35, 3.2, 0.1], [3.62, 3.28, 0.07], [3.84, 3.24, 0.06]]) M.beam(V3(x + s * d, y, HS + 0.1), V3(x + s * d, y, S), r * 2, r * 2, PIPE);
    for (const d of [0.95, 1.35]) kit.box('metal', x + s * d, 3.16, (HS + S) / 2, 0.3, 0.06, S - HS, 0, col('#a7adb0'));
    for (let z = HS + 1; z < S; z += 2.62) for (const d of [0.95, 1.35]) M.beam(V3(x + s * d, 3.18, z), V3(x + s * d, CEIL, z), 0.02, 0.02, U.RAIL);
    for (let k = 0; k <= G.bays; k++) kit.box('white', (x + (s > 0 ? XE : XW)) / 2, CEIL - 0.14, Z(k), Math.abs((s > 0 ? XE : XW) - x), 0.28, 0.5, 0, U.SLATE, 0.5);
  }
}

/** Open black railing on a granite kerb, so that one can look down past it. */
function railing(kit: WorldKit, a: V2, b: V2): void {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(L / 1.5)); kit.segBox('granite', a, b, 0, 0.1, 0.16, U.SPECK, 0, 0, 0.5);
  for (const y of [0.32, 0.56, 0.8]) kit.segBox('metal', a, b, y, y + 0.03, 0.03, U.RAIL); kit.segBox('metal', a, b, 1.04, 1.09, 0.06, U.RAIL);
  for (let i = 0; i <= n; i++) { const u = 0.04 + ((L - 0.08) * i) / n; kit.box('metal', a[0] + ((b[0] - a[0]) * u) / L, 0.57, a[1] + ((b[1] - a[1]) * u) / L, 0.05, 1.0, 0.05, 0, U.RAIL); }
  kit.collision.addPolygon(segPoly(a, b, 0.2), 1.1, 'metal', 'parapet');
}
/** The opening in the east gallery: its dark floor over the court's low wall, edges, parapets between the columns. */
function well(kit: WorldKit): void {
  const ks = Array.from({ length: G.bays + 1 }, (_, k) => k).filter((k) => inWell(Z(k))), x1 = WL.x, dk = col('#55575a');
  kit.box('polished', (X1 + x1) / 2, WY + 0.012, (W0 + W1) / 2, x1 - X1 + 0.5, 0.024, W1 - W0, 0, dk, 0.5); kit.box('granite', X1 + 0.12, WY + 0.02, (W0 + W1) / 2, 0.36, 0.06, W1 - W0, 0, U.SPECK, 0.5);
  kit.box('white', x1 + 0.04, WY / 2, (W0 + W1) / 2, 0.08, -WY, W1 - W0, 0, U.WHITE, 0.5); for (const [z, s] of [[W0, -1], [W1, 1]]) kit.box('white', (X1 + x1) / 2, WY / 2, z + s * 0.04, x1 - X1 + 0.4, -WY, 0.08, 0, U.WHITE, 0.5);
  for (const k of ks) { const z = Z(k); if (z > W0 + 0.2 && z < W1 - 0.2) { kit.box('white', X1 + 0.12, WY / 2, z, 0.86, -WY, 0.86, 0, U.WHITE, 0.5); kit.collision.addPolygon(rect(X1 - 0.3, z - 0.43, X1 + 0.55, z + 0.43), -WY, 'concrete', 'column', WY); } if (k < ks[ks.length - 1]) railing(kit, [x1 + 0.3, z + 0.44], [x1 + 0.3, Z(k + 1) - 0.44]); }
  for (const [z, s] of [[W0 - 0.1, -1], [W1 + 0.1, 1]]) railing(kit, [X1 + 0.5, z], [x1 + 0.05, z]), void s;
}
/** The food hall's windows in the gallery's east wall: granite foot, white wall to the sill, dark frames under the gallery's ceiling (the panes: foodhall.ts). */
function foodWindows(kit: WorldKit, z0: number, z1: number): void {
  const P = WL.panes, sill = WL.sill - G.y, head = WL.head - G.y, zc = (z0 + z1) / 2, L = z1 - z0, F = col('#2a2e33');
  kit.box('white', XE, sill / 2, zc, 0.2, sill, L, 0, U.WHITE, 0.5); kit.box('granite', XE - 0.115, 0.15, zc, 0.05, 0.3, L, 0, U.SPECK, 0.5); kit.box('polished', XE - 0.02, sill + 0.02, zc, 0.34, 0.04, L, 0, col('#8f8d88'), 0.5);
  kit.box('white', XE, (head + CEIL) / 2, zc, 0.2, CEIL - head, L, 0, U.SLATE, 0.5);
  for (const z of P) kit.box('white', XE, (sill + CEIL) / 2, z, 0.3, CEIL - sill, 1.0, 0, U.SLATE, 0.5);
  for (let i = 0; i + 1 < P.length; i++) { const a = P[i] + 0.5, b = P[i + 1] - 0.5; for (const y of [sill + 0.07, head - 0.04]) kit.box('metal', XE + 0.3, y, (a + b) / 2, 0.08, 0.08, b - a, 0, F); for (let k = 0; k <= 3; k++) kit.box('metal', XE + 0.3, (sill + head) / 2, a + 0.03 + ((b - a - 0.06) * k) / 3, 0.08, head - sill, 0.06, 0, F); }
}

/** Over the court: terracotta band, dark clerestory with a rail, beams with floodlights. */
function roof(kit: WorldKit, g: GroupKit): void {
  const xm = (X0 + X1) / 2, zm = (ZN + ZS) / 2, [b0, b1] = BAND;
  for (const [x, s] of [[X0, -1], [X1, 1]]) {
    kit.box('white', x + s * 0.2, (b0 + b1) / 2, zm, 0.3, b1 - b0, ZS - ZN + 0.6, 0, U.TERRA, 0.5);
    kit.box('glass', x + s * 1.5, (b1 + SOFFIT) / 2, zm, 0.06, SOFFIT - b1, ZS - ZN + 3, 0, col('#4c5f6e')); kit.box('dark', x + s * 0.85, b1 - 0.03, zm, 1.3, 0.05, ZS - ZN + 1, 0, U.BLACK);
    for (let z = ZN + 1.3; z < ZS; z += 2.62) kit.box('metal', x + s * 1.44, (b1 + SOFFIT) / 2, z, 0.08, SOFFIT - b1, 0.08, 0, U.RAIL);
    for (const y of [b1 + 0.45, b1 + 0.85]) kit.box('metal', x + s * 0.3, y, zm, 0.045, 0.045, ZS - ZN, 0, U.RAIL);
  }
  for (const [z, s] of [[ZN, -1], [ZS, 1]]) {
    kit.box('white', xm, (b0 + b1) / 2, z + s * 0.2, X1 - X0, b1 - b0, 0.3, 0, U.TERRA, 0.5); kit.box('glass', xm, (b1 + SOFFIT) / 2, z + s * 1.5, X1 - X0 + 3, SOFFIT - b1, 0.06, 0, col('#4c5f6e')); kit.box('dark', xm, b1 - 0.03, z + s * 0.85, X1 - X0 + 1, 0.05, 1.3, 0, U.BLACK);
    for (const y of [b1 + 0.45, b1 + 0.85]) kit.box('metal', xm, y, z + s * 0.3, X1 - X0, 0.045, 0.045, 0, U.RAIL);
  }
  ceiling(kit, rect(X0 - 1.5, ZN - 1.5, X1 + 1.5, ZS + 1.5), SOFFIT - 0.02, col('#2a2d33'));
  for (let i = 0; i <= 2 * G.bays; i++) {
    const z = ZN + (PITCH / 2) * i, deep = i % 2 ? 0.95 : 1.15, w = i % 2 ? 0.36 : 0.56;
    kit.box('white', xm, SOFFIT - deep / 2, z, X1 - X0 + 2.9, deep, w, 0, col('#66717f'), 0.5); kit.box('white', xm, SOFFIT - deep - 0.01, z, X1 - X0 + 2.9, 0.02, w - 0.04, 0, col('#a9afb6'), 0.5);
    if (i % 2 || i === 0 || i === 2 * G.bays) continue;
    for (let k = 0; k < 6; k++) {
      const x = X0 + 2.3 + k * 4.28, y = SOFFIT - 1.3;
      kit.box('dark', x, y, z + 0.5, 0.56, 0.14, 0.42, 0, U.BLACK); g.light(x, y - 0.08, z + 0.5, 0.5, 0.02, 0.36);
    }
  }
}

// ------------------------------------------------------------------------------------------------ the court
function court(kit: WorldKit, g: GroupKit): void {
  const c = kit.collision, y = Y + 0.02, xm = (X0 + X1) / 2, F = g.fb('parquet'), P = g.fb('paint'), BLUE = col('#33409a'), WHITE = col('#eef0ee'), ORANGE = col('#d98b45');
  // maple in strips of slightly different tone
  for (let i = 0; i < 13; i++) { const a = X0 + (i * (X1 - X0)) / 13, b = X0 + ((i + 1) * (X1 - X0)) / 13; F.flatPoly(rect(a, FOOT_N - 0.05, b, FOOT_S + 0.05), y, col('#e2c48c').multiplyScalar(0.96 + 0.08 * hash2(i, 5.5)), 1.5); }
  const line = (x0: number, z0: number, x1: number, z1: number, q: THREE.Color, w = 0.05, up = 0.006) => P.flatPoly(rect(Math.min(x0, x1) - w / 2, Math.min(z0, z1) - w / 2, Math.max(x0, x1) + w / 2, Math.max(z0, z1) + w / 2), y + up, q, 1);
  const frame = (x0: number, z0: number, x1: number, z1: number, q: THREE.Color, up: number) => { line(x0, z0, x1, z0, q, 0.05, up); line(x0, z1, x1, z1, q, 0.05, up); line(x0, z0, x0, z1, q, 0.05, up); line(x1, z0, x1, z1, q, 0.05, up); };
  const arc = (cx: number, cz: number, r: number, a0: number, a1: number, q: THREE.Color, up = 0.006) => { const n = Math.ceil((Math.abs(a1 - a0) * r) / 0.45), e = (k: number, d: number): V2 => { const a = a0 + ((a1 - a0) * k) / n; return [cx + Math.cos(a) * (r + d), cz + Math.sin(a) * (r + d)]; }; for (let k = 0; k < n; k++) P.flatPoly([e(k, -0.025), e(k + 1, -0.025), e(k + 1, 0.025), e(k, 0.025)], y + up, q, 1); };
  const mids = [FOOT_N + 9.4, (FOOT_N + FOOT_S) / 2, FOOT_S - 9.4];
  for (const [i, z] of mids.entries()) {
    const a = X0 + 1.1, b = X1 - 1.1, h = 7.4;
    frame(a, z - h, b, z + h, BLUE, 0.006); line(xm, z - h, xm, z + h, BLUE); arc(xm, z, 1.8, 0, Math.PI * 2, BLUE);
    for (const [x, s] of [[a, 1], [b, -1]]) { frame(Math.min(x, x + s * 5.8), z - 2.45, Math.max(x, x + s * 5.8), z + 2.45, BLUE, 0.007); arc(x + s * 5.8, z, 1.8, -Math.PI / 2, s * Math.PI - Math.PI / 2, BLUE, 0.007); arc(x + s * 1.3, z, 6.6, s > 0 ? -1.3 : Math.PI - 1.3, s > 0 ? 1.3 : Math.PI + 1.3, BLUE, 0.008); }
    frame(xm - 9, z - 4.5, xm + 9, z + 4.5, WHITE, 0.009); for (const s of [-3, 3]) line(xm + s, z - 4.5, xm + s, z + 4.5, WHITE, 0.05, 0.009);
    if (i !== 1) for (const s of [-1, 1]) { frame(xm + s * 6.2 - 3, z - 6.7, xm + s * 6.2 + 3, z + 6.7, ORANGE, 0.01); line(xm + s * 6.2 - 3, z, xm + s * 6.2 + 3, z, ORANGE, 0.05, 0.01); line(xm + s * 6.2, z - 6.7, xm + s * 6.2, z - 2, ORANGE, 0.05, 0.01); line(xm + s * 6.2, z + 2, xm + s * 6.2, z + 6.7, ORANGE, 0.05, 0.01); }
    for (const [x, s] of [[X0, 1], [X1, -1]]) hoop(kit, g, x, z, s);
  }
  // red carpet round the north court: across the hall, along the west wall, back along the stands (tour 7:46–7:56); the table with the cups on it, a second bare one
  const zc = (mids[0] + mids[1]) / 2, CARPET = col('#a81d2f');
  P.flatPoly(rect(X0 + 1, zc - 0.8, X1 - 0.5, zc + 0.8), y + 0.014, CARPET, 1); P.flatPoly(rect(X0 + 1, FOOT_N + 1.8, X0 + 2.5, zc - 0.8), y + 0.014, CARPET, 1); P.flatPoly(rect(X0 + 1, FOOT_N + 0.3, xm - 2, FOOT_N + 1.8), y + 0.014, CARPET, 1);
  { const x = 30.4, z = FOOT_N + 1.05; g.box('paint', x, Y + 0.39, z, 2.0, 0.74, 0.6, 0, col('#c9a5a5')); g.box('paint', x, Y + 0.77, z, 2.1, 0.03, 0.68, 0, col('#c99aa0')); c.addPolygon(rect(x - 1.05, z - 0.34, x + 1.05, z + 0.34), 0.8, 'wood', 'prop', Y); }
  const tx = 39.9; g.box('paint', tx, Y + 0.39, zc, 2.4, 0.74, 0.72, 0, col('#c9a5a5')); g.box('paint', tx, Y + 0.77, zc, 2.5, 0.03, 0.8, 0, col('#7c1f33')); c.addPolygon(rect(tx - 1.25, zc - 0.4, tx + 1.25, zc + 0.4), 0.8, 'wood', 'prop', Y);
  for (let i = 0; i < 4; i++) { const x = tx - 0.9 + i * 0.5; g.box('dark', x, Y + 0.89, zc, 0.2, 0.22, 0.2, 0, U.BLACK); g.b('metal').cylinder(x, Y + 1.0, zc, 0.035, 0.1, 8, col('#cfd4d8')); g.b('metal').cylinder(x, Y + 1.1, zc, 0.14, 0.12, 10, col('#cfd4d8')); }
  chairAt('chair', tx - 1.7, Y, zc, Math.PI / 2, 0.6);
  // volleyball net on the north court, referee's ladder at its carpet end
  const zv = mids[0], M = g.b('metal');
  for (const s of [-1, 1]) { const z = zv + s * 5.1; M.cylinder(xm, Y, z, 0.05, 2.55, 10, col('#e3c81f')); g.box('dark', xm, Y + 0.16, z + s * 0.35, 0.4, 0.3, 0.6, 0, U.BLACK); c.addPolygon(rect(xm - 0.25, Math.min(z - 0.1, z + s * 0.65), xm + 0.25, Math.max(z + 0.1, z + s * 0.65)), 2.5, 'metal', 'prop', Y); }
  for (let i = 1; i < 6; i++) g.box('paint', xm, Y + 1.45 + i * 0.16, zv, 0.008, 0.008, 10.2, 0, col('#d9d9d4')); for (let i = 0; i <= 50; i++) g.box('paint', xm, Y + 1.92, zv - 5.1 + i * 0.204, 0.008, 0.95, 0.008, 0, col('#d9d9d4'));
  for (const y0 of [Y + 1.43, Y + 2.4]) g.box('paint', xm, y0, zv, 0.02, 0.07, 10.2, 0, col('#f2f2ef'));
  for (const [dx, dz] of [[-0.3, 0], [0.3, 0], [-0.3, 0.8], [0.3, 0.8]]) M.beam(V3(xm + dx, Y, zv + 5.9 + dz), V3(xm + dx * 0.8, Y + 1.5, zv + 6.1 + dz * 0.6), 0.04, 0.04, U.RAIL); g.box('metal', xm, Y + 1.5, zv + 6.35, 0.56, 0.05, 0.6, 0, U.RAIL);
  // pink and blue mats at the south end (SmHn 17:50, 2025; a year before they lay at the north end, ZyeL 17:14)
  const mx0 = X0 + 1.4, mx1 = mx0 + 10, mz1 = FOOT_S - 0.5, mz0 = mz1 - 10.5;
  g.fb('paint').flatPoly(rect(mx0, mz0, mx1, mz1), y + 0.035, col('#2f62a8'), 1);
  for (const [a, b] of [[mx0 + 0.9, mx0 + 4.75], [mx0 + 5.25, mx1 - 0.9]]) P.flatPoly(rect(a, mz0 + 0.9, b, mz1 - 0.9), y + 0.039, col('#b8385a'), 1);
  for (const [a, b] of [[mx0 + 1.6, mx0 + 4.1], [mx0 + 5.9, mx1 - 1.6]]) for (const x of [a, b]) P.flatPoly(rect(x - 0.03, mz0 + 1.2, x + 0.03, mz1 - 1.2), y + 0.043, WHITE, 1);
}

/** Basketball goal on a wheeled frame against the side wall, black pads on the wall behind it; s = towards the court. */
function hoop(kit: WorldKit, g: GroupKit, x: number, z: number, s: number): void {
  const M = g.b('metal'), K = col('#3a3f45'), X = (d: number) => x + s * d;
  kit.box('dark', X(0.1), Y + 0.9, z, 0.16, 1.8, 3.4, 0, col('#1a1b1e')); kit.box('dark', X(0.55), Y + 0.5, z, 0.8, 1.0, 1.5, 0, col('#202226'));
  for (const e of [-0.5, 0.5]) { M.beam(V3(X(0.5), Y + 1.0, z + e), V3(X(1.5), Y + 2.9, z + e * 0.5), 0.08, 0.08, K); M.beam(V3(X(0.25), Y + 1.0, z + e), V3(X(1.5), Y + 3.35, z + e * 0.5), 0.06, 0.06, K); }
  g.pane([X(1.62), z - 0.9], [X(1.62), z + 0.9], Y + 2.9, Y + 3.95);
  for (const [a, b, y] of [[-0.9, 0.9, 2.9], [-0.9, 0.9, 3.95]]) kit.box('metal', X(1.62), Y + y, z + (a + b) / 2, 0.05, 0.05, b - a, 0, col('#d8dadb')); for (const e of [-0.9, 0.9]) kit.box('metal', X(1.62), Y + 3.42, z + e, 0.05, 1.05, 0.05, 0, col('#d8dadb'));
  for (let k = 0; k < 10; k++) { const a = (k / 10) * 6.283, b = ((k + 1) / 10) * 6.283, r = 0.23, cx = X(1.92); M.beam(V3(cx + Math.cos(a) * r, Y + 3.05, z + Math.sin(a) * r), V3(cx + Math.cos(b) * r, Y + 3.05, z + Math.sin(b) * r), 0.02, 0.02, col('#d2492a')); M.beam(V3(cx + Math.cos(a) * r, Y + 3.05, z + Math.sin(a) * r), V3(cx + Math.cos(a + 0.5) * r * 0.6, Y + 2.65, z + Math.sin(a + 0.5) * r * 0.6), 0.008, 0.008, col('#e6e6e2')); }
  kit.collision.addPolygon(rect(Math.min(x, X(0.95)), z - 0.75, Math.max(x, X(0.95)), z + 0.75), 1.0, 'metal', 'prop', Y);
}
