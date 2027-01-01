import * as THREE from 'three';
import { hash2 } from '../geom';
import { col, type WorldKit } from '../kit';
import { GJB_AUDI, GJB_FOOD, GJB_G, GJB_GYM, GJB_L1, GJB_PIT, type V2 } from '../layout';
import type { SignUVs } from '../signs';
import { cup, dressedTable, goal, plasticChair, volleyNet } from './courtkit';
import { skin } from './faceKit';
import { C, ceiling, flight, wall } from './rooms';
import { GSIGN, gymMaterials, gymSigns, PERF } from './gymkit';
import { pipe } from './seats';
import { block, FOOT, handrail, openStair, parapet, roundRails, shutDoor, U, V3 } from './undercroft';
import { carve, rect, type GroupKit, segPoly } from './util';

/**
 * The SPORTS HALL under the Quad (plan: GJB_G in layout.ts): maple courts two storeys below the side entrance, all of it under the ground outside, white walls
 * with fins and tall narrow windows (dark: no daylight comes in), and round it on the entrance's level the open galleries with their red running track, slate
 * columns on white and granite feet, over them a terracotta band and the clerestory of the next storey (in the east the food hall's glass front, gjb/foodhall.ts),
 * red pipes and steel trays under black ceilings, deep slate beams with floodlights across the court. At both ends stands of grey granite lead up under the gallery between
 * two white piers: in the north to the foyer at the foot of the wide flight from the admission hall (gjb/admission.ts), in
 * the south to a passage with a painted wall and doors, from which a stair goes up to the gallery.
 * Sources: tour 7:38–8:02, SmHnHHxbpaE 17:38–17:54 (2025), ZyeLAVjgiYk 17:02–17:20 (2024). Depth from the net posts and the players:
 * the parapets stand 7 m over the court. Ours: that stair, the gallery's west side, what lies behind the shut doors.
 */
/** heights count from the storey's floor (GJB_G.y, world/raise.ts) */
const G = GJB_G, [X0, X1] = G.pit, [ZN, ZS] = G.rails, LOW = G.low - G.y, Y = G.court - G.y, SOFFIT = GJB_L1 - G.slab - G.y, CAP = G.up1 - G.slab - G.y, XE = G.wallE, XW = G.wallW, HS = G.hall[3], S = G.south;
const PITCH = (ZS - ZN) / G.bays, Z = (k: number): number => ZN + PITCH * k, CEIL = CAP - 0.05, FLOOR = 0.03, PIERS = [X0 + (X1 - X0) / 3, X1 - (X1 - X0) / 3];
const ROWS = G.rows, D = G.rowD, H = G.rowH, [SN, SS] = G.stands, FOOT_N = SN + ROWS * D, FOOT_S = SS - ROWS * D;
/** the tall slots in the walls */
const SL0 = Y + 0.4, SL1 = -0.9;
/** basketball goals stand before every fourth of them (SmHnHHxbpaE 17:48–17:52), red hose boxes beside two others, banners on fins of the northern half */
const HOOPS = [2, 6, 10], HOSES = [4, 8], BANNERS = [1, 3, 5];
const LINO = col('#a9a8a2'), BAND = [CAP - 0.35, CAP + 0.42] as V2;
/** the hall's own black ceiling, level with that of the storey over the galleries: its beams end little over the band (tour 7:46, 7:56) */
const LID = 3.92 - G.y, DEEP = 1.3;
/** how far the clerestory stands back from the court's edge: round it, and in the east (the food hall's glass) */
const BACK = 1.5, BE = GJB_FOOD.x0 - X1;

/** `near`: what is only seen from the hall's own storeys; `twin`: the courts' equipment once more, coarse, for the view from the cafeteria. */
export function buildSportsHall(kit: WorldKit, g: GroupKit, near: GroupKit, twin: GroupKit, signs: SignUVs): void {
  for (const p of GJB_PIT.parts) kit.collision.addPit(p.poly, p.y);
  gymMaterials(kit);
  shell(kit, g, signs);
  stands(kit, g);
  ends(near.pen(), near, signs);
  galleries(kit, g, near);
  roof(kit, g);
  court(kit, g);
  equipment(near.pen(), near); equipment(twin.pen(), twin);
}

