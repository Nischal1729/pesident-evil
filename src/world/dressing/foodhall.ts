import { Box3, Vector3 } from 'three';
import { fx } from '../gjb/eastglass';
import { GJB_FOOD as H } from '../layout';
import type { Room } from './kit';
import type { Stage } from './stage';

const PI = Math.PI, Q = PI / 2;
/** drawn floor; tops of the ribbed counters and of the tables */
const F = H.floor + 0.02, BAR = H.floor + 1.095, TAB = H.floor + 0.757;

const box = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number) => new Box3(new Vector3(x0, y0, z0), new Vector3(x1, y1, z1));
/** From where the hall's furniture is seen: the hall itself with the lounge's aisle and the south dining room, the walkway and the lawn before its glass (gjb/foodhall.ts shows the room itself there) */
export const FOOD: Room = { id: 'food', boxes: [box(H.x0 - 0.3, H.floor - 0.5, -101, 90, H.soffit, 8), ...Array.from({ length: 10 }, (_, i) => { const a = -104 + i * 10; return box(Math.max(fx(a), fx(a + 10)) - 0.3, -1, a, 118, 13, a + 10); })] };
export const inFood = (x: number, y: number, z: number): boolean => x > H.x0 && x < fx(z) && z > H.z0 && z < H.z1 && y > H.floor - 0.3 && y < H.soffit + 0.1;

/**
 * The GJB food hall on day two (pots, plates and coolers belong to the room: gjb/foodhall.ts). Lunch was being served when it
 * began. The counters kept people fed through the first night, a few slept along the benches, then the door to the garden gave
 * way. The aisle, the lane along the piers and the way round both counters stay open. Everything goes into the small cells
 * (`big: false`) and nearly all of it lies west of x = 78, their border: few draw calls, nothing of it drawn from outside.
 */
