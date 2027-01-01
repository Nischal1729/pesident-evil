import * as THREE from 'three';
import { hash2 } from '../geom';
import { col, type WorldKit } from '../kit';
import { GJB_AUDI, GJB_G, GJB_GYM, GJB_L1, GJB_P52, GJB_LOBBY, GJB_PIT, type V2 } from '../layout';
import type { SignUVs } from '../signs';
import { cup, dressedTable, goal, plasticChair, volleyNet } from './courtkit';
import { skin } from './faceKit';
import { C, ceiling, flight, wall } from './rooms';
import { GSIGN, gymMaterials, gymSigns, PERF } from './gymkit';
import { pipe } from './seats';
import { block, FOOT, handrail, parapet, roundRails, shutDoor, U, V3 } from './undercroft';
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
const SL0 = Y + 0.4, SL1 = -0.9;
/** basketball goals stand before every fourth of them (SmHnHHxbpaE 17:48–17:52), red hose boxes beside two others, banners on fins of the northern half */
const HOOPS = [2, 6, 10], HOSES = [4, 8], BANNERS = [1, 3, 5];
const LINO = col('#a9a8a2'), BAND = [3.1, 4.15] as V2;
/** the opening under the food hall's windows: first and last bay of it, its floor */
const WL = G.well, [W0, W1] = WL.z, WY = WL.y - G.y, inWell = (z: number): boolean => z > W0 - 0.1 && z < W1 + 0.1;

export function buildSportsHall(kit: WorldKit, g: GroupKit, signs: SignUVs): void {
  for (const p of GJB_PIT.parts) kit.collision.addPit(p.poly, p.y);
  gymMaterials(kit);
  shell(kit, g, signs);
  stands(kit, g);
  ends(kit, g, signs);
  galleries(kit, g);
  roof(kit, g);
  court(kit, g);
}

