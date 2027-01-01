import { Box3, Vector3 } from 'three';
import { HOSTEL_IN as H } from '../hostelRooms';
import type { Room } from './kit';
import type { Stage } from './stage';

const box = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number) => new Box3(new Vector3(x0, y0, z0), new Vector3(x1, y1, z1));
/** From where the furniture of the two hostel rooms is seen: inside, through the glazed front and the back doors, through the windows along the mess's curve (hostelRooms.ts shows the rooms themselves there). */
export const HOSTEL_HALL: Room = { id: 'hostel', boxes: [box(20, -1, 24, 50, 7, 59), box(26.5, -1, 58, 37, 5.2, 104), box(36.9, -1, 72, 53.2, 5.2, 104)] };
export const MESS: Room = { id: 'mess', boxes: [box(36, -1, 36, 94, 7, 86), box(30, -1, 72, 47, 5.2, 96)] };
const F = H.f1 + 0.014, M = H.fm + 0.014, TAB = M + 0.762;

/**
 * The boys' hostel on day two. Supper was on the tables when it came over the yard; the hall was held for one night (benches, blankets, a list of
 * who is in which room), then they left by the back. The way from the porch to both back doors and through the mess to the yard stays open.
 */
export function hostelRooms(s: Stage): void {
  const at = (F0: number): Stage['put'] => (n, x, z, yaw = 0, o = {}) => s.put(n, x, z, yaw, { y: F0, big: false, ...o }), hall = at(F), mess = at(M);
  const drag = (y: number, ...pts: [number, number][]) => pts.slice(1).forEach(([bx, bz], i) => { const [ax, az] = pts[i], l = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(l / 1.9)); for (let k = 0; k < n; k++) { const f = (k + 0.5) / n; s.decal('blood_drag', ax + (bx - ax) * f, az + (bz - az) * f, Math.atan2(az - bz, bx - ax), (l / n) * 1.12, 0.62, { y, alpha: 0.72, big: false }); } });
  const things = (y: number, x: number, z: number, r: number, n: number) => s.scatter(['backpack', 'slippers', 'books', 'clothes', 'papers_b', 'shoe', 'slippers'], x, z, r, n, { y, big: false });
  const papers = (y: number, x: number, z: number, r: number, n: number) => s.scatter(['papers_a', 'papers_b', 'newspaper'], x, z, r, n, { y, big: false });
  // entrance hall: lists on the floor before the long tables, slippers by the gates, a night camp along the chairs
  papers(F, 33.4, 68.2, 1.3, 4); things(F, 32.0, 62.8, 1.0, 3); papers(F, 34.0, 72.9, 1.0, 2); hall('trolley', 31.0, 70.0, 0.5); hall('duffel', 31.05, 71.3, 1.9);
  hall('mattress', 30.95, 76.2, 0.06); hall('blankets', 31.0, 77.4, 0.5); things(F, 31.7, 75.4, 0.8, 2); s.lantern(31.3, 74.1, F);
  // the corner: somebody was carried from the mess to the yard door
  s.decal('blood_pool', 39.4, 79.9, 0.4, 1.4, 1.2, { y: F, alpha: 0.8, big: false }); drag(F, [39.3, 80.1], [41.2, 84.3], [43.8, 89.3]);
  things(F, 42.3, 86.4, 1.1, 3); papers(F, 47.2, 91.2, 1.2, 3); hall('mattress', 50.6, 93.4, 1.62); hall('blankets', 49.2, 93.7, 0.3); hall('watercan', 51.7, 92.3, 0.4);
  // mess: plates left where they stood, a wet floor nobody wiped, blood to the door of the yard
  for (const [x, z, w] of [[53.55, 75.0, 0.3], [53.98, 76.3, 2.0], [50.0, 74.2, 1.1], [50.42, 77.6, 0.2], [57.1, 79.9, 2.6], [46.45, 78.3, 0.9]]) mess('papers_a', x, z, w, { y: TAB, solid: false });
  s.decal('blood_pool', 52.2, 73.2, 0.9, 1.7, 1.5, { y: M, alpha: 0.85, big: false }); drag(M, [52.3, 73.1], [54.3, 71.9], [56.2, 70.6]); s.decal('glass', 47.3, 64.6, 0.5, 1.6, 1.3, { y: M, big: false });
  things(M, 44.9, 75.4, 1.2, 3); things(M, 55.6, 73.0, 1.0, 2); things(M, 42.0, 66.3, 0.8, 2); mess('wetfloor', 46.6, 83.4, 0.7); mess('trashbag', 49.2, 84.5, 0.4); mess('trashbag', 49.75, 84.7, 1.9); mess('cardbox', 38.0, 62.6, 0.3);
  papers(M, 48.4, 74.3, 1.0, 2); s.decal('blood_splat1', 43.0, 70.6, 0.8, 1.5, 1.3, { y: M, alpha: 0.8, big: false });
}
