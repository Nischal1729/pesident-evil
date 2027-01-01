import type * as THREE from 'three';
import { pieceAt } from '../dressing/furniture';
import { col, type WorldKit } from '../kit';
import { GJB_L1, GJB_LIB, GJB_TIMBER, type V2 } from '../layout';
import { heliconiaRow } from '../landscape';
import type { SignUVs } from '../signs';
import { coated } from '../surfaces/detail';
import { FACE, graniteShaft, slopedWall } from './faceKit';
import { C, flight, floor, wall } from './rooms';
import { carve, GroupKit, raisedPlanter, rect, stairSlope } from './util';

/**
 * The hall with the oak columns behind the Quad's west colonnade, on L1 of the library block (layout GJB_TIMBER; sources: SmHn 3:08–5:48,
 * 2025 tour 12:02–12:12, cFQA 8:56–9:08, ZyeL 15:42–15:58). A nave of two storeys between square columns in oak boards on feet of dark
 * granite, over it a coffered ceiling with dark red and brown panels and small square lamps; along the south and the west a gallery, under it lifts,
 * grey doors and a broad dark stair; on the north the library's glass front with its counter, book alarm and low shelves (gjb_tour 4:13–5:10);
 * in the west, in the nave's axis, the museum's lobby: chequered floor, oak walls with ribbed squares, a garden window with heliconias, old
 * pillars on stone feet, a decorators' tower (gjb_tour 3:44–4:05). Library and 2nd floor stay shut. What is solid round it: examhalls.ts `solids`.
 */
type R4 = readonly [number, number, number, number];
const H = GJB_TIMBER, L1 = GJB_L1, F = L1 + 0.046, S = H.soffit, D = H.deck, CF = H.ceil, TOP = H.top, [X0, Z0, X1, Z1] = H.hall;
const WHITE = col('#eeede8'), SPECK = col('#b3b1ab'), DARK = col('#3b3e42'), FOOT = col('#4a4f55'), OAK = col('#d2a05c'), SEAM = col('#3d2a16'), BEAM = col('#a98354'), SLATE = col('#3a3f46'), FRAME = col('#22262a'), STEEL = col('#a9adaf'), GREY = col('#7d848a'), PALE_OAK = col('#c9a267');
const EAST = Math.PI / 2, WEST = -EAST;

export function buildTimberHall(kit: WorldKit, signs: SignUVs): void {
  const g = new GroupKit(kit), m = new GroupKit(kit), k = g.pen();
  floors(g);
  columns(kit, k, g);
  walls(k, g, signs);
  galleries(kit, g);
  coffers(g);
  stair(kit, k, g, signs);
  libraryFront(kit, g, signs);
  libraryInside(g);
  furnish(kit);
  museum(kit, m, signs);
  // seen from the hall, the Quad and its colonnades, the covered plaza, the stair's head; the museum also through its garden window
  const inside = (c: THREE.Vector3) => c.y > L1 - 1.6 && c.y < 40 && c.x > X0 - 1 && c.x < 62 && c.z > -118 && c.z < -12, behind = (c: THREE.Vector3) => c.x < -57.5 && c.x > -110 && c.z > -110 && c.z < -25;
  g.build('interior:gjb_timber', [-14, -66], 1e9, undefined, (c) => inside(c) || (c.x < H.museum[2] && c.x > H.museum[0] && c.y > L1 - 1 && c.y < S + 3 && c.z > H.museum[1] && c.z < H.museum[3]));
  m.build('interior:gjb_museum', [-51, -66], 1e9, undefined, (c) => inside(c) || behind(c) || (c.x <= X0 && c.x > H.museum[0] - 0.5 && c.y > L1 - 1 && c.y < S + 3 && c.z > H.museum[1] && c.z < H.museum[3]));
}

/** Box from corner to corner. */
function b(g: GroupKit, key: Parameters<GroupKit['box']>[0], x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, c: THREE.Color, uv = 0.5): void {
  g.box(key, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, x1 - x0, y1 - y0, z1 - z0, 0, c, uv);
}

// ------------------------------------------------------------------------------------------------ the hall
/** Speckled granite, flush dark mats: a broad one behind the front and one in the middle of the nave, small ones in the aisles' bays and before the library. */
function floors(g: GroupKit): void {
  floor(g, rect(X0, Z0 - 0.2, X1, Z1), F, SPECK, 'polished', 2);
  const mat = (x0: number, z0: number, x1: number, z1: number) => floor(g, rect(x0, z0, x1, z1), F + 0.004, DARK, 'polished', 1.2);
  mat(13.2, -69.6, 15.9, -61.9); mat(-16.4, -69.4, -8.6, -62.1);
  for (let i = 1; i < H.cols.length; i++) { const x = (H.cols[i] + H.cols[i - 1]) / 2; mat(x - 1.3, -73.5, x + 1.3, -72.3); mat(x - 1.3, -59.6, x + 1.3, -58.4); }
}

