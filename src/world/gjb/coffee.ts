import * as THREE from 'three';
import { GJB_G, type V2 } from '../layout';
import type { GeoBuffer } from '../buildings';
import { pieceAt } from '../dressing/furniture';
import { col, type WorldKit } from '../kit';
import type { SignUVs } from '../signs';
import { highChair, shell } from './seats';
import { rect, type GroupKit } from './util';

/**
 * The coffee stall on the right (west) as one comes in by GJB's side entrance: owner, 2027-01-01. A rounded kiosk in a recess behind a dark
 * blue frame, its counter green over a cream foot, a cake case let into it, cream canopy with warm lamps; oak shelves along the wall south of
 * it. Source: gjb_tour 7:36–7:41. The name "third cup" is invented. Ours: the high tables in front of it, prices, what was left standing.
 * Heights are local (gjb/ground.ts lifts all of it to the hall's floor).
 */
const BX = 25.3, BZ = -103.2, X0 = 22.9, X1 = 24.9, ZN = -102.55, ZS = -99.2, R = 0.34, TOP = 1.06, C0 = 2.03, C1 = 2.43, CASE: V2 = [-101.85, -100.75];
const GREEN = col('#a2ad66'), CREAM = col('#d9d2b6'), CANOPY = col('#cfc9ae'), NAVY = col('#27324d'), DARK = col('#1d1e20'), INOX = col('#a9aeb1'), OAK = col('#b98f57'), OAK_DK = col('#7d5f3a');
type P3 = [number, number, number];
/** Looking to +x (furniture/models.ts counts from +z). */
const EAST = Math.PI / 2;

/** Line of the kiosk's front: from the wall along the north end, round the corner, south to `z1` (or the straight piece z0 … z1 alone). */
const nose = (z1: number, grow = 0): V2[] => { const e = X1 + grow, n = ZN - grow, r = R + grow, out: V2[] = [[X0, n], [(X0 + e - r) / 2, n]]; for (let i = 0; i <= 8; i++) { const a = (i / 8) * (Math.PI / 2); out.push([e - r + Math.sin(a) * r, n + r - Math.cos(a) * r]); } out.push([e, (n + r + z1) / 2], [e, z1]); return out; };
/** Upright skin along a line, bulging by `b` between its edges. */
function skin(B: GeoBuffer, line: V2[], y0: number, y1: number, c: THREE.Color, up: P3, b = 0): void {
  const n = line.length - 1, N = line.map((_, i) => { const p = line[Math.max(0, i - 1)], q = line[Math.min(n, i + 1)], l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1; return [-(q[1] - p[1]) / l, (q[0] - p[0]) / l] as V2; });
  const s = N[n >> 1][0] * up[0] + N[n >> 1][1] * up[2] < 0 ? -1 : 1;
  shell(B, (u, v) => { const t = Math.max(0, Math.min(n, u * n)), i = Math.min(n - 1, Math.floor(t)), f = t - i, o = -b * s * Math.pow(Math.abs(2 * v - 1), 4), L = (k: 0 | 1) => line[i][k] + (line[i + 1][k] - line[i][k]) * f + (N[i][k] + (N[i + 1][k] - N[i][k]) * f) * o; return [L(0), y0 + (y1 - y0) * v, L(1)]; }, n, b ? 8 : 1, 0, up, c, 1);
}

export function buildCoffee(kit: WorldKit, g: GroupKit, signs: SignUVs): void {
  kiosk(kit, g, signs);
  shelves(kit, g);
  tables(kit, g);
}

