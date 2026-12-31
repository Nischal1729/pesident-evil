import * as THREE from 'three';
import { BayWall, parapetFace, roofPiece, type ShellCtx, type Zone } from './bayfacade';
import { GeoBuffer } from './buildings';
import { col, type DetailKey, type WorldKit } from './kit';
import { arecaClump, norfolkPine } from './landscape';
import { GJB_L1, SOUTH, type FacadeStyle, type V2 } from './layout';
import { buildHostelGarden } from './hostelGarden';
import { buildPieRCube } from './pieRCube';
import { quad3, rubbleWall } from './shapes';
import { acUnit } from './facadeDetail';
import { buildSeatingHall } from './seatingHall';
import type { SignUVs } from './signs';

/**
 * South half of the campus round the boys' hostel, outside only: the IT block, the cream block and the NB / NBX annexe
 * behind them, the food court, the Pie R Cube terrace, the food point / HPC wing at the end of the parking and the yard
 * furniture. Sources: March 2024 walk (ZyeLAVjgiYk 19:56–21:05), 2021 hostel tour (1OVI1TlGEho 0:16–4:50), March 2026 tour
 * (cFQAKKwyeWY 10:50–11:05), satellite and OSM for the plans. The food point wing has no ground footage: its mass follows
 * both satellite photos (one flat roof running on from the parking), its faces are plain.
 */
const K = {
  cream: col('#e2d5bd'), tech: col('#d5c8b2'), pebble: col('#d2bf9b').multiplyScalar(1.4), creamDark: col('#cbbb9e'), white: col('#e6e3db'), frame: col('#e3d7be').multiplyScalar(1.35), glass: col('#14181a'), dark: col('#1b1a19'), terra: col('#8f4438'), terraDark: col('#6f342b'),
  ochre: col('#d3ba9b'), granite: col('#7e6a60'), graniteDark: col('#594a44'), coping: col('#a9aaa5'), paveA: col('#a7a89f'), paveB: col('#b7a59a'), metal: col('#8f9396'), rail: col('#1d1e20'), wood: col('#4a2f22'),
  roofBlue: col('#6f8fae'), green: col('#2c6e50'), sheet: col('#8d8f8d'), sail: col('#cfc3ab'), conc: col('#a3a097'), concDark: col('#827f77'), blue: col('#2b62a8'), steel: col('#b9bbb8'), mesh: col('#4c4f52'),
};
const PEBBLE = col('#d5c7ac');
type Cols = [number, number][];
/** Evenly spaced window strips of width `w`. */
const row = (n: number, u0: number, u1: number, w: number): Cols => Array.from({ length: n }, (_, k) => { const c = u0 + ((u1 - u0) * (k + 0.5)) / n; return [c - w / 2, c + w / 2] as [number, number]; });
const twins = (n: number, u0: number, u1: number, w: number, gap: number): Cols => Array.from({ length: n }, (_, k) => { const c = u0 + ((u1 - u0) * (k + 0.5)) / n; return [[c - gap / 2 - w, c - gap / 2], [c + gap / 2, c + gap / 2 + w]] as Cols; }).flat();
/** Polygon in the winding whose edges have the outside on their left. */
const outward = (p: V2[]): V2[] => { let a = 0; p.forEach((q, i) => { const r = p[(i + 1) % p.length]; a += q[0] * r[1] - r[0] * q[1]; }); return a > 0 ? p.slice().reverse() : p; };

export function buildSouthBlocks(ctx: ShellCtx, signs: SignUVs): void {
  itBlock(ctx, signs); creamBlock(ctx); annexe(ctx); foodCourt(ctx, signs); buildPieRCube(ctx, signs); foodPoint(ctx); techPark(ctx); buildSeatingHall(ctx.kit); yard(ctx.kit, signs); buildHostelGarden(ctx, signs);
}

/** Roof with rectangular openings (light courts). */
export function roofWithHoles(ctx: ShellCtx, poly: V2[], holes: V2[][], y: number, seed: number): void {
  const v = (p: V2) => new THREE.Vector2(p[0], p[1]), all = [...poly, ...holes.flat()], g = ctx.roofs.get('roof', poly[0][0], poly[0][1]);
  const id = all.map((p) => g.vert(p[0], y, p[1], 0, 1, 0, seed % 997, 0));
  for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(poly.map(v), holes.map((h) => h.map(v)))) {
    const [p, q, r] = [all[a], all[b], all[c]], up = (q[1] - p[1]) * (r[0] - p[0]) - (q[0] - p[0]) * (r[1] - p[1]) > 0;
    if (up) g.tri(id[a], id[b], id[c]); else g.tri(id[a], id[c], id[b]);
  }
}
const coping = (ctx: ShellCtx, w: BayWall, top: number, par: number, c: THREE.Color, seed: number) => { w.box('plaster', w.len / 2, -0.08, par - 0.02, par + 0.1, w.len + 0.24, 0.4, c); parapetFace(ctx, w.at(w.len, -0.24), w.at(0, -0.24), top, par, seed); };

// ============================================================================================== IT block
/** Lobby and two storeys, cream render between pebble-dashed bands; windows in deep vertical slots, a top light over each. */
function itBlock(ctx: ShellCtx, signs: SignUVs): void {
  const { kit } = ctx, B = SOUTH.it, FH = B.fh, top = 3 * FH, par = top + 0.95, fac = { floorH: FH, top: 60, seed: 41 }, p = outward(B.poly);
  const zones: Zone[] = [0, 1, 2].map((f) => ({ y0: f * FH + 0.95, y1: f * FH + 2.86 }));
  p.forEach((a, i) => {
    const b = p[(i + 1) % p.length], w = new BayWall(ctx, a, b, 'hCream', fac), ent = w.n[1] > 0.9 && a[0] < -4 && b[0] < -4 && a[1] < 77, bath = w.n[1] > 0.9 && w.len > 10 && Math.min(a[0], b[0]) > 2; // the way in lies in the recess on the south side, the washrooms east of it (2021 tour 2:12, 2:36)
    const n = w.len < 2.2 || (Math.abs(w.n[0]) > 0.9 && a[1] > 76 && Math.min(a[0], b[0]) > -10 && Math.max(a[0], b[0]) < -4) ? 0 : /* plain walls either side of the entrance recess */ Math.max(1, Math.round(w.len / 3.3)), st = ent ? [[1.15, 2.3], [3.55, 4.7]] as Cols : n ? (w.len < 4 ? row(n, 0, w.len, 1.05) : row(n, 0.2, w.len - 0.2, 1.15)) : [], door = ent ? 0 : -1;
    if (bath) return washrooms(ctx, w, top, par);
    const use = st.filter((_, k) => k !== door);
    if (door < 0) w.field(0, w.len, 0, par, st, zones);
    else itEntrance(ctx, signs, w, par, zones);
    if (door < 0) for (const [s, e] of use) for (const z of zones) {
      w.strip(s, e, z, 0.4, null);
      w.box('glass', (s + e) / 2, -0.36, z.y0 + 1.46, z.y1 - 0.02, e - s, 0.05, K.glass); w.box('plaster', (s + e) / 2, -0.2, z.y0 + 1.2, z.y0 + 1.44, e - s, 0.4, K.cream);
    }
    // pebble-dash: plinth and a band at every floor, a little proud of the render
    const pb = (y0: number, y1: number) => { const pc = y0 < 0.9 ? K.pebble : PEBBLE; if (w.len > 0.5) w.box(y0 < 0.9 ? 'plaster' : 'white', w.len / 2, 0.02, y0, y1, w.len + 0.05, 0.06, pc); };
    if (door >= 0) { /* smooth render */ } else if (n === 0 && w.len > 2.5 && a[1] > 76) w.box('stone', w.len / 2, 0.02, 0, 0.42, w.len, 0.07, K.conc); // the cheeks of the entrance recess: smooth, on a course of rubble
    else { pb(0, 0.85); pb(FH - 0.42, FH + 0.62); pb(2 * FH - 0.42, 2 * FH + 0.62); }
    if (w.len > 6) { // rain pipes between two windows, never in front of one
      const gaps = [0.35, ...st.slice(1).map((s, k) => (st[k][1] + s[0]) / 2).filter((_, k) => st[k + 1][0] - st[k][1] > 0.6), w.len - 0.35]; let last = -9;
      for (const g of gaps) if (g - last > 12 && !(ent && g < 6)) { w.pipe(g, 0, par); last = g; }
    }
    coping(ctx, w, top, par, K.creamDark, 41);
  });
  // roof with the two long light courts, white crenellated upstands round them
  roofWithHoles(ctx, p, B.courts.map((c) => c.slice()), top, 41);
  for (const c of B.courts) {
    const q = outward(c).slice().reverse();
    { const cut = c[0][0] < -8.5 && c[0][0] > -9.5; kit.buf('dark', c[0][0], c[0][1]).flatPoly(cut ? [[-4.15, c[0][1] - 0.13], c[1], c[2], [-4.15, c[3][1] - 0.13]] : c, 4.2, K.dark, 0.5); } // by the entrance the court goes down to the ground floor (itEntrance)
    q.forEach((a, i) => {
      const b = q[(i + 1) % q.length]; const w = new BayWall(ctx, a, b, 'hCream', fac), n = Math.max(2, Math.round(w.len / 2.2));
      w.field(0, w.len, 4.2, top + 0.7, row(n, 0, w.len, 1.1), zones.slice(1)); for (const [s, e] of row(n, 0, w.len, 1.1)) for (const z of zones.slice(1)) w.strip(s, e, z, 0.25, null);
      kit.segBox('white', a, b, top, top + 0.75, 0.35, K.white, -0.18, 0.18, 0.5);
      for (let k = 0; k < n; k++) w.box('white', (w.len * (k + 0.5)) / n, -0.18, top + 0.75, top + 1.25, w.len / n / 2, 0.35, K.white);
    });
  }
  for (const [x, z] of [[-33, 72], [-31, 72.6], [11, 73.4], [-5, 62.4]] as V2[]) tank(ctx, x, top, z);
}
/** Washroom side of the IT block: small louvred openings in pairs, waste pipes on the outside. */
function washrooms(ctx: ShellCtx, w: BayWall, top: number, par: number): void {
  const st = Array.from({ length: 5 }, (_, k) => (w.len * (k + 0.5)) / 5).flatMap((u) => [[u - 0.72, u - 0.08], [u + 0.08, u + 0.72]] as Cols), zones: Zone[] = [0, 1, 2].map((f) => ({ y0: f * 3.3 + 1.75, y1: f * 3.3 + 2.35 }));
  w.field(0, w.len, 0, par, st, zones);
  for (const [s, e] of st) for (const z of zones) { const u = (s + e) / 2; w.side(s, 0, -0.14, z.y0, z.y1, 1); w.side(e, 0, -0.14, z.y0, z.y1, -1); w.flat(s, e, -0.14, 0, z.y0, true); w.box('dark', u, -0.13, z.y0, z.y1, e - s, 0.03, K.dark); for (let k = 0; k < 5; k++) w.box('metal', u, -0.08, z.y0 + 0.05 + k * 0.115, z.y0 + 0.12 + k * 0.115, e - s, 0.05, K.steel); }
  for (const u of [2.3, 6.7, 9.0]) w.pipe(u, 0, par); // waste pipes with a branch at every floor
  for (const f of [0, 1, 2]) for (const [a, b] of [[0.8, 2.3], [4.6, 6.7], [9.0, 10.6]]) { w.box('paint', (a + b) / 2, 0.12, f * 3.3 + 2.62, f * 3.3 + 2.72, b - a, 0.1, K.frame); for (const v of [a, (a + b) / 2]) w.box('paint', v + 0.05, 0.12, f * 3.3 + 2.62, f * 3.3 + 2.9, 0.09, 0.09, K.frame); }
  w.box('plaster', w.len / 2, 0.02, 0, 0.5, w.len, 0.05, K.terra.clone().lerp(K.pebble, 0.6)); coping(ctx, w, top, par, K.creamDark, 41);
}
const M4 = new THREE.Matrix4(), Q0 = new THREE.Quaternion();
const tank = (ctx: ShellCtx, x: number, y: number, z: number, r = 0.75, h = 1.4) => { ctx.tanks.push(M4.compose(new THREE.Vector3(x, y + 0.25, z), Q0, new THREE.Vector3(r, h, r)).clone()); };
const solarField = (ctx: ShellCtx, x0: number, z0: number, x1: number, z1: number, y: number) => {
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.17, 0, 0));
  for (let z = z0 + 1.6; z < z1; z += 3.5) for (let x = x0 + 1.05; x < x1; x += 2.12) ctx.solar.push(M4.compose(new THREE.Vector3(x, y + 0.75, z), q, new THREE.Vector3(2.05, 0.06, 3.0)).clone());
};

