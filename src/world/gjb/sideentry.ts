/**
 * GJB's SIDE ENTRANCE on PES University Rd, under the covered plaza (the owner: "a large side entrance … it comes at a height and
 * there's some plants and stuff in between that and road"; layout GJB_G.side): four bays of black-framed glass over the full height of the
 * storey, set back between piers of pale granite, the two double doors and the pane between them broken in; in front of it a landing of dark
 * stone over the road's level, on its road side a low granite wall with a fence of dark upright slats and a planted bed with a low
 * retaining wall along the kerb; wide steps down to the road past the bed's east end, where the pavement ramps up to the landing too.
 * Source: 2025 tour 6:35–6:46 (from the landing: glass front, piers with a small lamp, the wall with the slats, the soffit of dark red-brown boards with thin lines of light,
 * the landing's open east end at the pavement, the planted strip in line with the wall). Assumed: the steps and the ramp, as the real
 * road falls along the front until the landing stands over it and ours is level; the letters over the doors.
 */
import * as THREE from 'three';
import { hash2 } from '../geom';
import { col, type WorldKit } from '../kit';
import { heliconiaRow, mixedBed } from '../landscape';
import { DRIVE_THROUGH, GJB_G, GJB_L1, kerbZ, plazaParapetZ, type V2 } from '../layout';
import type { SignUVs } from '../signs';
import { FACE, skin } from './faceKit';
import { graniteRoadWall } from './library';
import { segPoly, type GroupKit } from './util';

const E = GJB_G.side, Y = GJB_G.y, CLEAR = DRIVE_THROUGH.clear, TOP = GJB_L1 - 0.65;
const GRAN = col('#c9c7c1'), STONE = col('#55575a'), WALLG = col('#a9a7a2'), SLAT = col('#26312f'), BOARD = col('#4a2c26'), HEAD = 2.75;
/** Point x on the line `o` metres south of the kerb. */
const P = (x: number, o: number): V2 => [x, kerbZ(x, o)];
/** Strip between two such lines. */
const band = (x0: number, x1: number, o0: number, o1: number): V2[] => (x0 < 38 && x1 > 38 ? [P(x0, o0), P(38, o0), P(x1, o0), P(x1, o1), P(38, o1), P(x0, o1)] : [P(x0, o0), P(x1, o0), P(x1, o1), P(x0, o1)]);
/** The glass front's outer line, for the dark panes that stand in for the rooms from afar (gjb/ground.ts). */
export const SIDE_GLASS: [V2, V2] = [P(E.glass[0], E.oG + 0.1), P(E.glass[1], E.oG + 0.1)];