// ------------------------------------------------------------------------------------------------ the pit's walls
function shell(kit: WorldKit, g: GroupKit, signs: SignUVs): void {
  const c = kit.collision, z0 = G.flight[3];
  for (const x of [X0, X1]) {
    const s = x === X0 ? 1 : -1, out = x - s * 0.3; // s: towards the court
    // (in the east it stays low under the opening in the gallery)
    const D1 = GJB_GYM.door[1], runs: [number, number, number][] = s > 0 ? [[D1, S, 0]] : [[D1, W0, 0], [W0, W1, WY], [W1, S, 0]]; // (north of D1 the way to the gym)
    for (const [za, zb, top] of runs) c.addPolygon(rect(Math.min(x, out), za, Math.max(x, out), zb === S ? S + 0.3 : zb), top - Y, 'concrete', 'wall', Y);
    const mid = Array.from({ length: G.bays }, (_, k) => Z(k + 0.5)).filter((z) => z > FOOT_N + 0.6 && z < FOOT_S - 0.6), BK = 'blockwork' as const;
    for (const [za, zb, top] of runs) {
      const p: V2 = [x, s > 0 ? zb : za], q: V2 = [x, s > 0 ? za : zb], at = (z: number) => Math.abs(z - p[1]), up = top || 0.1;
      // painted blocks up to the cap of the parapet (its gallery side is plaster); smooth reveals in the slots
      skin(kit, BK, p, q, Y, up, 0.3, mid.filter((z) => z > za && z < zb).map((z) => ({ s0: at(z) - 0.38, s1: at(z) + 0.38, y0: SL0, y1: Math.min(SL1, top - 0.5) })), U.WHITE);
      if (!top) { const f = (o: number): V2 => [x + s * 0.005, o], lo = Math.max(za, ZN), hi = Math.min(zb, ZS); kit.segBox(BK, f(s > 0 ? hi : lo), f(s > 0 ? lo : hi), up, 0.72, 0.02, U.WHITE, 0, 0, 0.5); }
    }
    for (const z of mid) {
      const SL1 = s < 0 && inWell(z) ? WY - 0.5 : -0.9, h = SL1 - SL0, ym = (SL0 + SL1) / 2, xg = x - s * 0.2;
      kit.box('glass', xg - s * 0.03, ym, z, 0.03, h, 0.76, 0, col('#4a4447'));
      for (const e of [-1, 1]) kit.box('white', x - s * 0.13, ym, z + e * 0.375, 0.24, h, 0.016, 0, U.WHITE, 0.5), kit.box('metal', xg, ym, z + e * 0.345, 0.06, h, 0.05, 0, U.RAIL);
      kit.box('white', x - s * 0.13, SL0 + 0.008, z, 0.28, 0.02, 0.77, 0, U.WHITE, 0.5); kit.box('white', x - s * 0.13, SL1 - 0.008, z, 0.24, 0.016, 0.76, 0, U.WHITE, 0.5);
      for (const y of [SL0 + 0.035, Y + 2.1, SL1 - 0.035]) kit.box('metal', xg, y, z, 0.06, 0.05, 0.66, 0, U.RAIL);
    }
    for (let k = 0; k <= G.bays; k++) {
      const z = Z(k), x1 = x + s * 0.34, w = 0.58;
      kit.buf(BK, x, z).softBox((x + x1) / 2, (Y + 0.72) / 2, z, 0.34, 0.72 - Y, 2 * w, 0, U.WHITE, 0.5, 'y', 0.012); kit.collision.addPolygon(rect(Math.min(x, x1), z - w, Math.max(x, x1), z + w), 1.0 - Y, 'concrete', 'wall', Y);
      kit.buf('granite', x, z).softBox((x + x1) / 2, 0.745, z, 0.42, 0.05, 2 * w + 0.08, 0, U.SPECK, 0.5, 'y', 0.01); // (the parapet's cap runs on over the fin)
      const q = BANNERS.indexOf(k); if (q >= 0) banner(kit, g, gymSigns(kit).banners[(q + (s > 0 ? 1 : 0)) % 2], x1, z, s);
    }
    for (const k of HOSES) hoseBox(kit, x + s * 0.34, Z(k) + 0.3, s);
    kit.box('concrete', x + s * 0.02, Y + 0.1, (FOOT_N + FOOT_S) / 2, 0.05, 0.2, FOOT_S - FOOT_N, 0, U.DARK);
  }
  // south wall of the passage (the foyer's north wall is the gym's, gjb/gym.ts)
  c.addPolygon(rect(X0 - 0.3, S, X1 + 0.3, S + 0.3), -LOW, 'concrete', 'wall', LOW); kit.box('white', (X0 + X1) / 2, LOW / 2, S + 0.05, X1 - X0, -LOW, 0.1, 0, col('#e6d9c2'), 0.5);
  for (const [za, zb] of [[z0, SN], [SS, S]]) g.fb('polished').flatPoly(rect(X0, za, X1, zb), LOW + 0.02, LINO, 2);
}

