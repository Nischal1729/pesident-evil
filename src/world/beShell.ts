import * as THREE from 'three';
import { BayWall, parapetFace, roofPiece, type ShellCtx, type Zone } from './bayfacade';
import { GeoBuffer } from './buildings';
import { col } from './kit';
import type { SignUVs } from './signs';
import { BE_FRAME, BE_LEVELS, BE_SHELL, BE_WING, bePt, type V2 } from './layout';

/**
 * Outside of the BE block (B-Block): walls, bands, roof. Dimensions from the block's own 11th-floor plan board (outline,
 * light well, room widths), the satellite roof and a camera fit of three tour frames (April 2025 or older) (13:37, 14:02, 19:28), see
 * reference/BE_NOTES.md §7: twelve storeys of 3.8 m = a pink-grey stone base of three storeys under a thin white ledge,
 * six cream storeys, the projecting balcony with its railing at the 9th floor, three storeys with taller windows under a
 * deep cornice. East and north / south faces are window strips set back between flat piers; the west side is plainer,
 * with open corridor bays, a blank toilet wall full of low louvred vents, and a wing that steps out at the south end.
 */
const S = BE_FRAME.s, D = BE_FRAME.d, B = BE_SHELL, P = bePt, FH = B.fh;
const ROT = Math.atan2(-S[1], S[0]);
const rect = (s0: number, s1: number, d0: number, d1: number): V2[] => [P(s0, d0), P(s1, d0), P(s1, d1), P(s0, d1)];
const SEED = 317;
const C = {
  lintel: col('#e6dccb'), base: col('#d9cdba'), ledge: col('#ece3d3'), band: col('#e3d7c4'), rail: col('#4a4744'), spandrel: col('#bdb3a2'),
  pergola: col('#ece8df'), terrace: col('#6f6a62'), cabin: col('#e4d9c6'), solar: col('#1b2538'), frame: col('#d8d4c8'), glassGreen: col('#8fa398'), dark: col('#26282a'),
};
/** Recess zones of the window strips: [first sill, last head] of the base, the six cream storeys and the top three. */
const Z_BASE: Zone = { y0: 1.26, y1: 2 * FH + 2.72 }, Z_MID: Zone = { y0: 3 * FH + 1.26, y1: B.band0 }, Z_TOP: Zone = { y0: 9 * FH + 0.84, y1: 11 * FH + 3.28, style: 'bblockTop' };
const ZONES = [Z_BASE, Z_MID, Z_TOP];