export function sideEntry(kit: WorldKit, signs: SignUVs): void {
  const c = kit.collision, [g0, g1] = E.glass;
  // road wall west and east of the entrance: granite with a strip of glass over it, piers (library.ts); windows to the corridor in the east
  graniteRoadWall(kit, P(E.west, E.oW), [20, plazaParapetZ(20)], TOP);
  const a = P(55, E.oE), b = P(E.east, E.oE), k = Math.hypot(a[0] - b[0], a[1] - b[1]) / (a[0] - b[0]);
  graniteRoadWall(kit, a, b, TOP, false, GJB_G.panes.map(([x0, x1, y0, y1]) => ({ s0: (a[0] - x1) * k, s1: (a[0] - x0) * k, y0, y1 })));
  skin(kit, 'clad', P(59, E.oE), a, 0, CLEAR + 0.05, 0.35, [], FACE.CREAM);
  c.addPolygon([P(E.east, E.oE), P(59, E.oE), P(59, E.oE + 0.35), P(E.east, E.oE + 0.35)], TOP, 'concrete', 'wall'); c.addPolygon([[20, kerbZ(20, E.oW)], P(E.west, E.oW), P(E.west, E.oW + 0.3), [20, kerbZ(20, E.oW + 0.3)]], TOP, 'concrete', 'wall');
  // piers at both sides of the glass, joints between their slabs, a small lamp on each
  for (const [x0, x1, o0] of [[E.west - 0.25, g0, E.oW], [g1, E.east + 0.25, E.oE]]) {
    const o1 = E.oG + 0.3, q = band(x0, x1, o0, o1), zm = kerbZ((x0 + x1) / 2, (o0 + o1) / 2);
    c.addPolygon(q, CLEAR, 'concrete', 'wall');
    for (let i = 0; i < 4; i++) kit.segBox('flamed', q[i], q[(i + 1) % 4], 0, CLEAR, 0.04, GRAN, -0.02, 0.02, 1);
    for (const y of [1.55, 3.3]) for (let i = 0; i < 4; i++) kit.segBox('dark', q[i], q[(i + 1) % 4], y, y + 0.012, 0.01, col('#6f6d69'), 0, 0.004);
    const f: V2 = P((x0 + x1) / 2, o0 - 0.05); kit.box('metal', f[0], 2.35, f[1], 0.16, 0.3, 0.12, 0, col('#2a2d30')); kit.box('emissive', f[0], 2.28, f[1] - 0.065, 0.1, 0.14, 0.012, 0, col('#ffe9c4')); void zm;
  }
  // soffit between the road deck and the glass: dark red-brown boards, thin lines of light
  const S: V2[] = [[E.west - 0.3, plazaParapetZ(E.west - 0.3) - 0.1], [38, plazaParapetZ(38) - 0.1], [55, plazaParapetZ(55) - 0.1], P(59, E.oE + 0.1), P(55, E.oE + 0.1), P(E.east, E.oE + 0.1), P(E.east, E.oG + 0.25), P(38, E.oG + 0.25), P(E.west - 0.3, E.oG + 0.25)];
  kit.buf('stone', 42, kerbZ(42)).flatPoly(S, CLEAR - 0.012, BOARD, 2, true);
  for (let o = 1.75; o < E.oG; o += 0.42) kit.segBox('dark', P(g0 - 0.5, o), P(g1 + 0.5, o), CLEAR - 0.02, CLEAR - 0.012, 0.018, col('#1d1210'));
  for (const o of [2.0, 2.9]) for (const [x0, x1] of [[35, 38.6], [39.2, 42.8], [43.4, 46.2]]) kit.segBox('emissive', P(x0, o), P(x1, o), CLEAR - 0.035, CLEAR - 0.015, 0.04, col('#ffffff'));
  for (const x of [37.5, 43.5]) { const p = P(x, 2.3); kit.lampPoints.push(new THREE.Vector3(p[0], CLEAR - 0.5, p[1])); }
  landing(kit);
  front(kit, signs);
}

