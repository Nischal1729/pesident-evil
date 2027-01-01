import type { SignUVs } from '../signs';
import { col, type WorldKit } from '../kit';
import { GJB_AC, GJB_FOOD, GJB_G, GJB_L1, GJB_P52, GJB_PODIUM_PARTS, type V2 } from '../layout';
import { raised } from '../raise';
import { buildPesu52, seesCourts } from './pesu52';
import { buildGym } from './gym';
import { buildAdmission, vestibuleWallZ } from './admission';
import { darkGlass } from './eastglass';
import { buildExamWay } from './examway';
import { plazaEastWall } from './plazahall';
import { C, ceiling, flight, floor, wall, WALL_T } from './rooms';
import { buildSportsHall } from './sportshall';
import { SIDE_GLASS, sideEntryGlass } from './sideentry';
import { carve, GroupKit, rect } from './util';

/**
 * The storeys of the podium under the covered plaza and the Quad (plan: GJB_G in layout.ts, sources:
 * reference/GJB_PLAN.md). On G, a full storey under the lobby: the vestibule with the admission hall (admission.ts), the galleries of the sports hall
 * (sportshall.ts); under them the gym (gym.ts) and the courts; over them, on the lobby's level, PESU 52 (pesu52.ts), the way to the exam centre
 * (examway.ts), the food hall's west side (foodhall.ts) and closed rooms. Stair core S1 joins G, that level and the covered plaza. The outer faces
 * are in gjbc.ts (podium).
 */
type R4 = [number, number, number, number];
type V3Like = { x: number; y: number; z: number };
const L1 = GJB_L1;
const G = GJB_G;
const SOFFIT = L1 - G.slab;
/** underside of the floor over this storey */
const CAP = G.up1 - G.slab;