export function buildBEShell(ctx: ShellCtx, signs: SignUVs): void {
  const { kit } = ctx, fac = { floorH: FH, top: B.par, seed: SEED }, cream = { ...fac, seed: -SEED };
  const wall = (a: V2, b: V2, f = fac) => new BayWall(ctx, a, b, 'bblock', f);
  const strips = (w: BayWall, list: [number, number][], depth: number, zones = ZONES) => {
    for (const [u0, u1] of list) for (const z of zones) {
      w.strip(u0, u1, z, depth, z.style ? null : z === Z_BASE ? C.base : C.lintel);
      // the base's recesses are plain painted panels between the windows, not stone
      if (z === Z_BASE) for (let f = 0; f < 2; f++) { const y0 = f * FH + 2.81, y1 = (f + 1) * FH + 1.26, a = w.at(u0, -depth + 0.02), b = w.at(u1, -depth + 0.02); kit.buf('plaster', a[0], a[1]).wallQuad(a, b, y0, y1, C.spandrel, 0.5); }
    }
  };
  const wallTop = B.top;

  // ---------------------------------------------------------------- east face, both sides of the entrance tower
  // offsets measured from the south corner; the north half is the same pattern squeezed into its shorter length
  const eastHalf = (corner: number, tower: number) => {
    const south = corner > 0, len = Math.abs(corner - tower), k = len / 34.15;
    const w = south ? wall(P(corner, 0), P(tower, 0)) : wall(P(tower, 0), P(corner, 0));
    const U = (t: number): number => (south ? t * k : len - t * k); // t = metres from the corner in the southern pattern
    const st = (t: number): [number, number] => { const c = U(t), h = 1.22 * (k > 0.95 ? 1 : 0.95); return [c - h, c + h]; };
    const win = [2.95, 7.45, 16.75, 21.55, 26.35].map(st).sort((p, q) => p[0] - q[0]);
    const vents = [[10.0, 15.0], [28.6, 34.15]].map(([a, b]) => [Math.min(U(a), U(b)), Math.max(U(a), U(b))] as [number, number]);
    // field between the vent bays (they stand 0.25 m proud of it)
    const solid = vents.slice().sort((p, q) => p[0] - q[0]);
    let u = 0;
    for (const [a, b] of [...solid, [len, len] as [number, number]]) { if (a - u > 0.05) w.field(u, a, 0, wallTop, win.filter(([p, q]) => p > u && q < a), ZONES); u = b; }
    strips(w, win, 0.46);
    vents.forEach(([a, b], i) => {
      const o = 0.25, tower_ = i === 1; // the bay beside the tower is faced with the tower's buff stone up to the balcony
      w.plain(a, b, 0, 3 * FH, o);
      w.plain(a, b, 3 * FH, B.band0, o, tower_ ? 'bblockTower' : 'bblock');
      w.plain(a, b, B.band0, wallTop, o);
      for (const [q, dir] of [[a, -1], [b, 1]] as [number, 1 | -1][]) w.side(q, o, tower_ && q === (south ? b : a) ? -0.4 : 0, 0, wallTop, dir);
      const c = (a + b) / 2 + (tower_ ? 0 : 0), hw = 1.25;
      for (let f = 0; f < 12; f++) { if (f === 0) w.vent(c - 0.8, c + 0.8, 1.0, 0.42, o, 5); else w.vent(c - hw, c + hw, f * FH + 1.3, 0.42, o); }
    });
    bands(w, 0, len, south, !south, south ? 'end' : 'start');
  };
  /** Base ledge, balcony band with its railing, and the deep cornice; c0 / c1 = real corners the bands run round. */
  function bands(w: BayWall, u0: number, u1: number, c0: boolean, c1: boolean, tower?: 'start' | 'end'): void {
    const run = (y0: number, y1: number, dep: number, c: THREE.Color, key: 'stone' | 'paint' = 'paint') => {
      const a = u0 - (c0 ? dep / 2 : 0), b = u1 + (c1 ? dep / 2 : 0);
      w.box(key, (a + b) / 2, dep / 2, y0, y1, b - a, dep, c);
    };
    run(3 * FH - 0.22, 3 * FH + 0.12, 0.42, C.ledge);
    run(B.band0, B.band1, 1.45, C.band);
    run(B.corn0, B.par, 1.25, C.band);
    const a = u0 - (c0 ? 1.4 : 0), b = u1 + (c1 ? 1.4 : 0), n = Math.max(1, Math.round((b - a) / 2.4));
    for (const dy of [0.32, 0.72]) w.box('metal', (a + b) / 2, 1.38, B.band1 + dy, B.band1 + dy + 0.05, b - a, 0.05, C.rail);
    for (let k = 0; k <= n; k++) w.box('metal', a + ((b - a) * k) / n, 1.38, B.band1, B.band1 + 0.75, 0.05, 0.05, C.rail);
    void tower;
  }
  eastHalf(B.s1, B.tower.s);
  eastHalf(B.s0, -B.tower.s);

  // ---------------------------------------------------------------- south and north faces: narrow deep strips between fins
  const fins = (w: BayWall, n: number, m = 1.3) => {
    const pitch = (w.len - 2 * m - 2.0) / (n - 1), list: [number, number][] = [];
    for (let k = 0; k < n; k++) list.push([m + k * pitch, m + k * pitch + 2.0]);
    w.field(0, w.len, 0, wallTop, list, ZONES);
    strips(w, list, 0.8);
  };
  const south = wall(P(B.s1, B.dS), P(B.s1, 0)), north = wall(P(B.s0, 0), P(B.s0, B.dN));
  fins(south, 14); bands(south, 0, south.len, false, true);
  fins(north, 10); bands(north, 0, north.len, true, true);
  // low ventilators to the basement stores along the pavement
  for (let k = 0; k < 14; k++) south.box('dark', 3.3 + k * 3.55, 0.005, 0.55, 1.0, 0.55, 0.03, C.dark);

  // ---------------------------------------------------------------- west side, north to south
  { // north part: regular strips, the balcony band returns round its corner
    const w = wall(P(B.s0, B.dN), P(B.sm0, B.dN));
    const list: [number, number][] = [2.2, 6.9, 16.6, 21.3, 26.0].map((t) => [t, t + 2.4]);
    w.field(0, w.len, 0, wallTop, list, ZONES); strips(w, list, 0.46);
    for (let f = 1; f < 12; f++) w.vent(11.4, 13.9, f * FH + 1.3, 0.42);
    bands(w, 0, w.len, true, false);
  }
  { // the step between the north part and the middle (faces north)
    const w = wall(P(B.sm0, B.dN), P(B.sm0, B.dM)), list: [number, number][] = [1.8, 5.2, 8.6].map((t) => [t, t + 2.0]);
    w.field(0, w.len, 0, wallTop, list, ZONES); strips(w, list, 0.8);
  }
  { // middle: toilet wall with staggered vents, corridor bays with railings, two window columns; cream to the ground
    const w = wall(P(B.sm0, B.dM), P(B.sm1, B.dM), cream), U = (s: number) => s - B.sm0, y1 = 12 * FH - 0.35;
    const loggias: [number, number][] = [[U(13.5), U(16.4)], [U(23.9), U(28.1)], [U(28.9), U(31.6)]];
    const wins: [number, number][] = [[U(17.6), U(19.5)], [U(21.0), U(22.9)]];
    const lz: Zone = { y0: FH, y1 };
    // piers and bands: the loggias are cut out from the first floor to the top, the windows storey by storey
    w.plain(0, w.len, 0, FH);
    w.plain(0, w.len, y1, B.par - 0.4);
    let u = 0;
    for (const [a, b] of loggias) {
      const inside = wins.filter(([p, q]) => p > u && q < a);
      if (inside.length) w.field(u, a, FH, y1, inside, [{ y0: FH + 1.26, y1: 11 * FH + 2.72 }]);
      else w.plain(u, a, FH, y1);
      u = b;
    }
    w.plain(u, w.len, FH, y1);
    for (const [a, b] of wins) w.strip(a, b, { y0: FH + 1.26, y1: 11 * FH + 2.72 }, 0.35, C.lintel);
    const floors = Array.from({ length: 11 }, (_, i) => (i + 1) * FH);
    loggias.forEach(([a, b], k) => w.loggia(a, b, floors, FH, 1.7, col('#dccbb2'), (i) => (k === 1 ? i === 2 || i === 9 : (i * 7 + k * 3) % 5 === 0)));
    void lz;
    // vents: two short and one long per storey, the long ones stepped half a storey down (2024 footage, 24:30)
    for (let f = 0; f < 12; f++) {
      const y = f * FH + 1.9;
      for (const s of [-7.4, -2.6, 6.2]) w.vent(U(s) - 0.7, U(s) + 0.7, y, 0.34, 0, 3);
      w.vent(U(10.2) - 1.3, U(10.2) + 1.3, y - 0.9, 0.38, 0, 3);
      w.vent(U(1.8) - 1.1, U(1.8) + 1.1, y - 0.9, 0.38, 0, 3);
    }
    for (const s of [13.0, 28.5]) w.pipe(U(s), 0.2, 12 * FH);
    // ground-floor openings beside the bank: two square service windows and a tall glazed screen
    for (const s of [18.5, 21.9]) { w.box('dark', U(s), 0.005, 0.9, 2.3, 1.5, 0.03, C.dark); w.box('stone', U(s), 0.06, 2.3, 2.4, 1.7, 0.12, C.lintel); }
    w.box('dark', U(26), 0.01, 0.1, 3.3, 3.6, 0.04, C.dark);
    for (let k = 0; k < 4; k++) w.box('metal', U(24.6) + k * 0.95, 0.04, 0.1, 3.3, 0.06, 0.05, C.rail);
  }
  { // south-west wing: steps 2.8 m out, two window columns over the bank
    const step = wall(P(B.sm1, B.dM), P(B.sm1, B.dS));
    step.plain(0, step.len, 0, wallTop + 0.9);
    const w = wall(P(B.sm1, B.dS), P(B.s1, B.dS)), list: [number, number][] = [[1.9, 4.5], [7.6, 10.4]];
    const zg: Zone = { y0: FH + 1.26, y1: 2 * FH + 2.72 }, zm: Zone = { y0: 3 * FH + 1.26, y1: 11 * FH + 2.72 };
    w.field(0, w.len, 0, wallTop + 0.9, list, [zg, zm]);
    for (const [a, b] of list) { w.strip(a, b, zg, 0.4, C.base); w.strip(a, b, zm, 0.4, C.lintel); const y0 = FH + 2.81, p = w.at(a, -0.38), q = w.at(b, -0.38); kit.buf('plaster', p[0], p[1]).wallQuad(p, q, y0, 2 * FH + 1.26, C.spandrel, 0.5); }
    w.box('stone', w.len / 2 + 0.2, 0.22, 3 * FH - 0.22, 3 * FH + 0.12, w.len + 0.4, 0.44, C.ledge);
    // the campus bank's front: a long blue fascia, a glass door in a dark frame, a roller shutter
    w.box('paint', 6.4, 0.16, 3.0, 4.05, 11.6, 0.3, col('#1d3f7c'));
    { const q = w.at(6.4, 0.32); kit.signQuad(signs.west.bank, q[0], 3.525, q[1], 11.6, 1.03, w.n[0], w.n[1], true); }
    w.box('dark', 9.7, 0.02, 0.05, 2.9, 1.9, 0.08, C.dark);
    w.box('glass', 9.7, 0.075, 0.1, 2.45, 1.3, 0.03, col('#4a5a62'));
    w.box('metal', 9.7, 0.09, 0.9, 1.5, 0.05, 0.05, col('#b9bcc0'));
    w.box('metal', 3.1, 0.03, 0.05, 2.75, 2.0, 0.06, col('#8d8f90'));
    for (let k = 0; k < 9; k++) w.box('metal', 3.1, 0.07, 0.25 + k * 0.28, 0.27 + k * 0.28, 1.96, 0.03, col('#77797b'));
    const at = south.at(0.4, 0.62); // projecting ATM box sign at the corner, over the pavement
    kit.box('paint', at[0], 3.45, at[1], 0.2, 1.3, 1.1, south.rot, col('#1b63b4'), 0.5);
    for (const sg of [-1, 1]) kit.signQuad(signs.west.atm, at[0] + south.t[0] * 0.105 * sg, 3.45, at[1] + south.t[1] * 0.105 * sg, 1.1, 1.3, south.t[0] * sg, south.t[1] * sg, true);
  }

  // ---------------------------------------------------------------- underside over the enterable core and the core's shadow walls
  const sf = ctx.soffits.get('grey', P(0, 20)[0], P(0, 20)[1]);
  sf.flatPoly(rect(-BE_WING, BE_WING, 10, 32), BE_LEVELS.top, undefined, 2, true);
  sf.flatPoly(rect(-B.tower.s, B.tower.s, 0.2, 10), BE_LEVELS.top, undefined, 2, true);
  // (the notch faces are never seen, the interior has its own walls; they keep the sun out of the rooms)
  const notch: V2[] = [P(9, 0.6), P(9, 10), P(BE_WING, 10), P(BE_WING, 32), P(-BE_WING, 32), P(-BE_WING, 10), P(-9, 10), P(-9, 0.6)];
  for (let i = 0; i + 1 < notch.length; i++) { const w = wall(notch[i], notch[i + 1]); w.plain(0, w.len, 0, BE_LEVELS.top); }

  buildTower(ctx);
  buildRoof(ctx);
}

