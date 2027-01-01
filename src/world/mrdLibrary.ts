import { col } from './kit';
import { MRD_LV as L, MRD_STAIR as ST, type V2 } from './layout';
import { CEIL, column, CREAM, F, Face, INK, item, LEAF, piece, R, WHITE, type Mrd } from './mrdParts';
import { mrdSigns } from './mrdSigns';
import { pottedPlant } from './shapes';

/** Half the library's width; how far it reaches towards the front (the terrace over the entrance lies before it). */
const HALF = 11.5, T0 = 2.3, NECK = 3.9;
/** The opening in the partition, in s (mirrored). */
const GATE: V2 = [4.15, 6.6];

/**
 * 1st floor over the lobby: the Central Library (2021 tour 1:53–2:08). Its black-framed glass wall stands towards the
 * stairs and the void; the sign with the round emblem hangs over the open door on the south side, plants beside it. Inside: a cream floor,
 * round columns, low black shelves with light wooden tops, tall shelves behind them, reading tables along the windows.
 * What the 2021 tour does not show (depth, the north side) mirrors what it does.
 */
export function buildMrdLibrary(m: Mrd): void {
  const { k } = m, C = k.kit.collision, S = mrdSigns(), { f1: F1, u1: U1, u2: U2 } = L, mid: V2 = [0, 7], TOP = col('#d9bd90'), FLOOR = col('#d9cfb6');
  // ---- slab over the lobby and the offices, its white underside, what is closed off at both ends
  const so = (t: number): number => -13.145 - 0.4705 * t, slab: V2[] = [[13.1, 2.1], [so(2.1), 2.1], [so(ST.t0), ST.t0], [12.665, ST.t0]], neck: V2[] = [[-NECK, ST.t0], [NECK, ST.t0], [3.1, 17.5], [-3.1, 17.5]];
  for (const p of [slab, neck]) { C.addPolygon(F.poly(p), F1 - U1, 'concrete', 'mrd:slab', U1); k.fflat('plaster', p, U1, CEIL, 2, true); } k.fflat('plaster', [[13.1, -0.05], [-13.1, -0.05], [so(2.1), 2.1], [13.1, 2.1]], U1 - 0.008, CEIL, 2, true);
  k.fflat('polished', R4(-HALF, T0, HALF, ST.t0), F1 + 0.005, FLOOR, 2); k.fflat('polished', neck, F1 + 0.005, FLOOR, 2); for (const p of [R4(-HALF, T0, HALF, ST.t0), neck]) k.fflat('plaster', p, U2 - 0.01, CEIL, 2, true);
  for (let s = -10; s <= 10; s += 2) k.fbox('polished', s - 0.006, F1 + 0.006, T0, s + 0.006, F1 + 0.009, ST.t0, col('#a89c82')); for (let t = 3.6; t < 11.5; t += 2) k.fbox('polished', -HALF, F1 + 0.006, t - 0.006, HALF, F1 + 0.009, t + 0.006, col('#a89c82'));
  C.addPolygon(F.poly([[-HALF, 2.1], [so(2.1), 2.1], [so(ST.t0), ST.t0], [-HALF, ST.t0]]), U2 - F1, 'concrete', 'mrd:solid', F1); C.addPolygon(F.poly([[HALF, 2.1], [13.1, 2.1], [12.665, ST.t0], [HALF, ST.t0]]), U2 - F1, 'concrete', 'mrd:solid', F1);
  // ---- outer walls: windows over the terrace, black frames
  const w = new Face(m, [-HALF, T0], [HALF, T0], mid), a = new Face(m, [-HALF, T0], [-HALF, ST.t0], mid), b = new Face(m, [HALF, T0], [HALF, ST.t0], mid); for (const f of [w, a, b]) { f.wall(F1, U2, 0.2, CREAM); f.skirt([], F1); }
  for (const [s0, s1, i] of [[-10.6, -7.6, 1], [-6.6, -3.6, 2], [-2.6, 0.4, 3], [1.4, 4.4, 4], [5.4, 8.4, 5]]) w.outlook(s0 + HALF, s1 + HALF, F1 + 0.95, U2 - 0.35, [F1 + 1.5, F1 + 2.55], 4, i, i % 2 === 0); w.board(S.frames[1], 20.9, F1 + 1.8, 0.6, 0.8, INK); w.board(S.frames[2], 21.8, F1 + 1.8, 0.6, 0.8, INK);
  b.board(S.notes[1], 8.1, F1 + 1.75, 1.35, 0.95); a.board(S.frames[0], 8.3, F1 + 1.85, 0.62, 0.83, col('#a5782f'));
  for (const e of [-1, 1]) for (const t of [4.3, 8.9]) column(m, e * 5.2, t, F1, U2, 0.3);
  // ---- glass: the partition with its two doorways, the sides of the neck, the front on the void
  const glaze = (p: V2, q: V2, inn: V2, n: number, gate?: V2, solidWall = true): Face => {
    const f = new Face(m, p, q, inn), bar = (u0: number, u1: number, y0: number, y1: number, d = 0.05): void => f.box('metal', u0, u1, y0, y1, -d / 2, d / 2, INK), H = U2 - 0.02, top = F1 + 2.5;
    for (const [u0, u1, y0] of gate ? [[0, gate[0], F1], [gate[0], gate[1], top], [gate[1], f.len, F1]] : [[0, f.len, F1]]) { if (u1 - u0 < 0.05) continue; k.glass.wallQuad(f.at(u0, 0), f.at(u1, 0), y0, H); if (solidWall) f.block(u0, u1, y0, H, -0.05, 0.05, 'glazing', 'metal'); bar(u0, u1, H - 0.08, H, 0.08); if (y0 === F1) { bar(u0, u1, F1, F1 + 0.1, 0.08); bar(u0, u1, F1 + 0.95, F1 + 1.0); } bar(u0, u1, top - 0.03, top + 0.03, 0.07); const c = Math.max(1, Math.round((u1 - u0) / n)); for (let i = 0; i <= c; i++) { const u = Math.min(u1 - 0.025, Math.max(u0 + 0.025, u0 + ((u1 - u0) * i) / c)); bar(u - 0.025, u + 0.025, y0, H, 0.07); } }
    return f;
  };
  for (const e of [-1, 1]) {
    { const p = new Face(m, [e * HALF, ST.t0], [e * (e < 0 ? ST.outS : ST.outN), ST.t0], [e * 6, 14]); p.wall(F1, U2, 0.2, CREAM, [], null); p.skirt([], F1); }
    const f = glaze([e * NECK, ST.t0], [e * HALF, ST.t0], [e * 6, 14], 0.95, [GATE[0] - NECK, GATE[1] - NECK]), side = glaze([e * NECK, ST.t0], [e * 3.1, 17.5], [e * 6, 15], 1.0), c = (GATE[0] + GATE[1]) / 2 - NECK;
    for (const [u, d] of [[GATE[0] - NECK, 1], [GATE[1] - NECK, -1]] as V2[]) { const p = f.at(u + d * 0.03, 0), q = f.at(u + d * 0.08, -1.05); k.glass.wallQuad(p, q, F1 + 0.08, F1 + 2.4); C.addPolygon([[p[0] - 0.03, p[1] - 0.03], [q[0] - 0.03, q[1] - 0.03], [q[0] + 0.03, q[1] + 0.03], [p[0] + 0.03, p[1] + 0.03]], 2.4, 'metal', 'glazing', F1); k.box('metal', (p[0] + q[0]) / 2, F1 + 0.06, (p[1] + q[1]) / 2, 0.05, 0.1, 1.05, F.rot, INK); k.box('metal', (p[0] + q[0]) / 2, F1 + 2.42, (p[1] + q[1]) / 2, 0.05, 0.06, 1.05, F.rot, INK); k.box('metal', q[0], F1 + 1.2, q[1], 0.05, 2.4, 0.05, F.rot, INK); } // the leaves stand open inside
    f.box('metal', c - 0.72, c + 0.72, F1 + 2.72, F1 + 3.16, 0.14, 0.18, INK); f.sign(S.library, c, F1 + 2.94, 1.42, 0.435, 0.184); for (const u of [c - 0.6, c + 0.6]) f.pipe(u, F1 + 3.16, 0.16, u, U2, 0.16, 0.01, INK);
    for (const [u, o, z] of [[0.36, 2.0, 1.15], [0.3, 2.75, 0.8], [0.62, 3.2, 1.2], [0.34, 3.85, 0.95], [0.4, 4.7, 1.25]]) { const p = side.at(o, u); pottedPlant(k.kit, p[0], F1, p[1], z, true); } side.skirt([], F1);
  }
  const front = glaze([-3.1, 17.5], [3.1, 17.5], [0, 24], 1.0); front.sign(S.library, 3.1, F1 + 2.95, 1.42, 0.435, 0.05);
  // ---- shelves: black carcass, rows of spines on both sides, a light wooden top on the low ones
  const shelf = (s: number, t: number, len: number, rows: number, alongT = false, only = 0): void => {
    const h = rows * 0.36 + 0.14, d = 0.24, P = (u: number, o: number): V2 => (alongT ? [s + o, t + u] : [s + u, t + o]);
    for (const e of only ? [only] : [-1, 1]) {
      const f = new Face(m, P(-len / 2, e * 0.002), P(len / 2, e * 0.002), P(0, e * 3)), n = Math.round(len / 0.95); for (let r = 0; r < rows; r++) { const y = F1 + 0.1 + r * 0.36; f.soft('wood', 0, len, y, y + 0.028, 0, d, LEAF, 0.006); for (let i = 0; i < n; i++) { const u0 = (len * i) / n, B = S.books[(i * 7 + r * 3 + (e > 0 ? 1 : 0)) % 3 === 0 ? 1 : 0], x = ((i * 5 + r * 2 + (e > 0 ? 3 : 0)) % 6) / 6, w0 = B[2] - B[0]; f.sign([B[0] + w0 * x * 0.84, B[1], B[0] + w0 * (x * 0.84 + 0.14), B[3]], u0 + len / n / 2, y + 0.028 + 0.15, len / n - 0.05, 0.3, d - 0.05); } }
      f.paint(0, len, F1 + 0.05, F1 + h, LEAF, 0.002); // the back board
      for (let i = 0; i <= n; i++) { const u = (len * i) / n; f.box('wood', Math.max(0, u - 0.014), Math.min(len, u + 0.014), F1, F1 + h, 0, d, LEAF); } f.box('wood', 0, len, F1, F1 + 0.1, 0, d - 0.04, LEAF);
    }
    const p = P(0, 0), q = F.at(p[0], p[1]); if (!only) k.b('wood').softBox(q[0], F1 + h + 0.018, q[1], alongT ? 0.58 : len + 0.06, 0.036, alongT ? len + 0.06 : 0.58, F.rot, rows < 4 ? TOP : LEAF, 0.6, alongT ? 'z' : 'x', 0.01);
    if (rows < 4) { // a sheet of paper on the end boards, the section's name standing on the top
      for (const e of [-1, 1]) { const f = new Face(m, P((e * len) / 2, -0.24), P((e * len) / 2, 0.24), P(e * 9, 0)); f.soft('wood', 0, f.len, F1, F1 + h, 0, 0.02, LEAF, 0.006); f.box('plaster', 0.15, 0.33, F1 + 0.84, F1 + 1.08, 0.02, 0.023, WHITE); }
      for (const e of [-1, 1]) { const f = new Face(m, P(-0.42, e * 0.02), P(0.42, e * 0.02), P(0, e * 3)); f.box('metal', 0, f.len, F1 + h + 0.03, F1 + h + 0.19, 0, 0.018, INK); f.sign(S.label, f.len / 2, F1 + h + 0.11, 0.78, 0.15, 0.021); }
    }
    C.addPolygon(alongT ? R(s - 0.27, t - len / 2, s + 0.27, t + len / 2) : R(s - len / 2, t - 0.27, s + len / 2, t + 0.27), h + 0.03, 'wood', 'shelf', F1);
  };
  // (the aisles are wide enough for the dead to get at whoever hides between the shelves: 2.15 m and more)
  for (const e of [-1, 1]) { shelf(e * 11.47, 6.6, 5.7, 6, true, -e); shelf(e * 8.3, 6.75, 2.85, 6, true); shelf(e * 2.95, 8.4, 2.8, 3); shelf(e * 5.2, 6.5, 1.9, 3, true); } shelf(0, 6.2, 2.8, 3);
  // ---- reading tables by the windows and in the neck, the counter
  const table = (s: number, t: number, len: number, sides = [-1, 1]): void => {
    piece(`table_hall~${len}~0.95`, s, t, F1, 0, 1, 0xd2b27e); C.addPolygon(R(s - len / 2, t - 0.48, s + len / 2, t + 0.48), 0.76, 'wood', 'table', F1);
    for (let u = -len / 2 + 0.5, i = 0; u < len / 2; u += 0.85, i++) for (const e of sides) { const q = Math.sin(s * 7 + t * 3 + i * 5 + e), a = s + u + q * 0.04, b = t + e * (0.62 + Math.abs(q) * 0.16); piece('chair', a, b, F1, q * 0.3, -e, 0x1c1d20); C.addPolygon(R(a - 0.2, b - 0.2, a + 0.2, b + 0.2), 0.85, 'metal', 'chair', F1); }
    for (const [u, e, n] of [[-0.7, 1, 'books'], [0.35, -1, 'booklets'], [0.9, 1, 'papers']] as [number, number, string][]) if (Math.sin(s * 3 + u * 9) > -0.4) item(n, s + u, t + e * 0.2, F1 + 0.762, u);
  };
  for (const s of [-9.1, -5.1, -1.1, 2.9, 6.9]) table(s, 2.84, 2.6, [1]); table(0, 14.3, 2.6);
  piece('counter~3.4~0.58~1.07', 0, 10.6, F1, 0, 1, 0x1a1b1d); C.addPolygon(R(-1.7, 10.3, 1.7, 10.9), 1.08, 'wood', 'desk', F1); { const f = new Face(m, [-1.7, 10.89], [1.7, 10.89], [0, 14]); f.sign(S.label, 1.7, F1 + 0.66, 1.3, 0.26, 0.004); }
  piece('computer', 0.75, 10.6, F1 + 1.072, 0, -1); item('books', -0.5, 10.6, F1 + 1.072, 0.4); item('booklets', -1.2, 10.55, F1 + 1.072, 0.1); piece('chair_office', 0.5, 9.95, F1, -0.3, 1);
  for (const s of [-8.7, 8.7]) for (const t of [4.4, 9.6]) k.flight(s, U2 - 0.03, t, 1.2, 0.5); for (const s of [-2.6, 2.6]) for (const t of [5.9, 10]) k.flight(s, U2 - 0.03, t, 1.2, 0.5); k.flight(0, U2 - 0.03, 14.4, 0.5, 1.2);
}
const R4 = (s0: number, t0: number, s1: number, t1: number): V2[] => [[s0, t0], [s1, t0], [s1, t1], [s0, t1]];
