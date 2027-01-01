import { GJB_L1 } from '../layout';
import type { Stage } from './stage';

const Q = Math.PI / 2, F = GJB_L1 + 0.048;

/**
 * The hall with the oak columns on day two (gjb/timberhall.ts). When the Quad was overrun people ran in here and to the library's doors; those inside
 * had already turned the key. What they dropped lies before the glass. A few spent the night on the settees by the museum, until something came through
 * the pane beside its door. The nave, both aisles and the way to the exam centre's stair stay open.
 */
export function timberHall(s: Stage): void {
  const put: Stage['put'] = (n, x, z, yaw = 0, o = {}) => s.put(n, x, z, yaw, { y: F, ...o });
  const drag = (...pts: [number, number][]) => pts.slice(1).forEach(([bx, bz], i) => { const [ax, az] = pts[i], l = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(l / 1.9)); for (let k = 0; k < n; k++) { const t = (k + 0.5) / n; s.decal('blood_drag', ax + (bx - ax) * t, az + (bz - az) * t, Math.atan2(az - bz, bx - ax), (l / n) * 1.14, 0.7, { y: F, alpha: 0.7 }); } });
  const things = (x: number, z: number, r: number, n: number) => s.scatter(['backpack', 'slippers', 'books', 'clothes', 'papers_b', 'shoe', 'backpack'], x, z, r, n, { y: F }), papers = (x: number, z: number, r: number, n: number) => s.scatter(['papers_a', 'papers_b', 'newspaper', 'books'], x, z, r, n, { y: F });
  // before the library's doors
  things(-5.0, -73.6, 1.1, 5); things(-0.4, -73.2, 1.2, 4); s.decal('blood_splat1', -1.1, -74.5, 0.6, 1.5, 1.3, { y: F, alpha: 0.85 }); s.decal('blood_pool', -6.0, -73.9, 1.9, 1.5, 1.3, { y: F, alpha: 0.8 }); drag([-5.6, -73.3], [-3.2, -71.0], [2.6, -68.6], [8.6, -67.2]); papers(-12.0, -72.8, 1.4, 3);
  // the nave, the aisle with the lifts
  papers(5.6, -64.0, 1.8, 4); things(-20.5, -66.5, 1.8, 3); papers(-29.5, -62.6, 1.5, 3); put('body_sheet', -9.2, -52.3, Q + 0.15, { shadow: true }); papers(0.6, -53.6, 1.3, 3); put('trashbag', -16.2, -51.8, 0.4); put('trashbag', -16.9, -51.75, 1.7);
  // the night by the museum
  put('mattress', -38.9, -74.6, Q + 0.05); put('blankets', -37.2, -74.5, 0.5); things(-38.2, -71.3, 1.0, 3); put('trashbag', -42.8, -71.9, 0.9);
  s.decal('glass', -43.1, -62.5, 0.3, 1.9, 1.7, { y: F }); s.decal('glass', -44.3, -62.3, 1.8, 1.4, 1.2, { y: F }); s.decal('blood_splat1', -42.2, -62.9, 2.2, 1.5, 1.3, { y: F, alpha: 0.8 }); drag([-42.0, -62.9], [-40.1, -65.9], [-39.6, -70.2]); things(-48.6, -62.2, 1.1, 3); papers(-50.2, -68.8, 1.5, 3);
}