// ============================================================================================== cream block
/** Four-storey hostel behind the white one: smooth cream walls, white sliders in pairs in deep square reveals. */
function creamBlock(ctx: ShellCtx): void {
  const B = SOUTH.cream, FH = B.fh, top = B.floors * FH, par = top + 0.8, fac = { floorH: FH, top: 60, seed: 43 }, p = outward(B.poly), zones: Zone[] = Array.from({ length: B.floors }, (_, f) => ({ y0: f * FH + 0.9, y1: f * FH + 2.25 }));
  p.forEach((a, i) => {
    const w = new BayWall(ctx, a, p[(i + 1) % p.length], 'hCream', fac), n = w.len < 3 ? 0 : Math.max(1, Math.round(w.len / 4.6)), st = n ? twins(n, 0.2, w.len - 0.2, 1.05, 0.12) : [];
    w.field(0, w.len, 0, par, st, zones);
    for (const [s, e] of st) for (const z of zones) w.strip(s, e, z, 0.45, null);
    for (let f = 1; f < B.floors; f++) w.box('plaster', w.len / 2, 0.004, f * FH, f * FH + 0.03, w.len, 0.02, K.creamDark);
    if (w.len > 8) w.pipe(w.len - 1, 0, par);
    coping(ctx, w, top, par, K.creamDark, 43);
  });
  roofWithHoles(ctx, p, [], top, 43); solarField(ctx, 5, 89.5, 13, 96, top); solarField(ctx, 7, 106.5, 16, 113, top); for (const [x, z] of [[2, 92.6], [35, 105.6], [37, 105.8]] as V2[]) tank(ctx, x, top, z);
  // low link towards the round stair tower, and the service room beside it
  for (const [poly, h] of B.low) {
    const q = outward(poly); q.forEach((a, i) => { const w = new BayWall(ctx, a, q[(i + 1) % q.length], 'hCream', fac), st = w.len > 5 ? row(Math.round(w.len / 3.2), 0.3, w.len - 0.3, 1.2) : []; w.field(0, w.len, 0, h + 0.4, st, [zones[0]]); for (const [s, e] of st) w.strip(s, e, zones[0], 0.3, null); coping(ctx, w, h, h + 0.4, K.creamDark, 44); });
    roofPiece(ctx, q, h, 44);
  }
}

// ============================================================================================== NB / NBX annexe
const NB_RED = col('#8b5454'), NB_DARK = col('#6c4041');
/**
 * Way into the IT block (2021 tour 2:36–2:42): door with a folded shutter at the head of six steps, wooden window over the planter,
 * a heavy beam with the name board, open between the ribs on the right. Through the door one looks along the passage into the light
 * court and the room behind it; how the court goes on beyond the door frame is not known.
 */
function itEntrance(ctx: ShellCtx, signs: SignUVs, w: BayWall, par: number, zones: Zone[]): void {
  const { kit } = ctx, L = w.len, fl = 0.9, dl = 0.35, dr = 2.05, dt = 3.05, ws: Cols = [[2.95, 4.1]], wz: Zone = { y0: 1.8, y1: 3.12 }, up: Cols = [[1.4, 2.5], [2.85, 3.95]], bright = 1.5;
  const yellow = col('#d8cf96'), yellowDark = col('#c4b878'), dado = col('#8d9381'), frame = col('#a3937f').multiplyScalar(1.25), shutter = col('#2b3533'), glassIn = (u0: number, u1: number, y0: number, y1: number, o: number) => { // two wooden leaves with bars behind
    const m = (u0 + u1) / 2; w.box('glass', m, o - 0.03, y0, y1, u1 - u0, 0.03, col('#59625f')); for (let k = 1; k < 7; k++) w.box('metal', u0 + ((u1 - u0) * k) / 7, o - 0.005, y0, y1, 0.014, 0.014, col('#6f6a61'));
    for (const [a, b] of [[u0, m - 0.01], [m + 0.01, u1]]) { for (const x of [a + 0.035, b - 0.035]) w.box('wood', x, o + 0.03, y0, y1, 0.07, 0.04, frame); for (const y of [y0 + 0.035, y1 - 0.035]) w.box('wood', (a + b) / 2, o + 0.03, y - 0.035, y + 0.035, b - a, 0.04, frame); }
  };
  w.field(0, L, 3.2, par, up, zones.slice(1)); w.plain(0, dl, 0, 3.2); w.plain(dl, dr, dt, 3.2); w.plain(dl, dr, 0, fl); w.field(dr, L, 0, 3.2, ws, [wz]);
  for (const z of zones.slice(1)) for (const [a, b] of up) { w.strip(a, b, z, 0.35, null); glassIn(a, b, z.y0 + 0.02, z.y1 - 0.02, -0.28); }
  { const [a, b] = ws[0]; w.side(a, 0, -0.32, wz.y0, wz.y1, 1); w.side(b, 0, -0.32, wz.y0, wz.y1, -1); w.flat(a, b, -0.32, 0, wz.y0, true); w.flat(a, b, -0.32, 0, wz.y1, false); glassIn(a, b, wz.y0, wz.y1, -0.24); w.box('white', (a + b) / 2, -0.34, wz.y0, wz.y1, b - a, 0.05, K.dark); }
  // door frame, the shutter folded away to the left, mat, tube light
  w.side(dl, 0, -0.24, fl, dt, 1); w.side(dr, 0, -0.24, fl, dt, -1); w.flat(dl, dr, -0.24, 0, dt, false); w.box('metal', (dl + dr) / 2, -0.04, dt - 0.05, dt, dr - dl, 0.1, shutter); w.box('metal', dr - 0.02, -0.04, fl, dt, 0.05, 0.1, shutter);
  for (let k = 0; k < 8; k++) w.box('metal', dl + 0.04 + k * 0.055, k % 2 ? 0.02 : -0.02, fl + 0.02, dt - 0.04, 0.042, 0.34, shutter.clone().multiplyScalar(k % 2 ? 1 : 0.7)); w.box('metal', dl + 0.5, -0.02, fl, dt - 0.02, 0.05, 0.12, shutter); w.box('metal', dl + 0.53, 0.05, fl + 0.95, fl + 1.2, 0.02, 0.05, K.steel);
  w.box('dark', 1.35, 0.45, fl, fl + 0.015, 0.8, 0.45, col('#3d3a35'));
  { const q = w.at(1.3, 0.4); w.box('metal', 1.3, 0.4, 3.64, 3.7, 1.25, 0.05, K.white); w.box('emissive', 1.3, 0.4, 3.6, 3.64, 1.18, 0.035, col('#f4f6ff')); for (const u of [0.95, 1.65]) w.box('metal', u, 0.4, 3.7, 3.95, 0.012, 0.012, K.dark); kit.lampPoints.push(new THREE.Vector3(q[0], 3.5, q[1])); }
  // beam and ribs, a slab over the left half
  w.box('white', L / 2, 2.5, 3.85, 4.5, L, 0.24, K.cream); w.box('white', 1.05, 1.2, 3.95, 4.1, 2.1, 2.4, K.cream); for (const v of [2.15, 3.72, L - 0.1]) w.box('white', v, 1.2, 3.9, 4.3, 0.2, 2.5, K.cream); w.box('white', L / 2, 0.03, 3.9, 4.12, L, 0.06, K.cream);
  { const q = w.at(2.5, 2.63); kit.signQuad(signs.west.itBlock, q[0], 4.18, q[1], 1.25, 0.375, w.n[0], w.n[1], false); }
  // six steps up from wall to planter, the planter in pebble-dash with a cream coping
  for (let s = 0; s < 6; s++) w.box('granite', 1.16, (1.9 - s * 0.32) / 2 - 0.02, s * 0.15, (s + 1) * 0.15, 2.32, 1.9 - s * 0.32 + 0.04, s % 2 ? K.coping : K.conc);
  kit.collision.addRamp([w.at(0, 1.9), w.at(2.32, 1.9), w.at(2.32, 0.02), w.at(0, 0.02)], w.at(1.16, 1.9), w.at(1.16, 0.3), 0, 0.9, 'concrete', 'it:steps');
  w.box('white', (2.34 + L) / 2, 0.62, 0, 1.06, L - 2.34, 1.2, PEBBLE); w.box('white', (2.34 + L) / 2, 0.62, 1.06, 1.15, L - 2.3, 1.28, K.cream); w.box('dark', (2.34 + L) / 2, 0.6, 1.14, 1.16, L - 2.7, 0.95, col('#4a3a2c')); kit.collision.addPolygon([w.at(2.34, 0), w.at(L, 0), w.at(L, 1.24), w.at(2.34, 1.24)], 1.15, 'concrete', 'planter');
  // ---- what one sees through the door: passage, light court, room
  const gray = col('#5f645c'), u0 = -0.1, u1 = 3.3, d = -4.3, e = -10.3, ce = 3.85;
  GeoBuffer.indoors(() => {
    w.box('polished', (u0 + u1) / 2, d / 2 - 0.1, fl - 0.06, fl, u1 - u0, -d - 0.2, gray); w.box('white', (u0 + u1) / 2, d / 2 - 0.15, ce, ce + 0.05, u1 - u0, -d - 0.3, K.white.clone().multiplyScalar(bright));
    for (const u of [u0, u1]) { w.box('white', u, d / 2 - 0.15, fl + 1.2, ce, 0.08, -d - 0.3, yellow.clone().multiplyScalar(bright)); w.box('white', u, d / 2 - 0.15, fl, fl + 1.2, 0.1, -d - 0.3, dado.clone().multiplyScalar(bright)); }
    w.box('white', (u0 + u1) / 2, -0.3, dt, ce, u1 - u0, 0.06, yellow); for (const [a, b] of [[u0, dl], [dr, u1]]) w.box('white', (a + b) / 2, -0.3, fl, dt, b - a, 0.06, yellow);
    for (const o of [-1.7, d + 0.1]) w.box('white', (u0 + u1) / 2, o, ce - 0.42, ce, u1 - u0, 0.24, yellowDark); w.box('metal', 1.3, -1.0, ce - 0.12, ce - 0.09, 1.6, 0.03, K.white);
    // the room behind the court: dark, a table, an almirah, a white chair
    w.box('white', 1.4, e - 3.4, fl, 4.2, 6, 0.1, col('#6b6750')); for (const u of [-1.6, 4.4]) w.box('white', u, e - 1.7, fl, 4.2, 0.1, 3.4, col('#7d7859')); w.box('polished', 1.4, e - 1.7, fl - 0.06, fl, 6, 3.4, gray); w.box('white', 1.4, e - 1.7, 3.6, 3.7, 6, 3.4, yellowDark);
    w.box('wood', 2.0, e - 1.6, fl + 0.72, fl + 0.77, 1.3, 0.65, K.wood); for (const u of [1.42, 2.58]) w.box('wood', u, e - 1.6, fl, fl + 0.72, 0.05, 0.55, K.wood); w.box('metal', 1.2, e - 3.0, fl, fl + 1.9, 0.9, 0.45, col('#4d5a52')); w.box('metal', 3.3, e - 3.0, fl, fl + 1.9, 0.9, 0.45, col('#4d5a52'));
  });
  { const c = col('#ece9e0'); for (const [x, o] of [[1.08, e + 0.3], [1.48, e + 0.3], [1.08, e + 0.68], [1.48, e + 0.68]]) w.box('paint', x, o, fl, fl + (o < e + 0.4 ? 0.84 : 0.42), 0.035, 0.035, c); w.box('paint', 1.28, e + 0.49, fl + 0.42, fl + 0.45, 0.44, 0.42, c); w.box('paint', 1.28, e + 0.29, fl + 0.55, fl + 0.88, 0.42, 0.03, c); for (const x of [1.07, 1.49]) w.box('paint', x, e + 0.5, fl + 0.62, fl + 0.65, 0.04, 0.42, c); }
  // the court itself lies open to the sky
  const cw = -0.1, ch = 5.45, mid = (d + e) / 2;
  w.box('concrete', (cw + ch) / 2, mid, fl - 0.1, fl - 0.03, ch - cw, d - e + 0.3, col('#c9c5b8'));
  for (const u of [cw - 0.05, ch + 0.05]) { w.box('white', u, mid, fl + 1.2, 4.25, 0.1, d - e + 0.2, yellow); w.box('white', u, mid, fl - 0.1, fl + 1.2, 0.13, d - e + 0.2, dado); }
  for (const [a, b] of [[cw, 0.95], [2.9, ch]]) { w.box('white', (a + b) / 2, e, fl + 1.2, 3.1, b - a, 0.2, yellow); w.box('white', (a + b) / 2, e, fl - 0.1, fl + 1.2, b - a, 0.23, dado); } w.box('white', (cw + ch) / 2, e, 3.1, 4.25, ch - cw, 0.2, yellow);
  w.box('white', (cw + ch) / 2, d + 0.02, ce, 4.25, ch - cw, 0.14, yellow); w.box('white', (u1 + ch) / 2, d + 0.02, fl - 0.1, ce, ch - u1, 0.14, yellow);
  w.box('white', 0.25, mid, 4.1, 4.2, 0.75, d - e + 0.2, yellow); // the upper court is narrower: a strip of ceiling along its west side
  for (let k = 0; k < 6; k++) w.box('white', cw + 0.2 + k * 0.28, e + 1.0, 4.05 - k * 0.17 - 0.16, 4.2 - k * 0.17, 0.29, 1.6, K.white); // underside of the stair
  { const q = w.at(2.55, d - 0.9), r = w.at(2.9, d - 1.5); arecaClump(kit, q[0], fl, q[1], 1.1); arecaClump(kit, r[0], fl, r[1], 0.9); }
}

