import { col, type WorldKit } from '../kit';
import { driveFootpathZ, GJB_EAST, GJB_OPERA, gjbcEastX, operaAt, type V2 } from '../layout';
import type { Opening } from '../openings';
import { coated } from '../surfaces/detail';
import { curtain, dist, FACE, lid, RIBBON, skin, slots, type Rhythm } from './faceKit';

/**
 * The volumes over GJB's east colonnade, from the 2026 walk (gjbx_cFQAKKwyeWY 0:34…0:47), an older lawn walk (gjb_tour 1:06
 * and 1:12) and the satellite roofs. Above the beam runs a dark recess full of condensers. On the north half a slate box
 * with a ribbon window turns the corner over the drive-through; a white ribbon-window storey is pushed south off its top
 * and floats over a roof terrace. South of that stands a much taller block: a white frame round three storeys of glass, a
 * dark set-back ribbon storey, and a windowless white top with two grey slots whose north end is all glass.
 */
const G = GJB_EAST;
const E = gjbcEastX;
const P = (z: number, o: number): V2 => [E(z) + o, z];
const { WHITE, SLATE, SLATE_DK, GLASS_DK, PANEL_DK, ROOF } = FACE;
/** Curtain wall of the south block: pairs and triples of glass between narrow dark fins. */
const CURTAIN: Rhythm = [['g', 1.25], ['g', 1.25], ['p', 0.75], ['g', 1.3], ['g', 1.3], ['p', 0.75], ['g', 1.2], ['g', 1.2], ['g', 1.2], ['p', 0.75], ['g', 1.3], ['p', 0.75], ['g', 1.25], ['g', 1.25], ['g', 1.25]];

export function buildEastVolumes(kit: WorldKit): void {
  northBlock(kit);
  southBlock(kit);
}

/** Row of condensers on the deck behind the beam, irregular gaps. */
function condensers(kit: WorldKit, z0: number, z1: number, o: number, y: number): void {
  const n = Math.floor((z1 - z0) / 1.5);
  for (let i = 0; i < n; i++) {
    if ((i * 7 + Math.round(-z0)) % 5 < 2) continue;
    const z = z0 + (i + 0.5) * 1.5, x = E(z) + o;
    kit.box('metal', x, y + 0.42, z, 0.34, 0.72, 0.85, 0, col('#6c6f6f'));
    kit.box('dark', x + 0.175, y + 0.42, z - 0.08, 0.01, 0.54, 0.54, 0, col('#26292b'));
  }
}

function railing(kit: WorldKit, z0: number, z1: number, o: number, y: number): void {
  const n = Math.round((z1 - z0) / 1.6), c = col('#c3c5c5');
  for (let i = 0; i <= n; i++) { const p = P(z0 + ((z1 - z0) * i) / n, o); kit.box('metal', p[0], y + 0.52, p[1], 0.05, 1.04, 0.05, 0, c); }
  for (const h of [0.2, 0.4, 0.6, 0.8, 1.04]) kit.segBox('metal', P(z1, o), P(z0, o), y + h - 0.018, y + h + 0.018, 0.035, c);
}

