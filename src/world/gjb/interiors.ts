import * as THREE from 'three';
import { GeoBuffer } from '../buildings';
import { col, type WorldKit } from '../kit';
import { chairAt } from '../dressing/furniture';
import { GJB_FOOD, GJB_INTERIORS, gjbcEastX, type V2 } from '../layout';
import { buildEastBlock } from './eastblock';
import { buildEntranceHall } from './entrancehall';
import { buildFoodHall } from './foodhall';
import { buildNeLobby } from './nelobby';
import type { SignUVs } from '../signs';
import { GroupKit, rect, segPoly } from './util';

/**
 * Enterable GJBC interiors on the east side (reference/GJB_PLAN.md): the entrance lobby in the north-east corner with the
 * office lounge (nelobby.ts), the hall over the lobby (entrancehall.ts), the red cafe and the L2 lounge (eastblock.ts), the food hall (foodhall.ts), and here
 * the cafeteria under the Faculty of Law terrace (glass front to the promenade, long oak tables, LED ring lights). It sits under
 * `gjb_cafe_top` (base = 4.5), so the extruded building leaves that floor open and the walls, glazing, floor and ceiling are
 * built by hand. When the camera is far away an opaque dark-glass stand-in closes the glazed front instead.
 */
const E = gjbcEastX;
const CULL = 85;

export function buildGjbInteriors(kit: WorldKit, signs: SignUVs): void {
  buildNeLobby(kit, signs);
  buildEastBlock(kit, signs);
  buildEntranceHall(kit);
  buildFoodHall(kit, signs);
  cafeteria(kit);
}

/** Opaque dark glass stand-in for a glazed front (one quad strip), shown only when the interior is culled. */
function farFront(kit: WorldKit, pts: V2[], h: number): THREE.Mesh {
  const g = new GeoBuffer({ color: true });
  for (let i = 1; i < pts.length; i++) g.wallQuad(pts[i - 1], pts[i], 0, h, col('#2a343d'), 1, true);
  const m = new THREE.Mesh(g.toGeometry(), kit.material('glass'));
  m.name = 'gk:farFront';
  m.matrixAutoUpdate = false; m.updateMatrix();
  return m;
}

/** Glazed front along x = fx(z) from z0 to z1 with door gaps; panes, mullions, transom and collision. */
function glazedFront(g: GroupKit, fx: (z: number) => number, z0: number, z1: number, h: number, doors: [number, number][], mullSp = 1.5, y0 = 0): void {
  const kit = g.kit;
  const frame = col('#2b2f33');
  const runs: [number, number][] = [];
  let a = z0;
  for (const [d0, d1] of doors) { runs.push([a, d0]); a = d1; }
  runs.push([a, z1]);
  for (const [r0, r1] of runs) {
    if (r1 - r0 < 0.05) continue;
    g.pane([fx(r0), r0], [fx(r1), r1], y0 + 0.12, h);
    const n = Math.max(1, Math.round((r1 - r0) / mullSp));
    for (let k = 0; k <= n; k++) {
      const z = r0 + ((r1 - r0) * k) / n;
      g.box('metal', fx(z), (y0 + h) / 2, z, 0.12, h - y0, 0.08, 0, frame);
    }
    g.seg('metal', [fx(r0), r0], [fx(r1), r1], y0, y0 + 0.12, 0.14, frame);
    kit.collision.addPolygon(segPoly([fx(r0), r0], [fx(r1), r1], 0.2), h, 'metal', 'glazing');
  }
  // head rail over the whole front + transoms over the doors
  g.seg('metal', [fx(z0), z0], [fx(z1), z1], h - 0.1, h, 0.16, frame);
  for (const [d0, d1] of doors) {
    g.seg('metal', [fx(d0), d0], [fx(d1), d1], y0 + 2.6, y0 + 2.72, 0.16, frame);
    g.pane([fx(d0), d0], [fx(d1), d1], y0 + 2.72, h - 0.1);
  }
}