// ------------------------------------------------------------------------------------------------ the pit's walls
function shell(kit: WorldKit, g: GroupKit, signs: SignUVs): void {
  const c = kit.collision, z0 = G.flight[3];
  for (const x of [X0, X1]) {
    const s = x === X0 ? 1 : -1, out = x - s * 0.3; // s: towards the court
    const D1 = GJB_GYM.door[1], runs: [number, number, number][] = [[D1, S, 0]]; // (north of D1 the way to the gym)
    for (const [za, zb, top] of runs) c.addPolygon(rect(Math.min(x, out), za, Math.max(x, out), zb === S ? S + 0.3 : zb), top - Y, 'concrete', 'wall', Y);
    const mid = Array.from({ length: G.bays }, (_, k) => Z(k + 0.5)).filter((z) => z > FOOT_N + 0.6 && z < FOOT_S - 0.6), BK = 'blockwork' as const;
    for (const [za, zb, top] of runs) {
      const p: V2 = [x, s > 0 ? zb : za], q: V2 = [x, s > 0 ? za : zb], at = (z: number) => Math.abs(z - p[1]), up = top || 0.1;
      // painted blocks up to the cap of the parapet (its gallery side is plaster); smooth reveals in the slots
      skin(kit, BK, p, q, Y, up, 0.3, mid.filter((z) => z > za && z < zb).map((z) => ({ s0: at(z) - 0.38, s1: at(z) + 0.38, y0: SL0, y1: Math.min(SL1, top - 0.5) })), U.WHITE);
      if (!top) { const f = (o: number): V2 => [x + s * 0.005, o], lo = Math.max(za, ZN), hi = Math.min(zb, ZS); kit.segBox(BK, f(s > 0 ? hi : lo), f(s > 0 ? lo : hi), up, 0.72, 0.02, U.WHITE, 0, 0, 0.5); }
    }
    for (const z of mid) {
      const h = SL1 - SL0, ym = (SL0 + SL1) / 2, xg = x - s * 0.2;
      if (s > 0) slotLight(g, xg - 0.03, z); else kit.box('glass', xg - s * 0.03, ym, z, 0.03, h, 0.76, 0, col('#4a4447'));
      for (const e of [-1, 1]) kit.box('white', x - s * 0.13, ym, z + e * 0.375, 0.24, h, 0.016, 0, U.WHITE, 0.5), kit.box('metal', xg, ym, z + e * 0.345, 0.06, h, 0.05, 0, U.RAIL);
      kit.box('white', x - s * 0.13, SL0 + 0.008, z, 0.28, 0.02, 0.77, 0, U.WHITE, 0.5); kit.box('white', x - s * 0.13, SL1 - 0.008, z, 0.24, 0.016, 0.76, 0, U.WHITE, 0.5);
      for (const y of [SL0 + 0.035, Y + 2.1, SL1 - 0.035]) kit.box('metal', xg, y, z, 0.06, 0.05, 0.66, 0, U.RAIL);
    }
    for (let k = 0; k <= G.bays; k++) {
      const z = Z(k), x1 = x + s * 0.37, w = 0.58;
      kit.buf(BK, x, z).softBox((x + x1) / 2, (Y + 0.72) / 2, z, 0.37, 0.72 - Y, 2 * w, 0, U.WHITE, 0.5, 'y', 0.012); kit.collision.addPolygon(rect(Math.min(x, x1), z - w, Math.max(x, x1), z + w), 1.0 - Y, 'concrete', 'wall', Y);
      kit.buf('granite', x, z).softBox((x + x1) / 2, 0.745, z, 0.45, 0.05, 2 * w + 0.08, 0, U.SPECK, 0.5, 'y', 0.01); // (the parapet's cap runs on over the fin)
      const q = BANNERS.indexOf(k); if (q >= 0) banner(kit, g, gymSigns(kit).banners[(q + (s > 0 ? 1 : 0)) % 2], x1, z, s);
    }
    for (const k of HOSES) hoseBox(kit, x + s * 0.37, Z(k) + 0.3, s);
    kit.box('concrete', x + s * 0.02, Y + 0.1, (FOOT_N + FOOT_S) / 2, 0.05, 0.2, FOOT_S - FOOT_N, 0, U.DARK);
  }
  // south wall of the passage (the foyer's north wall is the gym's, gjb/gym.ts)
  c.addPolygon(rect(X0 - 0.3, S, X1 + 0.3, S + 0.3), -LOW, 'concrete', 'wall', LOW); kit.box('white', (X0 + X1) / 2, LOW / 2, S + 0.05, X1 - X0, -LOW, 0.1, 0, col('#e6d9c2'), 0.5);
  for (const [za, zb] of [[z0, SN], [SS, S]]) g.fb('polished').flatPoly(rect(X0, za, X1, zb), LOW + 0.02, LINO, 2);
}

