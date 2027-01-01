import { col } from './kit';
import { MRD_LV as L, MRD_STAIR as ST, type V2 } from './layout';
import { BAND, bin, CEIL, column, CREAM, F, Face, GLASS, inlay, INK, LEAF, marble, NAVY_D, R, seatRow, SKIRT, solid, STEEL, waterCooler, WHITE, type Mrd } from './mrdParts';
import { mrdSigns, type UV } from './mrdSigns';
import { quad3, type P3 } from './shapes';

/** Outline of the office block between the lobby and the void (the "real world" wall is its front); corners at the passages. */
export const OFFICE: V2[] = [[-4.25, 6.5], [4.25, 6.5], [4.75, 7.3], [5.4, 9.4], [3.35, 17.3], [3.1, 17.5], [-3.1, 17.5], [-3.35, 17.3], [-5.4, 9.4], [-4.75, 7.3]];
/** Inner face of the south end wall: the tower behind it stands at an angle. */
const southAt = (t: number): number => -13.145 - 0.4705 * t + 0.14;
const HALL = { t0: 5.1, t1: 9.1, n: 12.4 }, ROOM = { in0: 8.5, in1: 8.2, t1: 11.0 };

/**
 * Ground floor in front of the atrium, from frames of the 2025 tour (4:11–4:46, 5:22–5:28) and the 2021 one (1:37–1:45):
 * the lobby behind the glazing with the "education for the real world" wall opposite the doors, a photo-mosaic wall and a
 * curved black reception desk at either end, the two waiting halls behind them, and a passage on either side of the office block.
 * Everything is mirrored about the entrance axis (s = 0); what differs is said where it is built.
 */
