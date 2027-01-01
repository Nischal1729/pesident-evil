/**
 * The open exam foyer of G+1 (layout GJB_AC.cross), heights counted from the centre's floor (GJB_AC.y). Three ways meet in it without a corridor between them
 * (owner: PESU 52's second door, opposite the meeting rooms, "goes right to the exam halls, with the exam hall map and all"; the right-hand stair of the
 * side entrance comes up "near there, without many weird turns"):
 *   north: the LEG on from the head of the vestibule's west stair (admission.ts), granite with the planted ledge under its windows and the slatted ceiling;
 *   east: PESU 52's west wall with its door and a long band of glass (gjb/pesu52.ts);
 *   south-west: the foyer with the plan board and the test centre's door (gjb/examhalls.ts), open to it over its whole width.
 * Sources: 2025 tour 6:26–6:39 and 6:52 (the stair), GJB tour 9:10–9:12 (the foyer's open end: a white wall with a wide band of dark glass stands across the
 * way), ANMYt700YF0 5:44 (the same band from inside PESU 52). Ours: how deep it is, the two piers, the benches.
 */
import { itemAt } from '../dressing/furniture';
import { col, type WorldKit } from '../kit';
import { GJB_AC, GJB_G, GJB_L1, GJB_P52, type V2 } from '../layout';
import type { SignUVs } from '../signs';
import { lattice, vestibuleWallZ } from './admission';
import { acWall, FLOOR_Y, panelCeiling } from './examhalls';
import { C, floor, noticeBoard } from './rooms';
import { U } from './undercroft';
import { rect, type GroupKit } from './util';

const G = GJB_G, A = GJB_AC, [X0, XM] = G.link.x, ZS = G.up.leg, XH = G.up.x[0], [CX0, CZ0, CX1, CZ1] = A.cross, W = GJB_P52.west;
/** its ceiling (the east corridor's), underside of the Quad's floor */
const CEIL = A.ceil + 0.15, SOFFIT = GJB_L1 - G.slab - A.y, TOP = A.top - A.y, WARM = col('#cdc4b6'), SPECKLE = col('#8f8d89'), INDIGO = col('#0d081b');