// ================================================================================================ entrance tower
function buildTower(ctx: ShellCtx): void {
  const { kit } = ctx, T = B.tower, fac = { floorH: FH, top: T.top, seed: 211 };
  const wall = (a: V2, b: V2) => new BayWall(ctx, a, b, 'bblockTower', fac);
  const y0 = T.y0;
  const e = wall(P(T.s, T.d0), P(-T.s, T.d0)), U = (s: number) => T.s - s;
  e.plain(0, U(T.slot), y0, T.head); e.plain(U(-T.slot), e.len, y0, T.head);
  e.plain(0, e.len, T.head, T.top);
  // the portal: deep cheeks, dark head, glazing with stone spandrels at its back
  e.side(U(T.slot), 0, T.d0 - T.slotD, y0, T.head, 1); e.side(U(-T.slot), 0, T.d0 - T.slotD, y0, T.head, -1);
  e.flat(U(T.slot), U(-T.slot), 0, T.d0 - T.slotD, T.head, false);
  {
    const out = T.d0 - T.slotD + 0.02, w2 = T.slot * 2, u = T.s;
    e.box('glass', u, out, y0, T.head - 0.05, w2, 0.05, col('#46535b'));
    for (let y = 4 * FH; y < T.head - 1; y += FH) e.box('stone', u, out + 0.08, y - 0.32, y + 0.3, w2, 0.12, col('#a89883'));
    for (const s of [-1.6, 0, 1.6]) e.box('metal', u + s, out + 0.06, y0, T.head - 0.05, 0.08, 0.08, col('#3a3d41'));
  }
  // sides, back over the roof, underside over the portico
  const s0 = wall(P(T.s, T.d1), P(T.s, T.d0)), s1 = wall(P(-T.s, T.d0), P(-T.s, T.d1)), bk = wall(P(-T.s, T.d1), P(T.s, T.d1));
  for (const w of [s0, s1]) w.plain(0, w.len, y0, T.top);
  bk.plain(0, bk.len, B.top, T.top);
  ctx.soffits.get('grey', P(0, 0)[0], P(0, 0)[1]).flatPoly(rect(-T.s, T.s, T.d0, 0.3), y0, undefined, 2, true);
  roofPiece(ctx, rect(-T.s, T.s, T.d0, T.d1), T.top - 0.5, 211);
  for (const [a, b] of [[P(-T.s, T.d0 + 0.2), P(T.s, T.d0 + 0.2)], [P(T.s, T.d1 - 0.2), P(-T.s, T.d1 - 0.2)], [P(T.s - 0.2, T.d0), P(T.s - 0.2, T.d1)], [P(-T.s + 0.2, T.d1), P(-T.s + 0.2, T.d0)]] as [V2, V2][]) parapetFace(ctx, a, b, T.top - 0.5, T.top, 211);
  for (const w of [e, s0, s1, bk]) w.box('stone', w.len / 2, -0.12, T.top, T.top + 0.1, w.len + 0.1, 0.36, col('#b39e80'));
  // seven narrow window pairs in three rows under the coping: tall, small square, medium (19:28 key frame)
  for (let k = 0; k < 7; k++) {
    const u = T.s + (k - 3) * 2.72;
    for (const [yb, h, w] of [[T.top - 3.5, 2.4, 1.3], [T.top - 5.6, 0.75, 1.1], [T.top - 8.4, 1.6, 1.2]] as [number, number, number][]) {
      e.box('glass', u, 0.012, yb, yb + h, w, 0.03, col('#6d7a80'));
      e.box('paint', u, 0.03, yb, yb + h, 0.1, 0.05, C.frame);
      for (const [x, ww, a, b] of [[u - w / 2, 0.09, yb, yb + h], [u + w / 2, 0.09, yb, yb + h], [u, w + 0.1, yb - 0.08, yb], [u, w + 0.1, yb + h, yb + h + 0.08]]) e.box('stone', x, 0.05, a, b, ww, 0.1, col('#c9b698'));
    }
  }
  kit.collision.addPolygon(rect(-T.s, T.s, T.d0, 0), T.top - y0, 'concrete', 'bld:bblock_tower_front', y0);
}