/** Square columns in oak boards with dark joints on granite feet; in front, in the Quad's rhythm, a row of pale granite ones. */
function columns(kit: WorldKit, k: WorldKit, g: GroupKit): void {
  const w = 1.12, f = 1.26, c = kit.collision, foot = 1.2;
  for (const x of H.cols) for (const z of [Z0, ...H.rows]) {
    g.box('granite', x, L1 + foot / 2, z, f, foot, f, 0, FOOT, 0.6); g.box('boards', x, (L1 + foot + 0.006 + CF + 0.3) / 2, z, w, CF + 0.294 - L1 - foot, w, 0, OAK, 0.4);
    for (const [dx, dz] of [[w / 2, 0], [-w / 2, 0], [0, w / 2], [0, -w / 2]]) for (const o of [-0.19, 0.19]) g.box('dark', x + dx + (dz ? o : 0), (L1 + foot + CF) / 2, z + dz + (dx ? o : 0), dx ? 0.006 : 0.022, CF - L1 - foot, dz ? 0.006 : 0.022, 0, SEAM, 0);
    g.box('metal', x, L1 + foot + 0.012, z, w + 0.02, 0.024, w + 0.02, 0, STEEL);
    c.addPolygon(rect(x - f / 2, z - f / 2, x + f / 2, z + f / 2), TOP - L1, 'wood', 'column', L1);
  }
  for (const z of [Z0 + 0.5, ...H.rows, Z1 - 0.5]) {
    g.box('polished', 15.42, L1 + 0.6, z, 1.02, 1.2, 1.02, 0, FOOT, 0.5); graniteShaft(k, 'polished', 15.42, z, 0.9, L1 + 1.2, CF, col('#dcdad4')); c.addPolygon(rect(14.91, z - 0.51, 15.93, z + 0.51), TOP - L1, 'concrete', 'column', L1);
  }
  b(g, 'white', 14.95, X1 - 0.02, CF, TOP - 0.02, Z0, Z1, SLATE); // the beam over them
}

/** Grey steel double door, shut, on the south wall (looks to −z). */
function greyDoor(g: GroupKit, x: number, z: number, w = 1.6): void {
  const h = 2.2; for (const s of [-1, 1]) { g.box('metal', x + s * (w / 2 + 0.035), F + h / 2, z - 0.03, 0.07, h, 0.1, 0, FRAME); g.box('metal', x + (s * w) / 4, F + h / 2, z - 0.02, w / 2 - 0.006, h - 0.02, 0.045, 0, GREY); g.box('dark', x + s * 0.17, F + 1.52, z - 0.044, 0.1, 0.62, 0.006, 0, col('#15181a')); g.box('metal', x + (s * w) / 4, F + 0.16, z - 0.0445, w / 2 - 0.06, 0.26, 0.004, 0, STEEL); }
  g.box('metal', x, F + h + 0.035, z - 0.03, w + 0.14, 0.07, 0.1, 0, FRAME); pieceAt('door_lever~1', x + 0.075, F + 1.03, z - 0.0425, Math.PI);
}

function walls(k: WorldKit, g: GroupKit, signs: SignUVs): void {
  const z = Z1 + 0.1, dado = col('#565b60');
  // south, under the gallery: white over a dark foot, the exam centre's stair, the lifts (examhalls.ts), grey doors; over it dark panes and doors
  wall(k, [X0, z], [X1 - 0.18, z], { y0: L1, top: S + 0.02, color: WHITE, dadoR: dado, dadoH: 1.15, collide: false, openings: [{ at: 9.9 - X0, w: 4.58, h: 2.69 }] });
  for (const x of [-6.2, -12.6, -38.6]) greyDoor(g, x, Z1 - 0.03); pieceAt('cab_hose', -2.2, F, Z1 - 0.03, Math.PI);
  b(g, 'white', X0, X1 - 0.18, D, TOP, Z1, Z1 + 0.2, WHITE); for (let x = -40.5; x < 14; x += 5.6) { b(g, 'glass', x - 1.5, x + 1.5, D + 1.0, D + 2.3, Z1 - 0.03, Z1 + 0.05, FACE.GLASS_DK); for (const e of [-1.5, 0, 1.5]) b(g, 'metal', x + e - 0.03, x + e + 0.03, D + 1.0, D + 2.3, Z1 - 0.06, Z1, FRAME); b(g, 'metal', x + 2.1, x + 3.0, D, D + 2.15, Z1 - 0.04, Z1, GREY); }
  // west: oak boards on both sides of the museum's glass, over them a long dark window on the gallery
  const [p0, p1] = H.portal; for (const [a, c] of [[Z0, p0], [p1, Z1]]) { b(g, 'boards', X0 - 0.2, X0, L1, S + 0.02, a, c, OAK, 0.4); b(g, 'granite', X0, X0 + 0.03, L1, L1 + 0.3, a, c, FOOT); for (let q = a + 1.1; q < c - 0.3; q += 1.1) b(g, 'dark', X0, X0 + 0.004, L1 + 0.3, S, q - 0.009, q + 0.009, SEAM, 0); }
  b(g, 'white', X0 - 0.2, X0, S, TOP, Z0, Z1, WHITE); b(g, 'glass', X0 - 0.05, X0 + 0.02, D + 0.9, D + 2.6, -72, -55, FACE.GLASS_DK); for (let q = -72; q <= -54.9; q += 1.7) b(g, 'metal', X0, X0 + 0.06, D + 0.9, D + 2.6, q - 0.03, q + 0.03, FRAME);
  // north, beside the library's glass
  const [l0, , l2] = H.lib; b(g, 'boards', X0, l0, L1, S, Z0 - 0.2, Z0, OAK, 0.4); b(g, 'granite', X0, l0, L1, L1 + 0.3, Z0, Z0 + 0.03, FOOT); for (let x = X0 + 1.1; x < l0 - 0.3; x += 1.1) b(g, 'dark', x - 0.009, x + 0.009, L1 + 0.3, S, Z0, Z0 + 0.004, SEAM, 0);
  b(g, 'white', l2, X1 - 0.18, L1, S, Z0 - 0.2, Z0, WHITE); b(g, 'white', l2, X1 - 0.18, L1, L1 + 1.15, Z0, Z0 + 0.03, dado);
  // over the library's glass a dark band, then the upper floor's glass
  b(g, 'white', X0, X1 - 0.18, S - 0.06, D + 0.25, Z0 - 0.2, Z0 + 0.02, SLATE); b(g, 'glass', X0, X1 - 0.18, D + 0.25, TOP, Z0 - 0.12, Z0 - 0.06, coated(col('#4f5a62')));
  for (let x = X0; x < X1 - 0.3; x += 1.49) b(g, 'metal', x - 0.03, x + 0.03, D + 0.25, TOP, Z0 - 0.07, Z0 + 0.02, FRAME); b(g, 'metal', X0, X1 - 0.18, D + 2.1, D + 2.16, Z0 - 0.07, Z0 + 0.01, FRAME);
  k.signQuad(signs.timber.museum, X0 + 0.012, F + 1.75, p1 + 1.6, 1.5, 0.32, 1, 0, false);
}