function kiosk(kit: WorldKit, g: GroupKit, signs: SignUVs): void {
  const c = kit.collision, P = g.b('paint'), M = g.b('metal'), D = g.b('dark'), S = signs.s52, out: P3 = [1, 0, -1], [k0, k1] = CASE, ym = (ZN + ZS) / 2;
  // body: cream foot, green above it, both round the corner; the cake case is let into the green
  skin(P, nose(ZS), 0.05, 0.34, CREAM, out); skin(P, nose(ZS), 0.34, 0.56, GREEN, out); skin(P, nose(k0), 0.56, 1.02, GREEN, out); skin(P, [[X1, k1], [X1, ZS]], 0.56, 1.02, GREEN, [1, 0, 0]);
  g.box('dark', (X0 + X1) / 2 - 0.03, 0.026, ym + 0.02, X1 - X0 - 0.08, 0.05, ZS - ZN - 0.08, 0, DARK);
  P.wallQuad([X1, ZS], [X0, ZS], 0.05, 0.34, CREAM); P.wallQuad([X1, ZS], [X0, ZS], 0.34, 1.02, GREEN); P.wallQuad([X0, ZS], [X1, ZS], 0.05, 1.02, CREAM);
  // counter top: the nose, the two pieces beside the case, a dark edge all round; inside, the floor and the back of the counter
  const F = X1 - 0.66, edge = nose(k0, 0.02); skin(D, edge, 1.02, TOP, DARK, out); D.flatPoly([...edge.slice(1), [F, k0], [F, ZN + 0.5], [X0, ZN + 0.5], edge[0]], TOP, DARK, 1);
  g.box('dark', (F + X1 + 0.02) / 2, 1.04, (k1 + ZS) / 2, X1 + 0.02 - F, 0.04, ZS - k1 + 0.02, 0, DARK);
  g.box('polished', (X0 + F) / 2, 0.06, ym + 0.1, F - X0, 0.02, ZS - ZN - 0.3, 0, col('#77756f')); g.box('paint', F, 0.55, (ZN + 0.5 + ZS) / 2, 0.03, 0.96, ZS - ZN - 0.54, 0, CREAM);
  // the wall behind: cream panels, a worktop, the machine, the menu
  g.box('paint', X0 + 0.05, 1.05, ym, 0.05, 2.0, ZS - ZN - 0.04, 0, CREAM); g.box('paint', X0 + 0.3, 0.47, ym + 0.1, 0.46, 0.84, ZS - ZN - 0.3, 0, CREAM); g.box('dark', X0 + 0.31, 0.91, ym + 0.1, 0.5, 0.04, ZS - ZN - 0.3, 0, DARK);
  kit.signQuad(S.menu, X0 + 0.084, 1.72, -100.0, 1.36, 0.566, 1, 0, true); kit.signQuad(S.snacks, X0 + 0.084, 1.72, -101.5, 1.36, 0.42, 1, 0, true);
  pieceAt('espresso', X0 + 0.3, 0.93, -101.45, EAST); pieceAt('grinder', X0 + 0.32, 0.93, -100.84, EAST + 0.06);
  for (let i = 0; i < 4; i++) pieceAt(`cup_paper~${[9, 14, 6, 11][i]}`, X0 + 0.22 + (i % 2) * 0.1, 0.93, -100.5 + i * 0.1, 0);
  pieceAt('kettle', X0 + 0.3, 0.93, -99.6, 0.4); pieceAt('bottle_small~1', X0 + 0.2, 0.93, -99.95, 0); pieceAt('bottle_small~1', X0 + 0.19, 0.93, -99.86, 1, 0xd9c9a0);
  // north end: green tower with a glazed niche of bottles; south end: a pier that carries the canopy
  const tx = X1 - 0.34, tz = ZN + 0.34, tw = 0.62;
  for (const [a, b, y0, y1] of [[tz, tz + 0.1, TOP, C0 + 0.02], [tz + tw - 0.1, tz + tw, TOP, C0 + 0.02], [tz, tz + tw, TOP, 1.2], [tz, tz + tw, 1.86, C0 + 0.02]]) g.box('paint', tx, (y0 + y1) / 2, (a + b) / 2, 0.24, y1 - y0, b - a, 0, GREEN);
  g.box('paint', tx - 0.1, 1.53, tz + tw / 2, 0.03, 0.66, tw, 0, col('#c3cb95')); g.pane([tx + 0.115, tz + 0.1], [tx + 0.115, tz + tw - 0.1], 1.2, 1.86);
  for (const y of [1.42, 1.64]) g.box('metal', tx, y, tz + tw / 2, 0.2, 0.012, tw - 0.2, 0, INOX); g.light(tx + 0.02, 1.85, tz + tw / 2, 0.06, 0.02, tw - 0.24);
  const BOT = [0x3b2a1e, 0x8a2b22, 0x7a5a1e, 0x2f4f3a]; for (let i = 0; i < 11; i++) { const y = [1.2, 1.426, 1.646][i % 3], z = tz + 0.15 + ((i * 0.37) % 1) * (tw - 0.3); pieceAt('bottle_small~0', tx + 0.02 - (i % 2) * 0.06, y, z, i, BOT[i % 4], false); }
  g.box('paint', X0 + 1.0, 1.53, ZS + -0.03, 0.9, C0 - TOP + 0.06, 0.06, 0, CREAM); g.box('paint', X1 - 0.3, 1.53, ZS - 0.03, 0.07, C0 - TOP + 0.06, 0.07, 0, GREEN);
  // canopy: cream, soft edges, the name on it, a line of light under its front and two glass globes
  skin(P, nose(ZS + 0.05, 0.05), C0, C1, CANOPY, out, 0.07); P.flatPoly([...nose(ZS + 0.05, -0.02), [X0, ZS + 0.05]], C0, CANOPY, 1, true); P.flatPoly([...nose(ZS + 0.05, -0.02), [X0, ZS + 0.05]], C1, CANOPY, 1); P.wallQuad([X1 - 0.01, ZS + 0.05], [X0, ZS + 0.05], C0, C1, CANOPY);
  kit.signQuad(S.coffee, X1 + 0.075, (C0 + C1) / 2, ym + 0.34, 1.42, 0.32, 1, 0, true);
  g.light(X1 - 0.16, C0 - 0.005, ym + 0.2, 0.05, 0.02, ZS - ZN - 1.0);
  for (const z of [-101.35, -99.95]) { M.beam([X1 - 0.5, C0, z], [X1 - 0.5, 1.93, z], 0.012, 0.012, DARK); shell(g.lights, (u, v) => { const a = u * Math.PI * 2, t = v * Math.PI; return [X1 - 0.5 + Math.cos(a) * Math.sin(t) * 0.085, 1.85 + Math.cos(t) * 0.08, z + Math.sin(a) * Math.sin(t) * 0.085]; }, 12, 8, 0, 'out', col('#ffffff')); }
  cakes(g, k0, k1, F);
  // what was left on the counter: the till, the tray of paper cups, a jar of biscuits, sachets
  pieceAt('till', X1 - 0.36, TOP, -100.35, -EAST + 0.15);
  for (const [x, z, n] of [[0.16, -99.98, 8], [0.16, -99.86, 5], [0.27, -99.92, 12], [0.2, -99.42, 1]]) pieceAt(`cup_paper~${n}`, X1 - x, TOP, z, x * 9);
  pieceAt('jar', X1 - 0.2, TOP, -99.64, 0.5);
  // the frame round the recess, dark blue, flush with the white wall beside it
  g.box('paint', BX - 0.05, 1.33, BZ + 0.09, 0.14, 2.64, 0.12, 0, NAVY); g.box('paint', BX - 0.05, 2.545, (BZ - 95.06) / 2, 0.14, 0.21, -95.06 - BZ, 0, NAVY); g.box('paint', (X0 + BX) / 2, 2.545, -95.11, BX - X0, 0.21, 0.1, 0, NAVY);
  g.box('paint', BX - 0.05, 2.84, (BZ - 95.06) / 2, 0.1, 0.38, -95.06 - BZ, 0, col('#efeeea')); g.box('paint', (X0 + BX) / 2, 2.84, -95.11, BX - X0, 0.38, 0.06, 0, col('#efeeea')); // (white over the frame, up to the slats)
  g.box('dark', (X0 + BX) / 2, 2.64, (BZ + ZS) / 2, BX - X0 - 0.1, 0.02, ZS - BZ, 0, DARK); // (the slats end at the frame)
  kit.lampPoints.push(new THREE.Vector3(X1 - 0.1, GJB_G.y + 1.95, ym + 0.1));
  // the bin in the gap beside it: brown, a bag over its rim, a grey domed lid with a flap
  pieceAt('bin_dome', X1 - 0.02, 0.03, (ZN + BZ) / 2 + 0.03, EAST);
  // solid: the stall as high as its counter, the wall behind it, the tower, the canopy overhead; the gap beside it up to the white wall
  c.addPolygon(rect(X0 - 0.05, ZN - 0.02, X1 + 0.02, ZS + 0.02), TOP, 'wood', 'desk'); c.addPolygon(rect(X0 - 0.05, BZ, X1 - 0.3, ZN), 1.9, 'wood', 'prop'); c.addPolygon(rect(X0 - 0.05, ZN, X0 + 0.1, ZS), C0 - TOP, 'wood', 'prop', TOP);
  c.addPolygon(rect(X1 - 0.3, BZ, X1 + 0.22, ZN), 0.96, 'metal', 'prop'); c.addPolygon(rect(tx - 0.12, tz, tx + 0.12, tz + tw), C0 - TOP, 'wood', 'prop', TOP); c.addPolygon(rect(X0 + 0.55, ZS - 0.06, X0 + 1.45, ZS), C0 - TOP, 'wood', 'prop', TOP); c.addPolygon(rect(X0, ZN - 0.05, X1 + 0.05, ZS + 0.05), C1 - C0, 'wood', 'prop', C0);
  c.addPolygon(rect(k1 - k1 + F, k0, X1, k1), 0.4, 'metal', 'prop', TOP);
}