/** Banner of heavy cloth on a fin, hung from the parapet's cap: a little belly and two soft folds. */
/** Sheet facing the court on which the day stands, `y0` … `y1`, z0 … z1. */
function dayQuad(g: GroupKit, x: number, z0: number, z1: number, y0: number, y1: number, k: number, tint: readonly [number, number, number] = [1, 1, 1]): void {
  const B = g.day, c = col('#ffffff').setRGB(k * tint[0], k * tint[1], k * tint[2]), v = (z: number, y: number) => B.vert(x, y, z, 1, 0, 0, z, y, c); B.quad(v(z1, y0), v(z0, y0), v(z0, y1), v(z1, y1));
}
/** What the slots of the west wall show (SmHnHHxbpaE 17:49–17:52): a passage with painted block walls in daylight, here a column, there louvres or bars; paler at its foot. */
function slotLight(g: GroupKit, x: number, z: number): void {
  const i = Math.round((z - Z(0.5)) / PITCH), a = z - 0.38, b = z + 0.38, foot = SL0 + 0.95, k = 0.62 + 0.16 * hash2(i, 4.4);
  dayQuad(g, x, a, b, foot, SL1, k); dayQuad(g, x, a, b, SL0, foot, k * 0.62, [1, 0.98, 0.94]);
  if (i === 8 || i === 9) { const e = i === 8 ? 0.02 : -0.06; dayQuad(g, x + 0.004, z + e - 0.34, z + e, SL0 + 0.3, SL1, 0.2, [0.86, 0.95, 1.15]); }
  else if (i === 7) for (let y = foot + 0.2; y < SL1; y += 0.085) g.box('metal', x + 0.02, y, z, 0.02, 0.02, 0.76, 0, col('#b9bdbf'));
  else if (i === 6) for (let q = a + 0.07; q < b; q += 0.1) g.box('metal', x + 0.02, (foot + SL1) / 2, q, 0.02, SL1 - foot, 0.018, 0, col('#9aa0a3'));
  else for (let y = SL0 + 0.4; y < SL1 - 0.1; y += 0.4) g.box('white', x + 0.006, y, z, 0.008, 0.01, 0.76, 0, col('#c4c6c6'), 0.5);
}
/** Window in the west gallery's outer wall: dark frame, a bar across or upright bars, the day on it. */
function dayWindow(g: GroupKit, x: number, z: number, w: number, y0: number, y1: number, bars = 0): void {
  dayQuad(g, x + 0.03, z - w / 2, z + w / 2, y0, y1, 0.95); const F = col('#3a3f46'), ym = (y0 + y1) / 2;
  for (const s of [-1, 1]) { g.box('metal', x + 0.03, ym, z + s * w / 2, 0.08, y1 - y0 + 0.06, 0.055, 0, F); g.box('metal', x + 0.03, s > 0 ? y1 : y0, z, 0.08, 0.055, w, 0, F); }
  if (bars) for (let q = z - w / 2 + bars; q < z + w / 2 - 0.03; q += bars) g.box('metal', x + 0.045, ym, q, 0.02, y1 - y0, 0.018, 0, F); else g.box('metal', x + 0.04, y0 + (y1 - y0) * 0.68, z, 0.05, 0.035, w, 0, F);
}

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
    // the floor's own edge over the top row: a granite kerb a hair proud of the slabs, its nose rounded
    if (!i) { kit.box('granite', xm, (top + LOW + 0.012) / 2, z + s * (D / 2 + 0.14), w, LOW + 0.012 - top, 0.27, 0, col('#8a8b8b'), 0.5); kit.buf('granite', xm, z).softBox(xm, LOW - 0.02, z + s * (D / 2 + 0.125), w, 0.1, 0.3, 0, col('#9a9b9a'), 0.5, 'x', 0.02); }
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
  openStair(kit, h1, h0, LOW, 0, z0 + 0.06, 20, z0, z1, -1); handrail(kit, [h1 - 0.1, LOW + 1.02, z1 - 0.08], [h0, 1.02, z1 - 0.08]);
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
function slateColumn(kit: WorldKit, x: number, z: number, to = LID): void {
  const h = 0.37, top = 0.72, bf = (key: 'white' | 'granite', r: number, y0: number, y1: number, c: THREE.Color, uv: number, e: number) => kit.buf(key, x, z).softBox(x, (y0 + y1) / 2, z, 2 * r, y1 - y0, 2 * r, 0, c, uv, 'y', e);
  bf('granite', h + 0.1, 0, FOOT, U.FOOT, 1.5, 0.014); bf('white', h + 0.05, FOOT, top, U.WHITE, 0.5, 0.012); bf('granite', h + 0.075, top, top + 0.05, U.SPECK, 0.5, 0.01); bf('white', h, top + 0.05, to, U.SLATE, 0.5, 0.018);
  kit.collision.addPolygon(rect(x - h - 0.08, z - h - 0.08, x + h + 0.08, z + h + 0.08), to, 'concrete', 'column');
}
function galleries(kit: WorldKit, g: GroupKit, near: GroupKit): void {
  const [h0, h1, z0h] = G.stairS, F = g.fb('polished'), c = kit.collision;
  for (const r of carve([20, HS + 0.1, XE, S], [[X0, ZN, X1, ZS], [h0, z0h, h1, S]])) F.flatPoly(rect(...r), FLOOR, LINO, 2);
  F.flatPoly(rect(20, G.link.z1 + 0.1, G.hall[0], HS + 0.1), FLOOR, LINO, 2);
  // the stair up to the small halls' lobby (audi.ts) behind the opening in the south wall
  { const { x: [a0, a1], z: [f, h], n } = G.toAudi, H = -G.y, run = (h - f) / n, am = (a0 + a1) / 2, LO = col('#8d8f8c');
    F.flatPoly(rect(a0, S, a1, f), FLOOR, LINO, 2); c.addRamp(rect(a0, f, a1, h), [am, f], [am, h], 0, H, 'concrete', 'stair');
    for (let i = 0; i < n; i++) { const z = f + (i + 0.5) * run, t = (H * (i + 1)) / n; kit.box('granite', am, t / 2, z, a1 - a0, t, run + 0.004, 0, i % 4 < 2 ? col('#77756f') : col('#a9a69e'), 0.5); kit.box('dark', am, t - H / n / 2 - 0.02, z - run / 2 - 0.003, a1 - a0, H / n - 0.05, 0.006, 0, col('#3a3936')); }
    for (const [x, s] of [[a0, 1], [a1, -1]]) { kit.box('white', x - s * 0.05, H / 2, (S + h) / 2, 0.1, H, h - S, 0, LO, 0.5); handrail(kit, V3(x + s * 0.08, 0.92, f), V3(x + s * 0.08, H + 0.92, h)); }
    kit.box('white', am, (2.5 + H + 2.7) / 2, S + 0.22, a1 - a0, H + 0.2, 0.05, 0, U.WHITE, 0.5); }
  // running track: a loop along the parapets
  const t = 2.6, m = 0.48, B = g.fb('paint'); for (const r of carve([X0 - m - t, ZN - m - t, X1 + m + t, ZS + m + t], [[X0 - m, ZN - m, X1 + m, ZS + m]])) B.flatPoly(rect(...r), FLOOR + 0.005, U.TRACK, 1);
  // parapets, columns on them; a second row in the wide east gallery
  for (const x of [X0, X1]) {
    const e = x === X0 ? -0.12 : 0.12;
    for (let k = 0; k <= G.bays; k++) { if (k < G.bays) parapet(kit, [x + e, Z(k) + 0.4], [x + e, Z(k + 1) - 0.4], 0, x === X0 ? 1 : -1); slateColumn(kit, x + e, Z(k)); }
  }
  for (const [z, e] of [[ZN, -0.06], [ZS, 0.06]]) { const xs = [X0, ...PIERS, X1]; for (let i = 0; i < 3; i++) parapet(kit, [xs[i] + 0.4, z + e], [xs[i + 1] - 0.4, z + e], 0, z === ZN ? -1 : 1); for (const x of PIERS) slateColumn(kit, x, z + e); }
  for (let k = 0; k <= G.bays; k++) slateColumn(kit, 55.5, Z(k), CAP);
  // outer walls: white over a joint and a granite skirting; shut doors
  const W = (a: V2, b: V2, ops: [number, number, number][] = [], side = 1) => {
    wall(kit, a, b, { y0: 0, top: CEIL, colTop: CAP, thick: 0.2, color: U.WHITE, openings: ops.map(([at, w, h]) => ({ at, w, h, kind: 'open' as const })) });
    const d = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / d, uz = (b[1] - a[1]) / d; let s = 0;
    for (const [at, w] of [...ops, [d, 0, 0]] as [number, number, number][]) { const e = at - w / 2; if (e - s > 0.05) { const p: V2 = [a[0] + ux * s, a[1] + uz * s], q: V2 = [a[0] + ux * e, a[1] + uz * e]; kit.segBox('granite', p, q, 0, 0.3, 0.05, U.SPECK, side * 0.115, 0, 0.5); kit.segBox('dark', p, q, 1.06, 1.075, 0.03, col('#8b8b87'), side * 0.1); } s = at + w / 2; }
  };
  W([XW - 0.1, G.link.z1 + 0.2], [XW - 0.1, S], [], -1); W([XW - 0.1, G.link.z1 + 0.1], [G.hall[0], G.link.z1 + 0.1], [], -1);
  W([XE, G.core[3]], [XE, S], [], 1);
  W([XW - 0.1, S + 0.1], [XE, S + 0.1], [[(GJB_AUDI.link[0] + GJB_AUDI.link[2]) / 2 - XW + 0.1, GJB_AUDI.link[2] - GJB_AUDI.link[0], 2.5]], -1);
  for (let k = 0; k < G.bays; k++) {
    const z = Z(k + 0.5);
    if ([1, 3, 8, 9].includes(k)) shutDoor(near, [XW, z], [1, 0], 0, 1.0, col('#3f4650'));
    if (k !== 1 && k !== 0 && k % 4 !== 2) shutDoor(near, [XE - 0.1, z + 0.6], [-1, 0], 0, k % 3 ? 1.0 : 1.8, U.SLATE_DK);
  }
  // daylight on the west side (SmHnHHxbpaE 17:49–17:52, from the south end): two windows, doors with narrow panes beside them, a barred one, blank wall, a wide one
  for (const [k, o, w, b] of [[11, 0, 1.7, 0], [10, 0, 1.7, 0], [9, 0.95, 0.5, 0], [8, 0.95, 0.5, 0], [8, -0.95, 0.5, 0], [7, -0.3, 2.0, 0.13], [7, 1.35, 0.4, 0], [4, 0.2, 2.2, 0], [12, 0, 1.7, 0]]) dayWindow(g, XW, Z(k + 0.5) + o, w, 0.95, 2.35, b);
  // south side: the open way to the small halls (audi.ts), the doors seen behind the rail in tour 7:50
  for (const x of [36.4, 39.6, 42.8, 46, 49.2, 52.6, 56.4]) shutDoor(near, [x, S], [0, -1], 0, 1.0, U.SLATE_DK);
  void c;
  // ceilings: black, with trays and red pipes along the long sides; lines of light
  for (const r of [...carve([20, HS, XE, S + 0.1], [[X0, ZN, X1, ZS]]), [XW, G.link.z1 + 0.2, G.hall[0], HS] as const]) ceiling(kit, rect(r[0], r[1], r[2], r[3]), CEIL, col('#4a2320'), g);
  for (let k = 0; k < G.bays; k++) for (const x of [X0 - 2.0, X1 + 2.0, 57.3]) { const z = Z(k + 0.5); g.box('metal', x, CEIL - 0.09, z, 0.14, 0.05, 1.3, 0, C.white); g.light(x, CEIL - 0.125, z, 0.09, 0.02, 1.24); }
  for (const z of [(HS + ZN) / 2, ZS + 2.0, S - 2.2]) for (let k = 0; k < 6; k++) { const x = X0 + 2.2 + k * 4.32; if (z > ZS + 3 && x < h1 + 0.6) continue; g.box('metal', x, CEIL - 0.09, z, 1.3, 0.05, 0.14, 0, C.white); g.light(x, CEIL - 0.125, z, 1.24, 0.02, 0.09); }
  for (const z of [S - 1.5, S - 4.6]) { g.box('metal', 23, CEIL - 0.09, z, 1.3, 0.05, 0.14, 0, C.white); g.light(23, CEIL - 0.125, z, 1.24, 0.02, 0.09); } // (before the way to the small halls)
  // over the track (tour 7:38–7:42): two perforated trays, three red pipes on black hangers, a galvanised duct, slate cross beams
  const M = near.b('metal'), PIPE = col('#9a2024'), ZINC = col('#a3a8aa');
  for (const [x, s] of [[X0, -1], [X1, 1]]) {
    const X = (d: number) => x + s * d, za = HS + 0.1, far = Math.abs((s > 0 ? XE : XW) - x);
    for (const [d, y, r] of [[2.3, CEIL - 0.39, 0.085], [2.56, CEIL - 0.4, 0.07], [2.8, CEIL - 0.41, 0.055]]) { pipe(M, [[X(d), y, za], [X(d), y, S]], r, PIPE, 12); for (let z = za + 2.4; z < S; z += 6) pipe(M, [[X(d), y, z - 0.07], [X(d), y, z + 0.07]], r + 0.014, PIPE, 12); }
    for (const d of [0.86, 1.4]) { near.box(PERF, X(d), CEIL - 0.31, (za + S) / 2, 0.42, 0.012, S - za, 0, col('#c9c7ba')); for (const e of [-0.21, 0.21]) near.box('metal', X(d + e), CEIL - 0.28, (za + S) / 2, 0.012, 0.07, S - za, 0, ZINC); }
    if (far > 6) { near.box('metal', X(3.55), CEIL - 0.33, (za + S) / 2, 0.62, 0.34, S - za, 0, ZINC); for (let z = za + 1.2; z < S; z += 1.5) near.box('metal', X(3.55), CEIL - 0.33, z, 0.68, 0.4, 0.035, 0, col('#8d9294')); }
    for (let z = HS + 1; z < S; z += 2.015) { for (const d of [0.62, 1.1, 1.17, 1.63, 2.17, 2.92]) pipe(M, [[X(d), CEIL - (d > 2 ? 0.5 : 0.35), z], [X(d), CEIL, z]], 0.008, U.RAIL, 5); near.box('metal', X(1.12), CEIL - 0.35, z, 1.04, 0.035, 0.035, 0, U.RAIL); near.box('metal', X(2.54), CEIL - 0.5, z, 0.8, 0.04, 0.04, 0, U.RAIL); }
    for (let k = 0; k <= G.bays; k++) kit.box('white', (x + (s > 0 ? XE : XW)) / 2, CEIL - 0.09, Z(k), far, 0.18, 0.5, 0, U.SLATE, 0.5);
  }
}