/** The gallery of the 2nd floor along the south and the west: white soffit with lamps, dark edge, steel rail. Nobody gets up there. */
function galleries(kit: WorldKit, g: GroupKit): void {
  const c = kit.collision, [f0, f1, f2, f3] = H.stair, hole: R4 = [f0, f1, f2 - 2.2, f3], W: R4 = [X0, Z0, H.nave, H.gallery], parts = [...carve([X0, H.gallery, X1, Z1], [hole]), W];
  for (const r of parts) { g.ceil.flatPoly(rect(...(r as [number, number, number, number])), S, C.ceiling, 2, true); g.b('polished').flatPoly(rect(...(r as [number, number, number, number])), D, SPECK, 2); }
  const edge = (x0: number, z0: number, x1: number, z1: number) => b(g, 'white', x0, x1, S - 0.1, D + 0.12, z0, z1, SLATE);
  edge(H.nave, H.gallery - 0.14, X1 - 0.18, H.gallery); edge(H.nave, Z0, H.nave + 0.14, H.gallery); edge(X1 - 0.19, H.gallery, X1 - 0.02, Z1);
  edge(hole[0], hole[1], hole[2], hole[1] + 0.06); edge(hole[2], hole[1], hole[2] + 0.06, hole[3]);
  // rail: three round bars between flat posts
  const rail = (a: V2, e: V2) => { const l = Math.hypot(e[0] - a[0], e[1] - a[1]), n = Math.round(l / 1.6), B = g.b('metal'); for (const [y, t] of [[1.0, 0.05], [0.72, 0.022], [0.44, 0.022]]) B.beam([a[0], D + 0.12 + y, a[1]], [e[0], D + 0.12 + y, e[1]], t, t, STEEL); for (let i = 0; i <= n; i++) { const x = a[0] + ((e[0] - a[0]) * i) / n, z = a[1] + ((e[1] - a[1]) * i) / n; g.box('metal', x, D + 0.6, z, 0.035, 1.0, 0.035, 0, STEEL); } c.addPolygon(rect(Math.min(a[0], e[0]) - 0.03, Math.min(a[1], e[1]) - 0.03, Math.max(a[0], e[0]) + 0.03, Math.max(a[1], e[1]) + 0.03), 1.15, 'metal', 'parapet', D); };
  rail([H.nave + 0.07, H.gallery - 0.07], [X1 - 0.5, H.gallery - 0.07]); rail([H.nave + 0.07, Z0 + 0.1], [H.nave + 0.07, H.gallery - 0.07]);
  const lamp = (x: number, z: number) => { b(g, 'metal', x - 0.31, x + 0.31, S - 0.035, S - 0.005, z - 0.31, z + 0.31, C.white); g.light(x, S - 0.04, z, 0.54, 0.014, 0.54); };
  for (const x of [13.4, 7.2, 1, -4.4, -9.6, -14.8, -32.6, -39.8]) lamp(x, -53.1); for (const z of [-73.2, -65.7, -58.4]) lamp(-39.8, z);
}

