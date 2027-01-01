/**
 * GJB's SIDE ENTRANCE on PES University Rd, under the covered plaza (the owner: "a large side entrance … it comes at a height and
 * there's some plants and stuff in between that and road"; one full floor under the lobby; layout GJB_G.side), where the road is at the bottom of its fall (ROAD_DIP): a row of black-framed
 * glass doors with smooth slate panels over it up to the soffit, set back between piers of pale granite slabs, the two double doors and the pane between them broken in; in front of
 * it a landing of dark stone half a metre over the road, on its road side a low granite wall with a fence of dark upright slats and a planted
 * bed along the kerb; steps down to the road past the bed's east end; further east the pavement comes down to the landing's level.
 * In the walls beside it the tall windows over the planters of the two stairs, their sills rising with the steps (gjb/admission.ts, gjb/nelobby.ts).
 * Source: 2025 tour 6:31–6:46 (the door row and the slate panel from both sides, piers with a small lamp, the wall with the slats, one soffit of red-brown boards with pale
 * metal joints over landing and road, the landing's open east end at the pavement, the kerb tilting up to the east, the planted strip). Assumed: the steps; the letters over the doors.
 */
import * as THREE from 'three';
import { hash2 } from '../geom';
import { col, type WorldKit } from '../kit';
import { heliconiaRow, mixedBed } from '../landscape';
import { DRIVE_THROUGH, GJB_G, GJB_L1, kerbZ, plazaParapetZ, ROAD_DECK, roadDipY, type V2 } from '../layout';
import { placed } from '../raise';
import type { SignUVs } from '../signs';
import type { Opening } from '../openings';
import { dist, FACE, skin } from './faceKit';
import { segPoly, type GroupKit } from './util';

const E = GJB_G.side, Y = GJB_G.y, CLEAR = ROAD_DECK.clear, FOOT = roadDipY(40) - 0.35, TOP = GJB_L1 - 0.65;
const GRAN = col('#c9c7c1'), STONE = col('#55575a'), WALLG = col('#a9a7a2'), SLAT = col('#26312f'), PANEL = col('#5b626c'), JOINT = col('#6f6d69'), HEAD = Y + 2.6;
/** The soffit's red-brown boards and the metal strips between them (also under the road deck, gjb/roaddeck.ts). */
export const SOFFIT_BOARD = col('#6a3a2f'), SOFFIT_STRIP = col('#a8a6a2');
/** Point x on the line `o` metres south of the kerb. */
const P = (x: number, o: number): V2 => [x, kerbZ(x, o)];
/** Strip between two such lines. */
const band = (x0: number, x1: number, o0: number, o1: number): V2[] => (x0 < 38 && x1 > 38 ? [P(x0, o0), P(38, o0), P(x1, o0), P(x1, o1), P(38, o1), P(x0, o1)] : [P(x0, o0), P(x1, o0), P(x1, o1), P(x0, o1)]);
type Pane = [V2, V2, number, number];
/** The glass seen from the road, for the dark panes that stand in for the rooms from afar (gjb/ground.ts): the front, the windows beside the stairs. */
export const SIDE_GLASS: Pane[] = [[P(E.glass[0], E.oG + 0.1), P(E.glass[1], E.oG + 0.1), Y, HEAD], ...GJB_G.panesW.map(([a, b, y0, y1]): Pane => [P(a, E.oW + 0.16), P(b, E.oW + 0.16), y0, y1]), ...GJB_G.panes.map(([a, b, y0, y1]): Pane => [P(a, E.oE + 0.16), P(b, E.oE + 0.16), y0, y1])];

export function sideEntry(kit: WorldKit, signs: SignUVs): void {
  placed(() => {
    roadWallPart(kit, E.west - 0.25, 20, E.oW, GJB_G.panesW);
    roadWallPart(kit, 55, E.east + 0.25, E.oE, GJB_G.panes.filter((p) => p[1] < 55)); roadWallPart(kit, 59, 55, E.oE, GJB_G.panes.filter((p) => p[1] > 55));
    piers(kit); landing(kit); front(kit, signs);
  });
}