// ================================================================================================ roof
function buildRoof(ctx: ShellCtx): void {
  const { kit } = ctx, Y = B.top, yt = Y - FH, par = B.par - 0.4;
  const roof = (s0: number, s1: number, d0: number, d1: number, y = Y) => roofPiece(ctx, rect(s0, s1, d0, d1), y, SEED);
  const bx = (key: Parameters<ShellCtx['kit']['box']>[0], s0: number, s1: number, d0: number, d1: number, y0: number, y1: number, c: THREE.Color) => { const q = P((s0 + s1) / 2, (d0 + d1) / 2); kit.box(key, q[0], (y0 + y1) / 2, q[1], Math.abs(s1 - s0), y1 - y0, Math.abs(d1 - d0), ROT, c, 0.5); };
  // sunken roof terraces under white concrete pergola frames, west of the two light wells
  const np = { s0: -28.8, s1: -11.6, d0: 24.6, d1: B.dN - 0.5 }, sp = { s0: 11.6, s1: 30.2, d0: 26.2, d1: B.dM - 0.5 };
  roof(B.s0, np.s0, 0, B.dN); roof(np.s0, np.s1, 0, np.d0); roof(np.s0, np.s1, np.d1, B.dN); roof(np.s1, B.sm0, 0, B.dN);
  roof(B.sm0, sp.s0, 0, B.dM); roof(sp.s0, sp.s1, 0, sp.d0); roof(sp.s0, sp.s1, sp.d1, B.dM); roof(sp.s1, B.sm1, 0, B.dM);
  roof(B.sm1, B.s1, 0, B.dS);
  for (const [t, nx, nd] of [[np, 5, 2], [sp, 5, 3]] as [typeof np, number, number][]) {
    roof(t.s0, t.s1, t.d0, t.d1, yt);
    const q = [P(t.s0, t.d0), P(t.s1, t.d0), P(t.s1, t.d1), P(t.s0, t.d1)];
    // walls of the well face inwards: P winds clockwise seen from above in the (s, d) frame
    for (let i = 0; i < 4; i++) parapetFace(ctx, q[(i + 1) % 4], q[i], yt, Y, SEED);
    for (let k = 0; k < nx; k++) { const s = t.s0 + ((t.s1 - t.s0) * k) / (nx - 1); bx('concrete', s - 0.45, s + 0.45, t.d0 - 0.4, t.d1 + 0.4, Y + 0.02, Y + 0.95, C.pergola); }
    for (let k = 0; k < nd; k++) { const d = t.d0 + ((t.d1 - t.d0) * k) / (nd - 1); bx('concrete', t.s0 - 0.45, t.s1 + 0.45, d - 0.45, d + 0.45, Y + 0.02, Y + 0.95, C.pergola); }
  }
  // parapets (inside faces) and copings: raised with the cornice on the east, south and north, lower on the west
  const edge = (a: [number, number], b: [number, number], y1: number) => {
    const p = P(...a), q = P(...b);
    const w = new BayWall(ctx, p, q, 'bblock', { floorH: FH, top: B.par, seed: SEED });
    const i0 = w.at(0, -0.25), i1 = w.at(w.len, -0.25);
    parapetFace(ctx, i1, i0, Y, y1, SEED);
    w.box('concrete', w.len / 2, -0.11, y1, y1 + 0.07, w.len + 0.1, 0.36, col('#cfc4b0'));
    if (y1 < B.par) w.plain(0, w.len, Y, y1);
  };
  edge([B.s1, 0], [B.tower.s, 0], B.par); edge([-B.tower.s, 0], [B.s0, 0], B.par); edge([B.s0, 0], [B.s0, B.dN], B.par); edge([B.s1, B.dS], [B.s1, 0], B.par);
  edge([B.s0, B.dN], [B.sm0, B.dN], B.par); edge([B.sm0, B.dN], [B.sm0, B.dM], par); edge([B.sm0, B.dM], [B.sm1, B.dM], par); edge([B.sm1, B.dM], [B.sm1, B.dS], par); edge([B.sm1, B.dS], [B.s1, B.dS], par);
  // the light well of the block shows as two long skylights, one each side of the middle bar
  for (const [s0, s1] of [[-25.5, -10.5], [10.5, 27.6]]) {
    const d0 = 13.6, d1 = 23.4, m = (d0 + d1) / 2;
    bx('plaster', s0 - 0.35, s1 + 0.35, d0 - 0.35, d0, Y, Y + 0.9, C.pergola); bx('plaster', s0 - 0.35, s1 + 0.35, d1, d1 + 0.35, Y, Y + 0.9, C.pergola);
    bx('plaster', s0 - 0.35, s0, d0, d1, Y, Y + 0.9, C.pergola); bx('plaster', s1, s1 + 0.35, d0, d1, Y, Y + 0.9, C.pergola);
    const g = kit.buf('glass', P(0, m)[0], P(0, m)[1]), fr = kit.buf('metal', P(0, m)[0], P(0, m)[1]);
    const p3 = (s: number, d: number, y: number): [number, number, number] => { const q = P(s, d); return [q[0], y, q[1]]; };
    for (const sg of [-1, 1]) { // two slopes to a low ridge
      const e = sg < 0 ? d0 : d1, len = Math.hypot(e - m, 1.3), nx = (sg * 1.3) / len, ny = Math.abs(e - m) / len, n = [D[0] * nx, ny, D[1] * nx];
      const q = [p3(s0, e, Y + 0.75), p3(s1, e, Y + 0.75), p3(s1, m, Y + 2.05), p3(s0, m, Y + 2.05)], i = q.map((v) => g.vert(v[0], v[1], v[2], n[0], n[1], n[2], 0, 0, C.glassGreen));
      if (sg < 0) g.quad(i[0], i[3], i[2], i[1]); else g.quad(i[0], i[1], i[2], i[3]);
      for (let s = s0; s <= s1 + 0.01; s += (s1 - s0) / 8) fr.beam(p3(s, e, Y + 0.8), p3(s, m, Y + 2.1), 0.1, 0.08, C.pergola);
      for (const f of [0.33, 0.66]) fr.beam(p3(s0, e + (m - e) * f, Y + 0.8 + 1.3 * f), p3(s1, e + (m - e) * f, Y + 0.8 + 1.3 * f), 0.07, 0.07, C.pergola);
    }
  }
  // white-framed slots over the stairs and lift shafts between the wells and the east face
  for (const d of [4.6, 7.2, 9.8]) { bx('plaster', -25, -11, d - 0.35, d + 0.35, Y, Y + 0.7, C.pergola); bx('dark', -24.6, -11.4, d + 0.45, d + 1.9, Y, Y + 0.12, C.dark); }
  bx('dark', 21.2, 25.6, 3.4, 12.6, Y, Y + 0.12, C.dark);
  for (const [a, b, c, d] of [[20.6, 26.2, 2.8, 3.4], [20.6, 26.2, 12.6, 13.2], [20.6, 21.2, 2.8, 13.2], [25.6, 26.2, 2.8, 13.2]]) bx('plaster', a, b, c, d, Y, Y + 0.8, C.pergola);
  bx('dark', 17.4, 19.6, 3.0, 12.4, Y, Y + 0.1, C.dark);
  // stair heads and tank rooms
  for (const [s0, s1, d0, d1, h] of [[33.6, 36.4, 31.0, 36.5, 2.7], [38.6, 42.6, 26.4, 28.6, 2.4], [40.2, 42.0, 41.0, 43.5, 2.2], [-9.6, -6.2, 33.5, 40.5, 2.8], [-33.0, -30.2, 1.6, 8.0, 2.6]]) {
    bx('plaster', s0, s1, d0, d1, Y, Y + h, C.cabin);
    bx('concrete', s0 - 0.2, s1 + 0.2, d0 - 0.2, d1 + 0.2, Y + h, Y + h + 0.14, C.pergola);
    kit.collision.addPolygon(rect(s0, s1, d0, d1), h, 'concrete', 'be:roof', Y);
  }
  // black water tanks behind the south stair head
  for (const [s, d] of [[34.3, 38.6], [35.7, 38.6], [34.3, 40.6], [35.7, 40.6]]) { const q = P(s, d); ctx.tanks.push(new THREE.Matrix4().compose(new THREE.Vector3(q[0], Y + 0.3, q[1]), new THREE.Quaternion(), new THREE.Vector3(0.75, 1.5, 0.75))); }
  // solar fields: north bar, middle bar (three long rows), a strip north of the south bar
  const tilt = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ROT, 0)).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), -0.16));
  const panels = (s0: number, s1: number, d0: number, d1: number, rows: number) => {
    const rs = (s1 - s0) / rows;
    for (let r = 0; r < rows; r++) for (let d = d0; d + 4 <= d1 + 0.01; d += 4.08) {
      const q = P(s0 + rs * (r + 0.5), d + 2);
      ctx.solar.push(new THREE.Matrix4().compose(new THREE.Vector3(q[0], Y + 0.75, q[1]), tilt, new THREE.Vector3(rs - 0.75, 0.05, 4)));
    }
  };
  panels(-39, -33.6, 2.5, 34.5, 2);
  panels(-9, 9.6, 8, 32.5, 6);
  panels(-4.5, 9.6, 34.5, 46.5, 4);
  panels(28.6, 31.4, 3, 23.5, 1);
}