/** L-shaped annexe of eight storeys: rough terracotta below, cream above a stepped line, stair windows as glazed strips. */
function annexe(ctx: ShellCtx): void {
  const { kit } = ctx, B = SOUTH.nb, FH = B.fh, top = B.floors * FH, par = top + 1.0, fac = { floorH: FH, top: 60, seed: 47 }, p = outward(B.poly), y2 = 2 * FH + 0.25;
  const zones = (f0: number, f1: number): Zone[] => Array.from({ length: f1 - f0 }, (_, i) => ({ y0: (f0 + i) * FH + 1.05, y1: (f0 + i) * FH + 2.27 }));
  p.forEach((a, i) => {
    const w = new BayWall(ctx, a, p[(i + 1) % p.length], 'nbRed', fac), up = new BayWall(ctx, w.a, w.b, 'hCream', { ...fac, dy: 0.1 });
    if (w.len < 1) return;
    // glazed stair strips split long faces into bays of windows
    const nS = w.len > 30 ? 2 : 0, cuts = nS ? [0.3, 0.7].map((t) => w.len * t) : [], ends = [0, ...cuts, w.len];
    const st = ends.slice(0, -1).flatMap((s, k) => { const u0 = s + (k ? 1.3 : 0.4), u1 = ends[k + 1] - (k < nS ? 1.3 : 0.4); return row(Math.max(1, Math.round((u1 - u0) / 2.9)), u0, u1, 1.1); }).filter(([s, e]) => !nS || e < w.len * 0.5 - 0.5 || s > w.len * 0.5 + 0.5);
    w.field(0, w.len, 0, y2, st, zones(0, 2)); up.field(0, w.len, y2, par - 0.9, st, zones(2, B.floors));
    for (const [s, e] of st) { for (const z of zones(0, 2)) w.strip(s, e, z, 0.14, null); for (const z of zones(2, B.floors)) up.strip(s, e, z, 0.14, null); }
    w.box('plaster', w.len / 2, 0.03, y2 - 0.16, y2 + 0.1, w.len + 0.22, 0.16, NB_DARK);
    w.plain(0, w.len, par - 0.9, par, 0.04); w.box('plaster', w.len / 2, 0.06, par - 0.96, par - 0.86, w.len + 0.36, 0.24, NB_DARK);
    // glazed pipe shafts from the ground up in black steel frames, white pipes on a pale wall behind (2021 tour 4:46)
    for (const u of cuts) {
      w.box('white', u, 0.05, 0.12, top - 1.0, 1.1, 0.08, col('#bcc4c4'));
      for (const [o, r] of [[-0.36, 0.055], [-0.2, 0.03], [0.27, 0.06]]) w.box('white', u + o, 0.09 + r, 0.2, top - 1.05, r * 2, r * 2, K.white);
      for (const o of [-0.58, 0.58]) w.box('metal', u + o, 0.15, 0, top - 0.9, 0.08, 0.26, K.dark);
      for (let y = 0.1; y < top - 1; y += FH / 2) w.box('metal', u, 0.27, y, y + 0.06, 1.2, 0.05, K.dark);
    }
    if (nS) for (const u of [w.len * 0.5]) { w.box('white', u, 0.03, 0, par - 0.96, 0.86, 0.06, col('#b9b6ac')); for (let k = 0; k < 6; k++) w.box('metal', u - 0.36 + k * 0.144, 0.09, 0.05, 1.5, 0.03, 0.03, K.dark); for (const y of [0.05, 0.78, 1.48]) w.box('metal', u, 0.09, y, y + 0.04, 0.8, 0.04, K.dark); } // bare grey strip with a grille at its foot
    if (w.len > 8) for (const u of [0.25, w.len - 0.25]) w.pipe(u, 0, par);
    coping(ctx, w, top, par, NB_RED, 47);
  });
  roofWithHoles(ctx, p, [], top, 47); solarField(ctx, -25.5, 88, -17.5, 116, top); solarField(ctx, -12, 124, 7, 131, top);
  kit.box('plaster', 14, top + 1.6, 128, 7.5, 3.2, 8, 0, NB_RED, 0.5); kit.box('plaster', 14, top + 3.3, 128, 8, 0.2, 8.6, 0, NB_DARK, 0.5); for (const [x, z] of [[-22, 119], [-20, 119.4], [-14, 129]] as V2[]) tank(ctx, x, top, z, 0.9, 1.7);
}

// ============================================================================================== food court
/**
 * Two storeys of ochre render. East front after the March 2024 walk (ZyeLAVjgiYk 20:20–20:53): a blank room standing out at the
 * south corner, the juice counter under its sheet lean-to, two granite-lined doors, three dark sliders in broad cream frames,
 * a long white band with faded drawings, seven sliders above it.
 */