// ------------------------------------------------------------------------------------------------ cafeteria (under the Law terrace)
function cafeteria(kit: WorldKit): void {
  const I = GJB_INTERIORS.cafe;
  const g = new GroupKit(kit);
  const fx = (z: number) => E(z) - 0.4;
  const z0 = I.z0, z1 = I.z1, x0 = I.x0, h = I.ceil;
  const floor: V2[] = [[x0, z0], [fx(z0), z0], [fx(z1), z1], [x0, z1]];
  g.fb('polished').flatPoly(floor, 0.03, col('#c9c5bd'), 2);
  g.fb('polished').flatPoly(rect(x0, z0, fx(z0), z0 + 0.6), 0.035, col('#56585a'), 2);
  // exposed black ceiling (the extruded soffit sits just above)
  g.b('dark').flatPoly(floor, h - 0.05, col('#1b1c1e'), 2, true);
  // walls: plaster north + west, brick-red feature wall on the south
  const cz = (z0 + z1) / 2;
  const [d0, d1] = GJB_FOOD.south; // the way up to the food hall
  for (const [a, b] of [[x0, d0], [d1, fx(z0)]]) g.box('white', (a + b) / 2, h / 2, z0 + 0.1, b - a, h, 0.2, 0, col('#e8e5de'), 0.5);
  g.box('white', (d0 + d1) / 2, (h + 2.6) / 2, z0 + 0.1, d1 - d0, h - 2.6, 0.2, 0, col('#e8e5de'), 0.5);
  g.box('white', (x0 + fx(z1)) / 2, h / 2, z1 - 0.1, fx(z1) - x0, h, 0.2, 0, col('#9a3b2e'), 0.5); kit.collision.addPolygon(rect(x0, z1 - 0.2, fx(z1), z1), h, 'concrete', 'wall');
  g.box('white', x0 + 0.1, h / 2, cz, 0.2, h, z1 - z0, 0, col('#e8e5de'), 0.5);
  // servery counter along the red wall
  g.box('polished', 80, 0.52, z1 - 1.4, 12, 1.04, 0.9, 0, col('#e3e1dc'), 0.5);
  g.box('wood', 80, 1.08, z1 - 1.4, 12.1, 0.08, 1.0, 0, col('#3a2a20'));
  g.box('metal', 80, 1.6, z1 - 0.35, 11, 1.4, 0.35, 0, col('#9aa0a6'));
  kit.collision.addPolygon(rect(74, z1 - 1.9, 86, z1 - 0.2), 1.1, 'concrete', 'counter');
  // long light-oak tables + grey chairs in rows, square LED ring lights above each table pair
  const oak = col('#b8905f'), leg = col('#2b2d30');
  for (const tz of [-6, -2, 2, 6, 10, 14]) {
    for (const [tx0, tx1] of [[77.5, 82.5], [84.0, 88.5]] as V2[]) {
      const tcx = (tx0 + tx1) / 2, len = tx1 - tx0;
      g.box('wood', tcx, 0.73, tz, len, 0.05, 0.9, 0, oak, 0.5);
      for (const lx of [tx0 + 0.2, tx1 - 0.2]) for (const lz of [-0.35, 0.35]) g.box('metal', lx, 0.36, tz + lz, 0.05, 0.71, 0.05, 0, leg);
      for (let x = tx0 + 0.45; x < tx1 - 0.2; x += 0.72) for (const s of [-1, 1]) {
        chairAt('chair', x, 0.02, tz + s * 0.78, s > 0 ? Math.PI : 0, 0.9);
      }
      kit.collision.addPolygon(rect(tx0, tz - 0.45, tx1, tz + 0.45), 0.75, 'wood', 'prop');
      // LED ring
      const ry = h - 1.0, s = 1.1;
      for (const [ox, oz, sx, sz] of [[0, -s, 2 * s, 0.05], [0, s, 2 * s, 0.05], [-s, 0, 0.05, 2 * s], [s, 0, 0.05, 2 * s]] as number[][]) g.light(tcx + ox, ry, tz + oz, sx, 0.04, sz);
      g.b('metal').beam([tcx, ry, tz], [tcx, h - 0.05, tz], 0.01, 0.01, leg);
    }
  }
  glazedFront(g, fx, z0, z1, h, [[-1.2, 1.2], [10.8, 13.2]], 1.6);
  kit.lampPoints.push(new THREE.Vector3(80, h - 0.6, 0), new THREE.Vector3(80, h - 0.6, 12));
  const far = new THREE.Group();
  far.add(farFront(kit, [[fx(z0), z0], [fx(z1), z1]], h));
  g.build('interior:gjb_cafe', [82, cz], CULL, far);
}
