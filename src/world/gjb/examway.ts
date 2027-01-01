/**
 * The way from GJB's side entrance to the exam centre (layout GJB_G.up, .link, .toExam), heights counted from the centre's floor (GJB_AC.y):
 * the LEG on from the head of the vestibule's west stair (admission.ts), granite with the planted ledge under its windows; at its end a
 * white CORRIDOR turns south to the centre's east corridor; where it arrives, a white stair of granite steps goes on down to the grey
 * double door of the admission hall.
 * Sources: 2025 tour 6:39 and 6:52 (the stair from both ends, a lit coffered ceiling over it), ZyeLAVjgiYk 16:34–16:38 (2024: behind the grey door a
 * white shaft with granite steps); the owner: "exam hall side of stairs", to the right of the side entrance. Ours: the corridor between them.
 */
import { col, type WorldKit } from '../kit';
import { GJB_AC, GJB_G, GJB_L1, GJB_P52, type V2 } from '../layout';
import { vestibuleWallZ } from './admission';
import { acWall, led, panelCeiling } from './examhalls';
import { C, ceiling, floor, noticeBoard } from './rooms';
import { handrail, U, V3 } from './undercroft';
import { rect, type GroupKit } from './util';

const G = GJB_G, [X0, X1] = G.link.x, [F0, F1] = G.link.flight, [D0, D1] = G.link.door, Z1 = G.link.z1, ZS = G.up.zs, XH = G.up.x[0], [P0, P1] = G.toExam;
const DOWN = G.y - GJB_AC.y, SOFFIT = GJB_L1 - G.slab - GJB_AC.y, CEIL = 2.95, WARM = col('#cdc8ba'), SPECKLE = col('#8f8d89');