/** The two-storey stack over the north half: slate box round the corner, white storey sliding south off it. */
function northBlock(kit: WorldKit): void {
  const { pierN, beam1 } = G;
  const N = driveFootpathZ, xw = 59, c = kit.collision;
  const y0 = 16.1, y1 = 20.9, oB = 1.3, zB = -80.9, xe = E(pierN) + oB; // slate box
  // dark recess with condensers under both boxes
  const rz = pierN + 2.6;
  skin(kit, 'clad', P(zB, -2.2), P(rz, -2.2), beam1 - 0.02, y0 + 0.1, 0.3, [], SLATE_DK);
  skin(kit, 'clad', P(rz, -2.2), [xw, N(xw) + 2.6], beam1 - 0.02, y0 + 0.1, 0.3, [], SLATE_DK);
  kit.buf('concrete', 72, -100).flatPoly([[xw, N(xw)], [xe, N(xe)], P(zB, -2), [xw, zB]], beam1 - 0.03, ROOF, 2);
  condensers(kit, pierN + 4, zB, -1.1, beam1);
  // slate box: east and north faces with a long ribbon window each
  const eA = P(zB, oB), eB: V2 = [xe, N(xe)], nB: V2 = [xw, N(xw)];
  const op = { s0: 1.1, s1: dist(eA, eB) - 1.0, y0: y0 + 0.85, y1: y1 - 1.0 }, on = { s0: 1.0, s1: dist(eB, nB) - 1.4, y0: op.y0, y1: op.y1 };
  skin(kit, 'clad', eA, eB, y0, y1, 0.5, [op], SLATE); curtain(kit, eA, eB, op, 0.38, RIBBON);
  skin(kit, 'clad', eB, nB, y0, y1, 0.5, [on], SLATE); curtain(kit, eB, nB, on, 0.38, RIBBON);
  skin(kit, 'clad', [xw, zB], eA, y0, y1, 0.4, [], SLATE);
  const box: V2[] = [nB, eB, eA, [xw, zB]];
  kit.buf('clad', 72, -100).flatPoly(box, y0, col('#3a4049'), 2, true);
  // white storey: from the second bay to well past the slate box; its south end floats over a roof terrace
  const wN = -104.4, wS = -68.6, oW = 1.0, w0 = 18.8, w1 = 26.1, a = P(wS, oW), b = P(wN, oW);
  const win = { s0: 1.5, s1: dist(a, b) - 1.2, y0: 21.35, y1: 24.0 };
  skin(kit, 'clad', a, b, y1, w1, 0.5, [win], WHITE); curtain(kit, a, b, win, 0.36, RIBBON);
  skin(kit, 'clad', a, P(zB, oW), w0, y1, 0.5, [], WHITE); // (its lower part only shows south of the slate box)
  skin(kit, 'clad', [xw, wS], a, w0, w1, 0.4, [], WHITE);
  skin(kit, 'clad', b, [xw, wN], y1, w1, 0.4, [], WHITE);
  kit.buf('clad', 72, -76).flatPoly([[xw, zB - 0.5], P(zB - 0.5, oW), a, [xw, wS]], w0, col('#c9c6bf'), 2, true);
  kit.buf('concrete', 72, -88).flatPoly([[xw, wN], b, a, [xw, wS]], w1 - 0.9, ROOF, 2);
  // low white parapet on the slate box north of it
  const pA = P(wN, oB - 0.1), pB: V2 = [xe - 0.1, N(xe) + 0.1], pC: V2 = [xw, N(xw) + 0.1];
  skin(kit, 'clad', pA, pB, y1, y1 + 1.1, 0.3, [], WHITE);
  skin(kit, 'clad', pB, pC, y1, y1 + 1.1, 0.3, [], WHITE);
  kit.buf('concrete', 72, -110).flatPoly([nB, eB, P(wN, oB), [xw, wN]], y1 + 0.02, ROOF, 2);
  lid(kit, [[a, b, w1], [b, [xw, wN], w1], [[xw, wS], a, w1], [pA, pB, y1 + 1.1], [pB, pC, y1 + 1.1], [P(zB, oB), P(wN, oB), y1]]);
  // plant room with a dark glazed lid
  kit.box('clad', 71, w1 + 0.6, -91, 7.4, 3.2, 14.5, 0, col('#d9d6cf'));
  kit.box('glass', 71.4, w1 + 2.22, -90, 5.2, 0.06, 10, 0, GLASS_DK);
  // the roof terrace under the floating end: slate back wall, one white pier, steel railing, condensers
  const tS = -62.4;
  skin(kit, 'clad', P(tS, -7.5), P(zB, -7.5), beam1, w0, 0.3, [], SLATE_DK);
  skin(kit, 'clad', [xw, zB + 0.2], P(zB + 0.2, -2.2), beam1, y0, 0.3, [], SLATE_DK);
  kit.box('clad', E(-75.4) + 0.2, (beam1 + w0) / 2, -75.4, 0.75, w0 - beam1, 0.75, 0, WHITE);
  railing(kit, zB, tS, 0.55, beam1 + 0.05);
  condensers(kit, -73.5, -64, -3.4, beam1);
  // link to the south block, set back, with one small ribbon window
  const lA = P(tS, -1.7), lB = P(wS, -1.7), lo = { s0: 1.4, s1: dist(lA, lB) - 0.9, y0: 20.6, y1: 21.9 };
  skin(kit, 'clad', lA, lB, 17.6, 24.7, 0.4, [lo], WHITE); curtain(kit, lA, lB, lo, 0.3, [['g', 0.9]]);
  const link: V2[] = [[xw, wS], lB, lA, [xw, tS]];
  kit.buf('clad', 75, -65).flatPoly(link, 17.6, col('#8f8f8c'), 2, true);
  kit.buf('concrete', 75, -65).flatPoly(link, 24.6, ROOF, 2);
  c.addPolygon(box, y1 + 1 - y0, 'concrete', 'bld:gjb_ne', y0);
  c.addPolygon([[xw, wN], b, a, [xw, wS]], w1 - w0, 'concrete', 'bld:gjb_ne', w0);
}