/** Over the court: terracotta band, dark clerestory with a rail, beams with floodlights. */
function roof(kit: WorldKit, g: GroupKit): void {
  const xm = (X0 + X1) / 2, zm = (ZN + ZS) / 2, [b0, b1] = BAND;
  const pale = col('#4c5f6e'), zE = GJB_FOOD.z0, M = g.b('metal');
  for (const [x, s, o] of [[X0, -1, BACK], [X1, 1, BE]]) {
    kit.box('white', x + s * 0.2, (b0 + b1) / 2, zm, 0.3, b1 - b0, ZS - ZN + 0.6, 0, U.TERRA, 0.5); kit.box('dark', x + s * (0.35 + o) / 2, b1 - 0.03, zm, o - 0.3, 0.05, ZS - ZN + 1, 0, U.BLACK);
    for (const y of [b1 + 0.16, b1 + 0.5, b1 + 0.84]) pipe(kit.buf('metal', x, zm), [[x + s * 0.3, y, ZN], [x + s * 0.3, y, ZS]], 0.018, U.RAIL, 7);
    if (s < 0) { upperWalk(g, x - o); continue; }
    // (the glass in the east is the food hall's from its north wall on; over the lid a black board behind it)
    const z0 = ZN - BACK, z1 = zE; kit.buf('glass', x, zm).wallQuad([x + o - 0.03, z0], [x + o - 0.03, z1], b1, LID, pale); // (only its court side: PESU 52 looks down through it)
    for (let z = ZN + 1.3; z < z1; z += 2.015) kit.box('metal', x + o - 0.06, (b1 + LID) / 2, z, 0.08, LID - b1, 0.06, 0, U.RAIL);
    kit.box('dark', x + o - 0.05, (LID + SOFFIT) / 2, (zE + ZS) / 2 + 0.4, 0.04, SOFFIT - LID, ZS - zE + 0.9, 0, U.BLACK);
  }
  for (const [z, s] of [[ZN, -1], [ZS, 1]]) {
    kit.box('white', xm, (b0 + b1) / 2, z + s * 0.2, X1 - X0, b1 - b0, 0.3, 0, U.TERRA, 0.5); if (s > 0) kit.box('glass', (X0 - BACK + X1 + BE) / 2, (b1 + LID) / 2, z + s * BACK, X1 - X0 + BACK + BE, LID - b1, 0.06, 0, pale); else kit.buf('glass', xm, z).wallQuad([X0 - BACK, z - BACK + 0.03], [X1 + BE, z - BACK + 0.03], b1, LID, pale); kit.box('dark', xm, b1 - 0.03, z + s * 0.9, X1 - X0 + 1, 0.05, 1.2, 0, U.BLACK);
    for (let x = X0 - 0.4; x < X1 + 0.6; x += 2.03) kit.box('metal', x, (b1 + LID) / 2, z + s * (BACK - 0.06), 0.06, LID - b1, 0.08, 0, U.RAIL);
    for (const y of [b1 + 0.16, b1 + 0.5, b1 + 0.84]) pipe(kit.buf('metal', xm, z), [[X0, y, z + s * 0.3], [X1, y, z + s * 0.3]], 0.018, U.RAIL, 7);
  }
  ceiling(kit, rect(X0 - BACK, ZN - BACK, X1 + BE, ZS + BACK), LID, col('#15171b'));
  // one deep beam from column to column, its lower arrises pale; floodlights in yokes under every second one, a conduit along them
  const BEAM = col('#5a6575'), PALE = col('#a19a92'), xa = X0 - BACK + 0.05, xb = X1 + BE - 0.08;
  for (let k = 0; k <= G.bays; k++) {
    const z = Z(k), lo = LID - DEEP, hw = 0.27, e = 0.07, W = kit.buf('white', xm, z), face = (p: V2, q: V2, n: V2, c: THREE.Color) => W.quad(...([[xa, p], [xb, p], [xb, q], [xa, q]] as [number, V2][]).map(([x, w]) => W.vert(x, w[1], w[0], 0, n[1], n[0], x * 0.5, (w[0] + w[1]) * 0.5, c)) as [number, number, number, number]);
    face([z + hw, lo + e], [z + hw, LID], [1, 0], BEAM); face([z + hw - e, lo], [z + hw, lo + e], [0.7, -0.7], PALE); face([z - hw + e, lo], [z + hw - e, lo], [0, -1], PALE); face([z - hw, lo + e], [z - hw + e, lo], [-0.7, -0.7], PALE); face([z - hw, LID], [z - hw, lo + e], [-1, 0], BEAM);
    for (const x of [xa + 0.02, xb - 0.02]) { kit.box('white', x, (lo + e + LID) / 2, z, 0.04, LID - lo - e, hw * 2 - 0.004, 0, BEAM); kit.box('white', x, lo + e / 2 + 0.002, z, 0.04, e, (hw - e / 2) * 2 - 0.01, 0, PALE); } // (their ends are seen from the cafeteria)
    if (!FLOODS.includes(k)) continue;
    pipe(M, [[X0 + 0.6, lo - 0.02, z - 0.1], [X1 - 0.6, lo - 0.02, z - 0.1]], 0.014, col('#8d9294'), 6);
    for (let i = 0; i < 8; i++) flood(g, X0 + 2.0 + (i * (X1 - X0 - 4)) / 7, lo, z);
  }
}
const FLOODS = [1, 3, 5, 8, 10, 12];
/** What one sees over the band in the west (SmHnHHxbpaE 17:49–17:52): the walk of the storey above, pale wall and ceiling, a duct, tubes of light; the windows stand over those of the gallery. */
function upperWalk(g: GroupKit, x: number): void {
  const z0 = ZN - BACK, z1 = ZS + BACK, zm = (z0 + z1) / 2, b = BAND[1], top = LID - 0.16, wide = X0 - x, P = col('#c3cfcf'), M = g.b('metal');
  g.box('white', x - 0.05, (b + LID) / 2, zm, 0.1, LID - b, z1 - z0, 0, P, 0.5); g.box('white', x + wide / 2, top + 0.04, zm, wide - 0.2, 0.08, z1 - z0, 0, col('#dfe6e4'), 0.5);
  pipe(M, [[x + 0.5, top - 0.3, z0], [x + 0.5, top - 0.3, z1]], 0.17, col('#a7aeb0'), 12); for (let z = z0 + 1.2; z < z1; z += 1.5) pipe(M, [[x + 0.5, top - 0.3, z - 0.02], [x + 0.5, top - 0.3, z + 0.02]], 0.185, col('#8f979a'), 12);
  for (let k = 0; k < G.bays; k++) { const z = Z(k + 0.5); g.box('metal', x + 1.0, top - 0.03, z, 0.14, 0.05, 1.3, 0, C.white); g.light(x + 1.0, top - 0.065, z, 0.09, 0.02, 1.24); }
  for (const [k, o, w, bar] of [[11, 0, 2.2, 0.13], [10, 0, 2.2, 0.13], [7, -0.3, 2.2, 0.13], [4, 0.2, 2.2, 0]]) dayWindow(g, x, Z(k + 0.5) + o, w, b + 0.45, b + 1.75, bar);
}
/** Square LED flood under a beam: ribbed back, yoke, bright face. */
function flood(g: GroupKit, x: number, y: number, z: number): void {
  const M = g.b('metal'), K = col('#26282c'), h = y - 0.3;
  pipe(M, [[x - 0.2, h + 0.05, z], [x - 0.2, h + 0.17, z], [x - 0.15, h + 0.22, z], [x + 0.15, h + 0.22, z], [x + 0.2, h + 0.17, z], [x + 0.2, h + 0.05, z]], 0.014, K, 6); g.box('metal', x, y - 0.045, z, 0.12, 0.09, 0.12, 0, col('#8d9294'));
  g.b('dark').softBox(x, h + 0.03, z, 0.37, 0.06, 0.3, 0, K, 1, 'y', 0.02); for (let i = -3; i <= 3; i++) g.box('dark', x + i * 0.045, h + 0.085, z, 0.008, 0.05, 0.24, 0, K); g.box('metal', x, h - 0.012, z, 0.37, 0.024, 0.3, 0, col('#3b3e44'));
  g.hot.box(x, h - 0.026, z, 0.31, 0.006, 0.24); for (let i = 0; i < 20; i++) g.light(x, h + 0.03 - i * 0.002, z, 0.3, 0.002, 0.24); // (the hidden ones only count towards its strength: render/StaticScene.ts)
}