export function buildGround(kit: WorldKit, signs: SignUVs): void {
  const c = kit.collision;
  for (const p of GJB_PODIUM_PARTS) c.addPolygon(p, L1, 'concrete', 'podium');
  c.addPolygon(G.slabPoly, G.slab, 'concrete', 'slab', SOFFIT);
  // the storey's floor, open over the sports hall and its stairs; a strip of it in the small halls' link, to the foot of the stair there
  const W = vestibuleWallZ, H = G.flight[0], [sx0, sx1] = G.sides, [px0, px1] = G.pit, A = G.toAudi, u1 = G.up1, flr = (p: V2[], y = G.y) => c.addPolygon(p, G.slab, 'concrete', 'floor', y - G.slab);
  flr([[20, W(20)], [33.59, W(33.59)], [33.6, W(33.6)], [47.19, W(47.19)], [47.2, W(47.2)], [59, W(59)], [59, H], [20, H]]);
  for (const r of carve([20, H, 59, G.south], [[sx0, H, sx1, G.flight[3]], [px0, G.flight[3], px1, G.south]])) flr(rect(...r));
  flr(rect(A.x[0], G.south, A.x[1], A.z[0]));
  // the rooms round the sports hall on the lobby's level stay shut: dark glass towards the court (gjb/sportshall.ts); its floor edge inside that glass
  const [zn, zs1] = G.rails, e = 1.5, f0 = GJB_FOOD.z0, xf = GJB_FOOD.x0, x52 = GJB_P52.booths[0] - 0.2;
  for (const r of ([[20, GJB_AC.cross[3], x52, zn - e], [20, zn - e, px0 - e, zs1 + e], [20, zs1 + e, xf, G.south]] as R4[])) c.addPolygon(rect(...r), SOFFIT - CAP, 'concrete', 'wall', CAP);
  for (const r of ([[px0 - e, zn - e, px0, zs1 + e], [px1, zn - e, xf, zs1 + e], [px0, zn - e, px1, zn], [px0, zs1, px1, zs1 + e]] as R4[])) c.addPolygon(rect(...r), G.slab, 'concrete', 'wall', CAP);
  // what fills the corner between the stair to the lobby and the counters
  const zs = G.toLobby.z[1] + 0.1;
  c.addPolygon([[47.2, zs], [54, zs], [54, -107.4], [47.2, -107.4]], CAP - G.y, 'concrete', 'wall', G.y);
  // groups by who sees them: the admission hall with the ways up and the gym; the sports hall's shell; what of it only its own storeys see, and the
  // courts' equipment in few facets for the cafeteria's view. Drawn only while the camera is down here (sealed off from L1) or looks in from the road
  const g = new GroupKit(kit), pen = g.pen(), gs2 = new GroupKit(kit), gn = new GroupKit(kit), gt = new GroupKit(kit, true);
  raised(G.y, () => { buildAdmission(pen, g, signs); buildSportsHall(gs2.pen(), gs2, gn, gt, signs); });
  const gw = new GroupKit(kit); raised(GJB_AC.y, () => buildExamWay(gw.pen(), gw, signs));
  sideEntryGlass(g);
  buildGym(kit, pen, g); // under the admission hall, behind the foyer of the sports hall
  const b = G.bounds;
  const here = (cam: V3Like): boolean => cam.y < SOFFIT && cam.x > b[0] - 9 && cam.x < b[2] + (cam.z > -76 && cam.z < -19 ? 24 : 17) && cam.z > b[1] - 22 && (cam.z < b[3] + 4 || (cam.z < -6 && Math.abs(cam.x - (G.toAudi.x[0] + G.toAudi.x[1]) / 2) < 3)); // (down the stair from the small halls' lobby)
  // from the road nobody sees the sports hall, on the lobby's level only the cafeteria and PESU 52's south and east side look into it; the admission hall shows at the stair's head, in PESU 52's wing and through the clerestory from close by
  const inHall = (cam: V3Like): boolean => cam.z > (cam.y < CAP ? -113 : -78) || seesCourts(cam);
  g.build('interior:gjb_ground', [38, -99], 1e9, darkGlass(kit, 'gk:farSide', SIDE_GLASS), (cam) => here(cam) && (cam.y < CAP || cam.z < -101.5 || (cam.x < 57.6 && (cam.z < -93.6 || cam.x < G.hall[0]))));
  // the exam foyer: from itself and the stair before it, the vestibule, PESU 52 (through the band in its west wall), the centre's foyer and east corridor, the road
  gw.build('interior:gjb_examway', [19, -98], 1e9, undefined, (cam) => cam.y < SOFFIT && cam.y > G.y - 0.4 && cam.z > b[1] - 22 && ((cam.x > -5 && cam.x < 60 && cam.z < (cam.y < CAP ? -103 : -82)) || (cam.y > CAP && cam.x > 10 && cam.x < 16.1 && cam.z < -50)));
  gs2.build('interior:gjb_hall', [38, -61], 1e9, undefined, (cam) => here(cam) && inHall(cam));
  gn.build('interior:gjb_hallNear', [38, -61], 1e9, undefined, (cam) => cam.y < CAP && here(cam));
  gt.build('interior:gjb_hallFar', [38, -61], 1e9, undefined, (cam) => cam.y >= CAP && here(cam) && inHall(cam));
  buildPesu52(kit, signs); // the hackathon room over the admission hall
  // the stair core's fittings: also seen from the covered plaza through its L1 door
  const gs = new GroupKit(kit), S = G.core, sx = (S[0] + S[2]) / 2, sz = (S[1] + S[3]) / 2;
  raised(G.y, () => stairCore(kit, gs, signs));
  gs.build('interior:gjb_s1', [sx, sz], 1e9, undefined, (cam) => cam.y < G.coreTop + 6 && Math.abs(cam.x - sx) < (cam.y < SOFFIT ? 34 : 14) && Math.abs(cam.z - sz) < (cam.y < SOFFIT ? 60 : 14));
}

// ------------------------------------------------------------------------------------------------ stair core S1 (G → G+1 → L1)
/**
 * Dog-leg granite stair in a core on the east side of the covered plaza (the "dark wall zone" of GJB_NOTES §6), from the
 * east gallery of the sports hall (door in its south side) past the lobby's level (a door above that one: PESU 52, gjb/pesu52.ts) up to the covered plaza
 * on L1. Every storey in two flights: north along the east half to a landing, back south along the west half; the top landing's door opens west onto the
 * plaza. Walls run up to the arcade soffit; outside, above L1, the core is clad in dark granite.
 */