/** Banner of heavy cloth on a fin, hung from the parapet's cap: a little belly and two soft folds. */
function banner(kit: WorldKit, g: GroupKit, uv: [number, number, number, number], x: number, z: number, s: number): void {
  const w = 0.84, h = 3.9, M = g.b(GSIGN), W = col('#ffffff'), nu = 8, nv = 10, id: number[][] = [], [u0, v0, u1, v1] = uv;
  for (let j = 0; j <= nv; j++) { id.push([]); for (let i = 0; i <= nu; i++) { const a = i / nu, b = j / nv, d = 0.02 + 0.03 * Math.sin(b * Math.PI) * (0.6 + 0.4 * Math.sin(a * 9 + z)) + 0.012 * Math.cos(a * 12 + z) * (1 - b), e = 0.012 * 12 * Math.sin(a * 12 + z) * (1 - b) / w, l = Math.hypot(1, e);
    id[j].push(M.vert(x + s * d, 0.66 - h * (1 - b), z - s * (a - 0.5) * w, s / l, 0, (-e / l) * -s, u0 + (u1 - u0) * a, v0 + (v1 - v0) * b, W)); } }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) M.quad(id[j][i], id[j][i + 1], id[j + 1][i + 1], id[j + 1][i]);
  for (const y of [0.66, 0.66 - h]) pipe(kit.buf('metal', x, z), [[x + s * 0.03, y, z - w / 2 - 0.03], [x + s * 0.03, y, z + w / 2 + 0.03]], 0.014, U.RAIL, 7);
}
/** Red hose box on the wall with its riser. */
function hoseBox(kit: WorldKit, x: number, z: number, s: number): void {
  const R = col('#a51f1c'), X = (d: number) => x + s * d, M = kit.buf('metal', x, z);
  kit.buf('paint', x, z).softBox(X(0.11), Y + 1.25, z, 0.2, 0.62, 0.5, 0, R, 1, 'y', 0.02); kit.box('paint', X(0.215), Y + 1.25, z, 0.012, 0.52, 0.4, 0, col('#8f1917')); kit.box('glass', X(0.223), Y + 1.3, z, 0.006, 0.34, 0.3, 0, col('#50585c')); kit.box('metal', X(0.226), Y + 1.3, z + 0.175, 0.02, 0.09, 0.016, 0, col('#c9cdd0'));
  pipe(M, [[X(0.07), Y, z - 0.33], [X(0.07), Y + 1.05, z - 0.33], [X(0.07), Y + 1.14, z - 0.3], [X(0.07), Y + 1.16, z - 0.24]], 0.035, R, 9); pipe(M, [[X(0.07), Y + 0.07, z - 0.33], [X(0.07), Y + 0.07, z + 0.5]], 0.035, R, 9);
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
  for (const [zt, zf] of [[SN + 0.4, FOOT_N], [SS - 0.4, FOOT_S]]) for (const [x, s] of [[X0, 1], [X1, -1]]) { handrail(kit, [x + s * 0.09, LOW + 0.85, zt], [x + s * 0.09, Y + 0.95, zf]); for (let i = 0; i <= 3; i++) { const t = (i + 0.3) / 3.6, y = LOW + 0.85 + (Y + 0.95 - LOW - 0.85) * t, z = zt + (zf - zt) * t; pipe(kit.buf('metal', x, z), [[x, y - 0.07, z], [x + s * 0.07, y - 0.07, z], [x + s * 0.09, y - 0.02, z]], 0.01, U.RAIL, 6); } } // (tour 7:51, SmHnHHxbpaE 17:46)
  for (const z of [ZN, ZS]) {
    const s = z === ZN ? 1 : -1;
    block(kit, 'white', X0, z - 0.2, X1, z + 0.2, -1.0, 0, U.WHITE); kit.box('white', (X0 + X1) / 2, 0.36, z + s * 0.17, X1 - X0, 0.72, 0.06, 0, U.WHITE, 0.5);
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
  const h = 0.37, top = 0.72, bf = (key: 'pebble' | 'white' | 'granite', r: number, y0: number, y1: number, c: THREE.Color, uv: number, e: number) => kit.buf(key, x, z).softBox(x, (y0 + y1) / 2, z, 2 * r, y1 - y0, 2 * r, 0, c, uv, 'y', e);
  bf('pebble', h + 0.1, 0, FOOT, U.FOOT, 1, 0.014); bf('white', h + 0.05, FOOT, top, U.WHITE, 0.5, 0.012); bf('granite', h + 0.075, top, top + 0.05, U.SPECK, 0.5, 0.01); bf('white', h, top + 0.05, SOFFIT, U.SLATE, 0.5, 0.018);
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
  // over the track (tour 7:38–7:42): two perforated trays, three red pipes on black hangers, a galvanised duct, slate cross beams
  const M = g.b('metal'), PIPE = col('#9a2024'), ZINC = col('#a3a8aa');
  for (const [x, s] of [[X0, -1], [X1, 1]]) {
    const X = (d: number) => x + s * d, za = HS + 0.1, far = Math.abs((s > 0 ? XE : XW) - x);
    for (const [d, y, r] of [[2.3, 3.06, 0.085], [2.56, 3.05, 0.07], [2.8, 3.04, 0.055]]) { pipe(M, [[X(d), y, za], [X(d), y, S]], r, PIPE, 12); for (let z = za + 2.4; z < S; z += 6) pipe(M, [[X(d), y, z - 0.07], [X(d), y, z + 0.07]], r + 0.014, PIPE, 12); }
    for (const d of [0.86, 1.4]) { g.box(PERF, X(d), 3.14, (za + S) / 2, 0.42, 0.012, S - za, 0, col('#c9c7ba')); for (const e of [-0.21, 0.21]) g.box('metal', X(d + e), 3.17, (za + S) / 2, 0.012, 0.07, S - za, 0, ZINC); }
    if (far > 6) { g.box('metal', X(3.55), 3.12, (za + S) / 2, 0.62, 0.34, S - za, 0, ZINC); for (let z = za + 1.2; z < S; z += 1.5) g.box('metal', X(3.55), 3.12, z, 0.68, 0.4, 0.035, 0, col('#8d9294')); }
    for (let z = HS + 1; z < S; z += 2.015) { for (const d of [0.62, 1.1, 1.17, 1.63, 2.17, 2.92]) pipe(M, [[X(d), d > 2 ? 2.95 : 3.1, z], [X(d), CEIL, z]], 0.008, U.RAIL, 5); g.box('metal', X(1.12), 3.1, z, 1.04, 0.035, 0.035, 0, U.RAIL); g.box('metal', X(2.54), 2.95, z, 0.8, 0.04, 0.04, 0, U.RAIL); }
    for (let k = 0; k <= G.bays; k++) kit.box('white', (x + (s > 0 ? XE : XW)) / 2, CEIL - 0.09, Z(k), far, 0.18, 0.5, 0, U.SLATE, 0.5);
  }
}

/** Open black railing on a granite kerb, so that one can look down past it. */
function railing(kit: WorldKit, a: V2, b: V2): void {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(L / 1.5)); kit.segBox('granite', a, b, 0, 0.1, 0.16, U.SPECK, 0, 0, 0.5);
  void n; roundRails(kit, a, b, 0.1, [0.24, 0.48, 0.72, 0.96], 1.5, 0.022);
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
  // one deep beam from column to column, its lower arrises pale; floodlights in yokes under every second one, a conduit along them
  const BEAM = col('#66717f'), PALE = col('#b3b6b6'), xa = X0 - 1.45, xb = X1 + 1.45, M = g.b('metal');
  for (let k = 0; k <= G.bays; k++) {
    const z = Z(k), lo = SOFFIT - 1.3, hw = 0.27, e = 0.07, W = kit.buf('white', xm, z), face = (p: V2, q: V2, n: V2, c: THREE.Color) => W.quad(...([[xa, p], [xa, q], [xb, q], [xb, p]] as [number, V2][]).map(([x, w]) => W.vert(x, w[1], w[0], 0, n[1], n[0], x * 0.5, (w[0] + w[1]) * 0.5, c)) as [number, number, number, number]);
    face([z + hw, lo + e], [z + hw, SOFFIT], [1, 0], BEAM); face([z + hw - e, lo], [z + hw, lo + e], [0.7, -0.7], PALE); face([z - hw + e, lo], [z + hw - e, lo], [0, -1], PALE); face([z - hw, lo + e], [z - hw + e, lo], [-0.7, -0.7], PALE); face([z - hw, SOFFIT], [z - hw, lo + e], [-1, 0], BEAM);
    if (!FLOODS.includes(k)) continue;
    pipe(M, [[X0 + 0.6, lo - 0.02, z - 0.1], [X1 - 0.6, lo - 0.02, z - 0.1]], 0.014, col('#8d9294'), 6);
    for (let i = 0; i < 8; i++) flood(g, X0 + 2.0 + (i * (X1 - X0 - 4)) / 7, lo, z);
  }
}
const FLOODS = [1, 3, 5, 8, 10, 12];
/** Square LED flood under a beam: ribbed back, yoke, bright face. */
function flood(g: GroupKit, x: number, y: number, z: number): void {
  const M = g.b('metal'), K = col('#26282c'), h = y - 0.3;
  pipe(M, [[x - 0.2, h + 0.05, z], [x - 0.2, h + 0.17, z], [x - 0.15, h + 0.22, z], [x + 0.15, h + 0.22, z], [x + 0.2, h + 0.17, z], [x + 0.2, h + 0.05, z]], 0.014, K, 6); g.box('metal', x, y - 0.045, z, 0.12, 0.09, 0.12, 0, col('#8d9294'));
  g.b('dark').softBox(x, h + 0.03, z, 0.37, 0.06, 0.3, 0, K, 1, 'y', 0.02); for (let i = -3; i <= 3; i++) g.box('dark', x + i * 0.045, h + 0.085, z, 0.008, 0.05, 0.24, 0, K); g.box('metal', x, h - 0.012, z, 0.37, 0.024, 0.3, 0, col('#3b3e44'));
  g.light(x, h - 0.026, z, 0.31, 0.006, 0.24); for (let i = 0; i < 6; i++) g.light(x, h + 0.02 - i * 0.004, z, 0.3, 0.002, 0.24); // (the hidden ones only count towards its strength: render/StaticScene.ts)
}

