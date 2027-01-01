import { heap } from '../backGate';
import { BayWall, parapetFace, roofPiece, type ShellCtx } from '../bayfacade';
import { acUnit } from '../facadeDetail';
import { col, type WorldKit } from '../kit';
import { GJB_OPERA as O, GJB_SOUTH, operaAt, type V2 } from '../layout';
import type { Opening } from '../openings';
import { coated } from '../surfaces/detail';
import { curtain, dist, FACE, lid, skin } from './faceKit';

/**
 * GJB's south block (GJB_SOUTH): towards the hostel yard a windowless white box with joint lines and a row of brick grilles
 * hangs over three storeys: on the west half walls flush with it (grilles, open corridors), on the east half a recess with
 * columns over a rough concrete base. Rows and columns from camera fits of the March 2024 walk (19:49–20:01); in reality the
 * yard lies about 4.5 m below the Quad's side of the building, here the rows stand on the yard and the box is that much
 * shorter. Towards the Quad the same section as the east wing's south block (2025 tour). No source shows the west face.
 */
const S = GJB_SOUTH, { WHITE, SLATE, SLATE_DK, GLASS, ROOF, FRAME } = FACE;
const C = {
  wall: col('#eceae3'), joint: col('#c4c1b8'), slat: col('#e4e1d8'), hole: col('#26241f'), back: col('#8a8478'), ceil: col('#a19b8f'), rail: col('#2c2d2f'), beam: col('#b9b3a6'),
  base: col('#8d877c'), baseDk: col('#6c665d'), rust: col('#5a4a40'), unit: col('#dcdad3'), shutter: col('#77797a'), sheet: col('#8f9496'), cream: col('#e6dfcf'),
};
const HEAD = 2.35, SEED = 733;

