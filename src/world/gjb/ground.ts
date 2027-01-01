import type { SignUVs } from '../signs';
import { col, type WorldKit } from '../kit';
import { GJB_AC, GJB_G, GJB_L1, GJB_PODIUM_PARTS, type V2 } from '../layout';
import { raised } from '../raise';
import { buildPesu52 } from './pesu52';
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
 * The ground storey of the podium under the covered plaza and the Quad (plan: GJB_G in layout.ts, sources:
 * reference/GJB_PLAN.md): the closed parts, the L1 slab, the vestibule with the admission hall (admission.ts), the sports hall
 * (sportshall.ts) and stair core S1, which rises from the galleries of the sports hall to the covered plaza. The outer faces
 * are in gjbc.ts (podium).
 */
const L1 = GJB_L1;
const G = GJB_G;
const SOFFIT = L1 - G.slab;

export function buildGround(kit: WorldKit, signs: SignUVs): void {
  const c = kit.collision;
  for (const p of GJB_PODIUM_PARTS) c.addPolygon(p, L1, 'concrete', 'podium');
  c.addPolygon(G.slabPoly, G.slab, 'concrete', 'slab', SOFFIT);
  // the storey's floor over the road, open over the sports hall and its stairs, two steps down to the small halls in the south
  const W = vestibuleWallZ, H = G.flight[0], [sx0, sx1] = G.sides, [px0, px1] = G.pit, A = G.toAudi, flr = (p: V2[], h = G.y) => c.addPolygon(p, h, 'concrete', 'floor');
  flr([[20, W(20)], [33.59, W(33.59)], [33.6, W(33.6)], [47.19, W(47.19)], [47.2, W(47.2)], [59, W(59)], [59, H], [20, H]]);
  for (const r of carve([20, H, 59, G.south], [[sx0, H, sx1, G.flight[3]], [px0, G.flight[3], px1, G.south], [px1 - 0.1, G.well.z[0], G.well.x, G.well.z[1]], [21.8, A, 24.2, G.south]])) flr(rect(...r));
  flr(rect(21.8, A, 24.2, A + 0.35), G.y / 2);
  // what fills the corner between the lobby's way and the counters
  const zs = G.toLobby.z[1] + 0.1;
  c.addPolygon([[47.2, zs], [53.3, zs - 0.9], [53.3, -107.6], [54, -107.6], [54, -107.4], [47.2, -107.4]], SOFFIT, 'concrete', 'wall');
  // everything inside is one group, drawn only while the camera is on this storey (sealed off from L1) or looks in from the road
  const g = new GroupKit(kit), pen = g.pen();
  raised(G.y, () => { buildAdmission(pen, g, signs); buildSportsHall(pen, g, signs); });
  raised(GJB_AC.y, () => buildExamWay(pen, g));
  sideEntryGlass(g);
  buildGym(kit, pen, g); // under the admission hall, behind the foyer of the sports hall
  const b = G.bounds;
  g.build('interior:gjb_ground', [38, -70], 1e9, darkGlass(kit, 'gk:farSide', [[SIDE_GLASS[0], SIDE_GLASS[1], G.y, SOFFIT - 0.25], [[59.25, G.well.panes[9]], [59.25, G.well.panes[0]], G.well.sill, G.well.head]]), (cam) => cam.y < SOFFIT && cam.x > b[0] - 9 && cam.x < b[2] + (cam.z > -76 && cam.z < -19 ? 24 : 17) && cam.z > b[1] - 22 && cam.z < b[3] + 4);
  buildPesu52(kit, signs); // the hackathon room between this storey's ceiling and the Quad
  // the stair core's fittings: also seen from the covered plaza through its L1 door
  const gs = new GroupKit(kit), S = G.core, sx = (S[0] + S[2]) / 2, sz = (S[1] + S[3]) / 2;
  raised(G.y, () => stairCore(kit, gs, signs));
  gs.build('interior:gjb_s1', [sx, sz], 1e9, undefined, (cam) => cam.y < G.coreTop + 6 && Math.abs(cam.x - sx) < (cam.y < SOFFIT ? 34 : 14) && Math.abs(cam.z - sz) < (cam.y < SOFFIT ? 60 : 14));
}