export function buildMrdLobby(m: Mrd): void {
  const { k } = m, C = k.kit.collision, S = mrdSigns(), { f0: F0, u1: U1 } = L, y = F0 + 0.006, mid: V2 = [0, 3];

  // ================================================================ floors: marble with thin black-green lines
  marble(m, [[-6.85, -0.05], [6.85, -0.05], [6.85, 5.1], [-6.85, 5.1]], y); marble(m, [[-4.2, 5.1], [4.2, 5.1], [4.2, 6.5], [-4.2, 6.5]], y);
  for (const e of [-1, 1]) {
    const o = e < 0 ? [15.4, 17.3] : [12.4, 12.4];
    marble(m, [[e * o[0], 5.1], [e * 4.2, 5.1], [e * 4.2, 7.3], [e * 5.3, 9.1], [e * o[1], 9.1]], y); marble(m, [[e * 8.5, 9.1], [e * 5.3, 9.1], [e * 4.8, 11], [e * 8.2, 11]], y);
    inlay(m, [e * 4.72, 6.52], [e * 4.72, 0.5], 0.17, y); inlay(m, [e * 4.9, 5.55], [e * 6.8, 5.55], 0.15, y); inlay(m, [e * 5.1, 7.5], [e * 5.95, 9.5], 0.15, y); inlay(m, [e * 5.93, 9.75], [e * 4.15, 16.7], 0.15, y);
    inlay(m, [e * 6.3, 8.68], [e * (e < 0 ? 16.6 : 12.1), 8.68], 0.12, y); inlay(m, [e * 8.28, 8.95], [e * 7.75, 10.95], 0.12, y); inlay(m, [e * 5.97, 8.68 - 0.09], [e * 5.97, 8.68 + 0.09], 0.18, y);
  }
  inlay(m, [-6.8, 0.5], [6.8, 0.5], 0.17, y); inlay(m, [-4.6, 5.55], [4.6, 5.55], 0.15, y);

  // ================================================================ the glazed front from inside: cream piers at its ends, mats at the doors
  for (const e of [-1, 1]) solid(m, 'plaster', [[e * 6.55, 0.02], [e * 6.55, 0.3], [e * 6.9, 0.3], [e * 6.9, 0.02]], F0, U1, CREAM);
  for (const s of [0, 4.9]) k.fbox('dark', s - 0.95, F0 + 0.007, 0.75, s + 0.95, F0 + 0.02, 1.7, col('#211f1d'));

  // ================================================================ both ends: photo mosaic, reception desk, waiting hall
  for (const e of [-1, 1]) {
    const out = (t: number): number => (e < 0 ? southAt(t) : HALL.n), x = (s: number): number => e * s;
    // the mosaic's wall is the side of a closed block behind the towers
    solid(m, 'plaster', [[x(6.85), 0.02], [e < 0 ? -13.1 : 13.1, 0.02], [e < 0 ? -15.5 : 12.95, 5.1], [x(6.85), 5.1]], F0, U1, CREAM, { skip: [0, 1] });
    const mo = new Face(m, [x(6.85), 0.3], [x(6.85), 5.06], mid); mo.sign(e > 0 ? S.pes : S.compass, mo.len / 2, F0 + 2.06, mo.len, 3.9, 0.008); mo.skirt([], F0);
    for (const u of [0.012, mo.len - 0.012]) mo.box('metal', u - 0.012, u + 0.012, F0 + 0.1, F0 + 4.02, 0, 0.02, INK);
    // ---- desk: black granite round a corner, a slab on top, a column standing in the bend; the square pillar with the plate at its end
    const arc = (r: number, n = 9): V2[] => Array.from({ length: n + 1 }, (_, i) => { const a = (i / n) * Math.PI * 0.5; return [x(7.95 - Math.cos(a) * r), 5.95 + Math.sin(a) * r]; });
    const ring = (a: number, b: number): V2[] => [[x(7.95 - a), 5.12], ...arc(a), [x(9.3), 5.95 + a], [x(9.3), 5.95 + b], ...arc(b).reverse(), [x(7.95 - b), 5.12]];
    solid(m, 'polished', ring(1.0, 0.72), F0, F0 + 1.02, col('#101113'), { tag: null, r: 0.012 }); solid(m, 'polished', ring(1.05, 0.6), F0 + 1.02, F0 + 1.075, col('#191b1d'), { tag: null, cap: true, foot: true, r: 0.02 });
    solid(m, 'polished', ring(0.9, 0.3), F0 + 0.72, F0 + 0.75, col('#3b3c3e'), { tag: null, cap: true, foot: true, r: 0.01 });
    C.addPolygon(F.poly([[x(6.95), 5.1], ...arc(1.0), [x(9.3), 6.95], [x(9.3), 5.1]]), 1.1, 'concrete', 'desk', F0);
    column(m, x(8.02), 5.95, F0, U1, 0.36); { const p = F.at(x(8.75), 6.45), q = F.at(x(8.75), 5.6); k.box('dark', p[0], F0 + 0.97, p[1], 0.52, 0.32, 0.03, F.rot, LEAF); k.box('metal', p[0], F0 + 0.79, p[1], 0.06, 0.1, 0.06, F.rot, LEAF); k.b('dark').cylinder(q[0], F0 + 0.44, q[1], 0.25, 0.07, 14, LEAF, true); k.b('metal').cylinder(q[0], F0, q[1], 0.03, 0.44, 8, STEEL, false); k.fbox('dark', x(8.75) - 0.22, F0 + 0.55, 5.33, x(8.75) + 0.22, F0 + 1.0, 5.38, LEAF); }
    solid(m, 'plaster', [[x(9.3), 6.55], [x(9.3), 7.0], [x(9.75), 7.0], [x(9.75), 6.55]], F0, U1, CREAM); { const a = new Face(m, [x(9.3), 7.0], [x(9.75), 7.0], [x(9.5), 9]), b = new Face(m, [x(9.3), 6.55], [x(9.3), 7.0], [0, 6.8]), c = new Face(m, [x(9.75), 6.55], [x(9.75), 7.0], [x(13), 6.8]), d = new Face(m, [x(9.3), 6.55], [x(9.75), 6.55], [x(9.5), 3]); for (const f of [a, b, c, d]) f.skirt([], F0); a.plate(S.reception, 0.225, F0 + 2.62, 0.72, 0.25); b.plate(S.reception, 0.225, F0 + 2.62, 0.72, 0.25); }
    // ---- waiting hall
    const wall = new Face(m, [out(HALL.t0), HALL.t0], [out(HALL.t1), HALL.t1], mid), back = new Face(m, [x(9.3), HALL.t0], [out(HALL.t0), HALL.t0], [x(10), 8]); wall.wall(F0, U1, 0.1, CREAM, [], null); wall.skirt([], F0); back.skirt([], F0);
    if (e > 0) C.addPolygon(F.poly([[HALL.n, 5.1], [12.95, 5.1], [12.8, 9.1], [HALL.n, 9.1]]), U1 - F0, 'concrete', 'mrd:wall', F0);
    solid(m, 'plaster', [[out(HALL.t1) - 0.2 * -e, HALL.t1], [x(ROOM.in0), HALL.t1], [x(ROOM.in1), ROOM.t1], [x(e < 0 ? ST.outS : ST.outN), ROOM.t1], [x(e < 0 ? ST.outS : ST.outN), ST.t0], [e < 0 ? -18.5 : 12.66, ST.t0]], F0, U1, CREAM, { skip: [3, 4, 5] });
    const offices = new Face(m, [x(ROOM.in0), HALL.t1], [out(HALL.t1), HALL.t1], [x(10), 7]), side = new Face(m, [x(ROOM.in0), HALL.t1], [x(ROOM.in1), ROOM.t1], mid), O = offices.len;
    side.window(0.3, 1.62, F0 + 0.98, F0 + 2.3, { w: 0.66, bars: 'x', sill: true }); side.skirt([], F0);
    if (e < 0) { // south: doors and the big notice board, benches under pictures and curtained windows (4:33–4:39)
      offices.board(S.notes[0], 1.25, F0 + 1.72, 1.55, 1.1); offices.door(2.95, F0, S.plates[0]); offices.door(4.45, F0, S.plates[1]); offices.skirt([[2.37, 3.53], [3.87, 5.03]], F0);
      wall.door(wall.len - 0.75, F0, S.plates[7]); seatRow(wall, 1.55, 4, F0); wall.window(0.3, 1.02, F0 + 1.3, F0 + 2.3, { w: 0.4, bars: 'v', c: col('#5a3f58') }); wall.board(S.frames[0], 1.52, F0 + 1.82, 0.6, 0.8, col('#4a2c1c')); wall.window(2.02, 2.76, F0 + 1.3, F0 + 2.3, { w: 0.4, bars: 'v', c: col('#5a3f58') }); wall.soft('polished', 0.2, 2.9, F0 + 1.2, F0 + 1.24, 0, 0.16, SKIRT);
      back.board(S.frames[1], back.len - 1.1, F0 + 1.75, 0.55, 0.73, INK); back.board(S.frames[2], back.len - 2.0, F0 + 1.75, 0.55, 0.73, INK); seatRow(back, back.len - 1.55, 3, F0);
    } else { // north: three long maroon pin boards over the benches (4:19, 1:37 of 2021)
      for (const u of [0.75, 2.05, 3.3]) pin(wall, u, F0 + 1.72, 1.12, 0.92, u > 3 ? null : S.notes[u > 1 ? 1 : 0]); seatRow(wall, 1.6, 4, F0);
      offices.door(0.98, F0, S.plates[6]); offices.board(S.notes[1], 2.7, F0 + 1.82, 1.2, 0.95); offices.skirt([[0.4, 1.56]], F0); pin(back, back.len - 1.35, F0 + 1.72, 1.2, 0.92, null); waterCooler(m, 12.1, 5.42, F0);
    }
    k.flight(x(7.4), U1 - 0.03, 8.1, 1.1, 0.55); k.flight(x(e < 0 ? 14.9 : 9.0), U1 - 0.03, e < 0 ? 7.9 : 8.4, 1.1, 0.4); k.flight(x(6.4), U1 - 0.03, 12.6, 0.55, 1.1);
    skyTriangle(m, (e < 0 ? [[-11.3, 6.0], [-14.3, 6.2], [-12.8, 7.5]] : [[9.7, 6.0], [11.9, 6.1], [10.9, 7.3]]) as V2[], U1 - 0.03);
    column(m, x(4.72), 6.95, F0, U1, 0.4);
    // black box of a speaker, a swing bin by the corner (5:26)
    bin(m, x(5.35), 7.15, F0);
  }
  { const a = new Face(m, [-6.85, 0.3], [-6.85, 2], mid), p = a.at(0.55, 0.45); k.box('dark', p[0], F0 + 0.45, p[1], 0.46, 0.05, 0.46, F.rot + 0.2, LEAF); k.box('dark', p[0] - 0.2 * F.u[0], F0 + 0.72, p[1] - 0.2 * F.u[1], 0.05, 0.5, 0.44, F.rot + 0.2, LEAF); for (const [q, w] of [[-0.19, -0.19], [0.19, -0.19], [-0.19, 0.19], [0.19, 0.19]]) k.box('metal', p[0] + q, F0 + 0.22, p[1] + w, 0.03, 0.44, 0.03, 0, LEAF); C.addCircle(p[0], p[1], 0.3, 0.8, 'wood', 'prop', F0); }

  // ================================================================ office block
  solid(m, 'plaster', OFFICE, F0, U1, CREAM, { skip: [0] });
  const inn = (a: V2, b: V2): V2 => { const q: V2 = [b[1] - a[1], a[0] - b[0]], c: V2 = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], far = (c[0] + q[0]) ** 2 + (c[1] + q[1] - 12) ** 2 > c[0] ** 2 + (c[1] - 12) ** 2; return far ? [c[0] + q[0], c[1] + q[1]] : [c[0] - q[0], c[1] - q[1]]; }, edge = (i: number, j: number): Face => new Face(m, OFFICE[i], OFFICE[j], inn(OFFICE[i], OFFICE[j]));
  const RY0 = F0 + 3.38, RY1 = U1 - 0.07;
  { // the wall: a slate-grey panel 6 cm in front of the block, glass over it with a column behind
    const f = edge(0, 1), c = col('#5a6067'); f.box('plaster', 0, f.len, F0, U1, -0.2, -0.02, CREAM); f.soft('paint', 0, f.len, F0 + 0.1, F0 + 3.34, -0.02, 0.06, c, 0.01); f.sign(S.edu, f.len / 2, F0 + 1.74, 8.36, 3.16, 0.066); f.ribbon(0.12, 5.1, RY0 + 0.04, RY1, 1.25, col('#3a403e')); f.ribbon(5.62, f.len - 0.12, RY0 + 0.04, RY1, 1.25, col('#3a403e'));
    f.box('plaster', 5.14, 5.58, F0 + 3.34, U1, -0.02, 0.03, CREAM); f.box('polished', 0, f.len, F0, F0 + 0.12, 0, 0.082, SKIRT); f.block(0, f.len, F0, F0 + 3.4, 0, 0.06, 'mrd:wall');
  }
  for (const [a, b, e] of [[2, 3, 1], [8, 9, -1]] as number[][]) { // three barred windows beside the column (1:40 of 2021, 4:13)
    const f = edge(a, b), u = (q: number): number => (e > 0 ? q : f.len - q); for (const q of [0.42, 1.08, 1.74]) f.window(u(q) - 0.21, u(q) + 0.21, F0 + 1.05, F0 + 2.5, { w: 1, bars: 'v', d: 0.06 });
    f.ribbon(0.05, f.len - 0.05, RY0, RY1, 1.1); f.skirt([], F0); f.soft('dark', u(1.08) - 0.13, u(1.08) + 0.13, F0 + 2.85, F0 + 3.15, 0, 0.16, LEAF);
  }
  for (const [a, b, e] of [[3, 4, 1], [7, 8, -1]] as number[][]) { // the offices' door and window, towards the passage (4:45, 5:24–5:28)
    const f = edge(a, b), u = (q: number): number => (e > 0 ? q : f.len - q); f.door(u(1.55), F0, e > 0 ? S.plates[7] : S.admin, { emblem: true }); f.window(Math.min(u(2.65), u(3.7)), Math.max(u(2.65), u(3.7)), F0 + 0.95, F0 + 2.45, { w: 0.52, sill: true, paper: e > 0 ? 4 : 2 }); f.ribbon(0.05, f.len - 0.1, RY0, RY1, 1.5); f.skirt([e > 0 ? [0.98, 2.12] : [f.len - 2.12, f.len - 0.98]], F0);
    if (e < 0) { const p = f.at(u(3.35), 0.02); k.b('glass').cylinder(p[0], F0 + 1.05, p[1], 0.11, 0.3, 10, col('#7db4dc')); }
  }
  { // towards the void: two serving windows over a long shelf, a pair of loudspeakers (4:52, 5:07)
    const f = edge(5, 6), u = (s: number): number => 3.1 - s; // (s → u: this face runs from north to south)
    for (const [s0, s1] of [[-2.75, 0.0], [0.72, 2.6]] as V2[]) { f.window(u(s1), u(s0), F0 + 1.14, F0 + 2.42, { w: 0.92, transom: F0 + 1.55, d: 0.08, c: col('#3c4642') }); for (let q = 0; q < 2; q++) { const v = u((s0 + s1) / 2) + (q - 0.5) * 0.3; if (q) { f.soft('dark', v - 0.3, v - 0.02, F0 + 2.78, F0 + 3.16, 0.1, 0.34, LEAF, 0.02); f.pipe(v - 0.16, F0 + 2.97, 0, v - 0.16, F0 + 2.97, 0.12, 0.025, INK); f.box('metal', v - 0.34, v + 0.02, F0 + 2.95, F0 + 2.99, 0.08, 0.13, INK); } } }
    f.soft('polished', 0.45, f.len - 0.3, F0 + 1.02, F0 + 1.065, 0, 0.3, col('#23272a'), 0.01); for (const q of [0.8, 2.2, 3.6, 5.0]) f.box('metal', q - 0.015, q + 0.015, F0 + 0.84, F0 + 1.02, 0, 0.24, INK);
    f.ribbon(0.45, f.len - 0.45, RY0, RY1, 1.35); f.skirt([], F0);
  }
  // ---- ceiling lights of the lobby
  for (const s of [-5.2, -2.6, 0, 2.6, 5.2]) k.flight(s, U1 - 0.03, 3.1, 1.2, 0.6);
  void BAND; void CEIL; void GLASS; void NAVY_D; void R; void WHITE;
}
/** Maroon felt board in an aluminium frame, with or without sheets. */
function pin(f: Face, u: number, y: number, w: number, h: number, uv: UV | null): void {
  f.soft('metal', u - w / 2 - 0.03, u + w / 2 + 0.03, y - h / 2 - 0.03, y + h / 2 + 0.03, 0, 0.02, STEEL, 0.006); f.box('plaster', u - w / 2, u + w / 2, y - h / 2, y + h / 2, 0.02, 0.024, col('#6a1a2c')); if (uv) f.sign(uv, u, y + 0.02, w * 0.78, h * 0.72, 0.028);
}
/** Three-cornered roof light (4:37): a bright pane, white ribs below the ceiling that fold down from it to the corners of the room. */
function skyTriangle(m: Mrd, q: V2[], y: number): void {
  const P = q.map((p) => F.at(p[0], p[1])), g = m.view, i = P.map((p) => g.vert(p[0], y, p[1], 0, -1, 0, 0.5, 0.97)), b = m.k.b('plaster'); g.tri(i[0], i[1], i[2]); g.tri(i[0], i[2], i[1]);
  const c = [(P[0][0] + P[1][0] + P[2][0]) / 3, (P[0][1] + P[1][1] + P[2][1]) / 3], out = (k: number): V2[] => P.map((p) => [c[0] + (p[0] - c[0]) * k, c[1] + (p[1] - c[1]) * k]), A = out(1.02), B = out(1.5), D = out(1.62), pt = (p: number[], h: number): P3 => [p[0], h, p[1]];
  for (let a = 0; a < 3; a++) {
    const e = (a + 1) % 3, s: [V2[], number, V2[], number][] = [[A, y - 0.004, B, y - 0.26], [B, y - 0.26, D, y - 0.26], [D, y - 0.26, D, y + 0.03]];
    for (const [U, h0, V, h1] of s) { const p = [pt(U[a], h0), pt(U[e], h0), pt(V[e], h1), pt(V[a], h1)] as P3[], x = P[e][0] - P[a][0], z = P[e][1] - P[a][1], l = Math.hypot(x, z), n2 = [-z / l, x / l], o = (n2[0] * (P[a][0] - c[0]) + n2[1] * (P[a][1] - c[1])) > 0 ? 1 : -1, w = U === V ? [n2[0] * o, 0, n2[1] * o] : h0 === h1 ? [0, -1, 0] : [-n2[0] * o * 0.35, -0.94, -n2[1] * o * 0.35]; quad3(b, p, w as P3, WHITE); }
  }
}