export function foodHall(s: Stage): void {
  const put: Stage['put'] = (n, x, z, yaw = 0, o = {}) => s.put(n, x, z, yaw, { y: F, big: false, ...o });
  const body = (k: 'sheet' | 'blanket', x: number, z: number, yaw: number) => { s.decal('blood_pool', x + 0.1, z, yaw, 1.5, 1.3, { y: F, alpha: 0.75, big: false }); put(`body_${k}`, x, z, yaw, { shadow: 0.7 }); };
  const drag = (...pts: [number, number][]) => pts.slice(1).forEach(([bx, bz], i) => { const [ax, az] = pts[i], l = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(l / 1.9)); for (let k = 0; k < n; k++) { const f = (k + 0.5) / n; s.decal('blood_drag', ax + (bx - ax) * f, az + (bz - az) * f, Math.atan2(az - bz, bx - ax), (l / n) * 1.14, 0.7, { y: F, alpha: 0.7, big: false }); } });
  const things = (x: number, z: number, r: number, n: number) => s.scatter(['backpack', 'slippers', 'books', 'clothes', 'papers_b', 'shoe', 'backpack'], x, z, r, n, { y: F, big: false });
  const papers = (x: number, z: number, r: number, n: number) => s.scatter(['papers_a', 'papers_b', 'newspaper', 'books'], x, z, r, n, { y: F, big: false });
  const [c1, c1e] = H.counter1, [c2] = H.counter2, xb = H.aisle[1] + 0.36;
  // behind the counters: gas, sacks of rice; a tally of who was fed, a phone that nobody fetched
  put('lpg', 76.4, c1e - 2.5, 0.3); put('lpg', 76.5, c2 + 4.6, 0.6); put('cardbox', 73.3, c2 + 1.2, 0.4);
  put('papers_a', xb, c1 + 4.3, 0.4, { y: BAR }); put('phones', xb + 0.05, c1 + 3.2, 1.2, { y: BAR }); put('clipboard', xb - 0.1, c2 + 4.9, 0.4 - Q, { y: BAR });
  papers(74.0, c1 + 3.2, 1.0, 2); body('sheet', 74.1, c1 + 2.4, Q + 0.2);
  // the railed dining room, the garden door where they came in, blood to the basins of the wash room
  body('blanket', 77.9, -53.8, 0.2); things(77.2, -50.4, 1.0, 3); papers(77.0, -47.2, 0.9, 2);
  s.decal('glass', 84.2, -41.4, 0.3, 1.8, 1.5, { y: F, big: false }); s.decal('blood_pool', 82.4, -41.2, 0.7, 1.9, 1.6, { y: F, alpha: 0.85, big: false });
  drag([82.4, -41.3], [79.6, -42.3], [76.0, -42.6], [72.0, -42.4], [70.9, -46.2], [70.6, -51.6], [71.0, -57.4], [72.2, -61.6], [73.8, -62.6]);
  things(75.8, -41.0, 1.4, 4); put('wetfloor', 70.9, -61.9, 0.7); put('trashbag', 71.5, -67.0, 0.4); put('trashbag', 71.45, -66.4, 1.9);
  // the aisle: what people dropped on the way out, a stand against the south door
  papers(69.9, -36.5, 1.8, 3); things(70.0, -32.2, 1.5, 4); papers(69.8, -55.0, 1.6, 3); things(69.9, -71.2, 1.6, 4); papers(69.8, -65.4, 1.4, 2);
  s.decal('blood_splat1', 70.3, -23.4, 0.8, 1.7, 1.5, { y: F, alpha: 0.85, big: false });
  // the first night: beds between the benches and the tables, light, water, a list of names
  put('mattress', 63.35, -31.2, 0.06); put('blankets', 63.3, -32.5, 0.4); put('mattress', 63.4, -40.2, -0.08); things(63.3, -36.2, 0.9, 3);
  const tb = H.x0 + 1.46; s.lantern(tb, -33.0 - 4.5, TAB, F); put('watercan', tb, -41.4, 0.4, { y: TAB, solid: false }); s.candles(tb, -50.6, TAB, F); s.lantern(75.9, -70.9, F);
  put('books', 66.9, -50.8, 1, { y: TAB }); put('books', 65.1, -61.7, 2.2, { y: TAB }); papers(65.9, -38.4, 1.0, 2); things(64.9, -65.9, 1.0, 3);
  // the north end: those who made for the meeting rooms; bedding along the brick, a table pushed towards the railed room
  things(70.2, -88.2, 1.3, 4); papers(69.6, -84.0, 1.6, 3); things(66.6, -85.2, 0.9, 3); papers(77.4, -83.8, 1.2, 2); put('mattress', 64.0, -85.3, 0.04); put('blankets', 64.1, -84.6, 0.7); body('sheet', 74.3, -80.4, Q + 0.1);
  s.decal('blood_splat1', 70.9, -86.1, 2.1, 1.4, 1.2, { y: F, alpha: 0.8, big: false }); drag([70.8, -86.2], [72.0, -83.4], [74.1, -81.2]); s.lantern(65.1, -81.6, TAB, F); put('trashbag', 73.2, -88.9, 1.2);
  // link to the south dining room
  drag([70.2, -18.0], [71.4, -15.4], [73.2, -14.3]);
  // posters on the piers as in the films: fests, notices, the menu; the missing since yesterday
  const west = H.east.x - H.pier / 2 - 0.012, up = (k: number) => H.east.z0 + k * H.east.dz;
  const P = (key: Parameters<Stage['d']['poster']>[0], k: number, dz: number, y: number, w = 0.36) => s.d.poster(key, west, H.floor + y, up(k) + dz, -Q, w);
  P('poster_fest', 1, 0.2, 1.75); P('poster_smriti', 1, 0.2, 1.1); P('poster_missing', 1, -0.22, 1.55, 0.3); P('poster_missing', 2, 0.18, 1.7, 0.3); P('poster_silence', 2, -0.2, 1.65); P('menu_dosa', 4, 0.22, 1.75, 0.34); P('menu_coffee', 4, -0.2, 1.75, 0.34); P('poster_fest', 5, 0.02, 1.7, 0.42); P('poster_missing', 5, 0.22, 1.05, 0.28);
  for (const [k, key] of [[1, 'poster_missing'], [4, 'poster_smriti'], [6, 'notice_safe'], [9, 'poster_fest']] as [number, Parameters<Stage['d']['poster']>[0]][]) s.d.poster(key, H.west.x + H.pier / 2 + 0.012, H.floor + 1.65, H.west.z0 + k * H.west.dz, Q, 0.36);
}