// ------------------------------------------------------------------------------------------------ the walls beside it
/** Flamed granite slabs from the foot of the road up to the deck's soffit (in the drive-through: its soffit), the windows in them; x from east to west. */
function roadWallPart(kit: WorldKit, xa: number, xb: number, o: number, panes: readonly [number, number, number, number][]): void {
  const c = kit.collision, a = P(xa, o), b = P(xb, o), L = dist(a, b), s = (x: number) => ((xa - x) / (xa - xb)) * L, at = (q: number, k: number): V2 => [a[0] + ((b[0] - a[0]) * q) / L + ((a[1] - b[1]) * k) / L, a[1] + ((b[1] - a[1]) * q) / L + ((b[0] - a[0]) * k) / L], top = xa > 55.5 ? DRIVE_THROUGH.clear + 0.05 : CLEAR + 0.05;
  const ops: Opening[] = panes.map(([x0, x1, y0, y1]) => ({ s0: s(x1), s1: s(x0), y0, y1 })).sort((p, q) => p.s0 - q.s0);
  skin(kit, 'flamed', a, b, FOOT, top, 0.35, ops, GRAN);
  c.addPolygon([a, b, at(L, -0.35), at(0, -0.35)], TOP - FOOT, 'concrete', 'wall', FOOT);
  // frames, a pale sill, joints between the slabs (none across a window)
  for (const w of ops) {
    for (const q of [w.s0, w.s1]) kit.segBox('metal', at(q - 0.035, -0.15), at(q + 0.035, -0.15), w.y0, w.y1, 0.1, FACE.FRAME); for (const y of [w.y0 + 0.03, w.y1 - 0.03]) kit.segBox('metal', at(w.s0, -0.15), at(w.s1, -0.15), y - 0.03, y + 0.03, 0.1, FACE.FRAME);
    kit.segBox('polished', at(w.s0 - 0.05, -0.02), at(w.s1 + 0.05, -0.02), w.y0 - 0.06, w.y0, 0.16, FACE.NOSE);
  }
  const free = (q0: number, q1: number, y: number) => ops.filter((w) => y > w.y0 - 0.1 && y < w.y1 + 0.1).reduce<[number, number][]>((r, w) => r.flatMap(([p, q]): [number, number][] => [[p, Math.min(q, w.s0)], [Math.max(p, w.s1), q]]).filter(([p, q]) => q - p > 0.05), [[q0, q1]]);
  const rows = [-2.1, -0.95, 0.2, 1.35, 2.5, 3.65].filter((y) => y < top);
  rows.forEach((y, i) => {
    for (const [p, q] of free(0, L, y)) kit.segBox('dark', at(p, -0.001), at(q, -0.001), y, y + 0.011, 0.01, JOINT);
    const y0 = i ? rows[i - 1] : FOOT; for (let q = (i % 2 ? 0.9 : 1.8); q < L - 0.2; q += 1.8) if (!ops.some((w) => q > w.s0 - 0.04 && q < w.s1 + 0.04 && y > w.y0 && y0 < w.y1)) kit.segBox('dark', at(q, -0.001), at(q + 0.011, -0.001), y0, y, 0.01, JOINT);
  });
}

// ------------------------------------------------------------------------------------------------ piers at both sides of the glass
function piers(kit: WorldKit): void {
  const c = kit.collision, [g0, g1] = E.glass;
  for (const [x0, x1, o0] of [[E.west - 0.25, g0, E.oW], [g1, E.east + 0.25, E.oE]]) {
    const o1 = E.oG + 0.3, q = band(x0, x1, o0, o1);
    c.addPolygon(q, CLEAR - FOOT, 'concrete', 'wall', FOOT);
    for (let i = 0; i < 4; i++) kit.segBox('flamed', q[i], q[(i + 1) % 4], FOOT, CLEAR + 0.02, 0.04, GRAN, -0.02, 0.02, 1);
    for (const y of [-1.45, -0.3, 0.85, 2.0, 3.15]) for (let i = 0; i < 4; i++) kit.segBox('dark', q[i], q[(i + 1) % 4], y, y + 0.012, 0.01, JOINT, 0, 0.004);
    const f: V2 = P((x0 + x1) / 2, o0 - 0.05); kit.box('metal', f[0], Y + 2.35, f[1], 0.16, 0.3, 0.12, 0, col('#2a2d30')); kit.box('emissive', f[0], Y + 2.28, f[1] - 0.065, 0.1, 0.14, 0.012, 0, col('#ffe9c4'));
  }
  // the soffit goes on from the road deck's (gjb/roaddeck.ts) to the glass and the walls, with thin lines of light over the landing
  const zp = (x: number) => plazaParapetZ(x) - 0.1, S: V2[] = [[E.west - 0.3, zp(E.west - 0.3)], [38, zp(38)], [54.98, zp(54.98)], P(54.98, E.oE + 0.1), P(E.east, E.oE + 0.1), P(E.east, E.oG + 0.25), P(38, E.oG + 0.25), P(E.west - 0.3, E.oG + 0.25)];
  kit.buf('boards', 42, kerbZ(42)).flatPoly(S, CLEAR - 0.004, SOFFIT_BOARD, 1, true);
  for (let x = 35; x < 54.9; x += 3) kit.segBox('metal', P(x, 1.4), P(x + 0.0001, x < E.east ? E.oG + 0.1 : E.oE), CLEAR - 0.012, CLEAR - 0.003, 0.03, SOFFIT_STRIP);
  for (const [x0, x1] of [[35.2, 37.8], [38.2, 40.8], [41.2, 43.8], [44.2, 46.8]]) kit.segBox('emissive', P(x0, 2.35), P(x1, 2.35), CLEAR - 0.03, CLEAR - 0.006, 0.05, col('#ffffff'));
  for (const x of [37.5, 43.5]) { const p = P(x, 2.3); kit.lampPoints.push(new THREE.Vector3(p[0], CLEAR - 0.4, p[1])); }
}