/** Coffers of brown beams under dark panels, some of them red; lamps in every third cell; the long black frame in the middle of the nave. */
function coffers(g: GroupKit): void {
  const P = 1.34, w = 0.11, h = 0.42, y0 = CF, y1 = CF + h, bx: number[] = [], bz: number[] = [], up = TOP - 0.04, frame: R4 = [-19.6, -68.4, -5.4, -63.1];
  for (let x = X0 + 0.3; x < X1 - 1.1; x += P) bx.push(x); for (let z = Z0 + 0.35; z < Z1 - 0.1; z += P) bz.push(z);
  g.b('white').flatPoly(rect(X0, Z0, X1, Z1), up, col('#2b2522'), 1, true);
  for (const x of bx) b(g, 'wood', x - w / 2, x + w / 2, y0, y1, Z0, Z1, BEAM); for (const z of bz) b(g, 'wood', X0, X1 - 1.1, y0 + 0.01, y1, z - w / 2, z + w / 2, BEAM);
  bx.forEach((x, i) => bz.forEach((z, j) => {
    const cx = x + P / 2, cz = z + P / 2, v = (i * 7 + j * 13 + ((i * j) % 5)) % 9; if (cx > X1 - 1.4 || cz > Z1 - 0.2) return;
    if (v < 3) g.b('white').flatPoly(rect(x + w / 2, z + w / 2, x + P - w / 2, z + P - w / 2), y1 + 0.02, v ? col('#6d2b25') : col('#54402f'), 1, true);
    const inFrame = cx > frame[0] - 0.4 && cx < frame[2] + 0.4 && cz > frame[1] - 0.4 && cz < frame[3] + 0.4;
    if (i % 4 === 1 && j % 4 === 2 && !inFrame && cz < H.gallery - 0.2 && cx > H.nave) { b(g, 'metal', cx - 0.33, cx + 0.33, y0 + 0.1, y0 + 0.14, cz - 0.33, cz + 0.33, C.white); g.light(cx, y0 + 0.09, cz, 0.58, 0.016, 0.58); }
  }));
  const [a, c, d, e] = frame; b(g, 'dark', a, d, y0 - 0.09, y0 - 0.03, c, e, col('#14171b')); for (const q of [[a, c, d, c + 0.1], [a, e - 0.1, d, e], [a, c, a + 0.1, e], [d - 0.1, c, d, e]]) b(g, 'metal', q[0], q[2], y0 - 0.16, y0 - 0.02, q[1], q[3], SLATE);
}

/** The broad stair to the 2nd floor behind its dark parapet, shut off by a folding gate at its foot (the gate: ours). */
function stair(kit: WorldKit, k: WorldKit, g: GroupKit, signs: SignUVs): void {
  const c = kit.collision, [f0, f1, f2, f3] = H.stair, top = f0 + 1.1, zm = (f1 + 0.16 + f3) / 2, w = f3 - f1 - 0.16, n = 26, rise = D - F, G = col('#45494d');
  flight(k, [f2 - 0.35, zm], [top, zm], F, D, w, L1, n, G); b(g, 'polished', f0, top, L1, D, f1, f3, G);
  stairSlope(c, rect(top, f1 + 0.16, f2 - 0.35, f3), [f2 - 0.35, zm], [top, zm], L1, D, n); c.addPolygon(rect(f0, f1, top, f3), D - L1, 'concrete', 'stair', L1);
  slopedWall(k, 'polished', [f2, f1 + 0.08], [top, f1 + 0.08], [L1, F + 1.0], [L1, D + 1.0], 0.16, SLATE);
  c.addPolygon(rect(f0, f1, f2, f1 + 0.16), S - L1, 'metal', 'wall', L1); c.addPolygon(rect(f2 - 0.1, f1, f2, f3), S - L1, 'metal', 'wall', L1);
  // the gate, a fixed grille over it, bars on the parapet as far as one could climb
  pieceAt(`gate_fold~${w.toFixed(2)}~2.3`, f2 - 0.05, F, zm, EAST); b(g, 'metal', f2 - 0.08, f2 - 0.02, F + 2.3, F + 2.37, f1, f3, FRAME);
  for (let z = f1 + 0.2; z < f3; z += 0.13) b(g, 'metal', f2 - 0.06, f2 - 0.04, F + 2.37, S, z - 0.009, z + 0.009, FRAME);
  for (let x = f2 - 0.13; x > f2 - 3.9; x -= 0.13) b(g, 'metal', x - 0.009, x + 0.009, F + 0.95 + ((f2 - x) / (f2 - top)) * rise, S - 0.02, f1 + 0.07, f1 + 0.09, FRAME);
  k.signQuad(signs.timber.closed, f2 + 0.02, F + 1.55, zm - 0.45, 0.44, 0.3, 1, 0, false, 0.03);
}