export function buildSouthHall(ctx: ShellCtx): void {
  const { kit } = ctx, [A, B] = S.face, L = dist(A, B), u = (x: number) => ((x - A[0]) / (B[0] - A[0])) * L, at = (x: number, out = 0): V2 => { const f = (x - A[0]) / (B[0] - A[0]); return [x + ((A[1] - B[1]) / L) * out, A[1] + (B[1] - A[1]) * f + out]; };
  const S1 = S.sill, S2 = S.sill + S.storey, E = at(S.split), R: V2 = [S.split, S.recess], RB: V2 = [S.x1, S.recess];

  // ---- the box: joint lines every 1.8 m, a row of grilles along its foot
  const J: [number, number][] = [[23.05, 27.75], [28.4, 33.1], [33.75, 38.45], [39.1, 43.8], [44.45, 49.15], [49.8, 54.5], [55.15, 59.85], [60.5, 65.2], [65.8, 70.2], [70.8, 73.9]];
  const row: Opening[] = J.map(([a, b]) => ({ s0: u(a), s1: u(b), y0: 10.4, y1: 11.18 }));
  skin(kit, 'white', A, B, S.soffit, S.box, 0.35, row, C.wall);
  for (const o of row) jali(kit, A, B, o, 7);
  const lines = (a: V2, b: V2, y0: number, y1: number) => { const w = new BayWall(ctx, a, b, 'hWhite', { floorH: 60, top: 60, seed: SEED }), g = kit.buf('plaster', (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); for (let y = y0; y < y1; y += 1.82) g.wallQuad(w.at(0, 0.006), w.at(w.len, 0.006), y, y + 0.022, C.joint, 0.5); return w; };
  lines(A, B, S.soffit + 3.15, S.box - 0.5);

  // ---- west half: ground grilles and a shutter, a row of open bays, one long opening under the box
  const bays: [number, number][] = [[21.3, 25.4], [26.5, 30.5], [31.65, 36.3], [37.6, 42.3], [43.5, 48.35]], vents: [number, number][] = [[26.55, 30.3], [32.2, 36.0], [38.0, 41.95], [43.9, 48.0]];
  const door = { s0: u(21.7), s1: u(25.0), y0: 0, y1: 2.35 }, low: Opening[] = vents.map(([a, b]) => ({ s0: u(a), s1: u(b), y0: 0.42, y1: 2.3 }));
  const mid: Opening[] = bays.map(([a, b]) => ({ s0: u(a), s1: u(b), y0: S1, y1: S1 + HEAD })), long = { s0: u(30.6), s1: u(48.3), y0: S2, y1: S.soffit - 0.12 };
  skin(kit, 'white', A, E, 0, S.soffit, 0.35, [door, ...low, ...mid, long], C.wall);
  for (const o of low) jali(kit, A, B, o, 11);
  // (the shutter is rolled up: behind it the corridor to the small halls, gjb/audi.ts)
  const inA = at(A[0] + 0.2, -3.1), inE: V2 = [S.split - 0.2, S.recess - 0.2];
  corridor(kit, inA, inE, [[S1, S1 + HEAD + 0.35], [S2, S.soffit - 0.02]], [at(A[0] + 0.3, -0.35), at(S.split - 0.3, -0.35)]);
  for (const o of [...mid, long]) rails(kit, A, B, o);
  for (const [x, n] of [[22.2, 3], [27.2, 3], [33.2, 1]]) for (let k = 0; k < n; k++) { const p = at(x + k * 1.05, -1.4); acUnit(kit, p[0], S1 + 0.06, p[1], 0, 1); }
  // the side of that half, open on both corridors
  const side: Opening[] = [{ s0: 0.6, s1: dist(E, R) - 0.35, y0: S1, y1: S1 + HEAD }, { s0: 0.6, s1: dist(E, R) - 0.35, y0: S2, y1: S.soffit - 0.12 }];
  skin(kit, 'white', E, R, 0, S.soffit, 0.35, side, C.wall);
  for (const o of side) rails(kit, E, R, o);

  // ---- east half: the recess under the box
  const cols: [number, number][] = [[50.5, 54.6], [55.6, 59.6], [60.4, 64.5], [65.6, 68.9]], open: Opening[] = cols.flatMap(([a, b]) => [S1, S2].map((y) => ({ s0: a - S.split, s1: b - S.split, y0: y, y1: y === S1 ? y + HEAD : S.soffit - 0.45 })));
  skin(kit, 'white', R, RB, 0, S.soffit, 0.35, open, C.wall);
  for (const o of open) rails(kit, R, RB, o);
  corridor(kit, [S.split + 0.2, S.recess - 3.1], [S.x1 - 0.2, S.recess - 3.1], [[S1, S1 + HEAD + 0.35], [S2, S.soffit - 0.02]], [[S.split + 0.3, S.recess - 0.35], [S.x1 - 0.3, S.recess - 0.35]]);
  kit.segBox('concrete', R, RB, 0, 1.45, 0.3, C.base, 0.15, 0, 0.5); kit.segBox('concrete', R, RB, 1.45, 2.5, 0.16, C.baseDk, 0.08, 0, 0.5);
  kit.buf('plaster', 62, 40).flatPoly([R, RB, B, E], S.soffit, C.ceil, 0.5, true);
  for (const [a, b] of [[49.4, 50.2], ...cols.map(([, q], i) => [q + 0.1, (cols[i + 1]?.[0] ?? q + 1) - 0.1])] as [number, number][]) {
    kit.box('plaster', (a + b) / 2, S.soffit / 2 + 0.6, S.recess + 0.1, b - a, S.soffit - 1.2, 0.3, 0, C.wall, 0.5);
    kit.segBox('plaster', [(a + b) / 2, S.recess], at((a + b) / 2, -0.35), S.soffit - 0.5, S.soffit, 0.45, C.beam, 0, 0, 0.5);
  }
  // steel rack with outdoor units
  { const m = kit.buf('metal', 72, 40), z0 = S.recess + 0.35, z1 = z0 + 1.0, X = [69.8, 71.4, 73.0, 74.6]; for (const x of X) for (const z of [z0, z1]) m.beam([x, 0, z], [x, 8.4, z], 0.07, 0.07, C.rust);
    for (let k = 0; k < 6; k++) { const y = 0.5 + k * 1.35; for (const z of [z0, z1]) m.beam([X[0], y, z], [X[3], y, z], 0.06, 0.08, C.rust); if (k < 5) for (let i = 0; i < 3; i++) if (k < 2 || (k * 5 + i * 3) % 4 === 1) acUnit(kit, X[i] + 0.8, y + 0.07, z0 + 0.12, 0, 1, 1.12); }
    kit.collision.addPolygon([[X[0], z0], [X[3], z0], [X[3], z1], [X[0], z1]], 2.4, 'metal', 'rack'); }

  // ---- side walls: blank, with the same joint lines; pipes and a cable ladder on the east side (aerial: dark lines)
  const P36: V2 = [19.94, S.back], Q36: V2 = [S.x1, S.back];
  for (const [a, b, y0, y1] of [[[19, S.north], [19, -10], 15, S.roof], [[19, -10], [18.5, 16], 0, O.floor], [[19, -10], [18.5, 16], O.floor + 3.4, S.roof] /* (between them the Opera House's west lobby) */, [[18.5, 16], P36, 0, S.roof], [P36, A, 0, S.box], [B, Q36, S.soffit, S.box], [RB, Q36, 0, S.soffit], [Q36, [S.x1, 22.2], 0, S.roof], [[59, 22.2], [59, S.north], 27, S.roof]] as [V2, V2, number, number][]) {
    const w = lines(a, b, y0 < 12 ? 12.15 : y0 + 0.9, y1 - 0.5); kit.buf('white', a[0], a[1]).wallQuad(a, b, y0, y1, C.wall, 0.5);
    if (y0 < 1) w.box('plaster', w.len / 2, 0.02, 0, 0.7, w.len, 0.06, C.base);
    if (w.len > 6) for (let s = 3; s < w.len - 1; s += 8.5) w.pipe(s, y0, y1 - 0.3);
  }
  for (const [y, z] of [[4.2, 27], [7.9, 27], [4.2, 32], [7.9, 32]]) { kit.box('dark', S.x1 + 0.01, y, z, 0.05, 1.1, 2.2, 0, C.hole); kit.box('plaster', S.x1 + 0.04, y - 0.6, z, 0.12, 0.08, 2.4, 0, C.joint); }
  { // solid, but for the upper balcony of the Opera House (gjb/opera.ts), whose last rows reach into the box
    const c = kit.collision, a = O.half + O.wall + 0.1, [x0, zb] = operaAt(-a, 30.6), [x1] = operaAt(a, 0), y0 = O.floor + 5.5, y1 = O.floor + O.lid, zf = (x: number) => at(x)[1], hit = (p: V2[], lo: number, hi: number) => c.addPolygon(p, hi - lo, 'concrete', 'bld:gjb_south', lo), all: V2[] = [[P36[0], S.back], Q36, B, A];
    hit(all, S.soffit, y0); hit(all, y1, S.box); hit([[P36[0], S.back], [x0, S.back], [x0, zf(x0)], A], y0, y1); hit([[x1, S.back], Q36, B, [x1, zf(x1)]], y0, y1); hit([[x0, zb], [x1, zb], [x1, zf(x1)], [x0, zf(x0)]], y0, y1);
  }

  // ---- roofs: sheet roof on the box, the main roof with the three long skylights
  const top = S.roof - 0.8, SU: V2[] = [[19, S.north], [59, S.north], [59, 22.2], [S.x1, 22.2], Q36, P36, [18.5, 16]];
  { const w = new BayWall(ctx, P36, Q36, 'hWhite', { floorH: 60, top: 60, seed: SEED }); kit.buf('metal', 48, 36).wallQuad(P36, Q36, S.box - 0.6, S.roof, C.sheet, 0.5); w.box('dark', 26, 0.02, S.box + 0.8, S.roof - 1.6, 31, 0.06, C.hole); for (let k = 0; k <= 31; k += 1) w.box('metal', 10.5 + k, 0.06, S.box + 0.8, S.roof - 1.6, 0.08, 0.08, C.sheet); }
  kit.buf('metal', 48, 39).flatPoly([P36, Q36, B, A], S.box - 0.6, C.sheet, 0.5);
  roofPiece(ctx, SU, top, SEED);
  SU.forEach((p, i) => { const q = SU[(i + 1) % SU.length]; parapetFace(ctx, q, p, top, S.roof, SEED); });
  lid(kit, [[A, B, S.box], [P36, Q36, S.roof], [B, Q36, S.box], [Q36, [S.x1, 22.2], S.roof], [[18.5, 16], P36, S.roof], [[19, S.north], [18.5, 16], S.roof], [P36, A, S.box]], 0.6);
  const X0 = 26.5, X1 = 58.6, Z0 = -4, Z1 = 35.8, yr = S.roof + 0.7;
  kit.box('plaster', (X0 + X1) / 2, (top + yr) / 2, (Z0 + Z1) / 2, X1 - X0, yr - top, Z1 - Z0, 0, C.cream, 0.5);
  for (const x of [31.2, 42.4, 53.6]) { // glazed strips with their bars
    kit.box('glass', x, yr + 0.18, 16, 6, 0.36, 33, 0, coated(col('#4d6673')));
    for (let z = 0.5; z < 32.5; z += 2) kit.box('metal', x, yr + 0.4, z + 0.5, 6.1, 0.07, 0.1, 0, C.sheet);
    for (const o of [-2, 0, 2]) kit.box('metal', x + o, yr + 0.4, 16, 0.08, 0.07, 33, 0, C.sheet);
  }
  quadSide(kit);
  yard(kit);
}

/** Brick grille in an opening of the wall a → b: rows of slots between pale courses, a mullion every 0.32 m. */
function jali(kit: WorldKit, a: V2, b: V2, o: Opening, rows: number): void {
  const l = dist(a, b), t: V2 = [(b[0] - a[0]) / l, (b[1] - a[1]) / l], n: V2 = [-t[1], t[0]], at = (s: number, k: number): V2 => [a[0] + t[0] * s + n[0] * k, a[1] + t[1] * s + n[1] * k], h = (o.y1 - o.y0) / rows;
  kit.buf('dark', at(o.s0, 0)[0], at(o.s0, 0)[1]).wallQuad(at(o.s0, -0.17), at(o.s1, -0.17), o.y0, o.y1, C.hole, 0.5);
  const g = kit.buf('plaster', at(o.s0, 0)[0], at(o.s0, 0)[1]);
  for (let k = 0; k <= rows; k++) g.wallQuad(at(o.s0, -0.08), at(o.s1, -0.08), o.y0 + h * k - (k ? h * 0.24 : 0), o.y0 + h * k + (k < rows ? h * 0.24 : 0), C.slat, 0.5);
  const m = Math.round((o.s1 - o.s0) / 0.32); for (let k = 1; k < m; k++) { const s = o.s0 + ((o.s1 - o.s0) * k) / m; g.wallQuad(at(s - 0.035, -0.075), at(s + 0.035, -0.075), o.y0, o.y1, C.slat, 0.5); }
}

/** Two pipe rails and posts just inside an opening. */
function rails(kit: WorldKit, a: V2, b: V2, o: Opening): void {
  const l = dist(a, b), t: V2 = [(b[0] - a[0]) / l, (b[1] - a[1]) / l], n: V2 = [-t[1], t[0]], g = kit.buf('metal', a[0], a[1]), p = (s: number, y: number): [number, number, number] => [a[0] + t[0] * s - n[0] * 0.12, y, a[1] + t[1] * s - n[1] * 0.12];
  for (const h of [0.22, 0.42]) g.beam(p(o.s0, o.y0 + h), p(o.s1, o.y0 + h), 0.045, 0.045, C.rail);
  const m = Math.max(1, Math.round((o.s1 - o.s0) / 2)); for (let k = 0; k <= m; k++) { const s = o.s0 + 0.05 + ((o.s1 - o.s0 - 0.1) * k) / m; g.beam(p(s, o.y0), p(s, o.y0 + 0.42), 0.04, 0.04, C.rail); }
}

/** Back wall a → b, floors and ceilings of the open corridors, in their own shade; `front` is the inside of the outer wall. */
function corridor(kit: WorldKit, a: V2, b: V2, levels: [number, number][], front: [V2, V2]): void {
  const g = kit.buf('plaster', (a[0] + b[0]) / 2, (a[1] + b[1]) / 2), l = dist(a, b), t: V2 = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
  for (const [y0, y1] of levels) {
    g.wallQuad(a, b, y0 - 0.3, y1, C.back, 0.5); g.flatPoly([a, b, front[1], front[0]], y1, C.ceil, 0.5, true); g.flatPoly([a, b, front[1], front[0]], y0 - 0.02, C.back, 0.5);
    for (let s = 2.4; s < l - 2; s += 5.6) kit.segBox('dark', [a[0] + t[0] * s, a[1] + t[1] * s], [a[0] + t[0] * (s + 1.5), a[1] + t[1] * (s + 1.5)], y0, y0 + 2.05, 0.06, C.hole, 0.02);
  }
}

/** Outdoor unit facing +z (rot 0). */
/** The Quad's south side above the colonnade: white frame round three storeys of glass, dark ribbon storey, white top with two slots. */
function quadSide(kit: WorldKit): void {
  const a: V2 = [59, S.north], b: V2 = [19, S.north], l = dist(a, b), z = S.north;
  skin(kit, 'clad', [59, z + 0.9], [19, z + 0.9], 15, 16.3, 0.3, [], SLATE_DK);
  const g = { s0: 1.4, s1: l - 2.4, y0: 17.4, y1: 26.4 }; skin(kit, 'clad', a, b, 16.2, 27.8, 0.6, [g], WHITE);
  curtain(kit, a, b, g, 0.45, [['g', 1.45]], [18.6, 20.4, 21.6, 23.4, 24.6], { glass: GLASS, deep: 0.1 });
  kit.buf('clad', 39, z).flatPoly([a, b, [19, z + 1], [59, z + 1]], 16.2, col('#c9c6bf'), 3, true);
  const ra: V2 = [59, z + 0.9], rb: V2 = [19, z + 0.9], ops: Opening[] = []; for (let s = 1.6; s + 6.4 < l; s += 8.2) ops.push({ s0: s, s1: s + 6.2, y0: 28.35, y1: 29.95 });
  skin(kit, 'clad', ra, rb, 27.8, 30.3, 0.4, ops, SLATE); for (const o of ops) curtain(kit, ra, rb, o, 0.2, [['g', 1.03]], [], { deep: 0.08 });
  const tops: Opening[] = [31.7, 34.05].map((y) => ({ s0: 1.2, s1: l - 1.4, y0: y, y1: y + 1.05 })); skin(kit, 'clad', a, b, 30.3, S.roof, 0.6, tops, WHITE);
  for (const o of tops) kit.segBox('paint', [59 - o.s0, z + 0.34], [59 - o.s1, z + 0.34], o.y0, o.y1, 0.06, col('#8b8d8f'));
  for (const y of [28.35, 28.85]) kit.segBox('metal', [59, z + 0.2], [19, z + 0.2], y - 0.02, y + 0.02, 0.04, FRAME);
  kit.buf('roof', 39, z).flatPoly([a, b, rb, ra], 27.8, ROOF, 2);
  lid(kit, [[a, b, S.roof]], 0.7);
}

/**
 * The unpaved yard inside the white wall (2025 tour 15:47, 2026 walk 10:30): grey rubble along the wall, a black gravel heap
 * with a steel trestle, a broken stub of rubble wall, stacked granite blocks by the turning bus, a strip of poured concrete.
 */
function yard(kit: WorldKit): void {
  for (const [x, z, r, h, c, s] of [[93.6, 33, 3.6, 1.2, '#8f8f8d', 41], [94.2, 41, 3.0, 0.95, '#9a9893', 42], [89.6, 29.2, 2.4, 0.7, '#a39f97', 43], [85.6, 50.6, 3.0, 1.15, '#56534e', 44], [79.6, 52.4, 2.1, 0.7, '#5e5b55', 45], [78.6, 27.4, 1.9, 0.8, '#a08c74', 46]] as [number, number, number, number, string, number][]) heap(kit, x, z, r, h, col(c), s);
  const m = kit.buf('metal', 83, 47), T = (x: number, z: number): [number, number, number][] => [[x, 0, z], [x + 0.5, 1.15, z + 0.2], [x + 1, 0, z + 0.4]]; // trestle
  { const p = T(82.4, 47.6), q = T(83.4, 45.8); for (const t of [p, q]) { m.beam(t[0], t[1], 0.05, 0.05, C.rust); m.beam(t[2], t[1], 0.05, 0.05, C.rust); } m.beam(p[1], q[1], 0.05, 0.05, C.rust); m.beam(p[0], q[0], 0.04, 0.04, C.rust); m.beam(p[2], q[1], 0.04, 0.04, C.rust); }
  const W: V2[] = [[76.3, 58.2], [75.2, 56.4], [74.9, 54.4]]; for (let i = 1; i < 3; i++) { kit.segBox('stone', W[i - 1], W[i], 0, 0.62 - i * 0.1, 0.45, col('#7c6a5c'), 0, 0.1, 0.5); kit.collision.addSegment(W[i - 1], W[i], 0.45, 0.55, 'concrete', 'wall'); }
  for (let r = 0; r < 4; r++) for (let k = 0; k < 4 - (r >> 1); k++) kit.box('granite', 51.2 + k * 0.62 + (r % 2) * 0.12, 0.16 + r * 0.27, 45.0 + ((k * 5 + r) % 3) * 0.05, 0.56, 0.25, 1.3, 0.35, col('#a7a6a2'), 0.5);
  kit.collision.addPolygon([[50.8, 44.3], [53.6, 44.3], [53.6, 45.8], [50.8, 45.8]], 1.1, 'concrete', 'blocks');
  // the strip of poured concrete: five bays with open joints, a ragged edge of spilt mix along both sides
  { const a: V2 = [66.5, 49.4], b: V2 = [76.6, 41.6], L = dist(a, b), ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L, rot = Math.atan2(-uz, ux), n = 5, P = (t: number, o: number): V2 => [a[0] + ux * t - uz * o, a[1] + uz * t + ux * o];
    for (let k = 0; k < n; k++) { const l = L / n, c = P(l * (k + 0.5), 0), h = 0.13 + ((k * 7) % 3) * 0.012; kit.box('concrete', c[0], h / 2 - 0.02, c[1], l - 0.05, h, 2.2 - ((k * 5) % 3) * 0.05, rot, col('#a8a295').multiplyScalar(0.94 + ((k * 3) % 4) * 0.03), 0.5); }
    for (let k = 0; k < 14; k++) { const s = k % 2 ? 1 : -1, c = P(0.5 + (k * (L - 1)) / 13, s * (1.12 + ((k * 5) % 4) * 0.05)); kit.box('concrete', c[0], 0.03, c[1], 0.5 + ((k * 3) % 5) * 0.14, 0.06, 0.2 + ((k * 7) % 3) * 0.08, rot + ((k * 11) % 7) * 0.12 - 0.36, col('#8f897c'), 0.5); }
    kit.collision.addPolygon([P(0, -1.08), P(L, -1.08), P(L, 1.08), P(0, 1.08)], 0.12, 'concrete', 'slab'); }
  kit.buf('concrete', 85, 24).box(82.5, 0.18, 25.6, 7, 0.36, 1.0, 0.02, col('#a9a498')); kit.collision.addPolygon([[79, 25.1], [86, 25.1], [86, 26.1], [79, 26.1]], 0.36, 'concrete', 'kerb');
  for (const [sp, x, z, s] of [['neem', 91.4, 45.4, 0.5], ['copperpod', 78.8, 34.6, 0.42]] as [Parameters<WorldKit['addTree']>[0], number, number, number][]) kit.addTree(sp, x, z, s);
}
