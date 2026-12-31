import * as THREE from 'three';
import { BayWall, parapetFace, roofPiece, type ShellCtx, type Zone } from './bayfacade';
import { col, type DetailKey, type WorldKit } from './kit';
import { mixedBed, tuftSet } from './landscape';
import { GJB_L1, PIE, SOUTH, type V2 } from './layout';
import { quad3 } from './shapes';
import { acUnit } from './facadeDetail';
import type { SignUVs } from './signs';

/**
 * Pie R Cube: granite terrace in low steps between the food court and the boys' hostel, about 1.2 m over the lane. Source: March
 * 2024 walk (ZyeLAVjgiYk 20:16–20:50); plan and heights in layout.ts (PIE), all points here in its (u east, v north) frame.
 * Not shown by any picture: the flights in the two openings of the west wall and the third one at the north end, the store's
 * north, east and south faces. The green sheets close the terrace towards the hostel, as they did in 2024.
 */
const C = {
  pink: col('#b3a196'), pale: col('#a3a59c'), tread: col('#929b95'), upper: col('#a08d78'), riser: col('#54473f'), brown: col('#80695b'), brownDark: col('#5d4c43'), cope: col('#b3b4ae'), stone: col('#8f8378'), joint: col('#83776c'),
  render: col('#b7a283'), renderLow: col('#ae9a7e'), renderUp: col('#c0b59f'), zinc: col('#b3a98f'), zincDark: col('#9d947e'), renderDark: col('#8f8674'), white: col('#e8e6de'), soil: col('#4a3b2e'), slate: col('#45413b'), steel: col('#e4e5e1'), rust: col('#9a6a3c'), sail: col('#cfc3ab'), seam: col('#a8997f'),
  sheet: col('#6f9785'), sheetDark: col('#587c6b'), sheetN: col('#3c5636'), sheetNDark: col('#33482f'), tube: col('#4a4038'), metal: col('#8f9396'), dark: col('#1b1a19'), glass: col('#232a2d'), frame: col('#e3d7be'), block: col('#a4a29b'),
};
const Y = PIE.y, UV = PIE.uv, R = Math.atan2(0.049, 1), P = PIE.at;