/** Cake case in the counter: black posts, clear panes, three glass shelves, warm light in its lid. */
function cakes(g: GroupKit, z0: number, z1: number, xb: number): void {
  const P = g.b('paint'), y0 = 0.56, y1 = 1.46, x0 = xb, x1 = X1 + 0.005, zm = (z0 + z1) / 2, w = z1 - z0;
  for (const x of [x0 + 0.015, x1 - 0.015]) for (const z of [z0 + 0.015, z1 - 0.015]) g.box('dark', x, (y0 + y1) / 2, z, 0.03, y1 - y0, 0.03, 0, DARK);
  g.box('dark', (x0 + x1) / 2, y1, zm, x1 - x0, 0.05, w, 0, DARK); g.box('dark', (x0 + x1) / 2, y0 + 0.02, zm, x1 - x0, 0.04, w, 0, DARK); g.box('paint', x0 + 0.02, (y0 + y1) / 2, zm, 0.02, y1 - y0, w - 0.04, 0, col('#e6dfcb'));
  g.pane([x1 - 0.008, z0 + 0.03], [x1 - 0.008, z1 - 0.03], y0 + 0.04, y1); for (const z of [z0 + 0.01, z1 - 0.01]) g.pane([x0 + 0.03, z], [x1 - 0.03, z], TOP, y1);
  for (const z of [z0 + 0.004, z1 - 0.004]) g.box('paint', (x0 + x1) / 2, (y0 + TOP) / 2, z, x1 - x0 - 0.04, TOP - y0, 0.008, 0, CREAM);
  g.light(x1 - 0.06, y1 - 0.035, zm, 0.03, 0.02, w - 0.12);
  const ys = [y0 + 0.045, 0.82, 1.03, 1.24]; for (const y of ys.slice(1)) g.box('metal', (x0 + x1) / 2, y - 0.006, zm, x1 - x0 - 0.1, 0.01, w - 0.06, 0, col('#8f979b'));
  // bottles below; then puffs, slices, buns: thinned out, some plates nearly empty
  for (let i = 0; i < 9; i++) if (i !== 5) pieceAt('bottle_small~0', x1 - 0.2 + (i % 2) * 0.05, ys[0], z0 + 0.1 + i * 0.113, i, [0x8a2b22, 0x31566b, 0x7d4a1e][i % 3], false);
  for (let j = 1; j < 4; j++) for (let i = 0; i < 3; i++) for (const a of [0, 1]) { const q = i + j * 3 + a * 5; if (q % 5 === 3) continue; pieceAt(`cakes~${q % 5}~${q}~${1 + (q * 7) % 4}`, x0 + 0.19 + a * 0.28, ys[j], z0 + 0.2 + i * 0.35, q * 1.3, undefined, false); }
}

