import { GeoBuffer } from '../buildings';
import type * as THREE from 'three';
import { Mesh } from 'three';
import { col, type WorldKit } from '../kit';
import { GJB_EAST, gjbcEastX, type V2 } from '../layout';
import { colonnadeFrom, FACE } from './faceKit';
import type { GroupKit } from './util';
import { segPoly } from './util';

/** x of the glass behind the east colonnade at z */
export const fx = (z: number): number => gjbcEastX(z) + GJB_EAST.glassO;
const A: V2 = [fx(-84), -84], B: V2 = [fx(-116), -116], LEN = Math.hypot(B[0] - A[0], B[1] - A[1]);
/** Point of the glazing `s` metres north of z = −84 (the measure of GJB_HALL.front). */
export const glassAt = (s: number): V2 => [A[0] + ((B[0] - A[0]) * s) / LEN, A[1] + ((B[1] - A[1]) * s) / LEN];

/**
 * Clear glazing behind the east colonnade where there is a room to look into: same rhythm of mullions and dark strips as the
 * closed parts (eastface.ts). Panes belong to the room's fit-out, frames and collision to the shell.
 */
export function clearGlazing(kit: WorldKit, g: GroupKit, s0: number, s1: number, y0: number, y1: number, rails: number[]): void {
  g.pane(glassAt(s0), glassAt(s1), y0 + 0.05, y1);
  let s = s0;
  const r = colonnadeFrom(s0), up = (q: number) => kit.segBox('metal', glassAt(q - 0.03), glassAt(q + 0.03), y0, y1, 0.12, FACE.FRAME);
  for (let i = 0; s < s1 - 0.05; i++) {
    const [kind, w] = r[i % r.length], e = Math.min(s1, s + w);
    up(s);
    if (kind === 'p') kit.segBox('paint', glassAt(s), glassAt(e), y0, y1, 0.07, FACE.PANEL_DK);
    s = e;
  }
  up(s1);
  for (const y of [y0 + 0.06, ...rails, y1 - 0.05]) kit.segBox('metal', glassAt(s0), glassAt(s1), y - 0.04, y + 0.04, 0.11, FACE.FRAME);
  kit.collision.addPolygon(segPoly(glassAt(s0), glassAt(s1), 0.24), y1 - y0, 'metal', 'glazing', y0);
}

/** Opaque dark glass for the openings of a culled room: [a, b, y0, y1] each, seen from the left-hand side of a → b. */
export function darkGlass(kit: WorldKit, name: string, quads: [V2, V2, number, number][]): THREE.Mesh {
  const g = new GeoBuffer({ color: true }), dark = col('#2a343d');
  for (const [a, b, y0, y1] of quads) g.wallQuad(a, b, y0, y1, dark, 1, true);
  const m = new Mesh(g.toGeometry(), kit.material('glass'));
  m.name = name; m.matrixAutoUpdate = false; m.updateMatrix();
  return m;
}
