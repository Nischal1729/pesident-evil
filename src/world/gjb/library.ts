import type * as THREE from 'three';
import { col, type WorldKit } from '../kit';
import { pieceAt } from '../dressing/furniture';
import { heliconiaRow } from '../landscape';
import { DIP_FOOT } from '../dip';
import { GJB_L1, GJB_LIB, GJB_TIMBER, plazaParapetZ, type V2 } from '../layout';
import { placed } from '../raise';
import type { Opening } from '../openings';
import type { SignUVs } from '../signs';
import { coated } from '../surfaces/detail';
import { curtain, dist, FACE, lid, skin, type Rhythm } from './faceKit';
import { carve } from './util';

/**
 * The tall white library block in GJB's north-west corner: one flat slab over a dozen storeys, seen from the back road,
 * from PES University Rd and from the plaza. All faces share the same storeys, from the ground up:
 *  - two rows of brick-slot ventilation grilles, on the rear over a row of service openings;
 *  - seven rows of windows, ribbons of six panes and small ones of two; two white-framed glass boxes stand 1.4 m out of the
 *    rear, one out of the road face;
 *  - an open storey, set back 2.4 m behind a parapet, where the upper footbridge lands;
 *  - a windowless white top with two long grey slot bands, flush with the wall.
 * The road face starts in the east with a dark steel lattice between granite piers; then a recess with condensers, and
 * the wide mouth of the basement parking.
 * Sources: rear: gjbx_ZyeLAVjgiYk 23:38 and 24:10…24:19 (March 2024, finishing works); window positions and storey heights
 * by camera fit of 24:13 and 24:19 (3 cm and 2 cm rms at a storey of 3.8 m). Road face: mrdbe_SmHnHHxbpaE 19:27…20:07
 * (September 2025) and, above the plaza, gjbx_cFQAKKwyeWY 8:20…8:44 (2026). Roof: Google satellite 2026. No source shows the
 * courtyard sides below the roof or the far end of the rear: they continue the pattern.
 * The real ground falls about 4.6 m from the parking mouth to the rear; ours is level, so the grille storeys are 3.2 m high on
 * the rear and 4.4 m on the road instead of 3.8.
 */
const B = GJB_LIB, O = B.outline, L1 = GJB_L1;
const WALL = col('#f0eee9'), JOINT = col('#c9c6be'), CREAM = col('#e8e2d4'), TAN = col('#94887a'), SLOT = col('#4d4943');
const GRILLE = col('#e3dfd7'), GRILLE_TOP = col('#a9a398'), STEEL = col('#6a7789'), GRANITE = col('#b4b3ae');
const DARK_PANE = coated(col('#5b6a76')), BLIND = col('#6b6e70'), BROWN = col('#3d342d');
const T = 0.3;
/** window rows 1…7: sill and head */
const row = (k: number): V2 => [B.row1 + (k - 1) * B.storey, B.row1 + (k - 1) * B.storey + B.win];
const REAR_GRILLES: V2[] = [[3.3, 4.55], [6.4, 7.65]], ROAD_GRILLES: V2[] = [[0.9, 2.1], [5.1, 6.35]];

type Face = [V2, V2];
const F = {
  rear: [O[0], O[7]] as Face, road: [O[1], O[0]] as Face, plaza: [O[2], O[1]] as Face, step: [O[3], O[2]] as Face, quad: [O[4], O[3]] as Face,
  court: [O[5], O[4]] as Face, wing: [O[6], O[5]] as Face, wingEnd: [O[7], O[6]] as Face,
};

const at = ([a, b]: Face, s: number, o = 0): V2 => {
  const l = dist(a, b), ux = (b[0] - a[0]) / l, uz = (b[1] - a[1]) / l;
  return [a[0] + ux * s - uz * o, a[1] + uz * s + ux * o];
};
const bar = (kit: WorldKit, key: 'plaster' | 'metal' | 'dark' | 'paint' | 'clad' | 'flamed' | 'polished' | 'concrete' | 'glass' | 'emissive', f: Face, s0: number, s1: number, y0: number, y1: number, o0: number, o1: number, c: THREE.Color, uv = 0.5): void => {
  kit.segBox(key, at(f, s0, (o0 + o1) / 2), at(f, s1, (o0 + o1) / 2), y0, y1, Math.abs(o1 - o0), c, 0, 0, uv);
};

/** One opening: a ribbon or small window, or a slot grille; `w` = position along the face. */
interface Hole { w: V2; y: V2; kind: 'win' | 'grille' }

