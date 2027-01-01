import { col, type WorldKit } from '../kit';
import { BUILDINGS, GJB_ARCADE_TOP, GJB_EAST, GJB_L1, GJB_OPERA_LOBBY as PASSAGE, GJB_TIMBER, gjbcEastX, QUAD, type V2 } from '../layout';
import { collideWallWith, type Opening as Cut } from '../openings';
import { curtain, FACE, skin, oakWindow } from './faceKit';
import { C } from './rooms';
import { rect } from './util';

/**
 * The back walls of the Quad's two colonnades on L1: slate piers with a pale dado and dark glazing between them (GJB tour
 * 6:06–6:27, uxqjCJBCP_g 11:47–12:08), and the cores of the east wing behind the east one (gjb_e2, gjb_e3; solid on L1, no
 * walk shows what is behind its glass).
 */
const L1 = GJB_L1, ARC = GJB_ARCADE_TOP;
const WHITE = col('#f1f0ec'), SKIRT = col('#bcbcb9');
const SLATE = col('#6a717e'), SLATE_DK = col('#4b515c');

export function buildColonnades(kit: WorldKit): void {
  const c = kit.collision, top = GJB_EAST.beam1;
  for (const id of ['gjb_e2', 'gjb_e3']) {
    const poly = BUILDINGS.find((b) => b.id === id)!.poly, tag = `bld:${id}`;
    c.addPolygon(poly, 0.4, 'concrete', tag, L1 - 0.4); // a slab: the food hall under it has its own floor and walls (foodhall.ts)
    c.addPolygon(id === 'gjb_e3' ? [poly[0], poly[1], [gjbcEastX(PASSAGE.hall[0]) + GJB_EAST.glassO, PASSAGE.hall[0]], [59, PASSAGE.hall[0]]] : poly, top - L1, 'concrete', tag, L1); // (south of it the hall before the Opera House's lobby: operaLobby.ts)
    // the block is hollow (its rear wall runs askew)
    kit.buf('roof', 70, (poly[0][1] + poly[3][1]) / 2).flatPoly(poly, top - 0.03, FACE.ROOF, 2);
  }
  // end faces towards the entrance block and the cafeteria
  kit.segBox('white', [59, -75.99], [82.9, -75.99], L1 - 0.4, top - 0.05, 0.02, C.wall);
  for (const [y0, y1] of [[L1 - 0.4, L1], [L1 + PASSAGE.h, top - 0.05]]) kit.segBox('white', [59, -10.01], [88, -10.01], y0, y1, 0.02, C.wall); // (between them the Opera House's lobby: operaLobby.ts)
  const [, h0, , h1] = GJB_TIMBER.hall;
  backWall(kit, [59, -76], [59, -10], [PASSAGE.way], [[-69.75, -66.35], [-29.85, -27.75]]);
  backWall(kit, [16, -24], [16, h1], [], []); backWall(kit, [16, h0], [16, -95], [], [[-80.4, -77.2]]); // (between them the hall with the timber columns: timberhall.ts)
}