// ------------------------------------------------------------------------------------------------ the library behind its glass
const ZG = Z0 - 0.2;
function libraryFront(kit: WorldKit, g: GroupKit, signs: SignUVs): void {
  const [x0, , x1] = H.lib, c = kit.collision, T = F + 2.42, doors: V2[] = [[-6.3, -4.1], [-1.7, 0.5]], cuts = [x0, ...H.cols.filter((x) => x > x0 && x < x1).flatMap((x) => [x - 0.56, x + 0.56]), x1].sort((p, q) => p - q);
  c.addPolygon(rect(x0, ZG - 0.05, x1, ZG + 0.05), S - L1, 'metal', 'glazing', L1); g.pane([x0, ZG], [x1, ZG], F, S - 0.05);
  b(g, 'metal', x0, x1, F, F + 0.09, ZG - 0.04, ZG + 0.04, FRAME); b(g, 'metal', x0, x1, T, T + 0.07, ZG - 0.04, ZG + 0.04, FRAME); b(g, 'metal', x0, x1, S - 0.12, S - 0.05, ZG - 0.04, ZG + 0.04, FRAME);
  const post = (x: number) => b(g, 'metal', x - 0.03, x + 0.03, F, S - 0.06, ZG - 0.05, ZG + 0.05, FRAME);
  for (let i = 0; i + 1 < cuts.length; i += 2) { const a = cuts[i], e = cuts[i + 1], n = Math.max(1, Math.round((e - a) / 1.45)); for (let j = 0; j <= n; j++) { const x = a + ((e - a) * j) / n; if (!doors.some((d) => x > d[0] - 0.2 && x < d[1] + 0.2)) post(x); } }
  for (const [a, e] of doors) {
    const m = (a + e) / 2; for (const x of [a, e]) post(x); b(g, 'metal', m - 0.012, m + 0.012, F, T, ZG - 0.02, ZG + 0.02, FRAME); b(g, 'metal', a, e, F + 0.02, F + 0.16, ZG - 0.03, ZG + 0.03, STEEL);
    for (const s of [-1, 1]) for (const o of [-0.06, 0.06]) { g.b('metal').beam([m + s * 0.11, F + 0.72, ZG + o], [m + s * 0.11, F + 1.72, ZG + o], 0.03, 0.03, STEEL); for (const y of [0.85, 1.6]) g.box('metal', m + s * 0.11, F + y, ZG + o / 2, 0.02, 0.02, 0.06, 0, STEEL); }
    floor(g, rect(a - 0.1, Z0 + 0.5, e + 0.1, Z0 + 1.9), F + 0.008, col('#26282b'), 'granite', 0.5);
  }
  kit.signQuad(signs.timber.library, -5.2, T + 0.35, ZG + 0.07, 1.2, 0.35, 0, 1, false); kit.signQuad(signs.timber.issue, -0.6, T + 0.35, ZG + 0.07, 1.05, 0.35, 0, 1, false);
  kit.signQuad(signs.timber.note, -3.05, F + 1.5, ZG + 0.012, 0.3, 0.2, 0, 1, false, -0.04);
}

function libraryInside(g: GroupKit): void {
  const [x0, z0, x1, z1] = H.lib, top = S - 0.02, OAKS = PALE_OAK, wood = (a: number, e: number, y0: number, y1: number, p: number, q: number, c = OAKS) => b(g, 'wood', a, e, y0, y1, p, q, c);
  floor(g, rect(x0, z0, x1, z1 + 0.2), F, col('#565b5f'), 'polished', 1.2);
  for (const [a, e, p, q] of [[x0 - 0.1, x0, z0, ZG], [x1, x1 + 0.1, z0, ZG], [x0, x1, z0 - 0.1, z0]]) b(g, 'white', a, e, L1, S, p, q, col('#d9d4c8'));
  // ceiling: dark plenum, a wide grid of pale oak, lamps as open rectangles of light
  g.b('white').flatPoly(rect(x0, z0, x1, ZG), top, col('#23252a'), 1, true); for (let x = x0 + 1; x < x1; x += 2.1) wood(x - 0.05, x + 0.05, top - 0.3, top - 0.06, z0, ZG - 0.1); for (let z = z0 + 0.9; z < ZG - 0.3; z += 2.1) wood(x0, x1, top - 0.29, top - 0.07, z - 0.05, z + 0.05);
  for (const cx of [-28, -17.3, -2.9, 7]) { const y = top - 0.36; for (const [dx, dz, sx, sz] of [[0, -1.2, 4.2, 0.06], [0, 1.2, 4.2, 0.06], [-2.1, 0, 0.06, 2.4], [2.1, 0, 0.06, 2.4]]) { g.light(cx + dx, y, -81.5 + dz, sx, 0.03, sz); g.box('metal', cx + dx, y + 0.03, -81.5 + dz, sx + 0.02, 0.03, sz + 0.02, 0, STEEL); } for (const e of [-1.9, 1.9]) g.light(cx + e, y, -88.3, 0.07, 0.03, 3.0); }
  // books: backs of every colour between oak boards; `n` bays of 0.95 m from x along ±x or z, `s` shelves, front to (nx, nz)
  const INK = ['#2d4a7a', '#7a2f2b', '#d8d2c4', '#35604a', '#c98a34', '#1f2a3a', '#8a8f94', '#5a3560', '#b9b2a2', '#9c4a34'].map((v) => col(v));
  const shelf = (x: number, z: number, n: number, s: number, h: number, both: boolean) => {
    const w = 0.95, d = both ? 0.5 : 0.3; for (let i = 0; i <= n; i++) wood(x + i * w - 0.015, x + i * w + 0.015, F, F + h, z - d / 2, z + d / 2); wood(x - 0.015, x + n * w + 0.015, F + h - 0.03, F + h, z - d / 2 - 0.01, z + d / 2 + 0.01); wood(x, x + n * w, F, F + 0.08, z - d / 2, z + d / 2);
    b(g, 'white', x, x + n * w, F + 0.08, F + h - 0.03, z - (both ? 0.01 : d / 2), z + (both ? 0.01 : 0.01 - d / 2), OAKS);
    const gap = (h - 0.11) / s; for (let i = 0; i < n; i++) for (let j = 0; j < s; j++) { const y = F + 0.08 + j * gap; if (j) wood(x + i * w, x + (i + 1) * w, y - 0.02, y, z - d / 2, z + d / 2);
      for (const side of both ? [-1, 1] : [1]) { let u = x + i * w + 0.03; for (let q = 0; u < x + (i + 1) * w - 0.09; q++) { const r = Math.abs(Math.sin(u * 91.7 + j * 47.3 + z * 13.1 + side * 5)), t = 0.045 + 0.06 * ((r * 7) % 1), hh = gap * (0.6 + 0.26 * ((r * 13) % 1)); if ((r * 29) % 1 > 0.13) g.box('paint', u + t / 2, y + hh / 2, z + side * (d / 2 - 0.11), t - 0.004, hh, 0.17, 0, INK[Math.floor(r * 997) % INK.length]); u += t; } } }
  };
  shelf(-31.5, -79.6, 8, 2, 1.02, true); shelf(3.6, -79.6, 8, 2, 1.02, true); shelf(-31.5, -83.4, 8, 2, 1.02, true); shelf(3.6, -83.4, 8, 2, 1.02, true);
  shelf(-32.3, z0 + 0.17, 20, 6, 2.5, false); shelf(-1.8, z0 + 0.17, 14, 6, 2.5, false);
  // the desk right of the doors with its screens, the book alarm behind the doors, the stand with the hours
  const [d0, d1] = [-20.5, -9.4]; wood(d0, d1, F, F + 0.74, -79.15, -79.1); wood(d0, d1, F + 0.72, F + 0.76, -79.95, -79.05); wood(d0, d1, F + 0.74, F + 1.12, -79.09, -79.05); wood(d0 - 0.02, d1 + 0.02, F + 1.12, F + 1.15, -79.25, -78.95); for (const x of [d0, d1]) wood(x - 0.02, x + 0.02, F, F + 0.76, -79.95, -79.05);
  for (const x of [-18.8, -15, -11.2]) { pieceAt('computer', x, F + 0.76, -79.45, Math.PI); pieceAt('chair_task', x + 0.2, F, -80.55, x * 0.3); }
  pieceAt('alarm_books~1.1', -5.2, F, -77.5, 0); pieceAt('alarm_books~1.1', -0.6, F, -77.5, 0); pieceAt('stand_hours', -2.9, F, -76.55, 0);
  for (const x of [-26.5, -19.5, -12.5, -5.5]) { pieceAt('table_read~2.4', x, F, -87.2, 0); for (const e of [-0.65, 0.6]) { pieceAt('chair_net', x + e, F, -86.35, Math.PI + e * 0.5, 0x4b2f2c); pieceAt('chair_net', x + e, F, -88.05, e * 0.4, 0x4b2f2c); } }
}