function stairCore(kit: WorldKit, g: GroupKit, signs: SignUVs): void {
  const c = kit.collision, L1 = GJB_L1 - G.y, SOFFIT = L1 - G.slab; // (heights from this storey's floor)
  const S = G.core, t = WALL_T / 2;
  const top = G.coreTop - G.y;
  const x0 = S[0] + t, z0 = S[1] + t, x1 = S[2] - t, z1 = S[3] - t; // interior
  const mid = (x0 + x1) / 2, cw = 0.2;
  const fw = mid - cw / 2 - x0; // flight width (2.3 m)
  const zLand = z1 - G.coreLanding; // south edge of the flights
  const zMid = zLand - G.coreRun; // north edge of the flights
  const Y1 = G.up1 - G.y, yMid = Y1 / 2, yMid2 = (Y1 + L1) / 2;
  const dz = G.coreDoor, doorAt = (dz[0] + dz[1]) / 2 - S[1], doorW = dz[1] - dz[0];
  // walls up to the arcade soffit: west (the counters of the admission hall stand against it; above, the door to the plaza, a plain
  // opening: its leaves would poke through the south wall), north, east, south with the ground door
  wall(kit, [S[0], S[1]], [S[0], S[3]], { y0: 0, top: L1, colTop: L1, gk: g });
  wall(kit, [S[0], S[1]], [S[0], S[3]], { y0: L1, top, gk: g, leafSide: -1, openings: [{ at: doorAt, w: doorW, kind: 'open' }] });
  wall(kit, [S[0], S[1]], [S[2], S[1]], { y0: 0, top, gk: g });
  wall(kit, [S[2], S[1]], [S[2], S[3]], { y0: 0, top, gk: g });
  const [g0, g1] = G.coreDoorG;
  for (const [a, b] of [[0, Y1], [Y1, top]]) {
    wall(kit, [S[0], S[3]], [S[2], S[3]], { y0: a, top: b, gk: g, openings: [{ at: (g0 + g1) / 2 - S[0], w: g1 - g0, h: 2.4, kind: 'open' }] });
    for (const [x, d] of [[g0, 1], [g1, -1]]) g.box('metal', x + d * 0.04, a + 1.2, S[3], 0.08, 2.4, 0.3, 0, C.steel); g.box('metal', (g0 + g1) / 2, a + 2.36, S[3], g1 - g0, 0.08, 0.3, 0, C.steel);
  }
  for (const [x0, x1] of [[S[0], g0], [g1, S[2]]]) kit.box('granite', (x0 + x1) / 2, 0.15, S[3] + t + 0.025, x1 - x0, 0.3, 0.05, 0, col('#8f8e89'), 0.5);
  // flights + landings
  const f1x = mid + cw / 2 + fw / 2, f2x = x0 + fw / 2;
  flight(kit, [f1x, zLand], [f1x, zMid], 0, yMid, fw, 0, 10); flight(kit, [f2x, zMid], [f2x, zLand], yMid, Y1, fw, 0, 10);
  flight(kit, [f1x, zLand], [f1x, zMid], Y1, yMid2, fw, Y1 - G.slab, 15, C.granite, 0.28); flight(kit, [f2x, zMid], [f2x, zLand], yMid2, L1, fw, 0, 15, C.granite, 0.28);
  const east = rect(mid + cw / 2, zMid, x1, zLand), west = rect(x0, zMid, mid - cw / 2, zLand);
  c.addRamp(east, [f1x, zLand], [f1x, zMid], 0, yMid, 'concrete', 'stair'); c.addRamp(west, [f2x, zMid], [f2x, zLand], yMid, Y1, 'concrete', 'stair'); c.addPolygon(west, yMid, 'concrete', 'wall');
  c.addRamp(east, [f1x, zLand], [f1x, zMid], Y1, yMid2, 'concrete', 'stair', 0.3); c.addRamp(west, [f2x, zMid], [f2x, zLand], yMid2, L1, 'concrete', 'stair', 0.3);
  kit.box('polished', (x0 + x1) / 2, yMid / 2, (z0 + zMid) / 2, x1 - x0, yMid, zMid - z0, 0, C.granite, 0.5); c.addPolygon(rect(x0, z0, x1, zMid), yMid, 'concrete', 'landing');
  for (const [y, za, zb] of [[yMid2, z0, zMid], [Y1, zLand, z1], [L1, zLand, z1]]) { kit.box('polished', (x0 + x1) / 2, y - G.slab / 2, (za + zb) / 2, x1 - x0, G.slab, zb - za, 0, C.granite, 0.5); c.addPolygon(rect(x0, za, x1, zb), G.slab, 'concrete', 'slab', y - G.slab); }
  for (const y of [0, Y1]) floor(g, rect(x0, zLand, x1, S[3] + t), y + 0.03, C.corridor);
  // centre wall between the flights (up to a rail height over the upper flight), rails on the open landing edges
  kit.box('white', mid, (L1 + 1.1) / 2, (zMid + zLand) / 2, cw, L1 + 1.1, zLand - zMid, 0, C.wall);
  c.addPolygon(rect(mid - cw / 2, zMid, mid + cw / 2, zLand), L1 + 1.1, 'concrete', 'wall');
  const rail = (a: V2, b: V2, y: number) => {
    kit.segBox('metal', a, b, y + 1.0, y + 1.06, 0.06, C.steel);
    const n = Math.max(2, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.9));
    for (let k = 0; k <= n; k++) {
      const f = k / n, p: V2 = [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
      kit.box('metal', p[0], y + 0.5, p[1], 0.04, 1.0, 0.04, 0, C.steel);
    }
    kit.segBox('metal', a, b, y + 0.12, y + 0.94, 0.015, col('#5b6167'));
  };
  rail([mid + cw / 2, zLand + 0.04], [x1, zLand + 0.04], L1);
  c.addPolygon(rect(mid + cw / 2, zLand, x1, zLand + 0.08), 1.1, 'metal', 'parapet', L1);
  // ceiling, roof slab, a fascia up to the covered plaza roof (15 m) on the plaza side, wall lights
  ceiling(kit, rect(S[0], S[1], S[2], S[3]), top - 0.45, C.ceiling, g);
  c.addPolygon(rect(S[0], S[1], S[2], S[3]), 0.45, 'concrete', 'roof', top - 0.45);
  kit.box('stone', S[0] + 0.45, top + 0.25, (S[1] + S[3]) / 2, 1.1, 0.5, S[3] - S[1] + 0.2, 0, col('#e6e0d2'));
  for (const [y, z] of [[2.4, (zLand + z1) / 2], [yMid + 2.7, (z0 + zMid) / 2], [Y1 + 2.5, (zLand + z1) / 2], [yMid2 + 2.5, (z0 + zMid) / 2], [L1 + 2.9, (zLand + z1) / 2], [L1 + 5.5, (z0 + zMid) / 2]] as V2[]) {
    g.light(x1 - 0.05, y, z, 0.03, 0.07, 1.2);
    g.light(x0 + 0.05, y + 0.3, z, 0.03, 0.07, 1.2);
  }
  // outside, above L1: glazing between pylons towards the plaza (gjb/plazahall.ts), pale granite on a dark base to the south,
  // slate paint to the north
  const sk = 0.04, wx = S[0] - t - 0.02;
  raised(-G.y, () => plazaEastWall(kit, wx, [dz[0], dz[1]], 2.5, G.coreTop));
  const xm = (S[0] + S[2]) / 2, wl = S[2] - S[0] + 0.1;
  kit.box('granite', xm, (L1 + 0.9 + top) / 2, S[3] + t + sk / 2, wl, top - L1 - 0.9, sk, 0, col('#dcd8cd'), 0.5);
  kit.box('stone', xm, L1 + 0.45, S[3] + t + sk / 2 + 0.02, wl, 0.9, sk + 0.04, 0, col('#4a4f55'), 0.5);
  kit.box('white', xm, (L1 + top) / 2, S[1] - t - sk / 2, wl, top - L1, sk, 0, col('#5f6c79'), 0.5);
  // stair sign over the plaza door
  const doorZ = (dz[0] + dz[1]) / 2;
  kit.box('paint', wx - 0.2, L1 + 2.8, doorZ, 0.04, 0.5, 0.9, 0, col('#16763f'));
  kit.signQuad(signs.stairSign, wx - 0.225, L1 + 2.8, doorZ, 0.88, 0.48, -1, 0);
}