// ------------------------------------------------------------------------------------------------ the court
function court(kit: WorldKit, g: GroupKit): void {
  const c = kit.collision, y = Y + 0.02, xm = (X0 + X1) / 2, F = g.fb('maple'), P = g.fb('paint'), BLUE = col('#33409a'), WHITE = col('#eef0ee'), ORANGE = col('#d98b45');
  // maple in strips of slightly different tone
  for (let i = 0; i < 13; i++) { const a = X0 + (i * (X1 - X0)) / 13, b = X0 + ((i + 1) * (X1 - X0)) / 13; F.flatPoly(rect(a, FOOT_N - 0.05, b, FOOT_S + 0.05), y, col('#ffffff').multiplyScalar(0.95 + 0.05 * hash2(i, 5.5)), 1); }
  const line = (x0: number, z0: number, x1: number, z1: number, q: THREE.Color, w = 0.05, up = 0.006) => P.flatPoly(rect(Math.min(x0, x1) - w / 2, Math.min(z0, z1) - w / 2, Math.max(x0, x1) + w / 2, Math.max(z0, z1) + w / 2), y + up, q, 1);
  const frame = (x0: number, z0: number, x1: number, z1: number, q: THREE.Color, up: number) => { line(x0, z0, x1, z0, q, 0.05, up); line(x0, z1, x1, z1, q, 0.05, up); line(x0, z0, x0, z1, q, 0.05, up); line(x1, z0, x1, z1, q, 0.05, up); };
  const arc = (cx: number, cz: number, r: number, a0: number, a1: number, q: THREE.Color, up = 0.006) => { const n = Math.ceil((Math.abs(a1 - a0) * r) / 0.24), e = (k: number, d: number): V2 => { const a = a0 + ((a1 - a0) * k) / n; return [cx + Math.cos(a) * (r + d), cz + Math.sin(a) * (r + d)]; }; for (let k = 0; k < n; k++) P.flatPoly([e(k, -0.025), e(k + 1, -0.025), e(k + 1, 0.025), e(k, 0.025)], y + up, q, 1); };
  const mids = HOOPS.map((k) => Z(k + 0.5));
  for (const [i, z] of mids.entries()) {
    const a = X0 + 1.1, b = X1 - 1.1, h = 7.4;
    frame(a, z - h, b, z + h, BLUE, 0.006); line(xm, z - h, xm, z + h, BLUE); arc(xm, z, 1.8, 0, Math.PI * 2, BLUE);
    for (const [x, s] of [[a, 1], [b, -1]]) { frame(Math.min(x, x + s * 5.8), z - 2.45, Math.max(x, x + s * 5.8), z + 2.45, BLUE, 0.007); arc(x + s * 5.8, z, 1.8, -Math.PI / 2, s * Math.PI - Math.PI / 2, BLUE, 0.007); arc(x + s * 1.3, z, 6.6, s > 0 ? -1.3 : Math.PI - 1.3, s > 0 ? 1.3 : Math.PI + 1.3, BLUE, 0.008); }
    frame(xm - 9, z - 4.5, xm + 9, z + 4.5, WHITE, 0.009); for (const s of [-3, 3]) line(xm + s, z - 4.5, xm + s, z + 4.5, WHITE, 0.05, 0.009);
    // ticks and the solid block on the lane's sides, the small arc under the basket (tour 7:56)
    for (const [x, s] of [[a, 1], [b, -1]]) { for (const e of [-1, 1]) { for (const t of [3.0, 3.85, 4.7]) line(x + s * t, z + e * 2.45, x + s * t, z + e * 2.58, BLUE, 0.05, 0.007); P.flatPoly(rect(Math.min(x + s * 1.75, x + s * 2.15), z + e * 2.51 - 0.06, Math.max(x + s * 1.75, x + s * 2.15), z + e * 2.51 + 0.06), y + 0.007, BLUE, 1); } arc(x + s * 1.58, z, 1.25, s > 0 ? -Math.PI / 2 : Math.PI / 2, s > 0 ? Math.PI / 2 : Math.PI * 1.5, BLUE, 0.007); }
    if (i === 2) for (const s of [-1, 1]) { frame(xm + s * 6.2 - 3, z - 6.7, xm + s * 6.2 + 3, z + 6.7, ORANGE, 0.01); line(xm + s * 6.2 - 3, z, xm + s * 6.2 + 3, z, ORANGE, 0.05, 0.01); line(xm + s * 6.2, z - 6.7, xm + s * 6.2, z - 2, ORANGE, 0.05, 0.01); line(xm + s * 6.2, z + 2, xm + s * 6.2, z + 6.7, ORANGE, 0.05, 0.01); }
  }
  // dark joint along the walls, a strip of concrete outside it
  for (const [x, s] of [[X0, 1], [X1, -1]]) { line(x + s * 0.72, FOOT_N, x + s * 0.72, FOOT_S, col('#2b2c2e'), 0.03, 0.005); P.flatPoly(rect(Math.min(x, x + s * 0.5), FOOT_N, Math.max(x, x + s * 0.5), FOOT_S), y + 0.004, col('#77797a'), 1); }
  // red carpet round the north court: across the hall, along the west wall, back along the stands (tour 7:46–7:56); the table with the cups on it, a second bare one
  const zc = (mids[0] + mids[1]) / 2, CARPET = col('#c01f33');
  P.flatPoly(rect(X0 + 1, zc - 0.8, X1 - 0.5, zc + 0.8), y + 0.014, CARPET, 1); P.flatPoly(rect(X0 + 1, FOOT_N + 1.8, X0 + 2.5, zc - 0.8), y + 0.014, CARPET, 1); P.flatPoly(rect(X0 + 1, FOOT_N + 0.3, xm - 2, FOOT_N + 1.8), y + 0.014, CARPET, 1);
  // pink and blue mats at the south end (SmHn 17:50, 2025; a year before they lay at the north end, ZyeL 17:14)
  const mx0 = X0 + 1.4, mx1 = mx0 + 10, mz1 = FOOT_S - 0.5, mz0 = mz1 - 10.5;
  g.fb('paint').flatPoly(rect(mx0, mz0, mx1, mz1), y + 0.035, col('#2f62a8'), 1);
  for (const [a, b] of [[mx0 + 0.9, mx0 + 4.75], [mx0 + 5.25, mx1 - 0.9]]) P.flatPoly(rect(a, mz0 + 0.9, b, mz1 - 0.9), y + 0.039, col('#b8385a'), 1);
  for (const [a, b] of [[mx0 + 1.6, mx0 + 4.1], [mx0 + 5.9, mx1 - 1.6]]) for (const x of [a, b]) P.flatPoly(rect(x - 0.03, mz0 + 1.2, x + 0.03, mz1 - 1.2), y + 0.043, WHITE, 1);
}