function foodCourt(ctx: ShellCtx, signs: SignUVs): void {
  const { kit } = ctx, B = SOUTH.food, FH = 3.6, top = 7.1, par = 7.6, fac = { floorH: FH, top: 60, seed: 53 }, [A, Bq, C, D] = B.main; // SE, NE, NW, SW
  const E = new BayWall(ctx, A, Bq, 'fcOchre', fac), N = new BayWall(ctx, Bq, C, 'fcOchre', fac), W = new BayWall(ctx, C, D, 'fcOchre', fac), S = new BayWall(ctx, D, A, 'fcOchre', fac);
  const lo: Zone = { y0: 1.1, y1: 2.28 }, hi: Zone = { y0: 4.7, y1: 5.85 }, band = 2.8;
  const frame = (w: BayWall, s: number, e: number, z: Zone) => { const u = (s + e) / 2; for (const y of [z.y0 - 0.24, z.y1]) w.box('paint', u, 0.03, y, y + 0.24, e - s + 0.48, 0.1, K.frame); for (const x of [s - 0.12, e + 0.12]) w.box('paint', x, 0.03, z.y0, z.y1, 0.24, 0.1, K.frame); w.box('plaster', u, 0.06, z.y0 - 0.28, z.y0 - 0.24, e - s + 0.52, 0.14, K.creamDark); };
  const slider = (w: BayWall, s: number, e: number, z: Zone) => { const d = K.rail, u = (s + e) / 2; for (const x of [s + 0.03, u, e - 0.03]) w.box('metal', x, -0.1, z.y0, z.y1, 0.055, 0.05, d); for (const y of [z.y0 + 0.03, z.y1 - 0.03]) w.box('metal', u, -0.1, y - 0.03, y + 0.03, e - s, 0.05, d); };
  const wins = (w: BayWall, st: Cols, z: Zone) => { for (const [s, e] of st) { w.strip(s, e, z, 0.16, null); frame(w, s, e, z); slider(w, s, e, z); } };
  { // east face, u from the south end
    const L = E.len, up: Cols = Array.from({ length: 7 }, (_, k) => [0.88 + k * 3.22, 2.56 + k * 3.22]), gw: Cols = [[14.2, 15.85], [17.3, 18.95], [20.5, 22.15]], c0 = 1.55, c1 = 5.75, sw: Cols = [[1.95, 3.25], [4.05, 5.35]], dh = 2.25, doors: Cols = [[6.2, 7.8], [10.5, 12.1]];
    E.field(0, doors[0][0], 0, band, sw, [lo]); E.plain(doors[0][1], doors[1][0], 0, band); for (const [a, b] of doors) E.plain(a, b, dh, band); E.field(doors[1][1], L, 0, band, gw, [lo]); E.field(0, L, band, par, up, [hi]); wins(E, gw, lo); wins(E, sw, lo); wins(E, up, hi);
    for (const [k, [a, b]] of doors.entries()) { // broad surround of polished granite; the first stands open on a dark store room, the second is a white flush pair
      const u = (a + b) / 2, d = 0.36; for (const x of [a - d / 2, b + d / 2]) E.box('granite', x, 0.03, 0, dh, d, 0.16, K.granite); E.box('granite', u, 0.03, dh, dh + d, b - a + 2 * d, 0.16, K.granite); for (const x of [a - d - 0.02, b + d + 0.02]) E.box('granite', x, 0.05, 0, dh + d, 0.05, 0.2, K.graniteDark); E.box('granite', u, 0.05, dh + d, dh + d + 0.05, b - a + 2 * d + 0.1, 0.2, K.graniteDark); E.box('granite', u, 0.12, 0, 0.12, b - a + 2 * d, 0.36, K.coping);
      if (k) { E.box('white', u, -0.06, 0.12, dh, b - a, 0.06, K.white); for (const x of [a + 0.03, u, b - 0.03]) E.box('dark', x, -0.025, 0.12, dh, x === u ? 0.012 : 0.06, 0.012, x === u ? K.dark : K.steel); for (const x of [-0.12, 0.12]) { E.box('metal', u + x, 0.02, 0.95, 1.3, 0.03, 0.035, K.dark); for (const y of [0.96, 1.27]) E.box('metal', u + x, -0.01, y, y + 0.03, 0.03, 0.07, K.dark); } }
      else {
        const dp = 1.5; E.side(a, 0, -dp, 0.12, dh, 1); E.side(b, 0, -dp, 0.12, dh, -1); E.flat(a, b, -dp, 0, 0.12, true); E.flat(a, b, -dp, 0, dh, false); E.box('dark', u, -dp, 0.12, dh, b - a, 0.05, K.dark); // racks of stores just inside
        for (const y of [0.5, 0.95, 1.4, 1.85]) E.box('metal', u, -dp + 0.24, y, y + 0.03, b - a - 0.1, 0.36, K.metal); for (const x of [a + 0.08, b - 0.08]) E.box('metal', x, -dp + 0.4, 0.12, 2.0, 0.04, 0.04, K.metal); [[0.25, 0.53, 0.34, '#8a6a45'], [0.72, 0.53, 0.28, '#b9bdb8'], [1.2, 0.53, 0.36, '#7d5f3f'], [0.3, 0.98, 0.3, '#b8b2a2'], [0.85, 0.98, 0.36, '#94744d'], [1.3, 0.98, 0.24, '#3f6f8f'], [0.45, 1.43, 0.3, '#a58255'], [1.05, 1.43, 0.34, '#c2bba8']].forEach(([x, y, h, c]) => E.box('plaster', a + (x as number), -dp + 0.25, y as number, (y as number) + (h as number), 0.36, 0.28, col(c as string)));
        for (const x of [a + 0.03, b - 0.03]) E.box('metal', x, -0.05, 0.12, dh, 0.07, 0.09, K.white); E.box('metal', u, -0.05, dh - 0.07, dh, b - a, 0.09, K.white);
      }
    }
    // the counter: steel table, sink, a pot on its ring; a raised kerb where the lane's concrete ends
    const kb = (k: DetailKey, u: number, o: number, y0: number, y1: number, w: number, d: number, c: THREE.Color) => E.box(k, u, o, y0, y1, w, d, c), um = (c0 + c1) / 2, cw = c1 - c0, solidAt = (u: number, o: number, w: number, d: number, h: number) => kit.collision.addPolygon([E.at(u - w / 2, o - d / 2), E.at(u + w / 2, o - d / 2), E.at(u + w / 2, o + d / 2), E.at(u - w / 2, o + d / 2)], h, 'metal', 'prop');
    for (const [u, w] of [[4.7, 1.7]] as const) { kb('metal', u, 1.95, 0.12, 0.82, w - 0.1, 0.62, K.steel); kb('metal', u, 1.95, 0.82, 0.87, w, 0.72, K.metal); for (const x of [-0.27, 0.27]) kb('dark', u + x * w, 2.265, 0.16, 0.78, 0.012, 0.006, K.dark); for (const x of [-1, 1]) for (const o of [-0.25, 0.25]) kb('metal', u + x * (w / 2 - 0.1), 1.95 + o, 0, 0.12, 0.05, 0.05, K.metal); kit.collision.addPolygon([E.at(u - w / 2, 1.59), E.at(u + w / 2, 1.59), E.at(c1 + 0.1, 2.55), E.at(c1 - 0.02, 2.65), E.at(u - w / 2, 2.31)], 0.87, 'metal', 'prop'); } // takes in the corner post: nobody gets wedged between the two
    kb('metal', 2.55, 0.42, 0.78, 0.92, 0.75, 0.5, K.steel); kb('metal', 2.55, 0.18, 0.92, 1.35, 0.75, 0.03, K.steel); kb('dark', 2.55, 0.42, 0.915, 0.925, 0.6, 0.36, K.metal); for (const x of [-0.32, 0.32]) kb('metal', 2.55 + x, 0.6, 0, 0.8, 0.04, 0.04, K.metal); solidAt(2.55, 0.42, 0.75, 0.5, 0.92);
    { const q = E.at(3.75, 0.62), g = kit.buf('metal', q[0], q[1]); kb('metal', 3.75, 0.62, 0.36, 0.42, 0.66, 0.6, K.rail); for (const x of [-0.28, 0.28]) for (const o of [-0.24, 0.24]) kb('metal', 3.75 + x, 0.62 + o, 0, 0.38, 0.04, 0.04, K.rail); g.cylinder(q[0], 0.42, q[1], 0.29, 0.34, 16, K.metal); g.cylinder(q[0], 0.76, q[1], 0.31, 0.025, 16, K.steel); kit.buf('dark', q[0], q[1]).cylinder(q[0], 0.77, q[1], 0.27, 0.02, 16, col('#3c2a1c')); solidAt(3.75, 0.62, 0.66, 0.6, 0.78); }
    { const q = E.at(1.95, 2.3), r = E.at(2.35, 2.15), p = kit.buf('paint', q[0], q[1]); for (const c of [q, r]) { p.cylinder(c[0], 0, c[1], 0.17, 0.5, 12, K.blue); p.cylinder(c[0], 0.5, c[1], 0.09, 0.07, 10, K.blue); } const m = E.at(1.62, 2.55); kit.buf('metal', m[0], m[1]).cylinder(m[0], 0, m[1], 0.15, 0.36, 12, K.metal); kit.buf('metal', m[0], m[1]).cylinder(m[0], 0.36, m[1], 0.09, 0.13, 12, K.metal); }
    { const q = [E.at(c0, 0), E.at(c1, 0), E.at(c1, 2.8), E.at(c0, 2.8)]; kit.buf('concrete', q[0][0], q[0][1]).flatPoly(q, 0.062, col('#a08a7c'), 0.5); kb('concrete', c0 - 0.1, 1.45, 0, 0.17, 0.3, 2.9, K.conc); }
    // lean-to: corrugated sheet on white posts; the banner hangs in the northern two thirds of its front, the rest is an empty frame
    const co = 2.65, yi = 2.76, yo = 2.46, a = E.at(c0 - 0.25, 0.03), b = E.at(c1 + 0.12, 0.03), a1 = E.at(c0 - 0.25, co), b1 = E.at(c1 + 0.12, co), g = kit.buf('metal', a[0], a[1]), n: V2 = E.n, dn = [n[0] * 0.11, 0.99, n[1] * 0.11], bn = c0 + 1.55;
    for (const s of [1, -1]) { const v = ([[a, yi], [b, yi], [b1, yo], [a1, yo]] as [V2, number][]).map(([q, y], k) => g.vert(q[0], y + (s > 0 ? 0.03 : 0), q[1], dn[0] * s, dn[1] * s, dn[2] * s, k % 3 ? cw : 0, k > 1 ? co : 0, K.sheet)); if (s > 0) g.quad(v[0], v[3], v[2], v[1]); else g.quad(v[0], v[1], v[2], v[3]); }
    for (let u = c0 - 0.2; u < c1 + 0.12; u += 0.21) { const q = E.at(u, 0.04), r = E.at(u, co + 0.05); g.beam([q[0], yi + 0.045, q[1]], [r[0], yo + 0.045, r[1]], 0.08, 0.05, u % 0.42 < 0.21 ? K.sheet : K.sheet.clone().multiplyScalar(0.8)); }
    { const u0 = bn, u1 = c1 + 0.08, q = E.at((u0 + u1) / 2, co + 0.05); kb('paint', (u0 + u1) / 2, co + 0.01, 1.98, 2.44, u1 - u0, 0.03, K.white); kit.signQuad(signs.west.juice, q[0], 2.21, q[1], u1 - u0 - 0.02, 0.44, n[0], n[1], false); for (const y of [2.0, 2.42]) kb('metal', (c0 + bn) / 2, co, y - 0.02, y + 0.02, bn - c0 + 0.3, 0.03, K.white); for (const u of [c0 - 0.12, c0 + 0.7]) kb('metal', u, co, 2.0, 2.42, 0.03, 0.03, K.white); }
    for (const u of [c0 + 0.05, bn, c1 + 0.05]) { const q = E.at(u, co - 0.06); kit.box('paint', q[0], 1.23, q[1], 0.09, 2.46, 0.09, E.rot, K.white, 0.5); kit.collision.addCircle(q[0], q[1], 0.09, 2.5, 'metal', 'post'); const w = E.at(u, 0.05); g.beam([w[0], yi - 0.05, w[1]], [q[0], yo - 0.03, q[1]], 0.05, 0.05, K.white); }
    for (const u of [c0 + 0.8, 4.7]) { const q = E.at(u, 1.5); kb('dark', u, 1.5, 2.3, 2.6, 0.012, 0.012, K.dark); kit.box('emissive', q[0], 2.26, q[1], 0.06, 0.09, 0.06, 0, col('#ffffff')); if (u > 4) kit.lampPoints.push(new THREE.Vector3(q[0], 2.2, q[1])); }
    // the white band, standing out over the ground floor; a slim lamp post, a blue notice plate, a post on a concrete foot
    { const u0 = 0.35, u1 = L - 0.4, q = E.at((u0 + u1) / 2, 0.145); E.box('paint', (u0 + u1) / 2, 0.06, band, 4.14, u1 - u0, 0.16, K.white); kit.signQuad(signs.west.foodMural, q[0], (band + 4.14) / 2, q[1], u1 - u0 - 0.04, 1.32, n[0], n[1], false); E.box('dark', (u0 + u1) / 2, 0.05, band - 0.03, band, u1 - u0, 0.12, col('#4a443c')); }
    E.box('dark', 9.4, 0.02, 1.6, 2.02, 0.24, 0.03, col('#17304a')); E.box('paint', 9.4, 0.038, 1.92, 1.98, 0.18, 0.006, K.white); for (let k = 0; k < 4; k++) E.box('paint', 9.4, 0.038, 1.66 + k * 0.06, 1.68 + k * 0.06, 0.17, 0.006, col('#9fb3c4'));
    const post = (u: number, o: number, h: number) => { const q = E.at(u, o); kit.buf('metal', q[0], q[1]).cylinder(q[0], 0, q[1], 0.038, h, 8, K.mesh); kit.collision.addCircle(q[0], q[1], 0.06, h, 'metal', 'post'); return q; };
    { const q = post(9.95, 0.7, 3.5), r = E.at(10.55, 0.95), m = kit.buf('metal', q[0], q[1]); m.beam([q[0], 3.1, q[1]], [r[0], 3.55, r[1]], 0.035, 0.035, K.mesh); kit.box('metal', r[0], 3.56, r[1], 0.34, 0.06, 0.14, E.rot, K.mesh, 0.5); kit.box('emissive', r[0], 3.525, r[1], 0.26, 0.02, 0.1, E.rot, col('#ffffff')); kit.lampPoints.push(new THREE.Vector3(r[0], 3.4, r[1])); }
    { const q = post(19.7, 1.1, 5.2), r = E.at(19.15, 1.1); kit.box('concrete', q[0], 0.11, q[1], 0.42, 0.22, 0.52, E.rot, K.conc, 0.5); kit.buf('metal', q[0], q[1]).beam([q[0], 1.1, q[1]], [r[0], 1.3, r[1]], 0.04, 0.04, K.white); }
    E.pipe(5.98, 0, band); E.pipe(13.0, 0, band); E.pipe(L - 0.25, 0, par); 
  }
  { // blank room at the south corner
    const q = B.annexe, o = outward(q), y = 3.4; o.forEach((a, i) => { const b = o[(i + 1) % o.length], w = new BayWall(ctx, a, b, 'fcOchre', fac); if (w.n[0] < -0.9 && a[0] > -13 || (w.n[1] < -0.9 && Math.min(a[0], b[0]) < -12)) return; w.plain(0, w.len, 0, y); w.box('plaster', w.len / 2, 0.0, y, y + 0.1, w.len + 0.16, 0.26, K.creamDark); w.box('plaster', w.len / 2, 0.02, 0, 0.35, w.len, 0.05, K.creamDark.clone().multiplyScalar(0.8)); }); roofPiece(ctx, q, y, 55);
  }
  { const st = row(2, 0.5, N.len - 0.5, 1.6); N.field(0, N.len, 0, FH - 0.2, st, [lo]); N.field(0, N.len, FH - 0.2, par, st, [hi]); wins(N, st, lo); wins(N, st, hi); }
  { const st = row(5, 0.6, W.len - 0.6, 1.7); W.plain(0, W.len, 0, FH - 0.2); W.field(0, W.len, FH - 0.2, par, st, [hi]); wins(W, st, hi); }
  { const st = row(2, 0.8, S.len - 0.8, 1.6); S.plain(0, S.len, 0, FH - 0.2); S.field(0, S.len, FH - 0.2, par, st, [hi]); wins(S, st, hi); }
  for (const w of [E, N, W, S]) coping(ctx, w, top, par, K.creamDark, 53);
  kit.buf('granite', A[0], A[1]).flatPoly([E.at(0.3, -0.3), E.at(E.len - 0.3, -0.3), W.at(0.3, -0.3), W.at(W.len - 0.3, -0.3)], top, col('#8d5a4c'), 0.5); roofPiece(ctx, B.main, top - 0.05, 53);
  for (const [x, z] of [[-17, 46], [-17.6, 35]] as V2[]) tank(ctx, x, top, z, 0.6, 1.1);
  { // one-storey service strip along the back, its chimney and the blue sheet shed
    const q = outward(B.low); q.forEach((a, i) => { const w = new BayWall(ctx, a, q[(i + 1) % q.length], 'fcOchre', fac), st = w.len > 8 ? row(5, 0.5, w.len - 0.5, 1.3) : []; w.field(0, w.len, 0, 4.5, st, [lo]); for (const [s, e] of st) w.strip(s, e, lo, 0.2, null); coping(ctx, w, 4.1, 4.5, K.creamDark, 54); }); roofPiece(ctx, q, 4.1, 54);
    const [x0, z0, x1, z1] = B.shed; kit.box('metal', (x0 + x1) / 2, 2.75, (z0 + z1) / 2, x1 - x0 + 0.5, 0.08, z1 - z0 + 0.5, 0, K.roofBlue, 0.5); kit.collision.addPolygon([[x0, z0], [x1, z0], [x1, z1], [x0, z1]], 2.75, 'metal', 'wall'); kit.box('metal', (x0 + x1) / 2, 1.35, (z0 + z1) / 2, x1 - x0, 2.7, z1 - z0, 0, K.steel, 0.5);
    { // ribbed sheet walls on a brick base, a sheet door with a padlock bar and louvred vents on both long sides
      const g = kit.buf('metal', x0, z0), rib = K.steel.clone().multiplyScalar(0.86), door = col('#5f7480'), W = x1 - x0, D = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
      for (let k = 0; k <= Math.round(W / 0.42); k++) { const x = x0 + (W * k) / Math.round(W / 0.42); for (const z of [z0 - 0.015, z1 + 0.015]) g.box(x, 1.35, z, 0.07, 2.7, 0.04, 0, rib); }
      for (let k = 0; k <= Math.round(D / 0.42); k++) { const z = z0 + (D * k) / Math.round(D / 0.42); for (const x of [x0 - 0.015, x1 + 0.015]) g.box(x, 1.35, z, 0.04, 2.7, 0.07, 0, rib); }
      kit.box('plaster', cx, 0.2, cz, W + 0.12, 0.4, D + 0.12, 0, K.concDark, 0.5);
      for (const s of [-1, 1]) {
        const x = s < 0 ? x0 : x1, z = s < 0 ? z0 : z1, dx = cx - s * W * 0.24, dz = cz + s * D * 0.22;
        kit.box('metal', dx, 1.08, z + s * 0.06, 0.98, 2.1, 0.06, 0, door, 0.5); for (const e of [-0.52, 0.52]) kit.box('metal', dx + e, 1.1, z + s * 0.06, 0.06, 2.2, 0.1, 0, K.metal, 0.5); kit.box('metal', dx, 2.18, z + s * 0.06, 1.1, 0.06, 0.1, 0, K.metal, 0.5); kit.box('dark', dx + 0.3, 1.1, z + s * 0.1, 0.3, 0.05, 0.03, 0, K.dark); kit.box('metal', dx + 0.36, 1.02, z + s * 0.115, 0.07, 0.09, 0.03, 0, K.ochre);
        kit.box('dark', x + s * 0.04, 2.1, dz, 0.03, 0.5, 0.9, 0, K.dark); for (let k = 0; k < 5; k++) g.box(x + s * 0.07, 1.9 + k * 0.1, dz, 0.05, 0.05, 0.9, 0, K.metal); kit.box('dark', cx + s * W * 0.22, 2.1, z + s * 0.04, 0.9, 0.5, 0.03, 0, K.dark); for (let k = 0; k < 5; k++) g.box(cx + s * W * 0.22, 1.9 + k * 0.1, z + s * 0.07, 0.9, 0.05, 0.05, 0, K.metal);
      }
    }
    for (const z of [38, 41]) kit.buf('metal', -26.5, z).cylinder(-26.5, 4.1, z, 0.28, 4.6, 10, K.metal);
  }
}