// ------------------------------------------------------------------------------------------------ landing, bed, steps
function landing(kit: WorldKit): void {
  const c = kit.collision, [s0, s1] = E.steps, xw = E.west + 0.05, xe = E.flush, o0 = E.edge, oz = kerbZ(40, 2), B = kit.buf('granite', 40, oz), gy = roadDipY;
  const slab = [band(xw, E.east, o0, E.oG + 0.2), band(E.east, xe, o0, E.oE + 0.1)];
  for (const q of slab) { c.addPolygon(q, Y - FOOT, 'concrete', 'floor', FOOT); B.flatPoly(q, Y + 0.004, STONE, 1); }
  for (let x = Math.ceil(xw / 1.2) * 1.2; x < xe; x += 1.2) kit.segBox('dark', P(x, o0 + 0.01), P(x + 0.0001, x < E.east ? E.oG : E.oE), Y + 0.004, Y + 0.008, 0.014, col('#3a3c3e'));
  kit.segBox('dark', P(xw, 2.2), P(38, 2.2), Y + 0.004, Y + 0.008, 0.014, col('#3a3c3e')); kit.segBox('dark', P(38, 2.2), P(xe, 2.2), Y + 0.004, Y + 0.008, 0.014, col('#3a3c3e'));
  // steps down to the road past the bed, pale nosings; from there on the edge dies out in the pavement that comes down to it
  const n = 3, run = 0.36;
  for (let i = 0; i < n; i++) {
    const y = Y - ((Y - gy(40)) * i) / n, o = o0 - run * i; if (i) c.addPolygon(band(s0, s1, o, o + run), y - FOOT, 'concrete', 'step', FOOT);
    kit.segBox('granite', P(s0, o + run / 2), P(s1, o + run / 2), FOOT, y, run, STONE, 0, 0, 0.5); kit.segBox('granite', P(s0, o + 0.035), P(s1, o + 0.035), y, y + 0.007, 0.05, FACE.NOSE);
  }
  kit.segBox('granite', P(s1, o0 + 0.08), P(xe, o0 + 0.08), FOOT, Y + 0.008, 0.16, FACE.NOSE, 0, 0, 0.5); kit.segBox('granite', P(xe - 0.08, o0), P(xe - 0.0799, E.oE - 0.02), FOOT, Y + 0.008, 0.16, FACE.NOSE, 0, 0, 0.5);
  // low wall on the landing's road side, slats on it, its west end falling away
  const w0 = E.west + 0.1, w1 = s0, top = Y + 0.47, TW = 0.24, ow = o0 - TW / 2;
  c.addPolygon(band(w0, w1, o0 - TW, o0), top + 0.5 - FOOT, 'concrete', 'parapet', FOOT);
  for (const [x0, x1] of [[w0, 38], [38, w1]]) { kit.segBox('granite', P(x0, ow), P(x1, ow), FOOT, top, TW, WALLG, 0, 0, 0.5); kit.segBox('polished', P(x0, ow), P(x1, ow), top, top + 0.05, TW + 0.06, col('#6f706e'), 0, 0.02, 0.5); }
  const F = kit.buf('metal', 38, oz);
  for (let x = w0 + 0.2; x < w1 - 0.05; x += 0.135) { const p = P(x, ow), h = top + 0.5 - 0.02 * hash2(x, 3); F.box(p[0], (top + 0.03 + h) / 2, p[1], 0.07, h - top - 0.03, 0.03, 0.16, SLAT); }
  for (const y of [top + 0.13, top + 0.42]) for (const [x0, x1] of [[w0 + 0.12, 38], [38, w1 - 0.04]]) kit.segBox('metal', P(x0, ow + 0.035), P(x1, ow + 0.035), y, y + 0.045, 0.03, SLAT);
  // planted bed along the kerb behind a low retaining wall; its soil rises a little to the wall with the slats
  const bw = 0.16, hb = gy(40) + 0.42, soil = band(w0, w1 - bw, E.bed + bw, o0 - TW);
  for (const [x0, x1] of [[w0, 38], [38, w1]]) kit.segBox('granite', P(x0, E.bed + bw / 2), P(x1, E.bed + bw / 2), FOOT, hb + 0.06, bw, col('#8f8d88'), 0, 0, 0.5);
  for (const x of [w0 + bw / 2, w1 - bw / 2]) kit.segBox('granite', P(x, E.bed), P(x + 0.0001, o0 - TW), FOOT, hb + 0.06, bw, col('#8f8d88'), 0, 0, 0.5);
  kit.buf('dark', 38, oz).flatPoly(soil, hb, col('#33291f'), 1); mixedBed(kit, soil, hb, 23, 1.0, 0.3); heliconiaRow(kit, P(w0 + 0.5, o0 - TW - 0.2), P(w1 - 0.5, o0 - TW - 0.2), hb + 0.004, 0.34, 0.85);
  c.addPolygon(band(w0, w1, E.bed, o0 - TW), hb + 0.5 - FOOT, 'concrete', 'planter', FOOT);
}