/** Goals, tables with the cups, chairs and the net. */
function equipment(kit: WorldKit, g: GroupKit): void {
  const c = kit.collision, mids = HOOPS.map((k) => Z(k + 0.5)), zc = (mids[0] + mids[1]) / 2, xm = (X0 + X1) / 2;
  for (const z of mids) { goal(g, X0, z, Y, 0); goal(g, X1, z, Y, Math.PI); }
  // tables in pleated cloth, one with the four cups; blue plastic chairs; the net across the north court
  dressedTable(kit, g, 30.4, FOOT_N + 1.05, Y, 2.0, 0.6, '#c9a89c', '#8a2740'); plasticChair(g, 31.9, FOOT_N + 1.3, Y, -2.5);
  const tx = 39.6; dressedTable(kit, g, tx, zc, Y, 2.9, 0.72, '#c9a89c', '#7c1f38'); for (let i = 0; i < 4; i++) cup(g, tx - 1.15 + i * 0.4, zc + 0.05, Y + 0.77, -Math.PI / 2 + 0.08 * Math.sin(i * 5));
  plasticChair(g, tx - 1.95, zc + 0.1, Y, 2.9); for (const [x, z] of [[tx - 1.95, zc + 0.1], [31.9, FOOT_N + 1.3]]) c.addPolygon(rect(x - 0.24, z - 0.24, x + 0.24, z + 0.24), 0.8, 'wood', 'prop', Y);
  { const x = X0 + 0.95, z = mids[0] + 1.3; plasticChair(g, x, z, Y, 0.1, 5); c.addPolygon(rect(x - 0.26, z - 0.26, x + 0.26, z + 0.26), 1.3, 'wood', 'prop', Y); }
  volleyNet(kit, g, xm, mids[0], Y);
}