// ------------------------------------------------------------------------------------------------ what stands about
function furnish(kit: WorldKit): void {
  const c = kit.collision, solid = (x0: number, z0: number, x1: number, z1: number, h: number, k: 'wood' | 'metal' = 'wood', tag = 'prop') => c.addPolygon(rect(x0, z0, x1, z1), h, k, tag, L1);
  for (const [x, z] of [[-7.5, -74.9], [-2.9, -74.9], [3.9, -74.9], [-9.9, -74.9]] as V2[]) raisedPlanter(kit, x, z, 0.62, L1);
  // the guard's desk by the museum, a white table and his chair (SmHn 5:00–5:10)
  pieceAt('lectern', -42.3, F, -57.6, EAST); solid(-42.65, -58.05, -41.95, -57.15, 1.1); pieceAt('table_fold~1.5~0.7', -41.6, F, -54.6, 0, 0xe4e2dc); solid(-42.35, -54.95, -40.85, -54.25, 0.75, 'wood', 'desk'); pieceAt('chair_mono', -40.3, F, -55.5, -2.5, 0x202225);
  // settees and low chairs beside the oak wall in the north-west
  pieceAt('settee_plank~2', -42.75, F, -73.4, EAST); solid(-43.2, -74.2, -42.3, -72.6, 0.5, 'wood', 'bench'); pieceAt('table_low~1.1~0.55', -41.5, F, -73.4, EAST); solid(-41.8, -73.95, -41.2, -72.85, 0.42, 'wood', 'bench'); for (const z of [-74.0, -72.9]) pieceAt('lounger', -40.3, F, z, WEST + (z + 73.4) * 0.25); solid(-40.7, -74.45, -39.9, -72.45, 0.5, 'wood', 'bench');
}