// ============================================================================================== food point wing
/** The parking's flat roof runs on over the food point and the HPC lab: white slab edge, short fins, square columns. */
function foodPoint(ctx: ShellCtx): void {
  const { kit } = ctx, F = SOUTH.point, [x0, z0, x1, z1] = F.slab, y = F.y, poly: V2[] = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]], w = K.white;
  roofWithHoles(ctx, poly, [], y + 0.3, 59); kit.buf('white', x0, z0).flatPoly(poly, y - 0.05, K.cream.clone().multiplyScalar(1.5), 0.4, true);
  const o = outward(poly); o.forEach((a, i) => { const b = o[(i + 1) % 4]; kit.segBox('white', a, b, y - 0.3, y + 0.85, 0.25, w, -0.12, 0, 0.5); parapetFace(ctx, [b[0], b[1]], [a[0], a[1]], y + 0.3, y + 0.85, 59); });
  for (let z = z0 + 0.4; z < z1; z += F.bay) { kit.box('white', x0 - 0.35, y + 0.3, z, 0.7, 1.5, 0.16, 0, w, 0.5); kit.box('white', (x0 + x1) / 2, y - 0.32, z, x1 - x0, 0.55, 0.3, 0, K.creamDark, 0.5); }
  for (const x of [x0 + 0.35, x1 - 0.35]) for (let z = z0 + 0.4; z < z1; z += F.bay) { kit.box('white', x, y / 2, z, 0.4, y, 0.4, 0, w, 0.5); kit.box('paint', x, 0.6, z, 0.42, 1.2, 0.42, 0, col('#8a4a3c'), 0.5); kit.collision.addPolygon([[x - 0.2, z - 0.2], [x + 0.2, z - 0.2], [x + 0.2, z + 0.2], [x - 0.2, z + 0.2]], y, 'concrete', 'column'); }
  kit.collision.addPolygon(poly, 1.1, 'concrete', 'canopy', y - 0.3);
}