export function buildExamWay(kit: WorldKit, g: GroupKit, signs: SignUVs): void {
  const c = kit.collision, n = vestibuleWallZ, leg: V2[] = [[20, n(20)], [XH, n(XH)], [XH, ZS], [20, ZS]], HX = G.hall[0], gal = G.link.z1;
  const base = G.y - A.y, top = G.lid - A.y, ex = A.corrE[0], slab = (r: [number, number, number, number], y: number) => c.addPolygon(rect(...r), SOFFIT - y, 'concrete', 'slab', y);
  c.addPolygon(leg, -base, 'concrete', 'landing', base); c.addPolygon(rect(20, ZS, CX1 + 0.1, gal), -base, 'concrete', 'floor', base); c.addPolygon(rect(HX, ZS, XM + 0.15, CZ0 - 0.2), -base, 'concrete', 'floor', base);
  c.addPolygon(rect(20, gal, CX1 + 0.25, CZ1 + 0.1), G.slab, 'concrete', 'floor', -G.slab); c.addPolygon(rect(CX1 + 0.05, CZ0 - 0.2, CX1 + 0.25, gal), G.slab, 'concrete', 'floor', -G.slab); // (over the gallery's west arm; under the wall to PESU 52)
  // the leg: speckled granite as in the vestibule, a white wall at its end
  g.fb('granite').flatPoly([[X0, n(X0)], [XH, n(XH)], [XH, G.up.zs], [25.3, G.up.zs], [25.3, ZS], [X0, ZS]], 0.006, col('#a9a69e'), 1);
  kit.box('granite', XH - 0.02, 0.008, (G.up.zs + G.up.zn) / 2, 0.06, 0.012, G.up.zs - G.up.zn, 0, U.DARK);
  lattice(kit, g, [X0, 22, 24, XH], n, () => ZS, top, [[21.9, -107.7], [24.2, -107.7]]);
  kit.box('white', X0 - 0.05, top / 2, (n(X0) + ZS) / 2, 0.1, top, ZS - n(X0), 0, U.WHITE, 0.5); kit.box('granite', X0 + 0.012, 0.15, (n(X0) + ZS) / 2, 0.03, 0.3, ZS - n(X0), 0, U.SPECK, 0.5); c.addPolygon([[20, n(20)], [X0, n(X0)], [X0, ZS], [20, ZS]], SOFFIT, 'concrete', 'wall');
  kit.box('granite', 25.35, top / 2, (G.up.zs + ZS) / 2 + 0.05, 0.1, top, ZS - G.up.zs + 0.1, 0, WARM, 0.9); kit.box('granite', (XM + 25.4) / 2, top / 2, ZS + 0.05, 25.4 - XM, top, 0.1, 0, WARM, 0.9); // (the end of the wall beside the stair)
  kit.box('granite', (X0 + XM) / 2, (top - 0.42 + CEIL + 0.06) / 2, ZS + 0.05, XM - X0, CEIL + 0.48 - top, 0.1, 0, WARM, 0.5); // over its open side

  // the foyer: one floor and one ceiling from the leg to the centre's east corridor
  floor(g, rect(X0, ZS, XM, CZ0), FLOOR_Y, SPECKLE, 'polished', 2); floor(g, rect(CX0, CZ0, CX1 + 0.06, CZ1), FLOOR_Y, SPECKLE, 'polished', 2);
  for (const r of [[X0 - 0.06, ZS, XM + 0.06, CZ0], [CX0 - 0.06, CZ0 - 0.02, CX1 + 0.06, CZ1 + 0.02], [ex, A.corrE[1], CX0 - 0.06, CZ1]] as [number, number, number, number][]) { panelCeiling(kit, g, r, CEIL, false); slab(r, CEIL); }
  for (const [x, z] of [...[-101.2, -98.1, -95.0, -91.9].flatMap((z): V2[] => [[17.75, z], [20.95, z]]), [21.6, -104.7], [23.9, -104.7]] as V2[]) { g.box('metal', x, CEIL - 0.015, z, 1.2, 0.02, 0.33, 0, C.white); g.light(x, CEIL - 0.03, z, 1.15, 0.015, 0.28); }
  // its walls, in the centre's finish: west of the leg, north, west (behind it the north stair), south, and the corner beside PESU 52
  const wt = CEIL + 0.06;
  acWall(kit, g, [X0 - 0.1, ZS], [X0 - 0.1, CZ0], wt, [], false, true); acWall(kit, g, [CX0, CZ0 - 0.1], [X0 - 0.2, CZ0 - 0.1], wt, [], true, false);
  acWall(kit, g, [CX0, CZ0], [CX0, A.corrE[1] + 0.1], wt, [], false, true); acWall(kit, g, [CX0 - 0.1, CZ1 + 0.1], [CX1, CZ1 + 0.1], wt, [], false, true);
  acWall(kit, g, [CX1 - 0.1, CZ0 - 0.3], [XM, CZ0 - 0.3], wt, [], false, true); acWall(kit, g, [XM + 0.1, ZS + 0.1], [XM + 0.1, CZ0 - 0.2], wt, [], true, false);
  c.addPolygon(rect(CX1 - 0.1, CZ0 - 0.4, XM + 0.15, CZ0 - 0.2), SOFFIT, 'concrete', 'wall'); c.addPolygon(rect(XM, ZS, 25.4, CZ0 - 0.2), SOFFIT, 'concrete', 'wall');
  // PESU 52's: the band of glass, its door
  const [b0, b1] = W.band, [d0, d1] = W.door;
  acWall(kit, g, [CX1, CZ0 - 0.3], [CX1, CZ1 + 0.1], wt, [{ at: (b0 + b1) / 2, w: b1 - b0, h: W.head, sill: W.sill }, { at: (d0 + d1) / 2, w: d1 - d0, h: 2.5 }], true, false);
  kit.signQuad(signs.s52.name, CX1 - 0.115, 2.82, (d0 + d1) / 2, 1.5, 0.32, -1, 0, true);
  // two piers on the lines of the library block's wall and of the Quad's west colonnade
  for (const [x, z] of [[CX0, -94.5], [20.4, -98.9]] as V2[]) {
    const s = 0.62; kit.box('white', x, CEIL / 2, z, s, CEIL, s, 0, U.WHITE, 0.5); kit.box('polished', x, 0.15, z, s + 0.05, 0.3, s + 0.05, 0, col('#bcbcb9'), 0.5); kit.box('white', x, 0.7, z, s + 0.024, 0.8, s + 0.024, 0, col('#e9e8e3'), 0.5); kit.box('white', x, 1.112, z, s + 0.032, 0.025, s + 0.032, 0, col('#7c7c7a'));
    c.addPolygon(rect(x - s / 2 - 0.02, z - s / 2 - 0.02, x + s / 2 + 0.02, z + s / 2 + 0.02), SOFFIT, 'concrete', 'column');
  }
  // straight ahead as one comes up the stair: where the test centre is; benches under it, notices
  const px = 19.3, pz = CZ1 - 0.02; g.box('polished', px, 2.1, pz, 3.3, 0.62, 0.05, 0, INDIGO, 0.5); kit.signQuad(signs.acSign, px - 0.28, 2.1, pz - 0.027, 2.3, 0.29, 0, -1, true);
  { const B = g.b('paint'), y = 2.1, z = pz - 0.03, a = px + 1.34; B.beam([a - 0.24, y, z], [a + 0.1, y, z], 0.035, 0.008, C.white); for (const e of [-1, 1]) B.beam([a - 0.24, y, z], [a - 0.1, y + e * 0.11, z], 0.035, 0.008, C.white); } // (the arrow points west: right, for who faces it)
  for (const x of [18.1, 20.9]) { itemAt('waiting~4', x, 0.012, CZ1 - 0.42, Math.PI, 0.02); c.addPolygon(rect(x - 1.25, CZ1 - 0.78, x + 1.25, CZ1), 0.95, 'metal', 'prop'); }
  noticeBoard(g, 18.0, 1.75, CZ0 + 0.03, 2.6, 1.15, 0, 1, 61);
}