/** Back wall of a colonnade along z, outer face on a → b (left-hand side out); `open` / `shut`: z ranges of ways in and of closed glazed doors. */
function backWall(kit: WorldKit, a: V2, b: V2, open: V2[], shut: V2[]): void {
  const L = Math.abs(b[1] - a[1]), dir = Math.sign(b[1] - a[1]), S = (z: number) => (z - a[1]) * dir, out = -dir, X = (k: number) => a[0] + out * k;
  const cols: number[] = [], lo = Math.min(a[1], b[1]), hi = Math.max(a[1], b[1]);
  for (let z = QUAD.minZ + QUAD.colSpacing / 2; z < hi - 0.5; z += QUAD.colSpacing) if (z > lo) cols.push(z);
  const cut = (d: V2, h: number): Cut => ({ s0: Math.min(S(d[0]), S(d[1])), s1: Math.max(S(d[0]), S(d[1])), y0: L1, y1: L1 + h });
  const doors = open.map((d) => cut(d, 3.2)), closed = shut.map((d) => cut(d, 2.9)), low: Cut[] = [], high: Cut[] = [];
  cols.slice().sort((p, q) => S(p) - S(q)).forEach((z, i) => {
    const s0 = S(z) + 0.6, s1 = Math.min(L - 0.4, s0 + QUAD.colSpacing - 1.2);
    if (s1 - s0 < 0.8) return;
    if (a[0] !== 59 || z < PASSAGE.hall[0]) high.push({ s0, s1, y0: L1 + 5.1, y1: L1 + 7.3 });
    if (![...doors, ...closed].some((d) => d.s0 < s1 && d.s1 > s0) && i % 3 !== 1) low.push({ s0, s1, y0: L1 + 0.32, y1: L1 + 3.3 });
  });
  // over the way into the hall before the Opera House two rows of square windows in oak frames (tour 14:33)
  const oak: Cut[] = a[0] === 59 ? [-18.3, -15.5, -12.7].flatMap((z) => [[4.95, 6.5], [6.95, 8.1]].map(([h0, h1]) => ({ s0: S(z) - 0.85, s1: S(z) + 0.85, y0: L1 + h0, y1: L1 + h1 }))) : [];
  skin(kit, 'white', a, b, L1, ARC, 0.18, [...doors, ...closed, ...low, ...high, ...oak], SLATE); for (const o of oak) oakWindow(kit, a, b, o);
  for (const o of low) curtain(kit, a, b, o, 0.08, [['g', 1.1], ['g', 1.1], ['g', 1.1]], [L1 + 2.55], { glass: FACE.GLASS });
  for (const o of high) curtain(kit, a, b, o, 0.08, [['g', 1.1], ['g', 1.1], ['g', 1.1]], [], { glass: FACE.GLASS });
  for (const o of closed) { // dark glazed leaves in steel frames, long upright handles
    curtain(kit, a, b, o, 0.08, [['g', 0.85]], [L1 + 2.35], { glass: FACE.GLASS_DK, mull: 0.08 });
    const m = (o.s0 + o.s1) / 2;
    for (const d of [-0.12, 0.12]) kit.box('metal', X(0.04), L1 + 1.15, a[1] + dir * (m + d), 0.04, 0.7, 0.04, 0, col('#c9cccd'));
  }
  collideWallWith(kit, [X(-0.09), a[1]], [X(-0.09), b[1]], L1, ARC, 0.18, doors, 'concrete', 'wall');
  // pale dado and speckled skirting on the blank bays, slate piers behind the columns, the beam at the gallery floor
  let s = 0;
  for (const o of [...doors, ...closed, ...low].sort((p, q) => p.s0 - q.s0).concat({ s0: L, s1: 0, y0: 0, y1: 0 })) {
    if (o.s0 - s > 0.1) { const p = a[1] + dir * s, q = a[1] + dir * o.s0; kit.segBox('white', [X(0.015), p], [X(0.015), q], L1 + 0.3, L1 + 1.15, 0.03, WHITE); kit.segBox('granite', [X(0.02), p], [X(0.02), q], L1, L1 + 0.3, 0.05, SKIRT, 0, 0, 1); }
    s = o.s1;
  }
  for (const z of cols) {
    if (open.some((d) => z > d[0] - 0.5 && z < d[1] + 0.5)) continue;
    kit.box('white', X(0.14), (L1 + 1.15 + ARC) / 2, z, 0.28, ARC - L1 - 1.15, 0.86, 0, SLATE);
    kit.box('white', X(0.15), L1 + 0.72, z, 0.32, 0.86, 0.92, 0, WHITE);
    kit.box('granite', X(0.16), L1 + 0.15, z, 0.36, 0.3, 0.98, 0, SKIRT, 1);
    kit.collision.addPolygon(rect(Math.min(X(-0.02), X(0.32)), z - 0.47, Math.max(X(-0.02), X(0.32)), z + 0.47), ARC - L1, 'concrete', 'wall', L1);
  }
  kit.box('white', X(0.1), L1 + 4.25, (a[1] + b[1]) / 2, 0.24, 0.7, L, 0, SLATE_DK);
}