// ============================================================================================== yards
// ============================================================================================== tech park
/** Double steel door on a step, under a thin concrete canopy with a bulkhead lamp. */
function serviceDoor(ctx: ShellCtx, w: BayWall, u: number): void {
  const { kit } = ctx, y = 0.12, h = 2.3;
  w.box('concrete', u, 0.55, 0, y, 2.6, 1.1, K.conc); kit.collision.addPolygon([w.at(u - 1.3, 0), w.at(u + 1.3, 0), w.at(u + 1.3, 1.1), w.at(u - 1.3, 1.1)], y, 'concrete', 'landing');
  w.box('metal', u, 0.08, y, y + h, 1.9, 0.08, K.steel); w.box('metal', u, 0.125, y + 0.03, y + h - 0.03, 0.025, 0.02, K.rail);
  for (const s of [-1, 1]) { w.box('metal', u + s * 0.99, 0.1, y, y + h + 0.08, 0.09, 0.14, K.metal); w.box('metal', u + s * 0.14, 0.15, y + 0.95, y + 1.2, 0.03, 0.05, K.rail); w.box('dark', u + s * 0.48, 0.123, y + 1.5, y + 1.95, 0.5, 0.01, K.glass); }
  w.box('metal', u, 0.1, y + h, y + h + 0.08, 2.07, 0.14, K.metal);
  w.box('plaster', u, 0.5, 2.85, 2.96, 2.7, 1.0, K.creamDark);
  w.box('emissive', u, 0.13, 2.6, 2.72, 0.26, 0.14, col('#ffffff')); w.box('metal', u, 0.13, 2.72, 2.76, 0.32, 0.18, K.rail); const q = w.at(u, 0.6); kit.lampPoints.push(new THREE.Vector3(q[0], 2.6, q[1]));
}
/** Service court between the library and the north wing: slab drain, water tanks on a plinth with their pump. Made up; the aerial shows only a dark gap. */
function serviceCourt(ctx: ShellCtx): void {
  const { kit } = ctx, z = -38.95;
  kit.box('concrete', -20.5, 0.025, z, 24.6, 0.05, 0.5, 0, K.conc, 0.5); for (let x = -32.4; x < -8.4; x += 0.9) kit.box('dark', x, 0.052, z, 0.03, 0.006, 0.42, 0, K.dark);
  const x0 = -31.6, x1 = -28.0, z0 = -41.2, z1 = -39.4, h = 0.55, m = kit.buf('metal', x0, z0), pipe = col('#8e9294');
  kit.box('plaster', (x0 + x1) / 2, h / 2, (z0 + z1) / 2, x1 - x0, h, z1 - z0, 0, K.concDark, 0.5); kit.box('concrete', (x0 + x1) / 2, h + 0.03, (z0 + z1) / 2, x1 - x0 + 0.1, 0.06, z1 - z0 + 0.1, 0, K.conc, 0.5);
  for (const x of [-30.75, -28.95]) { tank(ctx, x, h - 0.19, (z0 + z1) / 2, 0.75, 1.5); m.beam([x, h + 0.2, z1 - 0.2], [x, h + 0.2, z1 + 0.18], 0.05, 0.05, pipe); }
  m.beam([-30.75, h + 0.2, z1 + 0.18], [-27.1, h + 0.2, z1 + 0.18], 0.05, 0.05, pipe); m.beam([-27.1, h + 0.2, z1 + 0.18], [-27.1, 0.34, z1 + 0.18], 0.05, 0.05, pipe); m.beam([-27.1, 0.34, z1 + 0.18], [-27.1, 0.34, -40.0], 0.05, 0.05, pipe);
  // pump on its block, riser up the wall between two windows
  kit.box('concrete', -27.1, 0.09, -40.2, 0.9, 0.18, 0.5, 0, K.conc, 0.5); kit.buf('paint', -27, -40).beam([-27.45, 0.34, -40.2], [-26.95, 0.34, -40.2], 0.26, 0.26, K.blue); kit.box('metal', -26.8, 0.34, -40.2, 0.16, 0.32, 0.3, 0, K.rail, 0.5);
  m.beam([-26.8, 0.45, -40.2], [-26.8, 0.7, -40.2], 0.05, 0.05, pipe); m.beam([-26.8, 0.7, -40.2], [-26.8, 0.7, -38.12], 0.05, 0.05, pipe); m.beam([-26.8, 0.7, -38.12], [-28.4, 0.7, -38.12], 0.05, 0.05, pipe); m.beam([-28.4, 0.7, -38.12], [-28.4, SOUTH.tech.topN + 0.9, -38.12], 0.05, 0.05, pipe);
  kit.collision.addPolygon([[x0, z0], [x1, z0], [x1, z1], [x0, z1]], 2.2, 'concrete', 'planter'); kit.collision.addPolygon([[-27.6, -40.5], [-26.6, -40.5], [-26.6, -39.9], [-27.6, -39.9]], 0.6, 'metal', 'planter');
}
/** Cream render, square piers in front of the wall, a dark strip window under every slab; railed sunk front and a steel stair on the south. */
function techPark(ctx: ShellCtx): void {
  const { kit } = ctx, T = SOUTH.tech, FH = T.fh, DY = T.dy, K2 = kit.collision;
  const rowAt = (f: number): Zone => ({ y0: DY + f * FH + 1.95, y1: DY + f * FH + 3.3 });
  const pilaster = (w: BayWall, u: number, top: number) => w.box('plaster', u, 0.24, 0, top - 0.5, 0.5, 0.5, K.tech);
  const front = (w: BayWall, top: number, par: number) => { // the lane side (2021 walk 8:27-8:30): pairs of dark windows between pilasters, sill and lintel slabs right across every bay, a half basement behind the rail
    const bays: Cols = [[-0.3, 6.3], [6.3, 12.9], [12.9, 19.5]], st = bays.flatMap(([a]) => [[a + 0.75, a + 3.05], [a + 3.55, a + 5.85]] as Cols), zones = [0, 1, 2, 3].map(rowAt), [d0, d1] = [20.05, 21.15];
    w.field(0, d0, 0, par, st, zones); for (const [q, e] of st) for (const z of zones) w.strip(q, e, z, 0.16, null);
    for (const u of [0.26, 6.3, 12.9]) pilaster(w, u, top);
    for (const [a, b] of bays) for (const z of zones) { w.slab(Math.max(0.5, a + 0.25), b - 0.2, 0, 0.12, z.y0 - 0.13, z.y0 - 0.04, K.tech, 'plaster'); w.slab(Math.max(0.5, a + 0.25), b - 0.2, 0, 0.3, z.y1 + 0.03, z.y1 + 0.1, K.creamDark, 'plaster'); }
    for (const [q, e] of st.slice(0, 6)) { w.box('dark', (q + e) / 2, 0.012, 0.64, 1.27, e - q, 0.03, col('#262220')); for (const u of [q, (q + e) / 2, e]) w.box('metal', u, 0.035, 0.62, 1.29, 0.05, 0.05, K.rail); w.box('metal', (q + e) / 2, 0.035, 1.25, 1.3, e - q, 0.05, K.rail); }
    w.box('dark', 11.6, 0.012, 1.72, 1.98, 0.27, 0.03, K.dark);
    // terracotta column and the way out onto the stair's landings: a dark recess with an open grille door on every floor
    w.box('plaster', 19.72, 0.16, 0, top + 0.2, 0.5, 0.44, K.terra);
    const doors: [number, number][] = [0, 1, 2, 3].map((q) => [DY + q * FH + 0.85, DY + q * FH + 2.95]); let y = 0;
    for (const [a, b] of doors) { w.plain(d0, d1, y, a); w.side(d0, 0, -1.1, a, b, 1); w.side(d1, 0, -1.1, a, b, -1); w.flat(d0, d1, -1.1, 0, a, true); w.flat(d0, d1, -1.1, 0, b, false); w.box('dark', (d0 + d1) / 2, -1.1, a, b, d1 - d0, 0.06, K.dark); w.box('wood', (d0 + d1) / 2 - 0.05, -1.05, a, b - 0.05, 0.86, 0.05, K.wood);
      for (let n = 0; n <= 9; n++) { const p = w.at(d1 + 0.05, 0.04 + n * 0.1); kit.box('metal', p[0], (a + b) / 2, p[1], 0.02, b - a - 0.1, 0.02, 0, K.rail); } for (const h of [a + 0.08, (a + b) / 2, b - 0.06]) { const p = w.at(d1 + 0.05, 0.49); kit.box('metal', p[0], h, p[1], 0.03, 0.04, 0.94, 0, K.rail); } y = b; }
    w.plain(d0, d1, y, par); w.plain(d1, w.len, 0, par);
    for (const [u, f] of [[2.7, -1], [9.6, 1], [15.4, 2], [4.6, 2]] as V2[]) { const p = w.at(u, 0); acUnit(kit, p[0], f < 0 ? 1.62 : DY + f * FH + 1.0, p[1], w.n[0], w.n[1]); }
    w.pipe(5.9, 0.4, par); w.pipe(12.5, 0.4, par);
  };
  const shell = (poly: V2[], floors: number, top: number, skip: (a: V2, b: V2) => boolean) => {
    const par = top + 0.9, p = outward(poly), fac = { floorH: FH, top: 60, seed: 57, dy: DY };
    p.forEach((a, i) => {
      const b = p[(i + 1) % p.length]; if (skip(a, b)) return;
      const w = new BayWall(ctx, a, b, 'tech', fac), roofed = a[1] > -25 && b[1] > -25 && a[0] < -27 && b[0] < -27, under = (u: number) => roofed && w.at(u)[1] > -8.2; // the hall's and the porch's roofs lie against the first floor here
      coping(ctx, w, top, par, K.creamDark, 57);
      if (w.n[1] > 0.9 && a[1] > 10) return front(w, top, par);
      const n = Math.max(1, Math.round(w.len / 4.5)), bay = w.len / n, zones = Array.from({ length: floors }, (_, f) => rowAt(f)), st = w.len < 3 ? [] : row(n, 0, w.len, bay - 1.15), low = st.filter((q) => !under(q[1] + 0.5));
      w.field(0, w.len, 0, 5.2, low, zones.slice(0, 1)); w.field(0, w.len, 5.2, par, st, zones.slice(1)); for (const [q, e] of st) for (const z of zones) if (z !== zones[0] || !under(e + 0.5)) w.strip(q, e, z, 0.18, null);
      // one steel door on the long west and north faces (no source shows them)
      const door = w.len > 20 && (w.n[0] < -0.9 || w.n[1] < -0.9) ? 2 : -1; if (door >= 0) serviceDoor(ctx, w, (door + 0.5) * bay);
      if (w.len > 6) for (let k = 0; k <= n; k++) { const u = Math.min(w.len - 0.3, Math.max(0.3, k * bay)); if (under(u + 0.5)) w.box('plaster', u, 0.24, 5.6, top - 0.5, 0.55, 0.5, K.tech); else pilaster(w, u, top); }
      if (!roofed) w.box('plaster', w.len / 2, 0.02, 0, 0.7, w.len, 0.06, K.creamDark);
      if (w.len > 8) for (let k = 0; k < n; k += 2) w.pipe((k + 1) * bay - 0.75, under((k + 1) * bay) ? 5.6 : 0, par);
      // outdoor units under some of the strips
      if (w.len > 8) for (let k = 0; k < n; k++) for (let f = 0; f < floors; f++) if ((k * 7 + f * 5 + i * 3) % 4 === 0 && (f || (k !== door && !under((k + 1) * bay)))) { const q = w.at((k + 0.5) * bay + 0.6, 0); acUnit(kit, q[0], DY + f * FH + 1.0, q[1], w.n[0], w.n[1]); }
    });
  };
  const eastShared = (a: V2, b: V2) => a[0] === -8 && b[0] === -8, rect = (x0: number, z0: number, x1: number, z1: number): V2[] => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
  serviceCourt(ctx);
  shell(T.main, 4, T.top, eastShared); for (const r of [rect(-36, -24, -8, 4.5), rect(-30, 4.5, -8, 12.5), rect(-27, -26, -8, -24)]) roofPiece(ctx, r, T.top, 57);
  shell(T.north, 3, T.topN, (a, b) => eastShared(a, b) || (a[1] === -26 && b[1] === -26)); for (const r of [rect(-33, -38, -8, -30), rect(-27, -30, -8, -26)]) roofPiece(ctx, r, T.topN, 57);
  // the notch court's walls under the porch: terracotta up to the roof on the south-west corner, a shuttered door into the block
  kit.segBox('plaster', [-30.05, 4.5], [-30.05, 12.8], 0, 3.72, 0.14, K.terra, 0, 0, 0.5); kit.box('metal', -33.2, 1.25, 4.56, 2.2, 2.5, 0.1, 0, K.steel); for (let k = 0; k < 12; k++) kit.box('metal', -33.2, 0.12 + k * 0.2, 4.63, 2.1, 0.03, 0.03, 0, K.metal); kit.box('plaster', -33.2, 2.62, 4.6, 2.7, 0.24, 0.2, 0, K.creamDark, 0.5);
  // the side towards GJB's west terrace (L1): below it the podium stands against the block; from there up the same wall goes on (no source shows it)
  { const w = new BayWall(ctx, [-8, 12.5], [-8, -24], 'tech', { floorH: FH, top: 60, seed: 59, dy: DY }), top = T.top, par = top + 0.9, n = 8, bay = w.len / n, st = row(n, 0, w.len, bay - 1.15);
    const zones = [2, 3].map(rowAt); w.plain(0, 5, 0, GJB_L1 - 0.1);
    w.field(0, w.len, GJB_L1 - 0.1, par, st, zones); for (const [q, e] of st) for (const z of zones) w.strip(q, e, z, 0.18, null);
    for (let k = 0; k <= n; k++) w.box('plaster', Math.min(w.len - 0.3, Math.max(0.3, k * bay)), 0.24, GJB_L1 - 0.1, top - 0.5, 0.55, 0.5, K.tech);
    w.box('plaster', w.len / 2, 0.02, GJB_L1, GJB_L1 + 0.5, w.len, 0.06, K.creamDark); coping(ctx, w, top, par, K.creamDark, 59);
    for (const k of [1, 5]) { w.box('metal', (k + 0.5) * bay, 0.04, GJB_L1, GJB_L1 + 2.3, 1.9, 0.08, K.steel); w.box('metal', (k + 0.5) * bay, 0.09, GJB_L1 + 0.04, GJB_L1 + 2.2, 0.03, 0.03, K.rail); }
    for (const k of [0, 3, 6]) w.pipe((k + 1) * bay - 0.75, GJB_L1, par);
    K2.addSegment([-7.75, 12.5], [-7.75, -24], 0.5, 3, 'concrete', 'wall', GJB_L1); }
  // brown trough-sheet roof over the atrium, one shallow pitch to the south
  { const [x0, z0, x1, z1] = T.sheet, y0 = T.top + 1.9, y1 = y0 - 0.7, g = kit.buf('metal', x0, z0), c = col('#6f625b');
    quad3(g, [[x0, y0, z0], [x1, y0, z0], [x1, y1, z1], [x0, y1, z1]], [0, 1, 0.04], c); for (let x = x0 + 0.5; x < x1; x += 1.1) g.beam([x, y0 + 0.05, z0], [x, y1 + 0.05, z1], 0.14, 0.08, c.clone().multiplyScalar(0.85));
    for (const [a, b, h] of [[[x0, z1], [x1, z1], y1], [[x0, z0], [x0, z1], y1], [[x1, z0], [x0, z0], y0]] as [V2, V2, number][]) kit.segBox('plaster', a, b, T.top, h, 0.2, K.cream, 0, 0, 0.5); }
  techPath(kit); techStair(kit);
  // big kerbed rain tree with the bikes round it; stacked concrete blocks and rubble by the stair (2024 walk 20:55)
  { const [x, z, a, b] = T.bed, q: V2[] = [[x - a, z - b], [x + a, z - b], [x + a, z + b], [x - a, z + b], [x - a, z - b]]; for (let i = 1; i < 5; i++) kit.segBox('concrete', q[i - 1], q[i], 0, 0.3, 0.25, K.conc, 0, 0.1, 0.5); kit.box('dark', x, 0.12, z, 2 * a, 0.2, 2 * b, 0, col('#4a3a2c'), 0.5); K2.addPolygon(q.slice(0, 4), 0.3, 'concrete', 'planter'); }
  for (const [sp, x, z, s] of T.trees) kit.addTree(sp, x, z, s);
  { const [bx, bz] = T.blocks; for (let r = 0; r < 6; r++) for (let k = 0; k < 6 - Math.floor(r / 2) - (r === 5 ? 1 : 0); k++) kit.box('concrete', bx - 1.2 + k * 0.46 + (r % 2) * 0.1, 0.11 + r * 0.21, bz + ((k * 5 + r * 3) % 3) * 0.03, 0.42, 0.2, 0.9, 0.02 * ((k + r) % 3), K.conc.clone().multiplyScalar(1 + 0.06 * ((k * 3 + r) % 3)), 0.5); K2.addPolygon([[bx - 1.5, bz - 0.5], [bx + 1.4, bz - 0.5], [bx + 1.4, bz + 0.5], [bx - 1.5, bz + 0.5]], 1.2, 'concrete', 'prop'); }
  // service wall between the block and the glazed south face of the inner court: it closes the podium's west side (L1 on top)
  { const z0 = 12.5, w = new BayWall(ctx, [-8, z0], [-8, 17.6], 'tech', { floorH: 60, top: 60, seed: 58 }); w.plain(0, w.len, 0, GJB_L1 + 1.05); w.box('plaster', w.len / 2, 0.02, 0, 0.6, w.len, 0.06, K.concDark); w.box('plaster', w.len / 2, -0.12, GJB_L1 + 1.0, GJB_L1 + 1.12, w.len, 0.4, K.creamDark); w.box('metal', w.len - 1.6, 0.03, 0, 2.3, 1.3, 0.06, col('#4c6a5c')); w.box('metal', w.len / 2, 0.1, 4.55, 4.95, w.len, 0.2, K.metal);
    kit.segBox('plaster', [-7.82, 17.6], [-7.82, z0], GJB_L1, GJB_L1 + 1.05, 0.1, K.tech, 0, 0, 0.5); w.pipe(0.9, 0, GJB_L1 + 0.9); K2.addSegment([-7.9, z0], [-7.9, 17.6], 0.3, 1.1, 'concrete', 'wall', GJB_L1); }
}

/** Railed path along Tech Park's front: level in reality while the lane falls away, so here it rises on its stone kerb and comes down again into the notch court. */
function techPath(kit: WorldKit): void {
  const [x0, x1, zk, h] = SOUTH.tech.path, C = kit.collision, xt = -30.2, zw = 12.5, y = (x: number) => Math.max(0, Math.min(h, (h * (x0 - x)) / (x0 - xt))), g = kit.buf('concrete', x1, zk), m = kit.buf('metal', x1, zk);
  quad3(g, [[x0, 0.07, zw], [xt, h, zw], [xt, h, zk], [x0, 0.07, zk]], [0, 1, 0], K.conc); quad3(g, [[xt, h, zw], [x1, h, zw], [x1, h, zk], [xt, h, zk]], [0, 1, 0], K.conc);
  quad3(g, [[xt, h, zw + 0.02], [x1, h, zw + 0.02], [x1, 0.08, 8.6], [xt, 0.08, 8.6]], [0, 1, 0], K.concDark);
  C.addRamp([[x0, zw], [xt, zw], [xt, zk], [x0, zk]], [x0, 14], [xt, 14], 0, h, 'concrete', 'ramp'); C.addPolygon([[xt, zw], [x1, zw], [x1, zk], [xt, zk]], h, 'concrete', 'step');
  C.addRamp([[xt, 8.6], [xt, zw], [x1, zw], [x1, 8.6]], [-31.3, 8.6], [-31.3, zw], 0, h, 'concrete', 'ramp');
  // kerb: two courses of rough blocks, taller towards the west; the end turns the corner
  for (let k = 0, x = x0 - 0.1; x > x1 + 0.1; k++) { const e = Math.max(x1, x - 2.7), t = y((x + e) / 2); if (t > 0.1) rubbleWall(kit, [e, zk], [x, zk], [0, 1], 0, t, 430 + k, 0.3, 0.62); x = e; }
  rubbleWall(kit, [x1, zw + 1.1], [x1, zk], [-1, 0], 0, h, 451, 0.3, 0.62);
  { const xs = [x0 - 0.1, xt, x1 - 0.05]; for (let i = 1; i < xs.length; i++) g.beam([xs[i - 1], y(xs[i - 1]) + 0.05, zk - 0.12], [xs[i], y(xs[i]) + 0.05, zk - 0.12], 0.34, 0.1, K.conc); }
  const rail = (a: [number, number, number], b: [number, number, number]) => { const L = Math.hypot(b[0] - a[0], b[2] - a[2]), n = Math.max(1, Math.round(L / 1.75)); for (const t of [0.35, 0.7, 1.05]) m.beam([a[0], a[1] + t, a[2]], [b[0], b[1] + t, b[2]], 0.045, 0.045, K.rail); for (let k = 0; k <= n; k++) { const t = k / n, p = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; m.beam([p[0], p[1], p[2]], [p[0], p[1] + 1.05, p[2]], 0.045, 0.045, K.rail); } };
  const zr = zk - 0.12; rail([x0 - 0.4, 0.08, zr], [xt, h + 0.08, zr]); rail([xt, h + 0.08, zr], [x1 + 0.1, h + 0.08, zr]);
  C.addSegment([x0 - 0.4, zr], [x1, zr], 0.12, h + 1.1, 'metal', 'railing'); C.addSegment([x1 + 0.05, 13.4], [x1 + 0.05, zk], 0.14, h + 1.1, 'metal', 'railing'); rail([x1 + 0.1, h + 0.08, zr], [x1 + 0.1, h + 0.08, 13.5]);
}