/**
 * Transformer yard on the back road, just past the bank corner (2024 walk 23:34, 24:27–24:30): a raised slab along the
 * road with a chain-link cage on steel posts round two transformers, danger plates and three steps at its west end.
 */
export function buildTransformerYard(kit: ShellCtx['kit'], signs: SignUVs): void {
  const x0 = -80.2, x1 = -69.6, z0 = -112.6, z1 = -109.7, y = 0.6, h = 2.5, post = col('#8f9496'), xm = (x0 + x1) / 2, zm = (z0 + z1) / 2;
  kit.box('concrete', xm, y / 2, zm, x1 - x0, y, z1 - z0, 0, col('#a7a299'), 0.5);
  for (let k = 0; k < 3; k++) kit.box('concrete', x0 - 0.17 - 0.34 * (2 - k), (y * (k + 1)) / 8, zm + 0.5, 0.34, (y * (k + 1)) / 4, 1.7, 0, col('#9b968d'), 0.5);
  const n = 7;
  for (let k = 0; k <= n; k++) { const x = x0 + 0.1 + ((x1 - x0 - 0.2) * k) / n; kit.box('metal', x, y + h / 2, z1 - 0.1, 0.07, h, 0.07, 0, post); }
  for (const [a, b] of [[[x0 + 0.1, z1 - 0.1], [x1 - 0.1, z1 - 0.1]], [[x1 - 0.1, z1 - 0.1], [x1 - 0.1, z0 + 0.1]], [[x0 + 0.1, z0 + 0.1], [x0 + 0.1, z1 - 0.1]]] as [V2, V2][]) {
    kit.buf('mesh', xm, zm).wallQuad(a, b, y + 0.05, y + h, col('#7d8386'), 1, true);
    for (const yy of [y + 0.08, y + h * 0.5, y + h]) kit.segBox('metal', a, b, yy - 0.025, yy + 0.025, 0.05, post);
  }
  for (const [x, c] of [[-77.2, '#4b5a52'], [-72.6, '#54605a']] as [number, string][]) { // tank, cooling fins, bushings
    kit.box('paint', x, y + 0.85, zm - 0.1, 1.9, 1.5, 1.1, 0, col(c));
    for (let k = 0; k < 7; k++) kit.box('paint', x - 0.78 + k * 0.26, y + 0.85, zm - 0.1, 0.05, 1.2, 1.55, 0, col(c));
    for (const dx of [-0.5, 0, 0.5]) kit.buf('polished', xm, zm).cylinder(x + dx, y + 1.6, zm - 0.1, 0.07, 0.35, 6, col('#7a4a36'));
  }
  for (const x of [-78.4, -74.6, -71.2]) kit.signQuad(signs.west.danger, x, y + 1.8, z1 - 0.04, 0.75, 0.45, 0, 1, false);
  kit.collision.addPolygon([[x0, z0], [x1, z0], [x1, z1], [x0, z1]], y + h, 'metal', 'yard');
}