// ------------------------------------------------------------------------------------------------ the court
function court(kit: WorldKit, g: GroupKit): void {
  const c = kit.collision, y = Y + 0.02, xm = (X0 + X1) / 2, F = g.fb('parquet'), P = g.fb('paint'), BLUE = col('#33409a'), WHITE = col('#eef0ee'), ORANGE = col('#d98b45');
  // maple in strips of slightly different tone
  for (let i = 0; i < 13; i++) { const a = X0 + (i * (X1 - X0)) / 13, b = X0 + ((i + 1) * (X1 - X0)) / 13; F.flatPoly(rect(a, FOOT_N - 0.05, b, FOOT_S + 0.05), y, col('#e2c48c').multiplyScalar(0.96 + 0.08 * hash2(i, 5.5)), 1.5); }
  const line = (x0: number, z0: number, x1: number, z1: number, q: THREE.Color, w = 0.05, up = 0.006) => P.flatPoly(rect(Math.min(x0, x1) - w / 2, Math.min(z0, z1) - w / 2, Math.max(x0, x1) + w / 2, Math.max(z0, z1) + w / 2), y + up, q, 1);
  const frame = (x0: number, z0: number, x1: number, z1: number, q: THREE.Color, up: number) => { line(x0, z0, x1, z0, q, 0.05, up); line(x0, z1, x1, z1, q, 0.05, up); line(x0, z0, x0, z1, q, 0.05, up); line(x1, z0, x1, z1, q, 0.05, up); };
  const arc = (cx: number, cz: number, r: number, a0: number, a1: number, q: THREE.Color, up = 0.006) => { const n = Math.ceil((Math.abs(a1 - a0) * r) / 0.45), e = (k: number, d: number): V2 => { const a = a0 + ((a1 - a0) * k) / n; return [cx + Math.cos(a) * (r + d), cz + Math.sin(a) * (r + d)]; }; for (let k = 0; k < n; k++) P.flatPoly([e(k, -0.025), e(k + 1, -0.025), e(k + 1, 0.025), e(k, 0.025)], y + up, q, 1); };
  const mids = HOOPS.map((k) => Z(k + 0.5));
  for (const [i, z] of mids.entries()) {
    const a = X0 + 1.1, b = X1 - 1.1, h = 7.4;
    frame(a, z - h, b, z + h, BLUE, 0.006); line(xm, z - h, xm, z + h, BLUE); arc(xm, z, 1.8, 0, Math.PI * 2, BLUE);
    for (const [x, s] of [[a, 1], [b, -1]]) { frame(Math.min(x, x + s * 5.8), z - 2.45, Math.max(x, x + s * 5.8), z + 2.45, BLUE, 0.007); arc(x + s * 5.8, z, 1.8, -Math.PI / 2, s * Math.PI - Math.PI / 2, BLUE, 0.007); arc(x + s * 1.3, z, 6.6, s > 0 ? -1.3 : Math.PI - 1.3, s > 0 ? 1.3 : Math.PI + 1.3, BLUE, 0.008); }
    frame(xm - 9, z - 4.5, xm + 9, z + 4.5, WHITE, 0.009); for (const s of [-3, 3]) line(xm + s, z - 4.5, xm + s, z + 4.5, WHITE, 0.05, 0.009);
    if (i !== 1) for (const s of [-1, 1]) { frame(xm + s * 6.2 - 3, z - 6.7, xm + s * 6.2 + 3, z + 6.7, ORANGE, 0.01); line(xm + s * 6.2 - 3, z, xm + s * 6.2 + 3, z, ORANGE, 0.05, 0.01); line(xm + s * 6.2, z - 6.7, xm + s * 6.2, z - 2, ORANGE, 0.05, 0.01); line(xm + s * 6.2, z + 2, xm + s * 6.2, z + 6.7, ORANGE, 0.05, 0.01); }
    goal(g, X0, z, Y, 0); goal(g, X1, z, Y, Math.PI);
  }
  // red carpet round the north court: across the hall, along the west wall, back along the stands (tour 7:46–7:56); the table with the cups on it, a second bare one
  const zc = (mids[0] + mids[1]) / 2, CARPET = col('#a81d2f');
  P.flatPoly(rect(X0 + 1, zc - 0.8, X1 - 0.5, zc + 0.8), y + 0.014, CARPET, 1); P.flatPoly(rect(X0 + 1, FOOT_N + 1.8, X0 + 2.5, zc - 0.8), y + 0.014, CARPET, 1); P.flatPoly(rect(X0 + 1, FOOT_N + 0.3, xm - 2, FOOT_N + 1.8), y + 0.014, CARPET, 1);
  // tables in pleated cloth, one with the four cups; blue plastic chairs; the net across the north court
  dressedTable(kit, g, 30.4, FOOT_N + 1.05, Y, 2.0, 0.6, '#c9a89c', '#8a2740'); plasticChair(g, 31.9, FOOT_N + 1.3, Y, -2.5);
  const tx = 39.6; dressedTable(kit, g, tx, zc, Y, 2.9, 0.72, '#c9a89c', '#7c1f38'); for (let i = 0; i < 4; i++) cup(g, tx - 1.15 + i * 0.4, zc + 0.05, Y + 0.77, -Math.PI / 2 + 0.08 * Math.sin(i * 5));
  plasticChair(g, tx - 1.95, zc + 0.1, Y, 2.9); for (const [x, z] of [[tx - 1.95, zc + 0.1], [31.9, FOOT_N + 1.3]]) c.addPolygon(rect(x - 0.24, z - 0.24, x + 0.24, z + 0.24), 0.8, 'wood', 'prop', Y);
  { const x = X0 + 0.95, z = mids[0] + 1.3; plasticChair(g, x, z, Y, 0.1, 5); c.addPolygon(rect(x - 0.26, z - 0.26, x + 0.26, z + 0.26), 1.3, 'wood', 'prop', Y); }
  volleyNet(kit, g, xm, mids[0], Y);
  // pink and blue mats at the south end (SmHn 17:50, 2025; a year before they lay at the north end, ZyeL 17:14)
  const mx0 = X0 + 1.4, mx1 = mx0 + 10, mz1 = FOOT_S - 0.5, mz0 = mz1 - 10.5;
  g.fb('paint').flatPoly(rect(mx0, mz0, mx1, mz1), y + 0.035, col('#2f62a8'), 1);
  for (const [a, b] of [[mx0 + 0.9, mx0 + 4.75], [mx0 + 5.25, mx1 - 0.9]]) P.flatPoly(rect(a, mz0 + 0.9, b, mz1 - 0.9), y + 0.039, col('#b8385a'), 1);
  for (const [a, b] of [[mx0 + 1.6, mx0 + 4.1], [mx0 + 5.9, mx1 - 1.6]]) for (const x of [a, b]) P.flatPoly(rect(x - 0.03, mz0 + 1.2, x + 0.03, mz1 - 1.2), y + 0.043, WHITE, 1);
}
