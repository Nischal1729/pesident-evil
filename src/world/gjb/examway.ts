/**
 * The way from GJB's side entrance to the exam centre (layout GJB_G.up, .link, .toExam), heights counted from the centre's floor (GJB_AC.y), which is
 * the lobby's: the LEG on from the head of the vestibule's west stair (admission.ts), granite with the planted ledge under its windows and the vestibule's
 * ceiling of slats; south of it, beside the glass over the stair, the way into PESU 52 (gjb/pesu52.ts); at its end a white CORRIDOR turns south to the
 * centre's east corridor. Under both the storey of the side entrance is solid.
 * Sources: 2025 tour 6:26–6:39 and 6:52 (the stair from both ends: one flight, a white wall at its head, the glass room on its south side); the owner: "exam
 * hall side of stairs", to the right of the side entrance. Ours: the corridor.
 */
import { col, type WorldKit } from '../kit';
import { GJB_AC, GJB_G, GJB_L1, GJB_P52, type V2 } from '../layout';
import { lattice, vestibuleWallZ } from './admission';
import { acWall, led, panelCeiling } from './examhalls';
import { floor, noticeBoard } from './rooms';
import { U } from './undercroft';
import { rect, type GroupKit } from './util';

const G = GJB_G, [X0, X1] = G.link.x, Z1 = G.link.zs, ZS = G.up.leg, XH = G.up.x[0], [P0, P1] = G.toExam;
const SOFFIT = GJB_L1 - G.slab - GJB_AC.y, CEIL = 2.95, WARM = col('#cdc4b6'), SPECKLE = col('#8f8d89');

export function buildExamWay(kit: WorldKit, g: GroupKit): void {
  const c = kit.collision, n = vestibuleWallZ, leg: V2[] = [[20, n(20)], [XH, n(XH)], [XH, ZS], [20, ZS]], HX = G.hall[0];
  const base = G.y - GJB_AC.y, top = G.lid - GJB_AC.y;
  c.addPolygon(leg, -base, 'concrete', 'landing', base); c.addPolygon(rect(20, ZS, X1 + 0.1, Z1 + 0.2), -base, 'concrete', 'floor', base);
  // the leg: speckled granite as in the vestibule, a white wall at its end
  g.fb('granite').flatPoly([[X0, n(X0)], [XH, n(XH)], [XH, G.up.zs], [25.3, G.up.zs], [25.3, ZS], [X0, ZS]], 0.006, col('#a9a69e'), 1);
  kit.box('granite', XH - 0.02, 0.008, (G.up.zs + G.up.zn) / 2, 0.06, 0.012, G.up.zs - G.up.zn, 0, U.DARK);
  lattice(kit, g, [X0, 22, 24, XH], n, () => ZS, top, [[21.9, -107.7], [24.2, -107.7]]);
  kit.box('white', X0 - 0.05, top / 2, (n(X0) + ZS) / 2, 0.1, top, ZS - n(X0), 0, U.WHITE, 0.5); kit.box('granite', X0 + 0.012, 0.15, (n(X0) + ZS) / 2, 0.03, 0.3, ZS - n(X0), 0, U.SPECK, 0.5); c.addPolygon([[20, n(20)], [X0, n(X0)], [X0, ZS], [20, ZS]], SOFFIT, 'concrete', 'wall');
  // over the mouth of the corridor and beside it; beside and over the way into PESU 52
  kit.box('granite', (X0 + X1) / 2, (CEIL + top) / 2, ZS + 0.05, X1 - X0, top - CEIL, 0.1, 0, WARM, 0.5);
  c.addPolygon(rect(X0, ZS, HX, Z1 + 0.2), SOFFIT - CEIL, 'concrete', 'slab', CEIL); c.addPolygon(rect(20, Z1, HX + 0.1, Z1 + 0.2), SOFFIT, 'concrete', 'wall');
  const [s0, s1] = GJB_P52.west.x, mouth = 2.5; for (const [a, b, y] of [[X1, s0, 0], [s1, 25.3, 0], [s0, s1, mouth]]) kit.box('granite', (a + b) / 2, (y + top) / 2, ZS + 0.05, b - a, top - y, 0.1, 0, WARM, 0.9); kit.box('granite', 25.35, top / 2, (G.up.zs + ZS) / 2 + 0.05, 0.1, top, ZS - G.up.zs + 0.1, 0, WARM, 0.9); // (and the corner where the stair's side stands forward)
  c.addPolygon(rect(HX, ZS, 25.3, GJB_P52.west.z[1]), -base, 'concrete', 'floor', base);
  // corridor in the centre's finish: white over a pale dado, granite skirting, panels
  floor(g, rect(X0, ZS, X1, Z1), 0.01, SPECKLE, 'polished', 2); floor(g, rect(15.8, P0, X0 + 0.01, P1), 0.012, SPECKLE, 'polished', 2);
  panelCeiling(kit, g, [X0, ZS, X1, Z1], CEIL, true); panelCeiling(kit, g, [15.9, P0, X0, P1], 2.6, false); c.addPolygon(rect(15.9, P0, X0, P1), SOFFIT - 2.6, 'concrete', 'slab', 2.6);
  for (let z = ZS + 1.3; z < Z1 - 0.8; z += 2.3) led(g, (X0 + X1) / 2, CEIL, z, 1.3, true);
  led(g, 18.1, 2.6, (P0 + P1) / 2, 1.3, true);
  acWall(kit, g, [X0 - 0.1, ZS], [X0 - 0.1, Z1], CEIL + 0.05, [{ at: (P0 + P1) / 2, w: P1 - P0, h: 2.5 }], true, false);
  for (const [z, l] of [[P0, false], [P1, true]] as [number, boolean][]) acWall(kit, g, [15.95, z + (l ? 0.1 : -0.1)], [X0 - 0.1, z + (l ? 0.1 : -0.1)], 2.65, [], !l, l);
  // east side: a white wall towards PESU 52
  kit.box('white', X1 + 0.05, CEIL / 2, (ZS + Z1) / 2, 0.1, CEIL, Z1 - ZS, 0, U.WHITE, 0.5); c.addPolygon(rect(X1, ZS, HX + 0.05, Z1), SOFFIT, 'concrete', 'wall'); kit.box('white', (X0 + X1) / 2, CEIL / 2, Z1 - 0.01, X1 - X0, CEIL, 0.02, 0, U.WHITE, 0.5); kit.box('polished', (X0 + X1) / 2, 0.15, Z1 - 0.03, X1 - X0, 0.3, 0.02, 0, col('#bcbcb9'), 0.5);
  const skirt = (z0: number, z1: number) => { g.box('polished', X1 - 0.012, 0.15, (z0 + z1) / 2, 0.025, 0.3, z1 - z0, 0, col('#bcbcb9'), 0.5); g.box('white', X1 - 0.006, 0.7, (z0 + z1) / 2, 0.012, 0.8, z1 - z0, 0, col('#e9e8e3')); g.box('white', X1 - 0.008, 1.11, (z0 + z1) / 2, 0.016, 0.025, z1 - z0, 0, col('#7c7c7a')); };
  skirt(ZS + 0.1, Z1 - 0.02);
  noticeBoard(g, X1 - 0.03, 1.7, -101.2, 2.4, 1.1, -1, 0, 61);
}