// ------------------------------------------------------------------------------------------------ the door row
function front(kit: WorldKit, signs: SignUVs): void {
  const c = kit.collision, [g0, g1] = E.glass, D = E.doors, o = E.oG + 0.1, FR = FACE.FRAME, two: [number, number][] = [[g0, 38], [38, g1]];
  const post = (x: number, w = 0.09, d = 0.15) => { const p = P(x, o); kit.box('metal', p[0], (Y + HEAD) / 2, p[1], w, HEAD - Y, d, 0.15, FR); };
  for (const x of [g0 + 0.06, 35.6, 36.8, D[0], D[1], D[2], D[3], g1 - 0.06]) post(x, x === D[0] || x === D[3] ? 0.12 : 0.09);
  for (const [x0, x1] of two) kit.segBox('metal', P(x0, o), P(x1, o), HEAD - 0.04, HEAD + 0.1, 0.16, FR);
  for (const [x0, x1] of [[g0, D[0]], [D[3], g1]]) { kit.segBox('metal', P(x0, o), P(x1, o), Y, Y + 0.06, 0.13, FR); kit.segBox('metal', P(x0, o), P(x1, o), Y + 2.06, Y + 2.11, 0.11, FR); }
  const solid = (x0: number, x1: number, y0: number, y1: number) => c.addPolygon(segPoly(P(x0, o), P(x1, o), 0.16), y1 - y0, 'metal', 'glazing', y0);
  solid(g0, D[0], Y, TOP); solid(D[3], g1, Y, TOP); solid(D[0], D[3], HEAD, TOP);
  for (const x of [D[1], D[2]]) { const p = P(x, o); c.addPolygon([[p[0] - 0.05, p[1] - 0.08], [p[0] + 0.05, p[1] - 0.08], [p[0] + 0.05, p[1] + 0.08], [p[0] - 0.05, p[1] + 0.08]], HEAD - Y, 'metal', 'glazing', Y); }
  // slate panels over the doors up to the soffit, smooth, a shadow line between them and under the ceiling, seen from both sides
  const n = 5, xs = (i: number) => g0 + ((g1 - g0) * i) / n;
  for (let i = 0; i < n; i++) for (const [x0, x1] of xs(i) < 38 && xs(i + 1) > 38 ? [[xs(i), 38], [38, xs(i + 1)]] : [[xs(i), xs(i + 1)]]) kit.segBox('paint', P(x0, o), P(x1, o), HEAD + 0.11, CLEAR + 0.02, 0.12, PANEL);
  for (let i = 0; i <= n; i++) { const p = P(Math.min(Math.max(xs(i), g0 + 0.02), g1 - 0.02), o); kit.box('dark', p[0], (HEAD + 0.11 + CLEAR) / 2, p[1], 0.016, CLEAR - HEAD - 0.1, 0.126, 0.15, col('#2c3036')); }
  for (const [x0, x1] of two) kit.segBox('dark', P(x0, o), P(x1, o), CLEAR - 0.05, CLEAR + 0.01, 0.13, col('#22262b'));
  // the name over the doors in steel letters on the panels
  const m = P(41, o - 0.075), q = P(46, o - 0.075), L = Math.hypot(q[0] - m[0], q[1] - m[1]); kit.signQuad(signs.gjbSide, m[0], HEAD + 0.72, m[1], 8.4, 0.67, (q[1] - m[1]) / L, -(q[0] - m[0]) / L, true);
}

