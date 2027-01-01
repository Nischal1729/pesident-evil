import { Box3, Vector3 } from 'three';
import { CANTEEN_IN, canteenAt as at, TABLES } from '../canteen';
import type { Room } from './kit';
import type { Stage } from './stage';

/** From where the canteen's furniture is seen: inside, from the lane and the garden through the east windows, from the north and the south (canteen.ts shows the room itself there). */
export const CANTEEN: Room = { id: 'canteen', boxes: [new Box3(new Vector3(-25.5, -1, 15), new Vector3(9, 7, 67))] };
const Y = CANTEEN_IN.f + 0.014, TAB = Y + 0.762;

/** The canteen on day two: breakfast was being served. Somebody was pulled from a table to the back door; both doors and the way between them are clear. */
export function canteenRoom(s: Stage): void {
  const put = (n: string, a: number, o: number, yaw = 0, k = {}) => { const p = at(a, o); s.put(n, p[0], p[1], yaw, { y: Y, big: false, ...k }); };
  const drag = (...pts: [number, number][]) => pts.slice(1).forEach((b, i) => { const [ax, az] = at(...pts[i]), [bx, bz] = at(...b), l = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(l / 1.9)); for (let k = 0; k < n; k++) { const f = (k + 0.5) / n; s.decal('blood_drag', ax + (bx - ax) * f, az + (bz - az) * f, Math.atan2(az - bz, bx - ax), (l / n) * 1.12, 0.62, { y: Y, alpha: 0.72, big: false }); } });
  { const p = at(17.2, 4.6); s.decal('blood_pool', p[0], p[1], 0.7, 1.5, 1.2, { y: Y, alpha: 0.82, big: false }); drag([17.3, 4.7], [20.2, 5.1], [23.6, 5.3]); } { const p = at(13.0, 6.2); s.decal('blood_splat1', p[0], p[1], 0.2, 1.3, 1.1, { y: Y, alpha: 0.8, big: false }); }
  for (const [i, a, o] of [[0, -0.5, 0.22], [1, 0.4, -0.2], [2, -0.3, 0.2], [3, 0.7, -0.22], [5, 0.1, 0.24]]) put('plates', TABLES[i][0] + a, TABLES[i][1] + o, i * 1.3, { y: TAB, solid: false });
  const few = (kinds: string[], a: number, o: number, r: number, n: number) => { const p = at(a, o); s.scatter(kinds, p[0], p[1], r, n, { y: Y, big: false }); };
  few(['backpack', 'books', 'slippers', 'can', 'bottle'], 7.6, 4.0, 1.3, 4); few(['papers_a', 'plates', 'bottle', 'papers_b'], 11.2, 5.3, 1.3, 4); few(['clothes', 'shoe', 'backpack'], 19.3, 3.9, 0.9, 3); few(['plates', 'can'], 4.6, 5.6, 0.7, 2);
  put('wetfloor', 20.3, 9.6, 0.5); put('trashbag', 16.2, 3.3, 0.7); put('cardbox', 4.75, 7.4, 0.3); put('cardbox', 4.8, 8.0, 1.2);
}