// ------------------------------------------------------------------------------------------------ landing, bed, steps
function landing(kit: WorldKit): void {
  const c = kit.collision, [s0, s1] = E.steps, [r0, r1] = E.ramp, xw = E.west + 0.05, o0 = E.edge, oz = kerbZ(40, 2);
  const slab = band(xw, s1, o0, E.oG + 0.2);
  c.addPolygon(slab, Y, 'concrete', 'floor'); kit.buf('granite', 40, oz).flatPoly(slab, Y + 0.004, STONE, 1);
  for (let x = Math.ceil(xw / 1.2) * 1.2; x < s1; x += 1.2) kit.segBox('dark', P(x, o0 + 0.01), P(x + 0.0001, E.oG), Y + 0.004, Y + 0.008, 0.014, col('#3a3c3e'));
  // steps down to the road past the bed, pale nosings
  kit.segBox('granite', P(s0, o0 - 0.02), P(s1, o0 - 0.02), 0, Y, 0.05, STONE, 0, 0, 0.5); kit.segBox('granite', P(s0, o0 + 0.05), P(s1, o0 + 0.05), Y, Y + 0.008, 0.06, FACE.NOSE);
  const step = band(s0, s1, o0 - 0.42, o0); c.addPolygon(step, Y / 2, 'concrete', 'step'); kit.segBox('granite', P(s0, o0 - 0.21), P(s1, o0 - 0.21), 0, Y / 2, 0.42, STONE, 0, 0, 0.5); kit.segBox('granite', P(s0, o0 - 0.38), P(s1, o0 - 0.38), Y / 2, Y / 2 + 0.008, 0.06, FACE.NOSE);
  // the pavement comes up to the landing from the east, a drain grate across its foot
  const ramp = band(r0, r1, E.bed, E.oE - 0.02), B = kit.buf('granite', 48.5, kerbZ(48.5, 1)), up = (x: number) => Y * (1 - (x - r0) / (r1 - r0));
  const ids = [[r0, E.oE], [r1, E.oE], [r1, E.bed], [r0, E.bed]].map(([x, o]) => { const p = P(x, o); return B.vert(p[0], up(x) + 0.006, p[1], 0, 1, 0, x, p[1], col('#8a8a87')); }); B.quad(ids[0], ids[1], ids[2], ids[3]);
  c.addRamp(ramp, [r1, kerbZ(r1, 1)], [r0, kerbZ(r1, 1)], 0, Y, 'concrete', 'ramp');
  { const p = P(r0, E.bed), q = P(r1, E.bed), W = kit.buf('granite', p[0], p[1]), v = (x: number, y: number, z: number) => W.vert(x, y, z, 0, 0, -1, x, y, col('#77787a')), t = [v(p[0], 0, p[1]), v(p[0], Y + 0.006, p[1]), v(q[0], 0.006, q[1])]; W.tri(t[0], t[1], t[2]); }
  c.addPolygon(band(s1 - 0.02, r0 + 0.02, E.bed, o0), Y, 'concrete', 'floor'); kit.segBox('granite', P(s1, E.bed), P(s1, o0), 0, Y, 0.04, STONE, 0, 0, 0.5);
  for (let i = 0; i < 9; i++) { const o = E.bed + 0.12 + i * 0.24; if (o < E.oE - 0.1) kit.segBox('metal', P(r1 - 0.24, o), P(r1 - 0.06, o), 0.012, 0.018, 0.14, col('#3b3e40')); }
  // low wall on the landing's road side, slats on it, its west end falling away
  const w0 = E.west + 0.1, w1 = s0, top = Y + 0.47, TW = 0.24, ow = o0 - TW / 2;
  c.addPolygon(band(w0, w1, o0 - TW, o0), top + 0.5, 'concrete', 'parapet');
  for (const [x0, x1] of [[w0, 38], [38, w1]]) { kit.segBox('granite', P(x0, ow), P(x1, ow), 0, top, TW, WALLG, 0, 0, 0.5); kit.segBox('polished', P(x0, ow), P(x1, ow), top, top + 0.05, TW + 0.06, col('#6f706e'), 0, 0.02, 0.5); }
  const F = kit.buf('metal', 38, oz);
  for (let x = w0 + 0.2; x < w1 - 0.05; x += 0.135) { const p = P(x, ow), h = top + 0.5 - 0.02 * hash2(x, 3); F.box(p[0], (top + 0.03 + h) / 2, p[1], 0.07, h - top - 0.03, 0.03, 0.16, SLAT); }
  for (const y of [top + 0.13, top + 0.42]) for (const [x0, x1] of [[w0 + 0.12, 38], [38, w1 - 0.04]]) kit.segBox('metal', P(x0, ow + 0.035), P(x1, ow + 0.035), y, y + 0.045, 0.03, SLAT);
  // planted bed along the kerb behind a low retaining wall
  const bw = 0.16, hb = 0.42, soil = band(w0, w1 - bw, E.bed + bw, o0 - TW);
  for (const [x0, x1] of [[w0, 38], [38, w1]]) kit.segBox('granite', P(x0, E.bed + bw / 2), P(x1, E.bed + bw / 2), 0, hb + 0.06, bw, col('#8f8d88'), 0, 0, 0.5);
  for (const x of [w0 + bw / 2, w1 - bw / 2]) kit.segBox('granite', P(x, E.bed), P(x + 0.0001, o0 - TW), 0, hb + 0.06, bw, col('#8f8d88'), 0, 0, 0.5);
  kit.buf('dark', 38, oz).flatPoly(soil, hb, col('#33291f'), 1); mixedBed(kit, soil, hb, 23, 1.0, 0.3); heliconiaRow(kit, P(w0 + 0.5, o0 - TW - 0.2), P(w1 - 0.5, o0 - TW - 0.2), hb + 0.004, 0.34, 0.85);
  c.addPolygon(band(w0, w1, E.bed, o0 - TW), 0.95, 'concrete', 'planter');
}