/** The tall south block: white-framed curtain wall, dark ribbon storey, windowless white top. */
function southBlock(kit: WorldKit): void {
  const { beam1, end } = G;
  const c = kit.collision, xw = 59, zN = -62.4, zS = end + 0.2;
  skin(kit, 'clad', P(zS, -1.9), P(zN, -1.9), beam1 - 0.02, 16.3, 0.3, [], SLATE_DK); // recess over the colonnade
  condensers(kit, zN + 2, 2, -0.9, beam1);
  // white frame, three storeys of glass
  const y0 = 16.2, y1 = 27.8, oF = 1.3, a = P(zS, oF), b = P(zN, oF);
  const op = { s0: 1.1, s1: dist(a, b) - 1.15, y0: y0 + 1.0, y1: y1 - 1.15 }, fh = (op.y1 - op.y0) / 3;
  skin(kit, 'clad', a, b, y0, y1, 0.7, [op], WHITE);
  curtain(kit, a, b, op, 0.55, CURTAIN, [0.62, 1, 1.62, 2, 2.62].map((f) => op.y0 + fh * f), { panel: PANEL_DK, deep: 0.12 });
  skin(kit, 'clad', b, [xw, zN], y0, y1, 0.5, [], WHITE);
  const box: V2[] = [[xw, zN], b, a, [xw, zS]];
  // (south of z −10 the Opera House's block stands against it as far as x 72: nothing of this one is drawn inside that, its stairs go up there)
  const sA: V2 = [72, zS], open: V2[] = [[xw, zN], b, a, sA, [72, -10], [xw, -10]];
  kit.buf('clad', 75, -20).flatPoly(open, y0, col('#c9c6bf'), 3, true);
  kit.buf('concrete', 75, -20).flatPoly(open, y1, ROOF, 3);
  const sOps = slots(sA, a, y0, y1, 2, 4); // south end: white wall with a stack of dark slots
  skin(kit, 'clad', sA, a, y0, y1, 0.5, sOps, WHITE);
  for (const s of sOps) curtain(kit, sA, a, s, 0.3, [['g', 1.4]], [], { glass: GLASS_DK });
  // dark ribbon storey, set back all round
  const r1 = 30.3, oR = -0.5, rA = P(zS - 1.6, oR), rB = P(zN + 1.6, oR), rN: V2 = [xw + 3, zN + 1.6], rS: V2 = [xw + 3, zS - 1.6];
  const rOps: Opening[] = [];
  for (let s = 1.6; s + 6.4 < dist(rA, rB); s += 8.2) rOps.push({ s0: s, s1: s + 6.2, y0: y1 + 0.55, y1: r1 - 0.35 });
  skin(kit, 'clad', rA, rB, y1, r1, 0.4, rOps, SLATE);
  for (const s of rOps) curtain(kit, rA, rB, s, 0.2, [['g', 1.03]], [], { deep: 0.08 });
  const rn = { s0: 2.2, s1: dist(rB, rN) - 2, y0: y1 + 0.55, y1: r1 - 0.35 };
  skin(kit, 'clad', rB, rN, y1, r1, 0.4, [rn], SLATE); curtain(kit, rB, rN, rn, 0.2, [['g', 1.03]]);
  skin(kit, 'clad', rN, rS, y1, r1, 0.4, [], SLATE);
  skin(kit, 'clad', rS, rA, y1, r1, 0.4, [], SLATE);
  for (const h of [0.55, 1.05]) kit.segBox('metal', P(zS - 0.4, oF - 0.35), P(zN + 0.4, oF - 0.35), y1 + h - 0.02, y1 + h + 0.02, 0.04, col('#5d646d'));
  // white top: two long grey slots, the north end all glass in a white frame, overhanging the ribbon storey
  const t0 = r1, t1 = 37.4, oT = 1.5, tN = zN - 1.4, tS = zS + 1.2, tA = P(tS, oT), tB = P(tN, oT), tW: V2 = [xw + 2, tN], tV: V2 = [xw + 2, tS];
  const tl = dist(tA, tB), tOps = [{ s0: 1.2, s1: tl - 2.4, y0: t0 + 1.4, y1: t0 + 2.45 }, { s0: 1.2, s1: tl - 2.2, y0: t0 + 3.75, y1: t0 + 4.8 }];
  skin(kit, 'clad', tA, tB, t0, t1, 0.6, tOps, WHITE);
  for (const o of tOps) kit.segBox('paint', P(tS - 1, oT - 0.34), P(tN + 2, oT - 0.34), o.y0, o.y1, 0.06, col('#8b8d8f'));
  const gl = { s0: 0.95, s1: dist(tB, tW) - 0.95, y0: t0 + 0.95, y1: t1 - 0.95 };
  skin(kit, 'clad', tB, tW, t0, t1, 0.6, [gl], WHITE);
  curtain(kit, tB, tW, gl, 0.45, [['g', 1.35]], [t0 + 3.5], { glass: coated(col('#7fa3ad')) });
  const ts = slots(tV, tA, t0, t1, 2, 4);
  skin(kit, 'clad', tV, tA, t0, t1, 0.6, ts, WHITE);
  for (const s of ts) curtain(kit, tV, tA, s, 0.3, [['g', 1.4]], [], { glass: GLASS_DK });
  const wo = [t0 + 1.2, t0 + 4.3].map((y) => ({ s0: 3, s1: tS - tN - 3, y0: y, y1: y + 1.7 })); // west side, over the Quad
  skin(kit, 'clad', tW, tV, t0, t1, 0.6, wo, WHITE);
  for (const o of wo) curtain(kit, tW, tV, o, 0.35, RIBBON);
  const tb: V2[] = [tW, tB, tA, tV];
  kit.buf('clad', 75, -20).flatPoly(tb, t0, col('#d5d2cb'), 3, true);
  kit.buf('concrete', 75, -20).flatPoly(tb, t1 - 0.8, ROOF, 3);
  lid(kit, [[tA, tB, t1], [tB, tW, t1], [tV, tA, t1], [tW, tV, t1]], 0.7);
  // roof plant (satellite): pale boxes, the middle one in two heights
  for (const [z0, z1, o0, o1, h] of [[-60.5, -52, -15, -3.2, 3], [-28, -21, -13, -3.6, 3], [-21, -14.4, -13, -1.8, 2.2], [-4, 7.5, -23, -15.5, 3]]) {
    const zc = (z0 + z1) / 2, x0 = E(zc) + o0, x1 = E(zc) + o1;
    kit.box('clad', (x0 + x1) / 2, t1 - 0.8 + h / 2, zc, x1 - x0, h, z1 - z0, 0, col('#d6d2c9'));
  }
  // solid, but for the corner the Opera House's east stair goes up in (operaFoyer.ts)
  { const x = operaAt(GJB_OPERA.side, 0)[0] + 0.1, za = operaAt(0, 2.0)[1], zb = Math.min(operaAt(0, 19.0)[1], Math.max(...box.map((p) => p[1]))), yt = GJB_OPERA.floor + 16.7, zs = box.map((p) => p[1]), z0 = Math.min(...zs), z1 = Math.max(...zs), xs = Math.min(...box.map((p) => p[0])), e = (z: number) => { const r = box.filter((p) => p[0] > xs + 5).sort((a, b) => a[1] - b[1]); return r[0][0] + ((r[1][0] - r[0][0]) * (z - r[0][1])) / (r[1][1] - r[0][1]); };
    for (const q of [[[xs, z0], [e(z0), z0], [e(za), za], [xs, za]], [[x, za], [e(za), za], [e(zb), zb], [x, zb]], [[xs, zb], [e(zb), zb], [e(z1), z1], [xs, z1]]] as V2[][]) if (q[3][1] - q[0][1] > 0.05) c.addPolygon(q, yt - y0, 'concrete', 'bld:gjb_mid', y0);
    c.addPolygon(box, y1 - yt, 'concrete', 'bld:gjb_mid', yt); }
  c.addPolygon(tb, t1 - y1, 'concrete', 'bld:gjb_mid', y1);
}