export function buildExamWay(kit: WorldKit, g: GroupKit): void {
  const c = kit.collision, n = vestibuleWallZ, leg: V2[] = [[20, n(20)], [XH, n(XH)], [XH, ZS], [20, ZS]], HX = G.hall[0];
  const base = -GJB_AC.y;
  c.addPolygon(leg, -base, 'concrete', 'landing', base); c.addPolygon(rect(20, ZS, X1 + 0.1, F0), -base, 'concrete', 'floor', base);
  c.addRamp(rect(X0, F0, X1, F1), [X0, F1], [X0, F0], DOWN, 0, 'concrete', 'stair');
  // the leg: speckled granite as in the vestibule, white wall at its end
  g.fb('granite').flatPoly([[X0, n(X0)], [XH, n(XH)], [XH, ZS], [X0, ZS]], 0.006, col('#a9a69e'), 1);
  kit.box('granite', XH - 0.02, 0.008, (ZS + G.up.zn) / 2, 0.06, 0.012, ZS - G.up.zn, 0, U.DARK);
  const top = 5.25 + G.y - GJB_AC.y;
  ceiling(kit, [[X0, n(X0)], [XH - 0.1, n(XH - 0.1)], [XH - 0.1, ZS], [X0, ZS]], top, col('#e2e1dc'), g);
  for (const x of [21.6, 23.8]) { g.box('metal', x, top - 0.03, (ZS + G.up.zn) / 2, 1.3, 0.05, 0.16, 0, C.white); g.light(x, top - 0.065, (ZS + G.up.zn) / 2, 1.24, 0.02, 0.1); }
  kit.box('granite', X0 - 0.05, top / 2, (n(X0) + ZS) / 2, 0.1, top, ZS - n(X0), 0, WARM, 0.5); c.addPolygon([[20, n(20)], [X0, n(X0)], [X0, ZS], [20, ZS]], SOFFIT, 'concrete', 'wall');
  // over the mouth of the corridor and beside it
  kit.box('granite', (X0 + X1) / 2, (CEIL + top) / 2, ZS + 0.05, X1 - X0, top - CEIL, 0.1, 0, WARM, 0.5);
  c.addPolygon(rect(X0, ZS, HX, Z1 + 0.2), SOFFIT - CEIL, 'concrete', 'slab', CEIL);
  // the foot of the stair up to PESU 52 (gjb/pesu52.ts): granite beside and over its mouth
  const [s0, s1] = GJB_P52.west.x, mouth = GJB_P52.y + 2.5 - GJB_AC.y; for (const [a, b, y] of [[X1, s0, 0], [s1, 25.3, 0], [s0, s1, mouth]]) kit.box('granite', (a + b) / 2, (y + top) / 2, ZS + 0.05, b - a, top - y, 0.1, 0, WARM, 0.9);
  c.addPolygon(rect(HX, ZS, 25.3, -103.2), -base, 'concrete', 'floor', base);
  // corridor in the centre's finish: white over a pale dado, granite skirting, panels
  floor(g, rect(X0, ZS, X1, F0), 0.01, SPECKLE, 'polished', 2); floor(g, rect(15.8, P0, X0 + 0.01, P1), 0.012, SPECKLE, 'polished', 2);
  panelCeiling(kit, g, [X0, ZS, X1, Z1], CEIL, true); panelCeiling(kit, g, [15.9, P0, X0, P1], 2.6, false); c.addPolygon(rect(15.9, P0, X0, P1), SOFFIT - 2.6, 'concrete', 'slab', 2.6);
  for (let z = ZS + 1.3; z < Z1 - 0.8; z += 2.3) led(g, (X0 + X1) / 2, CEIL, z, 1.3, true);
  led(g, 18.1, 2.6, (P0 + P1) / 2, 1.3, true);
  acWall(kit, g, [X0 - 0.1, ZS], [X0 - 0.1, F0], CEIL + 0.05, [{ at: (P0 + P1) / 2, w: P1 - P0, h: 2.5 }], true, false);
  for (const [z, l] of [[P0, false], [P1, true]] as [number, boolean][]) acWall(kit, g, [15.95, z + (l ? 0.1 : -0.1)], [X0 - 0.1, z + (l ? 0.1 : -0.1)], 2.65, [], !l, l);
  // east side: the hall's wall (admission.ts), its skirting and dado here
  const skirt = (z0: number, z1: number) => { g.box('polished', X1 - 0.012, 0.15, (z0 + z1) / 2, 0.025, 0.3, z1 - z0, 0, col('#bcbcb9'), 0.5); g.box('white', X1 - 0.006, 0.7, (z0 + z1) / 2, 0.012, 0.8, z1 - z0, 0, col('#e9e8e3')); g.box('white', X1 - 0.008, 1.11, (z0 + z1) / 2, 0.016, 0.025, z1 - z0, 0, col('#7c7c7a')); };
  skirt(ZS, F0);
  noticeBoard(g, X1 - 0.03, 1.7, -101.2, 2.4, 1.1, -1, 0, 61);
  // shaft: the walls follow the steps down
  const N = 9, run = (F1 - F0) / N, xm = (X0 + X1) / 2;
  for (let i = 0; i < N; i++) { const t = (DOWN * i) / N, z = F0 + (i + 0.5) * run; kit.box('granite', xm, (t + base) / 2, z, X1 - X0, t - base, run + 0.004, 0, i % 4 < 2 ? col('#77756f') : col('#a9a69e'), 0.5); kit.box('dark', xm, t + DOWN / N / 2 + 0.02, z + run / 2 + 0.003, X1 - X0, -DOWN / N - 0.05, 0.006, 0, col('#3a3936')); }
  for (const [x, t] of [[X0 - 0.05, 0.1]]) kit.box('white', x, (DOWN + CEIL) / 2, (F0 + Z1) / 2, t, CEIL - DOWN, Z1 - F0, 0, U.WHITE, 0.5);
  c.addPolygon(rect(20, F0, X0, Z1), SOFFIT - base, 'concrete', 'wall', base);
  kit.box('white', xm, (DOWN + CEIL) / 2, Z1 - 0.01, X1 - X0, CEIL - DOWN, 0.02, 0, U.WHITE, 0.5); kit.box('granite', xm, DOWN + 0.15, Z1 - 0.03, X1 - X0, 0.3, 0.04, 0, U.SPECK, 0.5);
  g.fb('polished').flatPoly(rect(X0, F1, HX, Z1), DOWN + 0.03, U.SPECK, 2);
  for (const [x, a, b] of [[X0 + 0.02, F1, Z1], [X1 - 0.02, F1, D0], [X1 - 0.02, D1, Z1]]) if (b - a > 0.05) kit.box('granite', x, DOWN + 0.15, (a + b) / 2, 0.04, 0.3, b - a, 0, U.SPECK, 0.5);
  for (const x of [X0 + 0.07, X1 - 0.07]) handrail(kit, V3(x, 0.92, F0 - 0.2), V3(x, DOWN + 0.92, F1));
  g.light(xm, 1.1, Z1 - 0.06, 1.1, 0.1, 0.03);
}