/** Clear panes, open and broken leaves of the front: they belong to the rooms behind it. */
export function sideEntryGlass(g: GroupKit): void {
  const [g0, g1] = E.glass, D = E.doors, o = E.oG + 0.1, pane = (x0: number, x1: number, y0: number, y1: number, d = 0) => g.pane(P(x0, o + d), P(x1, o + d), y0, y1);
  for (const [x0, x1] of [[g0, D[0]], [D[3], g1]]) pane(x0, x1, Y, HEAD);
  // door leaves: one pair pushed open inwards, of the other one leaf hangs, one lies on the floor in its glass
  const leaf = (x: number, s: number, ang: number, glass = true) => {
    const p = P(x, o + 0.06), w = 0.96, ux = s * Math.cos(ang), uz = Math.sin(ang), at = (u: number): V2 => [p[0] + ux * u, p[1] + uz * u], rot = Math.atan2(-uz, ux);
    for (const u of [0.04, w - 0.04]) { const q = at(u); g.box('metal', q[0], (Y + HEAD) / 2, q[1], 0.08, HEAD - Y - 0.06, 0.05, rot, FACE.DARK); }
    for (const y of [Y + 0.07, HEAD - 0.08]) { const q = at(w / 2); g.box('metal', q[0], y, q[1], w, 0.1, 0.05, rot, FACE.DARK); }
    for (const k of [0.05, -0.05]) { const q = at(w - 0.12); g.box('metal', q[0] + uz * k, Y + 1.05, q[1] - ux * k, 0.03, 0.55, 0.03, rot, col('#c3c6c9')); }
    if (glass) g.pane(at(0.08), at(w - 0.08), Y + 0.12, HEAD - 0.12);
  };
  leaf(D[0] + 0.1, 1, 1.42); leaf(D[1] - 0.1, -1, 1.3); leaf(D[3] - 0.1, -1, 1.36, false);
  // what is left of the pane between the doors, glass over the floor
  const B = g.b('glass'), SH = col('#a9c0c2'), tri = (p: [number, number, number][]) => { for (const f of [1, -1]) { const v = p.map((q) => B.vert(q[0], q[1], q[2], 0, 0, f, q[0], q[1], SH)); if (f > 0) B.tri(v[0], v[1], v[2]); else B.tri(v[0], v[2], v[1]); } };
  for (let i = 0; i < 13; i++) { const x = D[1] + 0.06 + i * 0.148, h = 0.06 + hash2(i, 5.2) * 0.3, a = P(x, o), b = P(x + 0.148, o); tri([[a[0], Y, a[1]], [b[0], Y, b[1]], [a[0] + 0.05 + hash2(i, 8) * 0.06, Y + h, a[1]]]); const t = 0.05 + hash2(i, 1.7) * 0.36; tri([[b[0], HEAD, b[1]], [a[0], HEAD, a[1]], [a[0] + 0.07, HEAD - t, a[1]]]); }
  const F = g.fb('glass');
  for (let i = 0; i < 46; i++) { const u = hash2(i, 2.1), v = hash2(i, 6.6), x = D[1] - 1.2 + u * 5, d = (v - 0.25) * 2.4, p = P(x, o + d), r = 0.03 + hash2(i, 9.1) * 0.08, a = i * 2.4; F.flatPoly([0, 1, 2].map((k): V2 => [p[0] + Math.cos(a + k * 2.1) * r * (0.6 + hash2(i, k)), p[1] + Math.sin(a + k * 2.1) * r]), Y + 0.036 + i * 0.0001, SH, 1); }
}