// ------------------------------------------------------------------------------------------------ the glass front
function front(kit: WorldKit, signs: SignUVs): void {
  const c = kit.collision, [g0, g1] = E.glass, D = E.doors, o = E.oG + 0.1, FR = FACE.FRAME;
  const post = (x: number, y1: number, w = 0.1, d = 0.16) => { const p = P(x, o); kit.box('metal', p[0], (Y + y1) / 2, p[1], w, y1 - Y, d, 0.15, FR); };
  for (const x of [g0 + 0.06, 36.2, D[0], D[3], g1 - 0.06]) post(x, CLEAR, x === D[0] || x === D[3] ? 0.14 : 0.1);
  for (const x of [D[1], D[2]]) post(x, HEAD);
  { const p = P(41, o); kit.box('metal', p[0], (HEAD + CLEAR) / 2, p[1], 0.1, CLEAR - HEAD, 0.16, 0.15, FR); } // (under it the broken pane is a way through)
  for (const [y, h] of [[HEAD, 0.09], [HEAD + 0.72, 0.07], [CLEAR - 0.07, 0.07], [Y, 0.05]]) for (const [x0, x1] of y === Y ? [[g0, D[0]], [D[3], g1]] : [[g0, 38], [38, g1]]) kit.segBox('metal', P(x0, o), P(x1, o), y, y + h, 0.14, FR);
  c.addPolygon(segPoly(P(g0, o), P(D[0], o), 0.16), CLEAR, 'metal', 'glazing'); c.addPolygon(segPoly(P(D[3], o), P(g1, o), 0.16), CLEAR, 'metal', 'glazing'); c.addPolygon(segPoly(P(D[0], o), P(D[3], o), 0.16), CLEAR - HEAD, 'metal', 'glazing', HEAD);
  for (const x of [D[1], D[2]]) { const p = P(x, o); c.addPolygon([[p[0] - 0.05, p[1] - 0.08], [p[0] + 0.05, p[1] - 0.08], [p[0] + 0.05, p[1] + 0.08], [p[0] - 0.05, p[1] + 0.08]], HEAD, 'metal', 'glazing'); }
  for (const [x0, x1] of [[g0 - 0.1, 38], [38, g1 + 0.1]]) kit.segBox('granite', P(x0, o + 0.1), P(x1, o + 0.1), CLEAR - 0.07, GJB_L1 - GJB_G.slab + 0.02, 0.12, GRAN, 0, 0, 1); // (closes the edge of the ceiling inside)
  // the name over the doors, in steel letters on the dark band of the transom
  kit.segBox('metal', P(D[0] - 0.9, o - 0.1), P(D[3] + 0.9, o - 0.1), HEAD + 0.06, HEAD + 0.74, 0.06, col('#1b1e21'));
  const m = P(41, o - 0.14), q = P(46, o - 0.14), L = Math.hypot(q[0] - m[0], q[1] - m[1]); kit.signQuad(signs.gjbSide, m[0], HEAD + 0.4, m[1], 7.5, 0.6, (q[1] - m[1]) / L, -(q[0] - m[0]) / L, true);
}

/** Clear panes, open and broken leaves of the front: they belong to the rooms behind it. */
export function sideEntryGlass(g: GroupKit): void {
  const [g0, g1] = E.glass, D = E.doors, o = E.oG + 0.1, pane = (x0: number, x1: number, y0: number, y1: number, d = 0) => g.pane(P(x0, o + d), P(x1, o + d), y0, y1);
  for (const [x0, x1] of [[g0, D[0]], [D[3], g1]]) pane(x0, x1, Y, HEAD);
  pane(g0, g1, HEAD + 0.75, CLEAR - 0.05);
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