export function buildPieRCube(ctx: ShellCtx, signs: SignUVs): void {
  const { kit } = ctx, K = kit.collision, H = (k: number) => { const s = Math.sin(k * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };
  const box = (k: DetailKey, u: number, v: number, y0: number, y1: number, du: number, dv: number, c: THREE.Color, turn = 0) => { const p = P(u, v); kit.box(k, p[0], (y0 + y1) / 2, p[1], du, y1 - y0, dv, R + turn, c, 0.5); };
  const poly = (q: V2[]): V2[] => q.map(([u, v]) => P(u, v));
  const solid = (u0: number, v0: number, u1: number, v1: number, y: number, tag = 'planter', base = 0) => K.addPolygon(poly([[u0, v0], [u1, v0], [u1, v1], [u0, v1]]), y - base, 'concrete', tag, base);
  const flat = (k: DetailKey, q: V2[], y: number, c: THREE.Color, uv = 0.5) => { const p = poly(q); kit.buf(k, p[0][0], p[0][1]).flatPoly(p, y, c, uv); };
  /** straight wall between two points with a stone on top */
  const wall = (a: V2, b: V2, y0: number, y1: number, t: number, c: THREE.Color, o: { cope?: number; key?: DetailKey; tag?: string; end?: number } = {}) => {
    const p = P(a[0], a[1]), q = P(b[0], b[1]), cope = o.cope ?? 0.06; kit.segBox(o.key ?? 'granite', p, q, y0, y1 - cope, t, c, 0, o.end ?? 0, 0.5);
    if (cope) kit.segBox('granite', p, q, y1 - cope, y1, t + 0.08, C.cope, 0, (o.end ?? 0) + 0.04, 0.5);
    K.addSegment(p, q, t, y1, 'concrete', o.tag ?? 'planter');
  };
  /** floor with its riser faces (drawn from the floor below) */
  const floor = (q: V2[], y: number, y0: number, c: THREE.Color, key: DetailKey = 'granite') => {
    flat(key, q, y, c); const p = poly(q); let a = 0; p.forEach((s, i) => { const e = p[(i + 1) % p.length]; a += s[0] * e[1] - e[0] * s[1]; }); const o = a > 0 ? p.slice().reverse() : p;
    o.forEach((s, i) => { const e = o[(i + 1) % o.length], g = kit.buf('granite', s[0], s[1]); g.wallQuad(s, e, y0, y - 0.04, C.riser, 0.5); g.wallQuad(s, e, y - 0.04, y, c.clone().multiplyScalar(0.8), 0.5); }); K.addPolygon(p, y, 'concrete', 'pie:floor');
  };

  // ---- floors
  {
    const p = poly(UV.base); flat('granite', UV.base, Y.base, C.pink); let a = 0; p.forEach((s, i) => { const e = p[(i + 1) % p.length]; a += s[0] * e[1] - e[0] * s[1]; }); const o = a > 0 ? p.slice().reverse() : p;
    o.forEach((s, i) => { const e = o[(i + 1) % o.length]; kit.buf('plaster', s[0], s[1]).wallQuad(s, e, 0, Y.base - 0.05, C.render, 0.5); kit.buf('granite', s[0], s[1]).wallQuad(s, e, Y.base - 0.05, Y.base, C.cope, 0.5); }); K.addPolygon(p, Y.base, 'concrete', 'pie:floor');
  }
  floor(UV.s, Y.s, 1.15, C.pale); floor(UV.main, Y.main, 1.15, C.pink); floor(UV.deck, Y.deck, 1.15, C.pale); floor(UV.t1, Y.t1, 1.15, C.tread); floor(UV.t2, Y.t2, 1.15, C.tread); floor(UV.t3, Y.t3, 1.15, C.upper, 'polished'); floor(UV.top, Y.top, 1.15, C.block, 'concrete');
  flat('granite', [[-5.75, 3.7], [-3.3, 3.7], [-3.3, 5.55], [-2.8, 5.55], [-2.8, 7.05], [-5.15, 7.05], [-5.15, 5.25], [-5.75, 5.25]], Y.sunk, C.pale); // sunk floor behind the north-west opening, two steps up to the deck
  box('granite', -2.95, 6.55, 1.2, 1.42, 0.3, 1.0, C.pale); box('granite', -3.25, 6.55, 1.2, 1.34, 0.3, 1.0, C.pale); solid(-3.1, 6.05, -2.8, 7.05, 1.42, 'pie:floor'); solid(-3.4, 6.05, -3.1, 7.05, 1.34, 'pie:floor');
  // the south platform is of the pink stone; joints of the slabs
  flat('granite', [[0.42, -9.3], [0.42, -1.4], [2.0, -1.4], [2.5, -3.2], [2.62, -3.2], [2.62, -9.3]], Y.t2 + 0.004, C.pink);
  const line = (a: V2, b: V2, y: number, w = 0.012, c = C.joint) => { const d = Math.hypot(b[0] - a[0], b[1] - a[1]), n: V2 = [-(b[1] - a[1]) / d * w, (b[0] - a[0]) / d * w]; flat('dark', [[a[0] - n[0], a[1] - n[1]], [b[0] - n[0], b[1] - n[1]], [b[0] + n[0], b[1] + n[1]], [a[0] + n[0], a[1] + n[1]]], y + 0.004, c); };
  for (let v = 0.92; v < 5.5; v += 0.92) line([v > 3.7 ? -3.3 : -5.7, v], [0, v], Y.main); for (const [u, v] of [[-4.4, 0], [-2.2, 0.92], [-3.3, 1.84], [-1.1, 1.84], [-2.4, 2.76], [-0.9, 3.68], [-4.6, 2.76], [-1.7, 4.6]] as V2[]) line([u, v], [u, v + 0.92], Y.main);
  for (let v = 7.05; v < 12.4; v += 1.35) line([-4.8, v], [1.9, v], Y.deck); for (const [u, a, b] of [[-3.0, 7.05, 12.4], [-1.2, 5.6, 12.4], [0.6, 8.4, 12.4]]) line([u, a], [u, b], Y.deck);
  for (let v = -2.2; v < 8; v += 1.7) line([1.46, v < -1.3 ? -1.3 : v], [2.9, v < -1.3 ? -1.3 : v], Y.t1); for (let v = -4.2; v < 9; v += 1.7) line([2.94, v], [4.88, v], Y.t2); for (let v = -4.1; v < 10; v += 1.5) line([4.95, v], [13.05, v], Y.t3, 0.006); for (let u = 6.4; u < 13; u += 1.5) line([u, -5.0], [u, 10.2], Y.t3, 0.006);
  for (let v = -8.4; v < 0; v += 1.2) { line([-3.9, v], [0.38, v], Y.base); if (v < -1.4) line([0.42, v], [2.6, v], Y.t2 + 0.004); }

  // ---- flights to the lane and the yard, all of them guesses
  for (const [a, b, w, y] of PIE.flights) {
    const n = Math.round(y / 0.152), du = b[0] - a[0], dv = b[1] - a[1], L = Math.hypot(du, dv), t: V2 = [du / L, dv / L], s: V2 = [-t[1], t[0]], run = L / n, q = (d: number, o: number): V2 => [a[0] + t[0] * d + s[0] * o, a[1] + t[1] * d + s[1] * o];
    for (let k = 1; k < n; k++) { const h = y * (1 - k / n), c = q(run * (k - 0.5), 0), along = Math.abs(t[0]) > 0.5; box('granite', c[0], c[1], 0, h - 0.035, along ? run : w, along ? w : run, C.riser); box('granite', c[0], c[1], h - 0.035, h, along ? run + 0.03 : w, along ? w : run + 0.03, C.pale); }
    K.addRamp(poly([q(0, -w / 2), q(0, w / 2), q(L, w / 2), q(L, -w / 2)]), P(b[0], b[1]), P(a[0], a[1]), 0, y, 'concrete', 'stair');
    if (a !== PIE.flights[0][0]) for (const o of [-1, 1]) for (let k = 0; k < 4; k++) { const d0 = (L * k) / 4, h = y * (1 - k / 4) + 0.52; const c = q(d0 + L / 8, o * (w / 2 + 0.09)), along = Math.abs(t[0]) > 0.5; if (o > 0 && (a[1] > 9 ? k < 2 : k === 1)) continue; /* there the parapet's end is the side of the stair */ box('plaster', c[0], c[1], 0, h - 0.05, along ? L / 4 : 0.2, along ? 0.2 : L / 4, C.renderDark); box('granite', c[0], c[1], h - 0.05, h, along ? L / 4 : 0.26, along ? 0.26 : L / 4, C.cope); K.addSegment(P(...q(d0, o * (w / 2 + 0.1))), P(...q(d0 + L / 4, o * (w / 2 + 0.1))), 0.2, h, 'concrete', 'parapet'); }
  }

  // ---- parapets of the west side and round the deck, brown granite under pale stones
  const top = 1.91, dt = 1.89;
  wall([-6.11, -2.66], [-5.97, 5.25], Y.base, top, 0.46, C.brown, { tag: 'parapet' }); wall([-6.5, -4.52], [-6.26, -9.3], Y.base, top, 0.46, C.brown);
  wall([-4.87, 7.08], [-5.12, 12.66], Y.base, dt, 0.46, C.brownDark, { end: 0 }); wall([-5.35, 12.66], [2.05, 12.66], Y.base, dt, 0.46, C.brown);
  for (const [u, v, w, y] of [[-5.88, -2.4, 0.34, 0.42], [-4.87, 7.05, 0.2, 0.3], [-5.74, 4.6, 0.3, 0.3]]) box('paint', u, v + (v > 7 ? -0.2 : 0), Y.s + 0.12, Y.s + 0.12 + y, v > 7 ? w : 0.02, v > 7 ? 0.02 : w, C.white); // scraps of torn paper
  // loose stones and weeds along the foot of the wall
  for (const [u, v, w, h, d] of [[-5.45, 0.95, 0.42, 0.13, 0.2], [-5.35, 1.25, 0.24, 0.1, 0.16], [-5.5, 3.3, 0.4, 0.14, 0.2], [-5.1, 4.5, 0.46, 0.2, 0.22], [-5.12, 4.51, 0.4, 0.4, 0.2]]) box('concrete', u, v, v > 3.7 ? Y.sunk : Y.main, (v > 3.7 ? Y.sunk : Y.main) + h, w, d, C.block, u * 3);
  const tuft = tuftSet(kit, false), weed = (u: number, v: number, y: number, s: number, c = new THREE.Color(0.5, 0.6, 0.34)) => { const p = P(u, v); kit.addInst(tuft, new THREE.Vector3(p[0], y, p[1]), u * 7 + v, new THREE.Vector3(s, s * 1.1, s), c); };
  weed(-5.55, 0.25, Y.main, 0.45); weed(-5.6, 0.45, Y.main, 0.35); weed(-3.3, 3.8, Y.sunk, 0.4); weed(-5.5, 2.6, Y.main, 0.3); weed(-5.65, -2.3, Y.s, 0.3);

  // ---- deck: long bench on slab legs before a closed table, a block bench on either side
  {
    const y = Y.deck; box('granite', -1.23, 8.55, y + 0.35, y + 0.41, 3.34, 0.46, C.cope); for (const u of [-2.86, -2.08, -1.28, -0.47, 0.34]) box('granite', u, 8.55, y, y + 0.35, 0.05, 0.4, C.brownDark); solid(-2.9, 8.32, 0.44, 8.78, y + 0.41, 'prop', y);
    box('granite', -1.12, 9.62, y, y + 0.62, 3.46, 0.06, C.brownDark); for (const u of [-2.83, -1.12, 0.6]) box('granite', u, 9.45, y, y + 0.62, 0.05, 0.36, C.brownDark); box('granite', -1.12, 9.45, y + 0.62, y + 0.68, 3.6, 0.56, C.cope); solid(-2.92, 9.17, 0.68, 9.73, y + 0.68, 'prop', y);
    for (const u of [-3.39, 0.92]) { box('granite', u, 9.55, y, y + 0.35, 0.36, 2.0, C.brown); box('granite', u, 9.55, y + 0.35, y + 0.41, 0.42, 2.1, C.cope); solid(u - 0.21, 8.5, u + 0.21, 10.6, y + 0.41, 'prop', y); }
    box('granite', -1.0, 10.55, y + 0.35, y + 0.41, 3.2, 0.42, C.cope); for (const u of [-2.4, -1, 0.4]) box('granite', u, 10.55, y, y + 0.35, 0.05, 0.36, C.brownDark); solid(-2.6, 10.34, 0.6, 10.76, y + 0.41, 'prop', y);
  }
  // planters at the head of the passage and along the upper floor's north side
  const bed = (u0: number, v0: number, u1: number, v1: number, y0: number, y1: number, c: THREE.Color, t = 0.3, cope = C.cope) => { box('granite', (u0 + u1) / 2, v0 + t / 2, y0, y1 - 0.06, u1 - u0, t, c); box('granite', (u0 + u1) / 2, v1 - t / 2, y0, y1 - 0.06, u1 - u0, t, c); for (const u of [u0 + t / 2, u1 - t / 2]) box('granite', u, (v0 + v1) / 2, y0, y1 - 0.06, t, v1 - v0 - 2 * t, c); const g = t + 0.06; box('granite', (u0 + u1) / 2, v0 + t / 2, y1 - 0.06, y1, u1 - u0 + 0.08, g, cope); box('granite', (u0 + u1) / 2, v1 - t / 2, y1 - 0.06, y1, u1 - u0 + 0.08, g, cope); for (const u of [u0 + t / 2, u1 - t / 2]) box('granite', u, (v0 + v1) / 2, y1 - 0.06, y1, g, v1 - v0 - 2 * t, cope); box('dark', (u0 + u1) / 2, (v0 + v1) / 2, y1 - 0.5, y1 - 0.12, u1 - u0 - 2 * t, v1 - v0 - 2 * t, C.soil); solid(u0, v0, u1, v1, y1); };
  bed(2.06, 7.5, 3.0, 12.86, Y.base, 2.22, C.brownDark, 0.2); bed(4.78, 10.4, 11.3, 12.1, Y.base, 2.14, C.brownDark, 0.26, C.stone); bed(11.4, 9.9, 13.08, 12.1, Y.base, 2.5, C.brownDark, 0.26, C.stone);
  mixedBed(kit, poly([[2.3, 8.0], [2.8, 8.0], [2.8, 12.5], [2.3, 12.5]]), 2.1, 21, 0.7, 0.4); mixedBed(kit, poly([[5.1, 10.7], [11.0, 10.7], [11.0, 11.8], [5.1, 11.8]]), 2.02, 22, 0.75, 0.42); mixedBed(kit, poly([[11.7, 10.2], [12.8, 10.2], [12.8, 11.8], [11.7, 11.8]]), 2.38, 23, 0.8, 0.42);

  // ---- main platform: diamond of loose slate and dead leaves
  {
    const D: V2[] = [[-4.18, 2.76], [-2.93, 4.14], [-1.59, 2.99], [-2.9, 1.69]], y = Y.main, q = (s: number, t: number): V2 => { const a: V2 = [D[0][0] + (D[1][0] - D[0][0]) * s, D[0][1] + (D[1][1] - D[0][1]) * s], b: V2 = [D[3][0] + (D[2][0] - D[3][0]) * s, D[3][1] + (D[2][1] - D[3][1]) * s]; return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; };
    flat('granite', D, y + 0.005, C.slate);
    const tones = ['#4d4a45', '#5a564f', '#38352f', '#625d54', '#4a453d', '#6b573d', '#75643f'].map((c) => col(c));
    for (let k = 0; k < 190; k++) { const c = q(0.03 + H(k) * 0.94, 0.03 + H(k + 400) * 0.94), r = 0.035 + H(k + 90) * 0.06, a = H(k + 700) * 6.28, h = y + 0.008 + (k % 5) * 0.002; flat(k % 3 ? 'granite' : 'dark', [0, 1, 2, 3].map((i) => { const f = a + (i * Math.PI) / 2, e = r * (0.6 + H(k * 4 + i) * 0.7); return [c[0] + Math.cos(f) * e, c[1] + Math.sin(f) * e] as V2; }), h, tones[Math.floor(H(k + 50) * tones.length)]); }
    for (let i = 0; i < 4; i++) line(D[i], D[(i + 1) % 4], y + 0.004, 0.02, C.riser);
  }
  { // roundel on the upper floor: white half with a dark dot, polished half with a white one
    const c: V2 = [7.95, 3.2], y = Y.t3, r = 1.12, tilt = 0.5, arc = (o: V2, q: number, a0: number, a1: number, n: number): V2[] => Array.from({ length: n + 1 }, (_, i) => { const a = tilt + a0 + ((a1 - a0) * i) / n; return [o[0] + Math.cos(a) * q, o[1] + Math.sin(a) * q]; }), at = (s: number): V2 => [c[0] + Math.cos(tilt) * s, c[1] + Math.sin(tilt) * s], brown = col('#6d5644');
    flat('polished', arc(c, r + 0.03, 0, Math.PI * 2, 36).slice(0, 36), y + 0.003, C.riser); flat('polished', arc(c, r, 0, Math.PI * 2, 36).slice(0, 36), y + 0.006, C.white); flat('polished', arc(c, r, 0, Math.PI, 18), y + 0.009, brown);
    flat('polished', arc(at(-r / 2), r / 2, 0, Math.PI * 2, 24).slice(0, 24), y + 0.012, brown); flat('polished', arc(at(r / 2), r / 2, 0, Math.PI * 2, 24).slice(0, 24), y + 0.012, C.white); flat('polished', arc(at(-r / 2), 0.15, 0, Math.PI * 2, 12).slice(0, 12), y + 0.015, C.white); flat('polished', arc(at(r / 2), 0.15, 0, Math.PI * 2, 12).slice(0, 12), y + 0.015, brown);
  }
  // tree pits: soil a hand below the floor would need a hole in it, so a dark frame stands for the edge
  for (const [u, v, a, b, y] of [[5.95, -0.8, 0.8, 0.86, Y.t3], [0.72, 6.85, 0.3, 0.3, Y.deck], [-0.6, -7.6, 0.55, 0.55, Y.base]]) { flat('dark', [[u - a, v - b], [u + a, v - b], [u + a, v + b], [u - a, v + b]], y + 0.008, C.soil); for (const [x, z, du, dv] of [[u, v - b, a * 2 + 0.1, 0.06], [u, v + b, a * 2 + 0.1, 0.06], [u - a, v, 0.06, b * 2], [u + a, v, 0.06, b * 2]]) box('granite', x, z, y, y + 0.022, du, dv, C.riser); }

  // ---- upper floor's east side: long seat, steps on both sides of it, a rough strip and the green sheets
  bed(12.5, -0.2, 13.15, 5.9, Y.t3 - 0.1, 2.6, C.brownDark, 0.1, C.stone); box('granite', 12.82, 2.85, 2.54, 2.61, 0.7, 6.14, C.stone);
  for (const [v0, v1] of [[-5.7, -0.25], [5.95, 9.85]]) for (const [u, h] of [[12.42, 1.76], [12.76, 1.91]]) { box('granite', u + 0.17, (v0 + v1) / 2, Y.t3 - 0.02, h - 0.04, 0.34, v1 - v0, C.riser); box('granite', u + 0.17, (v0 + v1) / 2, h - 0.04, h, 0.37, v1 - v0, C.stone); solid(u, v0, u + 0.34, v1, h, 'pie:floor'); }
  const sheets = (a: V2, b: V2, y0: number, y1: number, inner: number, c0 = C.sheet, c1 = C.sheetDark) => { // folded sheet screwed to tubes on the terrace side, every sheet a little off its neighbour
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]), t: V2 = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], n: V2 = [-t[1] * inner, t[0] * inner], N = Math.max(1, Math.round(L / 1.05)), w = L / N, A = P(a[0], a[1]), g = kit.buf('paint', A[0], A[1]), m = kit.buf('metal', A[0], A[1]), X = (s: number, o: number, y: number): [number, number, number] => { const p = P(a[0] + t[0] * s + n[0] * o, a[1] + t[1] * s + n[1] * o); return [p[0], y, p[1]]; }, O = P(0, 0);
    for (let k = 0; k < N; k++) {
      const s0 = k * w, h = y1 + (H(k + a[0] * 3 + a[1]) - 0.5) * 0.16, c = (H(k * 3 + a[1]) < 0.25 ? c1 : c0).clone().multiplyScalar(0.9 + H(k + 31) * 0.22), zc = (H(k * 5 + a[1]) < 0.3 ? C.zincDark : C.zinc).clone().multiplyScalar(0.92 + H(k + 71) * 0.16), rib = 5, d = w / rib, f: [number, number][] = [];
      for (let i = 0; i < rib; i++) f.push([s0 + d * i, 0], [s0 + d * (i + 0.58), 0], [s0 + d * (i + 0.68), 0.035], [s0 + d * (i + 0.9), 0.035]); f.push([s0 + w, 0]);
      for (let i = 1; i < f.length; i++) for (const sg of [1, -1]) { const [p, q] = [f[i - 1], f[i]], tl = Math.hypot(q[0] - p[0], q[1] - p[1]), al = -(q[1] - p[1]) / tl, on = (q[0] - p[0]) / tl, e = P((n[0] * on + t[0] * al) * sg, (n[1] * on + t[1] * al) * sg); quad3(g, [X(p[0], p[1], y0), X(q[0], q[1], y0), X(q[0], q[1], h), X(p[0], p[1], h)], [e[0] - O[0], 0, e[1] - O[1]], sg > 0 ? c : zc); } // painted on one side only
    }
    for (const y of [y0 + 0.5, y1 - 0.55]) m.beam(X(0, 0.09, y), X(L, 0.09, y), 0.05, 0.05, C.tube); for (let s = 0.05; s < L; s += 2.6) m.beam(X(s, 0.13, y0 - 0.1), X(s, 0.13, y1 - 0.1), 0.05, 0.05, C.tube);
    K.addSegment(P(a[0], a[1]), P(b[0], b[1]), 0.12, y1, 'metal', 'wall');
  };
  sheets([4.85, 12.3], [15.42, 12.3], 1.02, 4.35, -1, C.sheetN, C.sheetNDark); sheets([15.52, 12.28], [15.52, -9.2], 0.04, 4.3, -1); sheets([14.0, -5.68], [15.42, -5.68], 1.6, 4.45, 1);
  { // left leaning on its bare side: a white lattice ring of the old stage decoration, a few planks (2024 walk 20:04–20:06)
    const wh = col('#d8d0bb'), r = 1.08, w = P(15.62, -6.9), g = kit.buf('metal', w[0], w[1]), at = (a: number, k: number): [number, number, number] => { const y = r + Math.sin(a) * r * k + 0.03, s = P(15.66 + (2.2 - y) * 0.14, -6.9 + Math.cos(a) * r * k); return [s[0], y, s[1]]; };
    for (const [k, n] of [[1, 22], [0.72, 16], [0.42, 12]]) for (let i = 0; i < n; i++) g.beam(at((i / n) * 6.2832, k), at(((i + 1) / n) * 6.2832, k), k === 1 ? 0.045 : 0.028, k === 1 ? 0.045 : 0.028, wh);
    for (let i = 0; i < 11; i++) g.beam(at((i / 11) * 6.2832, 0.2), at((i / 11) * 6.2832 + 0.35, 1), 0.026, 0.026, wh);
    for (let i = 0; i < 5; i++) { const v = -8.35 - i * 0.17, a = P(16.35 + H(i + 3) * 0.2, v), b = P(15.68, v - 0.1 - H(i) * 0.2); kit.buf('wood', a[0], a[1]).beam([a[0], 0.02, a[1]], [b[0], 1.25 + H(i + 9) * 0.4, b[1]], 0.15, 0.03, col(['#9a8f7d', '#a99c86', '#8b8171'][i % 3])); }
    solid(15.55, -9.2, 16.25, -5.8, 1.1, 'prop');
  }
  sheets([1.5, 16.2], [4.7, 16.2], 0.05, 4.5, -1, C.sheetN, C.sheetNDark); sheets([6.4, 16.2], [11.6, 16.2], 0.05, 4.4, -1, C.sheetN, C.sheetNDark); // the builders' fence behind the mango, one sheet missing

  // ---- south side: white-stoned planter before the store's poster wall, the mango's corner, the long bed of dry grass
  wall([2.96, -5.35], [2.96, -9.5], Y.base, 2.22, 0.22, C.brownDark, { cope: 0.07 }); wall([2.85, -5.42], [3.9, -5.42], Y.base, 2.22, 0.22, C.brownDark, { cope: 0.07 }); wall([3.86, -5.42], [3.86, -5.75], Y.base, 2.22, 0.1, C.brownDark, { cope: 0.07 }); flat('dark', [[3.0, -5.4], [3.8, -5.4], [3.8, -9.5], [3.0, -9.5]], 2.0, C.soil);
  wall([0.62, -9.42], [2.96, -9.42], Y.base, 2.02, 0.24, C.brownDark); flat('dark', [[0.5, -9.45], [3.75, -9.45], [3.75, -10.75], [2.3, -10.75], [2.3, -10.05], [0.5, -10.05]], 1.9, C.soil);
  wall([-6.4, -9.32], [0.62, -9.32], Y.base, 2.32, 0.24, C.brown); wall([0.5, -9.4], [0.5, -10.85], Y.base, 2.32, 0.24, C.brown); flat('dark', [[-6.2, -9.4], [0.45, -9.4], [0.45, -10.8], [-6.2, -10.8]], 2.2, C.soil);
  for (const [u, w] of [[-1.35, 0.5], [-3.6, 0.12], [-4.7, 0.2]]) box('paint', u, -9.19, 1.7 + (w > 0.4 ? -0.05 : 0.2), 2.2, w, 0.02, C.white);
  for (let k = 0; k < 34; k++) { const u = -6.0 + H(k + 5) * 6.2, v = -9.7 - H(k + 60) * 0.95, p = P(u, v), h = 0.55 + H(k + 9) * 0.6; kit.addInst(tuft, new THREE.Vector3(p[0], 2.17, p[1]), k * 1.7, new THREE.Vector3(0.75, h * 1.25, 0.75), new THREE.Color(1.9, 1.35, 0.8).multiplyScalar(0.6 + H(k) * 0.4)); }
  // the lane's side of it: rough render with streaks, a long box hung on it, the trunk's pit
  {
    const w = (a: V2, b: V2, y1: number, c: THREE.Color, cope = C.renderDark) => { kit.segBox('concrete', P(...a), P(...b), 0, y1 - 0.07, 0.2, c, 0, 0.0, 0.5); kit.segBox('concrete', P(...a), P(...b), y1 - 0.07, y1, 0.3, cope, 0, 0.03, 0.5); K.addSegment(P(...a), P(...b), 0.24, y1, 'concrete', 'wall'); };
    w([-6.55, -10.92], [0.55, -11.02], 2.34, C.renderLow); w([-6.66, -4.52], [-6.46, -10.92], 2.05, C.renderDark); w([0.55, -11.02], [0.55, -10.2], 2.34, C.render); w([0.55, -10.2], [2.25, -10.2], 1.95, C.renderLow); w([2.25, -10.2], [2.25, -10.92], 2.45, C.renderDark); w([2.25, -10.92], [3.85, -10.92], 2.45, C.renderDark); w([3.78, -10.92], [3.78, -9.2], 2.45, C.renderDark);
    box('concrete', -2.6, -11.28, 1.32, 2.4, 4.6, 0.52, C.renderUp); box('concrete', -2.6, -11.13, 1.17, 1.32, 4.6, 0.012, col('#8a7a63')); box('concrete', -2.6, -11.128, 1.0, 1.17, 4.6, 0.01, col('#9d8b71')); box('concrete', -2.6, -11.28, 2.4, 2.47, 4.7, 0.6, C.renderDark); solid(-4.9, -11.54, -0.3, -11.02, 2.47, 'wall', 1.32);
    for (const [a, b] of [[[0.5, -11.75], [2.4, -11.75]], [[0.5, -11.75], [0.5, -11.1]], [[2.4, -11.75], [2.4, -10.95]]] as [V2, V2][]) { kit.segBox('granite', P(...a), P(...b), 0, 0.3, 0.16, C.brownDark, 0, 0.08, 0.5); } flat('dark', [[0.55, -11.7], [2.35, -11.7], [2.35, -10.2], [0.55, -10.2]], 0.22, C.soil); K.addPolygon(poly([[0.42, -11.83], [2.48, -11.83], [2.48, -10.2], [0.42, -10.2]]), 0.3, 'concrete', 'planter');
  }

  // ---- store: one storey, flat roof, the poster on its west wall
  {
    const st = SOUTH.store, fac = { floorH: 60, top: 60, seed: 61 }, top = 4.55, par = 4.85; let a = 0; st.forEach((s, i) => { const e = st[(i + 1) % 4]; a += s[0] * e[1] - e[0] * s[1]; }); const o = a > 0 ? st.slice().reverse() : st;
    o.forEach((s, i) => {
      const e = o[(i + 1) % 4], north = e[1] < 50 && s[1] < 50, z: Zone = north ? { y0: Y.t3 + 1.0, y1: Y.t3 + 2.2 } : { y0: 2.2, y1: 3.4 }, w = new BayWall(ctx, s, e, 'hCream', { ...fac, dy: z.y0 - 0.95 }), west = w.n[0] < -0.9, st2: [number, number][] = west || w.len < 6 ? [] : [[1.4, 2.9], [w.len - 3.2, w.len - 1.7]];
      w.field(0, w.len, 0, par, st2, [z]); for (const [p, q] of st2) { w.strip(p, q, z, 0.14, null); for (const y of [z.y0 - 0.12, z.y1]) w.box('paint', (p + q) / 2, 0.03, y, y + 0.12, q - p + 0.24, 0.09, C.frame); w.box('metal', (p + q) / 2, 0.0, z.y0, z.y1, 0.05, 0.05, C.dark); }
      w.box('plaster', w.len / 2, 0.02, par, par + 0.08, w.len + 0.2, 0.34, C.renderDark); parapetFace(ctx, w.at(w.len, -0.13), w.at(0, -0.13), top, par, 61); w.pipe(w.len - 0.35, 0, par);
      if (north) { const u = w.len / 2; w.box('metal', u, 0.05, Y.t3, Y.t3 + 2.1, 0.95, 0.06, col('#7f8a86')); for (const e of [-0.52, 0.52]) w.box('metal', u + e, 0.06, Y.t3, Y.t3 + 2.18, 0.08, 0.1, C.metal); w.box('metal', u, 0.06, Y.t3 + 2.1, Y.t3 + 2.18, 1.12, 0.1, C.metal); w.box('dark', u + 0.36, 0.1, Y.t3 + 1.0, Y.t3 + 1.14, 0.04, 0.05, C.dark); w.box('plaster', u, 0.4, Y.t3 + 2.4, Y.t3 + 2.5, 1.7, 0.8, C.cope); const q = w.at(u + 1.3, 0.16); w.box('metal', u + 1.3, 0.05, Y.t3 + 2.28, Y.t3 + 2.42, 0.3, 0.1, C.metal); w.box('emissive', u + 1.3, 0.11, Y.t3 + 2.3, Y.t3 + 2.38, 0.24, 0.05, col('#ffffff')); kit.lampPoints.push(new THREE.Vector3(q[0], Y.t3 + 2.3, q[1])); }
      else if (!west && w.len > 6) { for (const u of [w.len / 2 - 0.6, w.len / 2 + 1.6]) { const p = w.at(u, 0); acUnit(kit, p[0], 2.9, p[1], w.n[0], w.n[1]); } w.box('plaster', w.len / 2, 0.03, 0, 0.5, w.len, 0.08, C.renderDark); }
      if (west) { const u = w.len / 2 + 0.2, p = w.at(u, 0.05); w.box('metal', u, 0.02, 2.95, 4.62, 3.3, 0.05, C.dark); kit.signQuad(signs.west.pieAd, p[0], 3.785, p[1], 3.24, 1.62, w.n[0], w.n[1], false); w.box('paint', w.len / 2 - 1.1, 0.02, 2.72, 2.84, 0.24, 0.02, C.frame); }
    });
    roofPiece(ctx, st, top, 61); const t = kit.buf('plaster', 9, 51); t.cylinder(9.4, top, 50.9, 0.5, 0.95, 14, C.white); t.cylinder(9.4, top + 0.95, 50.9, 0.3, 0.1, 12, C.white);
  }

  // ---- sail between four leaning masts with stay cables
  {
    const M: { b: V2; h: V2; y: number; c: V2; cy: number }[] = [ // foot, head, height over the main floor; corner of the cloth
      { b: [-5.7, 0.29], h: [-6.15, 0.05], y: 5.15, c: [-4.95, 0.1], cy: 4.85 }, { b: [-0.13, 0.29], h: [0.45, -0.45], y: 4.15, c: [-0.15, 0.2], cy: 3.97 }, { b: [-0.08, 5.66], h: [0.3, 6.05], y: 5.1, c: [-0.2, 5.1], cy: 4.9 }, { b: [-5.45, 4.9], h: [-5.75, 5.35], y: 4.15, c: [-3.6, 4.55], cy: 3.9 }];
    const V = (p: V2, y: number) => { const q = P(p[0], p[1]); return new THREE.Vector3(q[0], Y.main + y, q[1]); }, arr = (v: THREE.Vector3): [number, number, number] => [v.x, v.y, v.z], m0 = P(-2.8, 2.8), paint = kit.buf('paint', m0[0], m0[1]), metal = kit.buf('metal', m0[0], m0[1]);
    M.forEach((m, i) => {
      const foot = V(m.b, i === 3 ? Y.sunk - Y.main : 0), head = V(m.h, m.y), at = (f: number) => foot.clone().lerp(head, f), ring = [0, 1].map((f) => Array.from({ length: 13 }, (_, k) => { const a = (k / 12) * Math.PI * 2, q = at(f), r = f ? 0.085 : 0.1; return paint.vert(q.x + Math.cos(a) * r, q.y, q.z + Math.sin(a) * r, Math.cos(a), 0, Math.sin(a), (k / 12) * 0.6, f * 5, C.steel); })); for (let k = 0; k < 12; k++) paint.quad(ring[0][k + 1], ring[0][k], ring[1][k], ring[1][k + 1]); // steel tube
      for (let k = 0; k < 11; k++) { const f = 0.03 + H(k + i * 17) ** 1.6 * 0.6, p = at(f), face = Math.floor(H(k * 3 + i) * 4) * Math.PI / 2 + R, o = 0.096 - f * 0.015, sz = 0.03 + H(k + 70 + i) * 0.07; kit.box('paint', p.x + Math.sin(face) * o, p.y, p.z + Math.cos(face) * o, sz, sz * (1 + H(k + 7) * 1.6), 0.014, face, C.rust.clone().lerp(C.steel, H(k + 40) * 0.5), 0.5); }
      paint.beam(arr(at(0)), arr(at(0.012)), 0.24, 0.24, C.rust.clone().lerp(C.steel, 0.3)); box('metal', m.b[0], m.b[1], foot.y, foot.y + 0.025, 0.42, 0.36, C.steel); for (const [e, f] of [[-0.16, -0.13], [0.16, -0.13], [-0.16, 0.13], [0.16, 0.13]]) box('metal', m.b[0] + e, m.b[1] + f, foot.y + 0.025, foot.y + 0.06, 0.035, 0.035, C.metal);
      box('metal', m.h[0], m.h[1], head.y - 0.03, head.y + 0.03, 0.24, 0.24, C.steel); metal.beam(arr(at(0.96)), arr(V(m.c, m.cy)), 0.02, 0.02, C.metal);
      const d: V2 = [m.h[0] - m.b[0], m.h[1] - m.b[1]], L = Math.hypot(...d), stays: V2[] = [[m.b[0] + (d[0] / L) * 0.75 - (d[1] / L) * 0.3, m.b[1] + (d[1] / L) * 0.75 + (d[0] / L) * 0.3], [m.b[0] + (d[0] / L) * 0.85 + (d[1] / L) * 0.4, m.b[1] + (d[1] / L) * 0.85 - (d[0] / L) * 0.4]];
      for (const s of stays) { const west = s[0] < -5.9, y = west ? top - Y.main : i === 2 ? Y.t1 - Y.main : Y.base - Y.main, f = V(s, y); if (s[1] > 5.5 && s[0] < -5.2) continue; metal.beam(arr(at(0.97)), arr(f), 0.014, 0.014, C.metal); metal.beam(arr(f), arr(f.clone().lerp(at(0.97), 0.1)), 0.04, 0.04, C.steel); kit.box('metal', f.x, f.y + 0.012, f.z, 0.16, 0.024, 0.16, R, C.steel, 0.5); }
      K.addCircle(foot.x, foot.z, 0.13, 3, 'metal', 'post', foot.y);
    });
    const n = 12, c = M.map((m) => V(m.c, m.cy)), v: number[][] = [];
    for (const s of [1, -1]) {
      const pt = (i: number, j: number) => { const u = i / n, w = j / n, k = 0.17, pu = u + (0.5 - u) * k * 4 * w * (1 - w), pw = w + (0.5 - w) * k * 4 * u * (1 - u); return c[0].clone().lerp(c[1], pu).lerp(c[3].clone().lerp(c[2], pu), pw); };
      for (let i = 0; i <= n; i++) { v[i] = []; for (let j = 0; j <= n; j++) { const p = pt(i, j), du = pt(Math.min(n, i + 1), j).sub(pt(Math.max(0, i - 1), j)), dw = pt(i, Math.min(n, j + 1)).sub(pt(i, Math.max(0, j - 1))), nn = du.cross(dw).normalize(); if (nn.y * s < 0) nn.negate(); v[i][j] = paint.vert(p.x, p.y + s * 0.006, p.z, nn.x, nn.y, nn.z, i * 0.4, j * 0.4, s > 0 ? C.sail : C.sail.clone().multiplyScalar(0.94)); } }
      const p0 = pt(0, 0), p1 = pt(1, 0), p2 = pt(0, 1), up = (p1.z - p0.z) * (p2.x - p0.x) - (p1.x - p0.x) * (p2.z - p0.z) > 0;
      for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const q = [v[i][j], v[i + 1][j], v[i + 1][j + 1], v[i][j + 1]]; if (up === s > 0) paint.quad(q[0], q[1], q[2], q[3]); else paint.quad(q[0], q[3], q[2], q[1]); }
      if (s < 0) for (const j of [3, 6, 9]) for (let i = 0; i < n; i++) { const a = pt(i, j), b = pt(i + 1, j); a.y -= 0.012; b.y -= 0.012; paint.beam(arr(a), arr(b), 0.03, 0.006, C.seam); } // seams of the cloth
      if (s < 0) for (const e of [0, n]) for (let i = 0; i < n; i++) { paint.beam(arr(pt(i, e)), arr(pt(i + 1, e)), 0.035, 0.03, C.seam); paint.beam(arr(pt(e, i)), arr(pt(e, i + 1)), 0.035, 0.03, C.seam); }
    }
  }

  // ---- trees: the wide crown on the upper floor, the royal palm, the mangoes behind the deck and in the lane's wall
  const tree = (sp: Parameters<typeof kit.addTree>[0], u: number, v: number, s: number) => { const p = P(u, v); kit.addTree(sp, p[0], p[1], s); };
  tree('rain', 5.94, -1.0, 0.5); tree('royalpalm', 0.72, 6.85, 0.6); tree('rain', -1.7, 14.4, 0.66); tree('rain', 1.45, -10.95, 0.52); tree('neem', -7.05, 3.4, 0.58); tree('copperpod', 7.6, 14.1, 0.95); tree('champa', 9.4, 11.3, 0.8);
  flat('dark', [[-5.2, 12.95], [1.9, 12.95], [1.9, 15.95], [-5.2, 15.95]], Y.base + 0.02, C.soil);
  for (let k = 0; k < 15; k++) { const u = -5.0 + H(k + 300) * 6.6, v = 13.0 + H(k + 330) * 2.7; if (Math.hypot(u + 1.7, v - 14.4) > 0.7 && (u < -1.2 || u > 1 || v > 14)) weed(u, v, Y.base + 0.02, 0.28 + H(k + 360) * 0.4, k % 3 ? new THREE.Color(0.46, 0.55, 0.3) : new THREE.Color(0.8, 0.62, 0.36)); } // weeds and dry tufts on the bare soil
  { const lf = ['#8a6a3c', '#a5803f', '#6d4f30', '#94703a']; for (let k = 0; k < 260; k++) { const u = -5.1 + H(k + 400) * 6.9, v = 13.0 + H(k + 560) * 2.85, a = H(k + 720) * 6.28, s = 0.02 + H(k + 880) * 0.018, p = P(u, v), y = Y.base + 0.032 + H(k) * 0.012, c = Math.cos(a) * s, d = Math.sin(a) * s; kit.buf('dark', p[0], p[1]).flatPoly([[p[0] - c * 2.6, p[1] - d * 2.6], [p[0] + d * 0.7, p[1] - c * 0.7], [p[0] + c * 2.6, p[1] + d * 2.6], [p[0] - d * 0.7, p[1] + c * 0.7]], y, col(lf[k % 4]), 1); } } // fallen mango leaves
  for (let k = 0; k < 16; k++) box('concrete', -0.9 + (k % 4) * 0.42 + (k >> 3) * 0.1, 13.5 + ((k >> 2) % 2) * 0.24, Y.base + 0.02 + (k >> 3) * 0.2, Y.base + 0.21 + (k >> 3) * 0.2, 0.39, 0.2, C.block, H(k) * 0.12); // concrete blocks left by the builders
  for (const [x, z, s, b] of [[-8.6, 24.0, 0.8, 1.15], [8.6, 22.0, 0.75, 0], [15.8, 24.0, 0.7, 0]]) { kit.addTree(b ? 'rain' : x < 10 ? 'ficus' : 'neem', x, z, s); if (b) { const q: V2[] = [[x - b, z - b], [x + b, z - b], [x + b, z + b], [x - b, z + b]]; q.forEach((e, i) => kit.segBox('granite', e, q[(i + 1) % 4], 0, 0.2, 0.18, C.brown, 0, 0.09, 0.5)); kit.box('dark', x, 0.09, z, b * 2, 0.14, b * 2, 0, C.soil, 0.5); } }
}