export function buildLibrary(kit: WorldKit, signs: SignUVs): void {
  // ---- rear (west): u from the north-west corner
  const cols: V2[] = [[3.2, 10.3], [13, 15.3], [17.9, 20], [23, 25.2], [27.8, 35], [37.9, 40.3], [42.9, 45.4], [47.6, 50.1], [52.8, 60.3], [63.7, 71], [76, 78.6]];
  const rear: Hole[] = [];
  const BOX1: Opening = { s0: 22, s1: 63.2, y0: B.row1 + 1.9, y1: B.row1 + 10 }, BOX2: Opening = { s0: 47.8, s1: 75, y0: B.row1 + 16.7, y1: 35.5 };
  // the garden window of the museum's lobby (timberhall.ts), under the lower glass box
  const su = dist(...F.rear) / (F.rear[1][1] - F.rear[0][1]), MUSEUM: Opening = { s0: (GJB_TIMBER.window[0] - F.rear[0][1]) * su, s1: (GJB_TIMBER.window[1] - F.rear[0][1]) * su, y0: GJB_TIMBER.windowY[0], y1: GJB_TIMBER.windowY[1] };
  const hit = (w: V2, y: V2, b: Opening) => w[1] > b.s0 - 0.1 && w[0] < b.s1 + 0.1 && y[1] > b.y0 - 0.3 && y[0] < b.y1 + 0.3;
  for (const w of cols) {
    for (const y of REAR_GRILLES) if (!hit(w, y, MUSEUM)) rear.push({ w, y, kind: 'grille' });
    for (let k = 1; k <= 7; k++) if (!hit(w, row(k), BOX1) && !hit(w, row(k), BOX2) && !hit(w, row(k), MUSEUM)) rear.push({ w, y: row(k), kind: 'win' });
  }
  const service: Opening[] = [[3.1, 4.3, 0.9], [5.5, 6.6, 0], [7.6, 8.4, 0.9], [8.9, 10.3, 0.9], [12.9, 16.9, 0.7]].map(([s0, s1, y0]) => ({ s0, s1, y0, y1: 2.05 }));
  face(kit, F.rear, 0, rear, [...service, MUSEUM]);
  for (const o of service) { bar(kit, 'dark', F.rear, o.s0, o.s1, o.y0, o.y1, -0.5, -0.3, SLOT); serviceOpening(kit, o); }
  glassBox(kit, F.rear, BOX1, 'gg');
  glassBox(kit, F.rear, BOX2, 'ggp');

  // ---- road (north): s from the plaza end
  const M = B.mouth, road: Hole[] = [];
  const BOXN: Opening = { s0: 30.2, s1: 67, y0: B.row1 + 6.9, y1: B.row1 + 15.1 };
  const small: V2 = [6.7, 9.1], rib: V2[] = [[11.5, 18.5], [21, 28], [30.8, 37.8], [40.5, 47.5], [50.2, 57.2], [59.8, 66.8], [69.3, 76.6]];
  for (const w of [small, ...rib]) for (let k = 1; k <= 7; k++) if (!hit(w, row(k), BOXN)) road.push({ w, y: row(k), kind: 'win' });
  for (const w of rib) { road.push({ w, y: ROAD_GRILLES[1], kind: 'grille' }); if (w[0] > 29) road.push({ w, y: ROAD_GRILLES[0], kind: 'grille' }); }
  road.push({ w: [14.4, 18.5], y: [0.2, 1.4], kind: 'grille' });
  const ac: Opening = { s0: 6.15, s1: 14.1, y0: 0.14, y1: 1.4 }, lattice: Opening = { s0: 0.7, s1: 5.35, y0: 0, y1: 8.6 }, mouth: Opening = { s0: M.s0, s1: M.s1, y0: 0, y1: M.h };
  placed(() => { face(kit, F.road, 0, road, [ac, lattice, mouth]); glassBox(kit, F.road, BOXN, 'gg'); });
  // fluted panel between the fourth and fifth window rows, plaza end
  for (let y = row(4)[1] + 0.3; y < row(5)[0] - 0.25; y += 0.17) bar(kit, 'metal', F.road, 6.7, 30, y, y + 0.09, 0, 0.05, col('#cfccc6'));
  placed(() => { condensers(kit, ac); latticeBay(kit, lattice); roadFoot(kit); });
  walkFittings(kit, signs);
  parkingMouth(kit, signs, mouth);

  // ---- plaza end, quad side (over the wing along the colonnade), step between them
  const l = (f: Face) => dist(f[0], f[1]);
  face(kit, F.plaza, L1 - 0.3, [6, 7].map((k) => ({ w: [2.4, 4.8] as V2, y: row(k), kind: 'win' as const })), []);
  face(kit, F.step, 14, [], []);
  const q: Opening = { s0: 3, s1: l(F.quad) - 3, y0: 27.4, y1: 34.2 };
  face(kit, F.quad, 25.6, [], [q]);
  curtain(kit, ...F.quad, q, 0.1, [['g', 1.35], ['g', 1.35], ['p', 0.8], ['g', 1.35], ['g', 1.35], ['g', 1.35], ['p', 0.8]], [30.8], { panel: FACE.PANEL_DK });

  // ---- light court and south wing
  const long = (L: number, n: number, m = 7): V2[] => Array.from({ length: n }, (_, i) => { const p = L / n; return [p * (i + 0.5) - m / 2, p * (i + 0.5) + m / 2] as V2; });
  const side = (f: Face, ws: V2[]) => face(kit, f, 0, ws.flatMap((w) => [...REAR_GRILLES.map((y) => ({ w, y, kind: 'grille' as const })), ...[1, 2, 3, 4, 5, 6, 7].map((k) => ({ w, y: row(k), kind: 'win' as const }))]), [], false);
  side(F.court, long(l(F.court), 6));
  side(F.wing, long(l(F.wing), 2));
  side(F.wingEnd, [[2.6, l(F.wingEnd) - 2.6]]);

  openStorey(kit);
  roof(kit);
  // the block is hollow (its rear wall runs askew): a core keeps the sun from shining in through the open grilles and out into the court
  // (above the exam centre on the ground floor and the rooms on L1; those, and the block's collision: gjb/examhalls.ts)
  const core = (r: readonly number[], y0: number, y1: number): void => { const [x0, z0, x1, z1] = r; kit.box('dark', (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, x1 - x0, y1 - y0, z1 - z0, 0, col('#1b1b1c')); };
  const R = GJB_TIMBER, o = 0.35, h = R.hall, lid = R.top + 0.1, grow = (r: readonly number[]): number[] => [r[0] - o, r[1] - o, r[2] + o, r[3] + o], rooms = [grow(h), grow(R.lib), grow(R.museum)];
  for (const r of carve([-57.3, -96.5, -3, -42], rooms)) core(r, 5.38, lid);
  for (const r of carve([-3, -96.5, 11.5, -42], rooms)) core(r, 10.6, lid);
  core([-57.3, -96.5, 11.5, -42], lid, 34); core([-55, -42, -44.5, -18.5], 3.4, 34); core([R.museum[0] + 0.2, R.museum[1] - o, -43.35, R.museum[3] + o], R.museumTop + 0.12, lid);
}

/** White wall from y0 up to the parapet with its windows and grilles, the storey joints, and the top band with its slots. */
function face(kit: WorldKit, f: Face, y0: number, holes: Hole[], extra: Opening[], near = true): void {
  const [a, b] = f, L = dist(a, b);
  const ops: Opening[] = holes.map((h) => ({ s0: h.w[0], s1: h.w[1], y0: h.y[0], y1: h.y[1] }));
  skin(kit, 'clad', a, b, y0, B.parapet, T, [...ops, ...extra], WALL);
  holes.forEach((h, i) => (h.kind === 'win' ? ribbon(kit, f, ops[i], Math.round(h.w[0] * 7 + h.y[0] * 3)) : grille(kit, f, ops[i], near && h.y[0] < 3.5)));
  // fine double joints at the storeys
  for (let k = 0; k <= 7; k++) {
    const y = B.row1 + k * B.storey - 1.05;
    if (y < y0 + 0.5 || y > B.parapet - 0.3) continue;
    for (const d of [0, 0.42]) bar(kit, 'plaster', f, 0, L, y - d, y - d + 0.025, 0, 0.012, JOINT);
  }
  // top: two rows of slots, long runs with a short solid piece between them
  const n = Math.max(1, Math.round(L / 38)), m = Math.min(3, L * 0.12), run = (L - 2 * m - (n - 1) * 1.4) / n, slots: Opening[] = [];
  for (let i = 0; i < n; i++) for (const y of [B.row1 + 30.1, B.row1 + 32.8]) slots.push({ s0: m + i * (run + 1.4), s1: m + i * (run + 1.4) + run, y0: y, y1: y + 1.35 });
  skin(kit, 'clad', a, b, B.band, B.roof, T, slots, WALL);
  for (const o of slots) {
    bar(kit, 'dark', f, o.s0, o.s1, o.y0, o.y1, -0.22, -0.16, SLOT);
    for (let k = 0; k < 6; k++) bar(kit, 'plaster', f, o.s0, o.s1, o.y0 + 0.03 + k * 0.25, o.y0 + 0.11 + k * 0.25, -0.16, -0.05, GRILLE_TOP);
    for (let s = o.s0 + 0.2; s < o.s1; s += 0.4) fin(kit, f, s, 0.045, o.y0, o.y1, -0.045, 0, GRILLE_TOP);
  }
}

const SIX: Rhythm[] = [
  [['g', 1.18]], [['g', 1.18]], [['g', 1.18], ['p', 1.18], ['g', 1.18], ['g', 1.18], ['p', 1.18], ['g', 1.18]],
  [['g', 1.18], ['g', 1.18], ['g', 1.18], ['p', 1.18], ['p', 1.18], ['g', 1.18]], [['p', 1.18], ['p', 1.18], ['g', 1.18], ['p', 1.18], ['p', 1.18], ['p', 1.18]],
];
/** Aluminium window: six (or two) panes, some with the blinds down, others with a brown panel behind the glass. */
function ribbon(kit: WorldKit, f: Face, o: Opening, seed: number): void {
  const v = (seed * 7919) % 11;
  curtain(kit, f[0], f[1], o, 0.12, SIX[v % 5], [], { glass: v % 3 ? FACE.GLASS : DARK_PANE, panel: v % 2 ? BLIND : BROWN, deep: 0.07 });
  bar(kit, 'metal', f, o.s0, o.s1, o.y1 - 0.05, o.y1, -0.14, -0.04, FACE.FRAME);
  bar(kit, 'metal', f, o.s0, o.s1, o.y0, o.y0 + 0.05, -0.14, -0.02, JOINT);
}

/** Service opening in the rear: a steel double door where it reaches the ground, else a frame with level louvre blades. */
function serviceOpening(kit: WorldKit, o: Opening): void {
  const f = F.rear, c = col('#8b9094'), w = o.s1 - o.s0;
  for (const [a, b, y0, y1] of [[o.s0, o.s0 + 0.06, o.y0, o.y1], [o.s1 - 0.06, o.s1, o.y0, o.y1], [o.s0, o.s1, o.y1 - 0.06, o.y1]]) bar(kit, 'metal', f, a, b, y0, y1, -0.24, -0.1, c);
  if (o.y0 === 0) { const m = (o.s0 + o.s1) / 2; for (const k of [0, 1]) bar(kit, 'paint', f, k ? m + 0.004 : o.s0 + 0.065, k ? o.s1 - 0.065 : m - 0.004, 0.02, o.y1 - 0.065, -0.2, -0.15, col('#77808a')); for (const y of [0.35, 1.05, 1.7]) for (const s of [o.s0 + 0.03, o.s1 - 0.11]) bar(kit, 'metal', f, s, s + 0.08, y, y + 0.1, -0.16, -0.125, c); const p = at(f, m + 0.07, -0.15), q = at(f, 0, 1), z = at(f, 0); pieceAt('door_lever~1', p[0], 1.02, p[1], Math.atan2(q[0] - z[0], q[1] - z[1])); return; }
  bar(kit, 'metal', f, o.s0, o.s1, o.y0, o.y0 + 0.05, -0.24, -0.06, c); if (w > 2) bar(kit, 'metal', f, (o.s0 + o.s1) / 2 - 0.03, (o.s0 + o.s1) / 2 + 0.03, o.y0, o.y1, -0.24, -0.11, c);
  const G = kit.buf('metal', ...at(f, (o.s0 + o.s1) / 2)); for (let y = o.y0 + 0.07; y < o.y1 - 0.1; y += 0.085) { const a = at(f, o.s0 + 0.05, -0.17), b = at(f, o.s1 - 0.05, -0.17); G.beam([a[0], y + 0.04, a[1]], [b[0], y + 0.04, b[1]], 0.1, 0.012, c); }
}

/** Brick-slot screen: nine courses, the uprights staggered from course to course. `near`: at eye level, half the spacing. */
function grille(kit: WorldKit, f: Face, o: Opening, near: boolean): void {
  const n = 8, h = (o.y1 - o.y0) / n, step = near ? 0.25 : 0.36;
  bar(kit, 'dark', f, o.s0, o.s1, o.y0, o.y1, -0.24, -0.18, SLOT);
  for (let k = 1; k < n; k++) bar(kit, 'plaster', f, o.s0, o.s1, o.y0 + k * h - 0.035, o.y0 + k * h + 0.035, -0.18, -0.02, GRILLE);
  for (let k = 0; k < n; k++) {
    const y0 = o.y0 + k * h + (k ? 0.035 : 0), y1 = o.y0 + (k + 1) * h - (k < n - 1 ? 0.035 : 0);
    for (let s = o.s0 + (k % 2 ? step : step / 2); s < o.s1 - 0.05; s += step) fin(kit, f, s, 0.035, y0, y1, -0.02, near ? -0.18 : 0, GRILLE);
  }
}

/** Upright web of a screen: its front, and both sides back to `back` (0 = front only, for screens nobody can walk up to). */
function fin(kit: WorldKit, f: Face, s: number, w: number, y0: number, y1: number, front: number, back: number, c: THREE.Color, key: 'plaster' | 'metal' = 'plaster'): void {
  const l = dist(f[0], f[1]), nx = -(f[1][1] - f[0][1]) / l, nz = (f[1][0] - f[0][0]) / l, p = at(f, s - w, front), q = at(f, s + w, front), G = kit.buf(key, p[0], p[1]);
  const put = (m: V2, r: V2, x: number, z: number) => { const v = ([[m, y0], [r, y0], [r, y1], [m, y1]] as [V2, number][]).map(([e, y]) => G.vert(e[0], y, e[1], x, 0, z, (e[0] + e[1]) * 0.5, y * 0.5, c)); G.quad(v[0], v[1], v[2], v[3]); };
  put(p, q, nx, nz);
  if (back) { put(at(f, s - w, back), p, -nz, nx); put(q, at(f, s + w, back), nz, -nx); }
}

/** White frame round a glass box standing 1.4 m out of the wall: blue glass in twos and fours between brown-grey panels. */
function glassBox(kit: WorldKit, f: Face, o: Opening, kind: 'gg' | 'ggp'): void {
  const d = 1.4, t = 0.75, top = 0.6;
  bar(kit, 'clad', f, o.s0, o.s1, o.y0, o.y0 + t, 0, d, WALL); bar(kit, 'clad', f, o.s0, o.s1, o.y1 - top, o.y1, 0, d, WALL);
  for (const s of [o.s0, o.s1 - t]) bar(kit, 'clad', f, s, s + t, o.y0 + t, o.y1 - top, 0, d, WALL);
  const p: [('g' | 'p'), number] = ['p', 1.05], g: [('g' | 'p'), number] = ['g', 1.24];
  const a = at(f, 0, d), b = at(f, dist(f[0], f[1]), d), w: Opening = { s0: o.s0 + t, s1: o.s1 - t, y0: o.y0 + t, y1: o.y1 - top };
  curtain(kit, a, b, w, 0.35, kind === 'gg' ? [g, g, p, g, g, p, g, g, g, g, p, g, g, p, g, g, g, g, p, g, g, g, p, g, g, g, g, p] : [g, g, g, g, p, g, g, p, g, g, g, g, p, g, g, g, g, p], [(w.y0 + w.y1) / 2], { glass: coated(col('#6d8fa8')), panel: col('#352e28'), deep: 0.09 });
  bar(kit, 'polished', f, o.s0 - 0.02, o.s1 + 0.02, o.y1, o.y1 + 0.04, 0, d + 0.03, FACE.COPING);
}

/** Outline moved inwards by d (mitred). */
function inset(poly: readonly V2[], d: number): V2[] {
  const n = poly.length, area = poly.reduce((s, p, i) => { const q = poly[(i + 1) % n]; return s + p[0] * q[1] - q[0] * p[1]; }, 0), k = area > 0 ? 1 : -1;
  return poly.map((p, i) => {
    const a = poly[(i + n - 1) % n], b = poly[(i + 1) % n], la = dist(a, p), lb = dist(p, b);
    const n1: V2 = [(-(p[1] - a[1]) / la) * k, ((p[0] - a[0]) / la) * k], n2: V2 = [(-(b[1] - p[1]) / lb) * k, ((b[0] - p[0]) / lb) * k];
    const c = 1 + n1[0] * n2[0] + n1[1] * n2[1];
    return [p[0] + ((n1[0] + n2[0]) * d) / c, p[1] + ((n1[1] + n2[1]) * d) / c];
  });
}

/** The open storey under the top: floor, soffit, and a tan wall with wide dark openings 2.4 m behind the parapet. */
function openStorey(kit: WorldKit): void {
  const inner = inset(O, B.setback), n = O.length, y0 = B.parapet - 0.9;
  for (let i = 0; i < n; i++) {
    const a = O[i], b = O[(i + 1) % n], p = inner[i], q = inner[(i + 1) % n], m = kit.buf('plaster', (a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
    m.flatPoly([a, b, q, p], B.band, col('#9d978d'), 0.5, true);
    m.flatPoly([a, b, q, p], y0, col('#a8a298'), 0.5);
    // the outline runs clockwise seen from above (road face from west to east): outside is to the right of a → b
    const f: Face = [q, p], L = dist(p, q), k = Math.max(1, Math.round(L / 9.5)), ops: Opening[] = [];
    for (let j = 0; j < k; j++) ops.push({ s0: (L * (j + 0.1)) / k, s1: (L * (j + 0.88)) / k, y0: y0 + 0.1, y1: B.band - 0.3 });
    skin(kit, 'plaster', q, p, y0, B.band, 0.25, ops, TAN);
    for (const o of ops) { bar(kit, 'glass', f, o.s0, o.s1, o.y0, o.y1, -0.2, -0.16, col('#23282d')); bar(kit, 'metal', f, (o.s0 + o.s1) / 2 - 0.05, (o.s0 + o.s1) / 2 + 0.05, o.y0, o.y1, -0.16, -0.08, FACE.FRAME); }
    // coping of the parapet and of the roof
    lid(kit, [[b, a, B.parapet], [b, a, B.roof]]);
  }
}

/** Roof: sand-coloured screed, a big glass roof with white ribs over the atrium, lift and tank houses. */
function roof(kit: WorldKit): void {
  const y = B.roof - 0.9, [x0, z0, x1, z1] = B.skylight;
  kit.buf('roof', -20, -75).flatPoly(O.slice(), y, FACE.ROOF, 2);
  const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, w = x1 - x0, d = z1 - z0;
  kit.box('plaster', cx, y + 0.6, cz, w + 1, 1.2, d + 1, 0, CREAM, 0.5);
  kit.box('glass', cx, y + 1.26, cz, w, 0.08, d, 0, coated(col('#6f8aa6')));
  for (let i = 0; i <= 6; i++) kit.box('plaster', x0 + (w * i) / 6, y + 1.42, cz, 1.0, 0.4, d + 0.6, 0, WALL, 0.5);
  for (let i = 1; i < 6; i++) kit.box('metal', cx, y + 1.34, z0 + (d * i) / 6, w, 0.1, 0.1, 0, FACE.FRAME);
  for (const [x, z, sx, sz, h] of B.houses) { kit.box('plaster', x, y + h / 2, z, sx, h, sz, 0, CREAM, 0.5); kit.box('concrete', x, y + h + 0.06, z, sx + 0.3, 0.12, sz + 0.3, 0, FACE.ROOF); }
}

// ------------------------------------------------------------------------------------------------ road level
/** Low recess behind the footpath with a row of outdoor units on a ledge. */
function condensers(kit: WorldKit, o: Opening): void {
  const f = F.road, d = 1.3, OUT = Math.atan2(at(f, 0, 1)[0] - at(f, 0)[0], at(f, 0, 1)[1] - at(f, 0)[1]);
  bar(kit, 'dark', f, o.s0, o.s1, o.y0, o.y1 + 0.4, -d - 0.1, -d, col('#25272a'));
  bar(kit, 'concrete', f, o.s0, o.s1, o.y0 - 0.12, o.y0, -d, -T, col('#8f8c86')); bar(kit, 'dark', f, o.s0, o.s1, o.y1, o.y1 + 0.1, -d, -T, col('#25272a'));
  for (const s of [o.s0, o.s1]) bar(kit, 'dark', f, s - 0.05, s + 0.05, o.y0, o.y1, -d, -T, col('#25272a'));
  for (const s of [7.0, 9.6, 12.1]) {
    bar(kit, 'concrete', f, s - 0.1, s + 1.65, o.y0, o.y0 + 0.06, -1.12, -0.36, col('#a19e96'));
    const p = at(f, s + 0.775, -0.735); pieceAt(`unit_air~1.55~1~0.63~${(o.y1 - o.y0 - 0.05).toFixed(2)}`, p[0], o.y0 + 0.06, p[1], OUT);
  }
  for (const s of [8.95, 11.5]) bar(kit, 'concrete', f, s, s + 0.4, o.y0, o.y1, -0.9, -T, col('#b8b4ab'));
}

/** Where the road falls along the plaza end (world/dip.ts) the wall goes on down to it: a foot of speckled granite slabs, its top edge a hand above 0. */
function roadFoot(kit: WorldKit): void {
  const f = F.road, L = 19.4, y0 = DIP_FOOT, top = 0.1;
  bar(kit, 'flamed', f, 0, L, y0, top, -0.02, 0.07, GRANITE, 1); bar(kit, 'polished', f, 0, L, top, top + 0.05, -0.02, 0.1, FACE.NOSE);
  bar(kit, 'dark', f, 0, L, -0.96, -0.948, 0, 0.074, col('#6f6d69')); for (let s = 1.6; s < L; s += 1.6) bar(kit, 'dark', f, s, s + 0.012, y0, top, 0, 0.074, col('#6f6d69'));
  kit.segBox('flamed', [20 - 0.03, -106.5], [20 - 0.03, plazaParapetZ(20) + 0.02], y0, top, 0.12, GRANITE, 0, 0, 1);
}

/** Small things on the road-side walk (2025 walk 19:34, 20:01, 20:04): lamp sign, hydrant post, loose cables on the wall. */
function walkFittings(kit: WorldKit, signs: SignUVs): void {
  const f = F.road, n: V2 = [at(f, 0, 1)[0] - at(f, 0)[0], at(f, 0, 1)[1] - at(f, 0)[1]];
  const [lx, lz] = GJB_LIB.lamp, d = 0.1; // the pole itself comes from Campus.buildLamps
  kit.signQuad(signs.parkIcon[0], lx + n[0] * d, 2.75, lz + n[1] * d, 0.5, 0.5, n[0], n[1], false);
  kit.box('paint', lx + n[0] * (d - 0.012), 2.75, lz + n[1] * (d - 0.012), 0.52, 0.52, 0.02, Math.atan2(-F.road[1][1] + F.road[0][1], F.road[1][0] - F.road[0][0]), col('#2b3a6b'));
  const h = at(f, 35.4, 0.55), yaw = Math.atan2(n[0], n[1]); pieceAt('standpipe~1.05', h[0], 0, h[1], yaw);
  kit.collision.addCircle(h[0], h[1], 0.1, 1, 'metal', 'prop');
  // two thin cables pulled out of the upper vent (hung by their top: over the dip what is high stays)
  const v = at(f, 12.45, 0.004); pieceAt('leads~2.35', v[0], 5.1, v[1], yaw, undefined, false);
}

/** Dark steel gate of rectangles between two granite piers: five tiers, big fans dim behind it. */
function latticeBay(kit: WorldKit, o: Opening): void {
  const f = F.road, y0 = 0.32, tiers = 5, th = (o.y1 - y0) / tiers, w = (o.s1 - o.s0) / 4;
  bar(kit, 'dark', f, o.s0 - 0.1, o.s1 + 0.1, -0.3, o.y1 + 1, -2.6, -1.5, col('#22252a')); bar(kit, 'concrete', f, o.s0, o.s1, 0, 0.04, -1.5, 0, col('#8f8c86'));
  for (const s of [o.s0, o.s1]) { const e = s === o.s0 ? -1 : 1; bar(kit, 'dark', f, Math.min(s, s + e), Math.max(s, s + e), -0.3, o.y1 + 1, -2.4, -T + 0.02, col('#2c2f34')); }
  bar(kit, 'dark', f, o.s0, o.s1, o.y1, o.y1 + 1, -1.6, -T, col('#22252a'));
  for (const [s0, s1] of [[0, o.s0], [o.s1, o.s1 + 0.75]] as V2[]) bar(kit, 'flamed', f, s0, s1, 0, o.y1 + 0.5, -0.05, 0.28, col('#c9c7c1'), 1);
  for (const [s0, s1] of [[0, o.s0], [o.s1, o.s1 + 0.75]] as V2[]) for (const y of [1.95, 4.4, 6.85]) bar(kit, 'dark', f, s0, s1, y, y + 0.014, 0.27, 0.284, col('#6f6d69'));
  for (let j = 0; j < 4; j++) {
    const s0 = o.s0 + j * w + 0.01, s1 = s0 + w - 0.02;
    for (let i = 0; i < tiers; i++) {
      const a = y0 + i * th + 0.03, b = a + th - 0.06;
      for (const [p, q, r, t] of [[s0, s1, a, a + 0.07], [s0, s1, b - 0.07, b], [s0, s0 + 0.07, a, b], [s1 - 0.07, s1, a, b]]) bar(kit, 'metal', f, p, q, r, t, -0.12, -0.05, STEEL);
      // basket weave: blocks of three bars, lying and standing in turn
      const nx = 6, ny = 7, cw = (s1 - s0 - 0.14) / nx, ch = (b - a - 0.14) / ny;
      for (let x = 0; x < nx; x++) for (let y = 0; y < ny; y++) {
        const p = s0 + 0.07 + x * cw, r = a + 0.07 + y * ch, lying = (x + y + j + i) % 2 === 0;
        if (lying) for (const k of [0.2, 0.7]) fin(kit, f, p + cw / 2, cw / 2, r + ch * k - 0.015, r + ch * k + 0.015, -0.07, 0, STEEL, 'metal');
        else for (const k of [0.12, 0.62]) fin(kit, f, p + cw * k, 0.015, r, r + ch, -0.07, 0, STEEL, 'metal');
      }
      if (i < 3 && j % 2 === 0) { const m = s1, c = at(f, m, -0.9); kit.box('dark', c[0], (a + b) / 2, c[1], 1.5, 1.4, 0.5, 0.09, col('#33363b')); bar(kit, 'dark', f, m - 0.45, m + 0.45, (a + b) / 2 - 0.45, (a + b) / 2 + 0.45, -0.65, -0.6, col('#15171a')); }
    }
  }
}

/** Wide mouth of the parking under the block: plaster surround, dark hall with pillars and tubes, signs on the lintel. */
function parkingMouth(kit: WorldKit, signs: SignUVs, o: Opening): void {
  const f = F.road, d = B.mouth.d, dark = col('#4a4946');
  bar(kit, 'clad', f, o.s0 - 1.2, o.s1 + 1.5, o.y1, o.y1 + 0.75, 0, 0.3, WALL);
  for (const [a, b] of [[o.s0 - 1.2, o.s0], [o.s1, o.s1 + 1.5]] as V2[]) bar(kit, 'clad', f, a, b, 0, o.y1, 0, 0.3, WALL);
  for (const [s, k] of [[o.s0, 1], [o.s1, -1]]) bar(kit, 'plaster', f, Math.min(s, s - k * 1.6), Math.max(s, s - k * 1.6), -0.3, o.y1 + 1.6, -d - 0.3, -T + 0.02, dark);
  bar(kit, 'plaster', f, o.s0, o.s1, -0.3, o.y1 + 1.6, -d - 0.3, -d, dark);
  bar(kit, 'concrete', f, o.s0, o.s1, o.y1 + 0.25, o.y1 + 1.7, -d - 0.2, -T, col('#6d6b66')); bar(kit, 'concrete', f, o.s0, o.s1, 0, 0.03, -d, 0.3, col('#8b8882'));
  for (const s of [o.s0 + 2.1, o.s1 - 1.7]) { bar(kit, 'plaster', f, s, s + 0.5, 0, o.y1 + 0.3, 0.45 - d, 0.95 - d, col('#c9c5bb')); bar(kit, 'paint', f, s - 0.01, s + 0.51, 0, 1.1, 0.44 - d, 0.96 - d, col('#d6b21f')); }
  for (const [s, k] of [[o.s0 + 1.6, 2.2], [o.s1 - 2.4, 3.4]]) bar(kit, 'emissive', f, s, s + 1.2, o.y1 + 0.17, o.y1 + 0.22, -k - 0.1, -k, col('#ffffff'));
  // planter at the plaza-side jamb
  bar(kit, 'concrete', f, o.s0 - 2.7, o.s0 - 1.35, 0, 0.32, 0.1, 0.75, col('#a5a29b')); heliconiaRow(kit, at(f, o.s0 - 2.6, 0.42), at(f, o.s0 - 1.45, 0.42), 0.33, 0.5, 1.0);
  kit.collision.addPolygon([at(f, o.s0 - 2.7, 0.1), at(f, o.s0 - 1.35, 0.1), at(f, o.s0 - 1.35, 0.75), at(f, o.s0 - 2.7, 0.75)], 0.32, 'concrete', 'planter');
  // back wall: two closed shutters
  for (const s of [o.s0 + 0.5, o.s0 + 3.4]) for (let y = 0.05; y < 2.6; y += 0.13) bar(kit, 'metal', f, s, s + 2.5, y, y + 0.1, -d, -d + 0.05, col('#62656a'));
  const n = [at(f, 0, 1)[0] - at(f, 0)[0], at(f, 0, 1)[1] - at(f, 0)[1]];
  ([[o.s0 + 0.95, 0], [o.s0 + 2.5, 1], [o.s1 - 1.1, 2]] as V2[]).forEach(([s, i]) => { const p = at(f, s, 0.02); bar(kit, 'metal', f, s - 0.28, s + 0.28, o.y1 - 0.56, o.y1, -0.06, 0.005, col('#2b3a6b')); kit.signQuad(signs.parkIcon[i], p[0], o.y1 - 0.28, p[1], 0.52, 0.52, n[0], n[1], false); });
}

/**
 * Granite foot of the podium along the road, east of the lattice (mrdbe_SmHnHHxbpaE 19:24…19:30): large speckled slabs up to
 * 3.3 m, a strip of dark blue glass over them, lighter piers standing out of the wall; `blank`: slabs only. Outside = left of
 * p → q.
 */
export function graniteRoadWall(kit: WorldKit, p: V2, q: V2, top: number, blank = false, panes: Opening[] = []): void {
  const f: Face = [p, q], L = dist(p, q), y = blank ? top : 3.3, n = Math.max(1, Math.round(L / 5.6)), m = Math.max(2, Math.round(L / 1.5));
  skin(kit, 'flamed', p, q, 0, y, 0.3, panes, GRANITE);
  for (const o of panes) for (const s of [o.s0, (o.s0 + o.s1) / 2, o.s1]) bar(kit, 'metal', f, s - 0.035, s + 0.035, o.y0, o.y1, -0.2, -0.1, FACE.FRAME);
  const open = (s: number, w = 0) => panes.some((o) => s > o.s0 - w && s < o.s1 + w);
  if (!blank) curtain(kit, p, q, { s0: 0, s1: L, y0: y, y1: top }, 0.14, [['g', 1.5]], [], { glass: coated(col('#7d98ad')), deep: 0.08 });
  bar(kit, 'flamed', f, 0, L, y, y + 0.06, -0.24, 0.05, col('#c4c2bc'), 1);
  const j = col('#6f6d69');
  if (!panes.length) bar(kit, 'dark', f, 0, L, 1.64, 1.652, -0.01, 0.004, j);
  for (let i = 1; i < m; i++) { const s = (L * i) / m; if (open(s) || open(s + L / m / 2)) continue; bar(kit, 'dark', f, s, s + 0.012, 0, 1.64, -0.01, 0.004, j); if (i < m) bar(kit, 'dark', f, s + L / m / 2, s + L / m / 2 + 0.012, 1.65, y, -0.01, 0.004, j); }
  if (blank) return;
  for (let i = 0; i <= n; i++) {
    const s = 0.45 + ((L - 0.9) * i) / n;
    if (open(s, 0.45)) continue;
    bar(kit, 'flamed', f, s - 0.45, s + 0.45, 0, top, 0, 0.42, col('#c9c7c1'), 1);
    kit.collision.addPolygon([at(f, s - 0.45, 0), at(f, s + 0.45, 0), at(f, s + 0.45, 0.42), at(f, s - 0.45, 0.42)], top, 'concrete', 'wall');
  }
}