// ------------------------------------------------------------------------------------------------ stair core S1 (G → L1)
/**
 * Dog-leg granite stair in a core on the east side of the covered plaza (the "dark wall zone" of GJB_NOTES §6), from the
 * east gallery of the sports hall (door in its south side) up to the covered plaza on L1. Flight 1 rises north along the east half to a mid landing, flight 2 returns
 * south along the west half to the top landing, whose door opens west onto the plaza. Walls run up to the arcade soffit;
 * outside, above L1, the core is clad in dark granite. Registered the way it is built: flights as ramps solid to the
 * ground, the mid landing as a solid block, the top landing as a slab over the ground-floor landing.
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
  const yMid = L1 / 2;
  const dz = G.coreDoor, doorAt = (dz[0] + dz[1]) / 2 - S[1], doorW = dz[1] - dz[0];
  // walls up to the arcade soffit: west (the counters of the admission hall stand against it; above, the door to the plaza, a plain
  // opening: its leaves would poke through the south wall), north, east, south with the ground door
  wall(kit, [S[0], S[1]], [S[0], S[3]], { y0: 0, top: L1, colTop: L1, gk: g });
  wall(kit, [S[0], S[1]], [S[0], S[3]], { y0: L1, top, gk: g, leafSide: -1, openings: [{ at: doorAt, w: doorW, kind: 'open' }] });
  wall(kit, [S[0], S[1]], [S[2], S[1]], { y0: 0, top, gk: g });
  wall(kit, [S[2], S[1]], [S[2], S[3]], { y0: 0, top, gk: g });
  const [g0, g1] = G.coreDoorG;
  wall(kit, [S[0], S[3]], [S[2], S[3]], { y0: 0, top, gk: g, openings: [{ at: (g0 + g1) / 2 - S[0], w: g1 - g0, h: 2.4, kind: 'open' }] });
  for (const [x, d] of [[g0, 1], [g1, -1]]) g.box('metal', x + d * 0.04, 1.2, S[3], 0.08, 2.4, 0.26, 0, C.steel);
  g.box('metal', (g0 + g1) / 2, 2.36, S[3], g1 - g0, 0.08, 0.26, 0, C.steel);
  for (const [x0, x1] of [[S[0], g0], [g1, S[2]]]) kit.box('granite', (x0 + x1) / 2, 0.15, S[3] + t + 0.025, x1 - x0, 0.3, 0.05, 0, col('#8f8e89'), 0.5);
  // flights + landings
  const f1x = mid + cw / 2 + fw / 2, f2x = x0 + fw / 2;
  flight(kit, [f1x, zLand], [f1x, zMid], 0, yMid, fw, 0, 20);
  flight(kit, [f2x, zMid], [f2x, zLand], yMid, L1, fw, 0, 20);
  c.addRamp(rect(mid + cw / 2, zMid, x1, zLand), [f1x, zLand], [f1x, zMid], 0, yMid, 'concrete', 'stair');
  c.addRamp(rect(x0, zMid, mid - cw / 2, zLand), [f2x, zMid], [f2x, zLand], yMid, L1, 'concrete', 'stair');
  kit.box('polished', (x0 + x1) / 2, yMid / 2, (z0 + zMid) / 2, x1 - x0, yMid, zMid - z0, 0, C.granite, 0.5);
  c.addPolygon(rect(x0, z0, x1, zMid), yMid, 'concrete', 'landing');
  kit.box('polished', (x0 + x1) / 2, L1 - G.slab / 2, (zLand + z1) / 2, x1 - x0, G.slab, z1 - zLand, 0, C.granite, 0.5);
  c.addPolygon(rect(x0, zLand, x1, z1), G.slab, 'concrete', 'slab', SOFFIT);
  floor(g, rect(x0, zLand, x1, S[3] + t), 0.03, C.corridor);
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
  for (const [y, z] of [[2.7, (zLand + z1) / 2], [yMid + 2.7, (z0 + zMid) / 2], [L1 + 2.9, (zLand + z1) / 2], [L1 + 5.5, (z0 + zMid) / 2]] as V2[]) {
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