/**
 * South face of the podium under the inner court, seen behind the terrace's mango (2024 walk 20:46–20:49): cream render with dark
 * sliders, a pair of grey sheet gates with a black railing beside it, a ledge under the upper floor. What stands further east was
 * behind the green sheets; there the windows just go on.
 */
export function podiumSouthFace(kit: WorldKit): void {
  const a: V2 = [-8, 17.6], b: V2 = [18.6, 17.25], L = Math.hypot(b[0] - a[0], b[1] - a[1]), t: V2 = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], n: V2 = [-t[1], t[0]], rot = Math.atan2(-t[1], t[0]), top = GJB_L1;
  const at = (u: number, o: number): V2 => [a[0] + t[0] * u + n[0] * o, a[1] + t[1] * u + n[1] * o], box = (k: DetailKey, u: number, o: number, y0: number, y1: number, w: number, d: number, c: THREE.Color) => { const p = at(u, o); kit.box(k, p[0], (y0 + y1) / 2, p[1], w, y1 - y0, d, rot, c, 0.5); };
  const wall = col('#d9cdb7'), ledge = col('#c9bca4'), sheet = col('#8f9692');
  box('white', L / 2, 0.1, 0, top, L, 0.3, wall); for (const [p, q] of [[0, 5.42], [8.26, L]]) box('plaster', (p + q) / 2, 0.27, 0, 0.45, q - p, 0.06, C.renderDark); box('plaster', L / 2, 0.33, 2.95, 3.1, L, 0.2, ledge); box('plaster', L / 2, 0.3, top - 0.28, top + 0.1, L, 0.14, ledge);
  box('white', L / 2, 0.1, top, top + 1.0, L, 0.2, wall); box('plaster', L / 2, 0.1, top + 1.0, top + 1.08, L, 0.3, ledge); { const p = at(0, 0.1), q = at(L, 0.1); kit.collision.addSegment(p, q, 0.24, 1.08, 'concrete', 'parapet', top); }
  for (let u = 0.3; u < L; u += 4.36) box('white', u, 0.33, 0, top - 0.28, 0.42, 0.2, wall);
  const pane = (u: number, y: number, w: number, h: number) => { box('glass', u, 0.262, y, y + h, w, 0.02, C.glass); { const q = Math.sin(u * 12.9 + y * 7.1) * 43758.5, r = q - Math.floor(q); if (r < 0.6) box('paint', u + (r < 0.3 ? -w / 4 : w / 4), 0.27, y + (r < 0.15 ? h * 0.35 : 0), y + h, w / 2, 0.012, col(r < 0.4 ? '#8d8a80' : '#6f7672')); } /* a curtain or a sheet of paper behind one of the panes */ for (const x of [-w / 2, 0, w / 2]) box('metal', u + x, 0.285, y, y + h, 0.05, 0.05, C.dark); for (const e of [y, y + h]) box('metal', u, 0.285, e - 0.025, e + 0.025, w + 0.05, 0.05, C.dark); box('plaster', u, 0.32, y - 0.1, y - 0.02, w + 0.2, 0.16, ledge); box('plaster', u, 0.32, y + h + 0.03, y + h + 0.1, w + 0.2, 0.18, ledge); };
  for (let k = 0; k < 6; k++) { const u = 2.48 + k * 4.36; if (k !== 1) for (const e of [-0.95, 0.95]) pane(u + e, 1.15, 1.35, 1.2); for (const e of [-0.95, 0.95]) pane(u + e, 3.95, 1.35, 1.15); if (k % 2) { const p = at(u, 0.25); acUnit(kit, p[0], 3.34, p[1], n[0], n[1]); } }
  { // the sheet gates, folded like the fence, a black grille leaf standing beside them
    const u = 6.84; box('metal', u, 0.24, 0.06, 2.6, 2.7, 0.06, sheet); for (let k = 0; k < 15; k++) box('metal', u - 1.26 + k * 0.18, 0.285, 0.08, 2.58, 0.07, 0.03, sheet.clone().multiplyScalar(0.86)); for (const x of [-1.38, 0, 1.38]) box('metal', u + x, 0.29, 0, 2.66, 0.07, 0.08, C.dark); box('metal', u, 0.29, 2.6, 2.68, 2.84, 0.08, C.dark);
    for (let k = 0; k < 12; k++) box('metal', u + 1.55 + k * 0.1, 0.75, 0.1, 2.0, 0.025, 0.025, C.dark); for (const y of [0.12, 1.1, 1.98]) box('metal', u + 2.1, 0.75, y, y + 0.05, 1.2, 0.04, C.dark); { const p = at(u + 1.5, 0.75), q = at(u + 2.7, 0.75); kit.collision.addSegment(p, q, 0.06, 2, 'metal', 'railing'); }
  }
  for (const u of [4.9, 13.6, 22.3]) { const p = at(u, 0.42); kit.buf('metal', p[0], p[1]).cylinder(p[0], 0, p[1], 0.055, top + 0.9, 8, C.cope); }
}