/** Black steel fire stair: a pair of H columns at the west landing (the path starts between them), one at the east; half-round landings at the doors. */
function techStair(kit: WorldKit): void {
  const T = SOUTH.tech, [xa, xb, xc, zf] = T.stair, FH = T.fh, F0 = T.dy + 0.85, m = kit.buf('metal', xb, zf), blk = K.rail, under = col('#33463a'), zi = 13.35, zo = 14.72, w = 1.2, C = kit.collision, top = F0 + 3 * FH + 1.1;
  for (const [x, h] of [[xa, F0 + 2.5 * FH + 1.1], [xb, F0 + 2.5 * FH + 1.1], [xc, top + 1.6]] as V2[]) { m.box(x, h / 2, zf - 0.1, 0.03, h, 0.2, 0, blk); for (const e of [-0.1, 0.1]) m.box(x, h / 2, zf - 0.1 + e, 0.24, h, 0.03, 0, blk); kit.box('concrete', x, 0.05, zf - 0.1, 0.5, 0.1, 0.5, 0, K.conc, 0.5); C.addCircle(x, zf - 0.1, 0.17, 6, 'metal', 'post'); }
  const flight = (x0: number, y0: number, x1: number, y1: number, zc: number) => {
    const n = 11; quad3(m, [[x0, y0 - 0.2, zc - w / 2], [x1, y1 - 0.2, zc - w / 2], [x1, y1 - 0.2, zc + w / 2], [x0, y0 - 0.2, zc + w / 2]], [0, -1, 0], under);
    for (let k = 0; k < n; k++) { const t = (k + 0.5) / n, x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * ((k + 1) / n); m.box(x, y - 0.02, zc, 0.33, 0.04, w, 0, col('#3a3c3e')); m.box(x - (Math.sign(x1 - x0) * (x1 - x0 ? Math.abs(x1 - x0) / n : 0)) / 2, y - 0.1, zc, 0.02, 0.17, w, 0, blk); }
    for (const s of [-1, 1]) { const z = zc + (s * w) / 2; m.beam([x0, y0 - 0.02, z], [x1, y1 - 0.02, z], 0.05, 0.26, blk); for (const h of [0.45, 0.72, 1.0]) m.beam([x0, y0 + h, z], [x1, y1 + h, z], 0.04, 0.04, blk); for (let k = 0; k <= 4; k++) { const t = k / 4, x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t; m.beam([x, y - 0.1, z], [x, y + 1, z], 0.04, 0.04, blk); } }
  };
  const xl = xb + 0.25, xr = xc - 0.35, zm = (12.62 + zf - 0.1) / 2, R = (zf - 0.1 - 12.62) / 2;
  const deck = (poly: V2[], y: number) => { m.flatPoly(poly, y, col('#3f4244'), 0.5); m.flatPoly(poly, y - 0.2, under, 0.5, true); };
  for (let f = 0; f < 4; f++) { // half-round landings at the doors
    const y = F0 + f * FH, arc: V2[] = Array.from({ length: 13 }, (_, k) => { const a = -Math.PI / 2 + (k / 12) * Math.PI; return [xc + 0.1 + Math.cos(a) * R, zm + Math.sin(a) * R]; }), poly: V2[] = [[xr, zm - R], ...arc, [xr, zm + R]];
    deck(poly, y); for (let k = 1; k < poly.length; k++) { const a = poly[k - 1], b = poly[k]; m.beam([a[0], y - 0.1, a[1]], [b[0], y - 0.1, b[1]], 0.04, 0.22, blk); if (k < 2) continue; for (const h of [0.35, 0.68, 1.0]) m.beam([a[0], y + h, a[1]], [b[0], y + h, b[1]], 0.035, 0.035, blk); if (k % 2) m.beam([b[0], y, b[1]], [b[0], y + 1, b[1]], 0.04, 0.04, blk); }
  }
  flight(xl, 0.05, xr, F0, zi);
  for (let f = 0; f < 3; f++) { const y = F0 + f * FH, h = y + FH / 2; flight(xr, y, xl, h, zo); flight(xl, h, xr, y + FH, zi); // west landing between the pair of columns
    const q: V2[] = [[xa - 0.1, 12.62], [xl, 12.62], [xl, zf - 0.1], [xa - 0.1, zf - 0.1]]; deck(q, h); for (const [a, b] of [[q[0], q[3]], [q[3], q[2]], [q[0], q[1]]] as [V2, V2][]) { m.beam([a[0], h - 0.1, a[1]], [b[0], h - 0.1, b[1]], 0.05, 0.24, blk); if (a === q[0] && b === q[1]) continue; for (const t of [0.35, 0.68, 1.0]) m.beam([a[0], h + t, a[1]], [b[0], h + t, b[1]], 0.035, 0.035, blk); } }
  // chain link closes the lower flights off, with a padlocked gate at the foot
  kit.segBox('mesh', [xb + 0.12, zf - 0.1], [xc, zf - 0.1], 0.05, 1.4, 0.03, K.mesh, 0, 0, 0.5); kit.segBox('mesh', [xc, zf - 0.1], [-8.1, zf - 0.1], 0.05, 1.4, 0.03, K.mesh, 0, 0, 0.5); kit.segBox('mesh', [xb + 0.12, 12.6], [xb + 0.12, zf - 0.1], 0.05, 1.4, 0.03, K.mesh, 0, 0, 0.5);
  for (const h of [0.1, 1.42]) { m.beam([xb, h, zf - 0.1], [-8.1, h, zf - 0.1], 0.035, 0.035, K.rail); m.beam([xb + 0.12, h, 12.6], [xb + 0.12, h, zf - 0.1], 0.035, 0.035, K.rail); } for (const p of [[xb + 0.12, 13.95], [xb + 0.12, 12.65], [-12.4, zf - 0.1], [-8.15, zf - 0.1]] as V2[]) m.box(p[0], 0.72, p[1], 0.05, 1.44, 0.05, 0, K.rail);
  kit.box('dark', xb + 0.09, 1.0, 13.9, 0.05, 0.12, 0.09, 0, K.dark);
  // broken drain in front of it: stub walls, a dark gap, slabs thrown on a heap (2021)
  kit.box('plaster', xb + 0.95, 0.2, zf + 0.12, 1.5, 0.4, 0.2, 0, K.tech, 0.5); kit.box('plaster', xc - 0.75, 0.13, zf + 0.12, 1.1, 0.26, 0.2, 0, K.tech, 0.5); kit.box('dark', xb + 2.6, 0.055, zf + 0.35, 1.7, 0.05, 0.75, 0, K.dark);
  for (const [x, y, z, rx, rz, ry] of [[-12.0, 0.22, 16.35, 0.35, 0.1, 0.4], [-11.4, 0.34, 16.2, 0.55, -0.2, 1.1], [-11.9, 0.12, 16.9, 0.06, 0.02, 0.1], [-11.0, 0.12, 16.8, 0.04, 0.08, 0.7], [-13.5, 0.1, 16.1, 0.02, 0.05, 1.5]]) { const c = Math.cos(ry), s = Math.sin(ry), P = (u: number, v: number, w2: number): [number, number, number] => [x + u * c + v * s, y + w2 + u * rz + v * rx, z - u * s + v * c], g = kit.buf('concrete', x, z), a = 0.45, b = 0.32, t = 0.05, q = K.white; for (const [v0, up] of [[t, 1], [-t, -1]]) quad3(g, [P(-a, -b, v0), P(a, -b, v0), P(a, b, v0), P(-a, b, v0)], [0, up, 0], q); for (const [p, r, n] of [[[-a, -b], [a, -b], [-s, 0, -c]], [[-a, b], [a, b], [s, 0, c]], [[-a, -b], [-a, b], [-c, 0, s]], [[a, -b], [a, b], [c, 0, -s]]] as [V2, V2, [number, number, number]][]) quad3(g, [P(p[0], p[1], -t), P(r[0], r[1], -t), P(r[0], r[1], t), P(p[0], p[1], t)], n, q); }
  C.addPolygon([[xb + 0.05, 12.5], [-8, 12.5], [-8, zf], [xb + 0.05, zf]], 2.05, 'metal', 'wall'); C.addPolygon([[-12.6, zf], [-10.6, zf], [-10.6, 17.2], [-12.6, 17.2]], 0.45, 'concrete', 'prop'); C.addPolygon([[xb + 0.05, 12.5], [-8.4, 12.5], [-8.4, zf], [xb + 0.05, zf]], top - 2.05, 'metal', 'wall', 2.05); C.addPolygon([[xa - 0.1, 12.5], [xb + 0.05, 12.5], [xb + 0.05, zf], [xa - 0.1, zf]], 9, 'metal', 'wall', 3.6);
}

/** Silenced generator set on a rust-stained plinth (2024 walk 20:06): green canopy with a pale roof, doors with louvres, a rounded window over the panel in the end door, silencer on top. */
function generator(kit: WorldKit, x: number, z: number): void {
  const b = (k: DetailKey, dx: number, y0: number, y1: number, dz: number, w: number, d: number, c: THREE.Color) => kit.box(k, x + dx, (y0 + y1) / 2, z + dz, w, y1 - y0, d, 0, c, 0.5), G = K.green, seam = col('#173f2f'), L = 1.35, D = 0.62, y0 = 0.52, y1 = 2.05, m = kit.buf('metal', x, z);
  b('plaster', 0, 0, 0.44, 0, 3.1, 1.62, col('#7a5e4c')); b('concrete', 0, 0.44, 0.48, 0, 3.14, 1.66, K.conc); b('dark', 0, 0.48, y0, 0, 2.6, 1.1, K.dark);
  b('white', 0, y0, y1, 0, L * 2, D * 2, G); b('white', 0, y0, y0 + 0.1, 0, L * 2 + 0.02, D * 2 + 0.02, G.clone().multiplyScalar(0.8)); b('metal', 0, y1, y1 + 0.06, 0, L * 2 + 0.12, D * 2 + 0.12, K.steel);
  for (const s of [-1, 1]) {
    for (const c of [-0.68, 0.68]) { // long sides: two doors each with louvre rows, handle and hinges
      for (const e of [-0.6, 0.6]) b('dark', c + e, y0 + 0.14, y1 - 0.06, s * D, 0.012, 0.012, seam); for (const y of [y0 + 0.14, y1 - 0.07]) b('dark', c, y, y + 0.012, s * D, 1.2, 0.012, seam);
      b('dark', c, y0 + 0.24, y0 + 0.86, s * (D + 0.002), 0.86, 0.012, K.dark); for (let k = 0; k < 8; k++) m.beam([x + c - 0.43, y0 + 0.28 + k * 0.077, z + s * (D + 0.012)], [x + c + 0.43, y0 + 0.28 + k * 0.077, z + s * (D + 0.012)], 0.045, 0.02, G.clone().multiplyScalar(1.15));
      b('dark', c + 0.5, 1.5, 1.62, s * (D + 0.015), 0.07, 0.03, K.dark); for (const h of [0.8, 1.75]) b('metal', c - 0.6, h, h + 0.1, s * (D + 0.012), 0.05, 0.025, K.steel);
    }
    const f = s * (L + 0.002), q = (y: number, h: number, dz: number, w: number, c: THREE.Color, o = 0, k: DetailKey = 'dark') => b(k, f + s * o, y, y + h, dz, 0.012, w, c); // ends: door
    for (const e of [-0.46, 0.46]) q(y0 + 0.14, 1.3, e, 0.012, seam); for (const y of [y0 + 0.14, y0 + 1.43]) q(y, 0.012, 0, 0.92, seam);
    if (s > 0) { q(1.42, 0.42, 0, 0.5, col('#2b3a36'), 0.003, 'glass'); for (const [y, dz, h, w] of [[1.4, 0, 0.02, 0.5], [1.84, 0, 0.02, 0.5], [1.42, -0.26, 0.42, 0.02], [1.42, 0.26, 0.42, 0.02]]) q(y, h, dz, w, K.dark, 0.008); q(1.18, 0.15, 0.02, 0.22, K.steel, 0.004, 'white'); q(1.26, 0.09, -0.4, 0.13, K.dark, 0.012); q(1.0, 0.05, 0.24, 0.24, K.white, 0.004, 'white'); q(0.78, 0.07, 0.36, 0.07, K.dark, 0.006); }
    else { q(0.78, 1.0, 0, 0.8, K.dark, 0.002); for (let k = 0; k < 11; k++) q(0.8 + k * 0.09, 0.05, 0, 0.8, G.clone().multiplyScalar(1.1), 0.02, 'metal'); }
  }
  // silencer lying on the roof with its tail pipe, cable tray and earth lead
  m.beam([x + 0.2, y1 + 0.24, z - 0.1], [x + 1.15, y1 + 0.24, z - 0.1], 0.26, 0.26, col('#6d4a3a')); m.beam([x + 1.15, y1 + 0.24, z - 0.1], [x + 1.24, y1 + 0.24, z - 0.1], 0.2, 0.2, K.steel); m.cylinder(x + 0.3, y1 + 0.3, z - 0.1, 0.055, 1.1, 10, col('#5a463b')); for (const e of [0.4, 0.95]) b('metal', e, y1 + 0.06, y1 + 0.12, -0.1, 0.06, 0.4, K.metal);
  for (const p of [[[x - L, 0.7, z + 0.4], [x - L - 0.3, 0.05, z + 0.55]], [[x - L - 0.3, 0.05, z + 0.55], [x - L - 0.9, 0.03, z + 0.9]]] as [number, number, number][][]) kit.buf('dark', x, z).beam(p[0], p[1], 0.05, 0.05, K.dark);
}