/** Dark steel Warren-truss footbridge from the library to the south face: open sides, one storey tall. */
export function buildBEBridge(kit: ShellCtx['kit'], x: number, zS: number, zN: number, y: number): void {
  const w = 3.2, h = 3.9, dark = col('#33363a'), b: GeoBuffer = kit.buf('metal', x, (zS + zN) / 2), zc = (zS + zN) / 2, L = zS - zN;
  kit.box('metal', x, y + 0.15, zc, w, 0.3, L, 0, dark);
  kit.box('concrete', x, y + 0.33, zc, w - 0.4, 0.06, L, 0, col('#8f8c86'));
  kit.box('metal', x, y + h - 0.06, zc, w + 0.1, 0.12, L, 0, dark);
  for (const s of [-1, 1]) {
    const xs = x + (s * w) / 2;
    b.beam([xs, y + 0.25, zS], [xs, y + 0.25, zN], 0.24, 0.5, dark);
    b.beam([xs, y + h - 0.25, zS], [xs, y + h - 0.25, zN], 0.24, 0.42, dark);
    const n = Math.max(4, Math.round(L / 2.1));
    for (let k = 0; k < n; k++) {
      const za = zS - (L * k) / n, zb = zS - (L * (k + 1)) / n, zm = (za + zb) / 2;
      b.beam([xs, y + 0.5, za], [xs, y + h - 0.45, zm], 0.14, 0.16, dark);
      b.beam([xs, y + h - 0.45, zm], [xs, y + 0.5, zb], 0.14, 0.16, dark);
    }
    // guard rails and mesh lines inside the truss
    for (const dy of [0.85, 1.2, 1.55]) b.beam([xs - s * 0.14, y + dy, zS], [xs - s * 0.14, y + dy, zN], 0.03, 0.04, col('#55595d'));
  }
  kit.collision.addPolygon([[x - w / 2, zN], [x + w / 2, zN], [x + w / 2, zS], [x - w / 2, zS]], h, 'metal', 'bridge', y);
}