// ------------------------------------------------------------------------------------------------ the museum's lobby
function museum(kit: WorldKit, g: GroupKit, signs: SignUVs): void {
  const [x0, z0, x1, z1] = H.museum, c = kit.collision, top = H.museumTop, [w0, w1] = H.window, [y0, y1] = H.windowY, [p0, p1] = H.portal, ax = H.axis;
  const O = GJB_LIB.outline, rear = (z: number) => O[0][0] + ((z - O[0][1]) * (O[7][0] - O[0][0])) / (O[7][1] - O[0][1]);
  // floor: a grey border round a chequerboard
  floor(g, rect(x0, z0, x1 + 0.4, z1), F, col('#8b8c8a'), 'polished', 1.5); const q = 0.58, nx = 18, nz = 18, fx = x1 - 0.55, fz = ax - (nz * q) / 2;
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) floor(g, rect(fx - (i + 1) * q, fz + j * q, fx - i * q, fz + (j + 1) * q), F + 0.004, (i + j) % 2 ? col('#43474b') : col('#d2d0ca'), 'polished', 1);
  // oak walls with ribbed squares in two rows, a dark foot; white piers at the window; oak boards overhead
  for (const [z, s] of [[z0, 1], [z1, -1]]) {
    b(g, 'boards', x0 + 2.4, x1, L1, top, Math.min(z, z - s * 0.2), Math.max(z, z - s * 0.2), OAK, 0.4); b(g, 'white', x0, x0 + 2.4, L1, top, Math.min(z, z - s * 0.2), Math.max(z, z - s * 0.2), WHITE); b(g, 'granite', x0, x1, L1, L1 + 0.34, Math.min(z, z + s * 0.03), Math.max(z, z + s * 0.03), FOOT);
    for (const [u, v] of [[-53.6, 0.75], [-50.2, 2.95], [-46.8, 0.75], [-53.6, 2.95], [-46.8, 2.95]]) { const a = 1.5; b(g, 'wood', u - a / 2, u + a / 2, F + v, F + v + a, Math.min(z, z + s * 0.012), Math.max(z, z + s * 0.012), col('#8a6a3a')); for (let e = 0; e < 19; e++) b(g, 'wood', u - a / 2 + e * 0.08 + 0.01, u - a / 2 + e * 0.08 + 0.05, F + v, F + v + a, Math.min(z + s * 0.01, z + s * 0.045), Math.max(z + s * 0.01, z + s * 0.045), OAK); }
  }
  g.b('boards').flatPoly(rect(x0, z0, x1, z1), top, OAK, 0.4, true);
  // rings of light
  for (const [x, z, r, y] of [[-51.6, -65.2, 0.62, 0.9], [-50.5, -66.3, 0.48, 1.15], [-52.4, -66.5, 0.4, 0.75], [-50.3, -64.9, 0.36, 0.65], [-51.2, -66.9, 0.55, 1.3]]) {
    const n = 22, P = (i: number): [number, number, number] => { const a = (i / n) * Math.PI * 2; return [x + Math.cos(a) * r, top - y, z + Math.sin(a) * r]; };
    for (let i = 0; i < n; i++) { const [a, e] = [P(i), P(i + 1)]; g.lights.beam(a, e, 0.035, 0.02); g.b('metal').beam([a[0], a[1] + 0.025, a[2]], [e[0], e[1] + 0.025, e[2]], 0.045, 0.03, C.white); } for (const i of [0, 7, 15]) { const a = P(i); g.b('metal').beam([a[0], a[1], a[2]], [a[0] + (x - a[0]) * 0.3, top, a[2] + (z - a[2]) * 0.3], 0.006, 0.006, STEEL); }
  }
  // the window: slate reveals, slender mullions, a grille of meanders at both ends; the bed with heliconias under it
  for (const [a, e] of [[z0, w0], [w1, z1]]) b(g, 'white', x0 - 0.2, x0, L1, top, a, e, SLATE); for (const [a, e] of [[L1, y0], [y1, top]]) b(g, 'white', x0 - 0.2, x0, a, e, w0, w1, SLATE);
  const X = (z: number) => rear(z) + 0.14; g.pane([X(w0), w0], [X(w1), w1], y0, y1); for (let i = 0; i <= 5; i++) { const z = w0 + ((w1 - w0) * i) / 5; b(g, 'metal', X(z), X(z) + 0.09, y0, y1, z - 0.03, z + 0.03, FRAME); } for (const y of [y0 + 0.04, y0 + 2.6, y1 - 0.04]) g.b('metal').beam([X(w0) + 0.05, y, w0], [X(w1) + 0.05, y, w1], 0.08, 0.06, FRAME);
  for (const a of [w0 + 0.05, w1 - 1.15]) { // rails from side to side, between them uprights in turn, a short rail from one to the next
    const n = 20, h = (y1 - y0 - 0.1) / n, t = 0.02, bar = (z: number, e: number, y: number, q: number) => b(g, 'metal', X(z) + 0.12, X(z) + 0.145, y, q, z, e, WHITE);
    for (let j = 0; j <= n; j++) bar(a, a + 1.1, y0 + 0.05 + j * h - t / 2, y0 + 0.05 + j * h + t / 2);
    for (let j = 0; j < n; j++) for (let i = 0; i <= 4; i++) { const z = a + 0.02 + i * 0.275 - (j % 2 ? 0.137 : 0), y = y0 + 0.05 + j * h; if (z < a - 0.01) continue; bar(z - t / 2, z + t / 2, y, y + h); if ((i + j) % 2 === 0 && z + 0.137 < a + 1.1) { bar(z, z + 0.137, y + h * 0.5 - t / 2, y + h * 0.5 + t / 2); bar(z + 0.137 - t / 2, z + 0.137 + t / 2, y + h * 0.5, y + h); } }
  }
  b(g, 'white', x0, x0 + 0.95, L1, L1 + 0.5, w0 - 0.2, w1 + 0.2, SLATE); c.addPolygon(rect(x0, w0 - 0.2, x0 + 0.95, w1 + 0.2), 0.5, 'concrete', 'planter', L1); heliconiaRow(kit, [x0 + 0.48, w1 + 0.05], [x0 + 0.48, w0 - 0.05], L1 + 0.51, 0.75, 1.15);
  // east: white, with a dark window over the glass
  b(g, 'white', x1, x1 + 0.2, S, top, z0, z1, WHITE); for (const [a, e] of [[z0, p0], [p1, z1]]) b(g, 'white', x1, x1 + 0.2, L1, S, a, e, WHITE);
  b(g, 'glass', x1 - 0.03, x1 + 0.05, S + 0.55, top - 0.35, ax - 3.4, ax + 3.4, FACE.GLASS_DK); for (const [a, e, h0, h1] of [[ax - 3.5, ax + 3.5, S + 0.47, S + 0.55], [ax - 3.5, ax + 3.5, top - 0.35, top - 0.27], [ax - 3.5, ax - 3.4, S + 0.47, top - 0.27], [ax + 3.4, ax + 3.5, S + 0.47, top - 0.27]]) b(g, 'wood', x1 - 0.06, x1, h0, h1, a, e, OAK);
  portal(kit, g, signs, p0, p1, ax);
  // the pillars, the tower
  for (const [x, z, h, k, s] of [[-54.9, -67.9, 2.9, 0, 0.1], [-55.5, -66.6, 2.5, 1, 0.4], [-54.5, -66.3, 1.7, 2, 0], [-55.2, -65.3, 2.7, 0, -0.2], [-54.6, -64.6, 2.0, 1, 0.2], [-55.6, -64.1, 2.4, 0, 0.3], [-54.9, -63.3, 1.55, 2, 0]]) { pieceAt(`pillar_old~${h}~${k}`, x, F, z, s); c.addCircle(x, z, 0.2, h, 'concrete', 'column', L1); }
  pieceAt('tower_deck~3', -55.2, F, -70.5, 0); c.addPolygon(rect(-56.15, -71.15, -54.25, -69.85), 4.9, 'metal', 'prop', L1);
}