function yard(kit: WorldKit, signs: SignUVs): void {
  const Y = SOUTH.yard, seg = (k: DetailKey, pts: V2[], y0: number, y1: number, t: number, c: THREE.Color, cope?: THREE.Color, tag = 'wall') => { for (let i = 1; i < pts.length; i++) { kit.segBox(k, pts[i - 1], pts[i], y0, y1, t, c, 0, t / 2, 0.5); if (cope) kit.segBox('concrete', pts[i - 1], pts[i], y1, y1 + 0.08, t + 0.1, cope, 0, t / 2, 0.5); kit.collision.addSegment(pts[i - 1], pts[i], t / 2, y1, 'concrete', tag); } };
  // blue-edged shed at the mess's east wing: sheet roof on steel posts and trusses
  { const S = Y.shed, g = kit.buf('metal', S[0][0], S[0][1]); // lean-to over the two-wheelers along the hostel's east end: sheet with ribs falling away from the wall, purlins on raking beams
    const [A, B2, D, E] = S, yi = 3.85, yo = 3.35, at = (u: number, v: number): V2 => { const p: V2 = [A[0] + (E[0] - A[0]) * v, A[1] + (E[1] - A[1]) * v], q: V2 = [B2[0] + (D[0] - B2[0]) * v, B2[1] + (D[1] - B2[1]) * v]; return [p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u]; }, y = (u: number) => yi + (yo - yi) * u, sheet = col('#a8adae').multiplyScalar(1.3);
    const c4 = ([[0, 0], [1, 0], [1, 1], [0, 1]] as V2[]).map(([u, v]) => { const p = at(u, v); return [p[0], y(u), p[1]] as [number, number, number]; }); quad3(g, c4, [0, 1, 0], K.steel); quad3(g, c4.map((p) => [p[0], p[1] - 0.03, p[2]] as [number, number, number]), [0, -1, 0], sheet);
    for (let k = 0; k <= 36; k++) { const a = at(0, k / 36), b = at(1, k / 36); g.beam([a[0], yi - 0.045, a[1]], [b[0], yo - 0.045, b[1]], 0.05, 0.03, sheet.clone().multiplyScalar(k % 11 === 6 ? 0.7 : 0.88)); g.beam([a[0], yi + 0.02, a[1]], [b[0], yo + 0.02, b[1]], 0.05, 0.03, K.steel); }
    for (const u of [0.04, 0.35, 0.67, 0.97]) { const a = at(u, 0), b = at(u, 1); g.beam([a[0], y(u) - 0.1, a[1]], [b[0], y(u) - 0.1, b[1]], 0.05, 0.08, u === 0.67 ? K.ochre.clone().multiplyScalar(0.7) : K.metal); }
    for (const [p, q] of [[at(1, 0), at(1, 1)], [at(0, 0), at(1, 0)], [at(0, 1), at(1, 1)]] as [V2, V2][]) { const e = p === undefined ? 0 : 1, y0 = p[0] === at(1, 0)[0] ? yo : yi; g.beam([p[0], y0, p[1]], [q[0], yo, q[1]], 0.05 * e, 0.2, col('#3d7fb5')); }
    for (const [x, z] of Y.shedPosts) { const v = Math.max(0, Math.min(1, (z - B2[1]) / (D[1] - B2[1]))), w = at(0, v); g.beam([w[0], yi - 0.2, w[1]], [x, yo - 0.18, z], 0.07, 0.12, K.metal); g.beam([x, 2.6, z], [x - 0.7, yo - 0.05, z], 0.05, 0.05, K.metal); kit.box('concrete', x, 0.12, z, 0.3, 0.24, 0.3, 0, K.conc, 0.5); g.cylinder(x, 0, z, 0.06, yo - 0.12, 8, K.white); kit.collision.addCircle(x, z, 0.09, 3.5, 'metal', 'post'); } }
  // painted kerb stones that mark the lane's edge
  for (const [a, b, n] of Y.kerbs) for (let k = 0; k < n; k++) { const t = (k + 0.5) / n; kit.box('paint', a[0] + (b[0] - a[0]) * t, 0.11, a[1] + (b[1] - a[1]) * t, 0.55, 0.22, 0.2, Math.atan2(-(b[1] - a[1]), b[0] - a[0]), k % 2 ? K.white : K.dark, 0.5); }
  // wrought-iron double gate between the porch and the terracotta wall, its west leaf standing open
  { const W = Y.terraWall, red = col('#a06655'); for (let i = 1; i < W.length; i++) { kit.segBox('white', W[i - 1], W[i], 0, 2.1, 0.26, red, 0, 0.12, 0.5); kit.collision.addSegment(W[i - 1], W[i], 0.28, 2.1, 'concrete', 'wall'); }
    const [a, b] = [W[1], W[2]], L = Math.hypot(b[0] - a[0], b[1] - a[1]), n: V2 = [(b[1] - a[1]) / L, -(b[0] - a[0]) / L], q: V2 = [a[0] + (b[0] - a[0]) * 0.43 + n[0] * 0.15, a[1] + (b[1] - a[1]) * 0.43 + n[1] * 0.15]; kit.signQuad(signs.west.itArrow, q[0], 1.72, q[1], 0.5, 0.31, n[0], n[1], false); }
  const leaf = (h: V2, dir: V2, len: number) => {
    const g = kit.buf('metal', h[0], h[1]), n = Math.round(len / 0.16), yt = (t: number) => 1.55 + 0.5 * Math.sin((t * Math.PI) / 2);
    for (let k = 0; k <= n; k++) { const t = k / n, x = h[0] + dir[0] * len * t, z = h[1] + dir[1] * len * t; g.beam([x, 0.12, z], [x, yt(t) + (k % 2 ? 0.12 : 0), z], k === 0 || k === n ? 0.06 : 0.022, 0.03, K.rail); }
    for (let k = 0; k < 8; k++) { const a = k / 8, b = (k + 1) / 8; for (const f of [1, 0]) g.beam([h[0] + dir[0] * len * a, f ? yt(a) : 0.5 + 0.2 * Math.sin(a * 6.28), h[1] + dir[1] * len * a], [h[0] + dir[0] * len * b, f ? yt(b) : 0.5 + 0.2 * Math.sin(b * 6.28), h[1] + dir[1] * len * b], 0.045, 0.045, K.rail); }
    g.beam([h[0], 0.18, h[1]], [h[0] + dir[0] * len, 0.18, h[1] + dir[1] * len], 0.05, 0.05, K.rail); kit.collision.addSegment(h, [h[0] + dir[0] * len, h[1] + dir[1] * len], 0.05, 1.8, 'metal', 'railing');
  };
  for (const [h, d, l] of Y.gate) { leaf(h, d, l); kit.box('metal', h[0], 1.15, h[1], 0.16, 2.3, 0.16, 0, K.rail, 0.5); kit.collision.addCircle(h[0], h[1], 0.1, 2.3, 'metal', 'post'); }
  // standby generator on its plinth, the kerbed bed of the pollarded tree, grating over the drain
  { const [x, z, r] = Y.gen; void r; generator(kit, x, z); kit.collision.addPolygon([[x - 1.6, z - 0.85], [x + 1.6, z - 0.85], [x + 1.6, z + 0.85], [x - 1.6, z + 0.85]], 2.3, 'metal', 'prop'); }
  for (const [x, z, a, b] of Y.beds) { const q: V2[] = [[x - a, z - b], [x + a, z - b], [x + a, z + b], [x - a, z + b], [x - a, z - b]]; for (let i = 1; i < 5; i++) kit.segBox('granite', q[i - 1], q[i], 0, 0.26, 0.2, K.conc, 0, 0.1, 0.5); kit.box('dark', x, 0.12, z, a * 2, 0.1, b * 2, 0, col('#4a3a2c'), 0.5); kit.collision.addPolygon(q.slice(0, 4), 0.24, 'concrete', 'planter'); }
  for (const [x, z, h] of [[17.0, 68.6, 2.3], [18.2, 69.8, 1.9], [17.3, 74.6, 2.4], [18.3, 76.4, 2.0], [16.9, 77.4, 1.8]]) arecaClump(kit, x, 0.15, z, h); // IT block's entrance (2021)
  for (const [sp, x, z, s] of Y.trees) kit.addTree(sp, x, z, s);
  norfolkPine(kit, 71.6, 98.6, 27); // stands over the hostel's roof line in the 2026 video
  // water-treatment tanks west of the lane: open concrete basins with white walls
  for (const [poly, h] of Y.tanks) {
    const q = outward(poly); q.forEach((a, i) => { const b = q[(i + 1) % q.length]; kit.segBox('plaster', a, b, 0, h, 0.3, K.white, -0.15, 0, 0.5); }); kit.buf('dark', poly[0][0], poly[0][1]).flatPoly(poly, h - 0.7, col(poly === Y.tanks[0][0] ? '#4a6b3c' : '#1c2a2e'), 0.5); kit.collision.addPolygon(poly, h, 'concrete', 'tank');
  }
  { // the narrow gaps between the cells are closed by a joint set back a little
    const [t0, t1, t2, t3, t4, t5] = Y.tanks.map((t) => t[0]), mid = (p: V2, q: V2): V2 => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
    for (const [a, b, h] of [[mid(t0[1], t1[0]), mid(t0[2], t1[3]), 2.93], [mid(t2[1], t3[0]), mid(t2[2], t5[0]), 2.63], [mid(t0[3], t2[0]), mid(t0[2], t2[1]), 2.63], [mid(t1[3], t3[0]), mid(t1[2], t3[1]), 2.93], [mid(t3[3], t4[0]), mid(t3[2], t4[1]), 2.93], [mid(t4[3], t5[0]), mid(t4[2], t5[1]), 2.93]] as [V2, V2, number][]) kit.segBox('concrete', a, b, 0, h, 0.34, K.conc, 0, -0.06, 0.5);
  }
  for (const [a, b] of Y.gratings) { const g = kit.buf('metal', a[0], a[1]), L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.round(L / 0.14), r = Math.atan2(-(b[1] - a[1]), b[0] - a[0]); kit.segBox('dark', a, b, 0.05, 0.058, 0.62, K.dark); for (let k = 0; k < n; k++) { const t = (k + 0.5) / n; g.box(a[0] + (b[0] - a[0]) * t, 0.07, a[1] + (b[1] - a[1]) * t, 0.05, 0.03, 0.6, r, K.concDark); } }
}
export type { FacadeStyle };