/** Oak shelves along the wall, south of the stall: open squares of different heights, drawers below, hardly anything left in them. */
function shelves(kit: WorldKit, g: GroupKit): void {
  const x0 = X0 + 0.02, d = 0.42, z0 = ZS + 0.06, n = 6, w = (-95.2 - z0) / n, xm = x0 + d / 2, H = 2.36, bx = (y: number, a: number, b: number, t = 0.032) => g.box('wood', xm, y, (a + b) / 2, d, t, b - a, 0, OAK, 0.6);
  for (let i = 0; i <= n; i++) g.box('wood', xm, H / 2 + 0.02, z0 + i * w, d + 0.01, H, i === 3 ? 0.06 : 0.034, 0, OAK, 0.6);
  bx(0.05, z0, z0 + n * w, 0.08); bx(H + 0.02, z0, z0 + n * w, 0.045);
  for (let i = 0; i < n; i++) {
    const a = z0 + i * w, b = a + w, low = i % 3 === 1;
    for (const y of i % 2 ? [0.62, 1.16, 1.72] : [0.62, 0.98, 1.4, 1.88]) bx(y, a, b);
    if (low) for (const y of [0.22, 0.48]) { g.box('wood', x0 + d - 0.01, y, a + w / 2, 0.03, 0.24, w - 0.05, 0, col('#c59c63'), 0.6); g.box('metal', x0 + d + 0.015, y + 0.02, a + w / 2, 0.016, 0.014, 0.22, 0, INOX); }
    else { bx(0.34, a, b, 0.026); g.box('wood', xm, 0.34, a + w / 2, d - 0.02, 0.56, 0.026, 0, OAK, 0.6); }
    if (i % 2 === 0) g.box('wood', xm, 1.64, a + w / 2, d - 0.02, 0.46, 0.026, 0, OAK, 0.6);
  }
  g.box('granite', x0 + 0.012, H / 2, z0 + (n * w) / 2, 0.015, H - 0.1, n * w, 0, col('#8d8b86'), 1);
  // a blue crate, files, a potted stump of a plant, paper cups in their sleeves
  const cz = z0 + w * 1.5; pieceAt('crate_plastic~0.44~0.3~0.17', xm + 0.03, 1.177, cz, EAST + 0.08); pieceAt('files~7~2', xm + 0.03, 0.997, z0 + w * 4 + 0.29, EAST); pieceAt('files~4~5', xm + 0.05, 0.637, z0 + w * 0.5, EAST + 0.05);
  for (let i = 0; i < 3; i++) pieceAt(`cup_paper~${12 - i * 3}`, xm + 0.05, 0.637, z0 + w * 2.3 + i * 0.1, 0); pieceAt('jar', xm + 0.06, 1.417, z0 + w * 2.6, 0, 0xc9b27a);
  pieceAt('palm_pot~0.3~0.4', xm + 0.03, 1.737, z0 + w * 3.5, 0);
  kit.collision.addPolygon(rect(X0 - 0.05, ZS + 0.02, x0 + d + 0.02, -95.18), H + 0.04, 'wood', 'prop');
}

/** High tables with a round top on a steel foot, chairs of the hackathon room's kind. */
function tables(kit: WorldKit, g: GroupKit): void {
  const c = kit.collision;
  for (const [x, z, seats] of [[27.5, -104.5, [0.5, 2.7]], [30.3, -104.6, [0.1, 1.9, 3.5]]] as [number, number, number[]][]) {
    pieceAt('table_round~0.36~1.07', x, 0.02, z, x); c.addCircle(x, z, 0.34, 1.07, 'wood', 'prop');
    for (const a of seats) { const sx = x - Math.cos(a) * 0.62, sz = z + Math.sin(a) * 0.62; highChair(g, sx, sz, a + Math.sin(x * 3 + a * 5) * 0.25); c.addCircle(sx, sz, 0.2, 0.76, 'metal', 'prop'); }
    for (const [u, v] of [[0.12, 0.1], [-0.16, 0.05], [0.02, -0.2]]) pieceAt('cup_paper~1', x + u, 1.09, z + v, u * 20);
  }
}