/** Glass between hall and museum: an oak portal with two glass leaves standing open, dark slats beside it; one pane of the south side lies in pieces. */
function portal(kit: WorldKit, g: GroupKit, signs: SignUVs, p0: number, p1: number, ax: number): void {
  const c = kit.collision, x = (H.museum[2] + X0) / 2, w = 1.25, T = F + 2.5, hole: V2 = [ax + 2.35, ax + 4.3];
  const pane = (a: number, e: number, y0 = F + 0.1) => { g.pane([x, a], [x, e], y0, S - 0.04); c.addPolygon(rect(x - 0.05, a, x + 0.05, e), S - y0, 'metal', 'glazing', y0 > F + 1 ? y0 : L1); };
  const post = (z: number) => b(g, 'metal', x - 0.05, x + 0.05, F, S, z - 0.03, z + 0.03, FRAME);
  pane(p0, ax - w - 0.3); pane(ax + w + 0.3, hole[0]); pane(hole[1], p1); pane(hole[0], hole[1], T); for (let z = p0; z < ax - w - 0.4; z += 1.28) post(z); for (const z of [hole[0], hole[1], p1]) post(z);
  for (const [a, e] of [[p0, ax - w - 0.3], [ax + w + 0.3, hole[0]], [hole[1], p1]]) b(g, 'metal', x - 0.04, x + 0.04, F, F + 0.1, a, e, FRAME); b(g, 'metal', x - 0.04, x + 0.04, T - 0.03, T + 0.03, hole[0], hole[1], FRAME); b(g, 'white', X0 - 0.42, X0 - 0.2, S - 0.04, S + 0.02, p0, p1, WHITE);
  // oak portal, 0.9 m deep
  for (const s of [-1, 1]) { const z = ax + s * (w + 0.15); b(g, 'boards', x - 0.25, x + 0.75, F, S - 0.1, z - 0.15, z + 0.15, OAK, 0.4); c.addPolygon(rect(x - 0.25, z - 0.15, x + 0.75, z + 0.15), S - L1, 'wood', 'wall', L1); } b(g, 'boards', x - 0.25, x + 0.75, T, S - 0.1, ax - w, ax + w, OAK, 0.4); c.addPolygon(rect(x - 0.25, ax - w, x + 0.75, ax + w), S - T, 'wood', 'wall', T);
  for (const s of [-1, 1]) { // leaves swung into the museum
    const z = ax + s * (w - 0.05), a = x - 0.28, e = a - w + 0.08; g.pane([a, z], [e, z], F + 0.1, T - 0.05); for (const [y, h] of [[F + 0.02, 0.1], [T - 0.1, 0.06]]) b(g, 'metal', e, a, y, y + h, z - 0.02, z + 0.02, STEEL);
    for (const o of [-0.055, 0.055]) { g.b('dark').beam([e + 0.12, F + 0.55, z + o], [e + 0.12, F + 1.85, z + o], 0.035, 0.035, FRAME); } c.addPolygon(rect(e, z - 0.03, a, z + 0.03), 2.45, 'metal', 'glazing', L1);
  }
  for (let z = p0 + 0.12; z < ax - w - 0.5; z += 0.2) b(g, 'wood', X0 + 0.02, X0 + 0.16, F, S - 0.02, z - 0.02, z + 0.02, col('#2b2927'));
  void signs;
}
